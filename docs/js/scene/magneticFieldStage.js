// Earth with its magnetic field: looping field lines, a compass that follows them,
// the solar wind being steered around the planet, and auroras at the magnetic poles.
// A port of MagneticFieldStage.swift.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { col, v3, quat, quatFromTo, clamp, smoothstep, SeededGenerator } from './util.js';
import { EARTH } from '../data/bodies.js';
import * as Astronomy from '../data/astronomy.js';

const X_AXIS = v3(1, 0, 0);
const Y_AXIS = v3(0, 1, 0);

/** Where the field's axis comes out of the ground in the north. */
const MAGNETIC_POLE = { latitude: 80.7, longitude: -72.7 };
const COMPASS_LONGITUDE = 20;

const RADIUS = 0.13;
const SUN_X = -0.85;
const NOSE = 0.36;
const TAIL_X = 0.8;
const PARTICLES = 170;

const BLUE = [0.36, 0.74, 1];
const _m = new THREE.Matrix4();
const _field = v3(), _offset = v3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

export class MagneticFieldStage extends Stage {
  constructor() {
    super();
    this._fieldStyle = 'dipole';   // 'hidden' | 'dipole' | 'windswept'
    this._showCompass = false;
    this._showWind = false;
    this._shieldOn = true;
    this._showAurora = false;
    this._showShieldOutline = true;
    this._compassLatitude = 35;
    this._storm = 0.3;
    this.isSpinning = true;
    /** How far the compass needle tips below level, in degrees (negative: the red end tips up). */
    this.compassDip = 0;
    this._time = 0;

    this.defaultPose = { yaw: -0.35, pitch: 0.3, distance: 1.5 };
    this.distanceRange = [0.4, 4.0];

    this.earth = new BodyNode(EARTH, { radius: RADIUS });
    this._magneticNorth = BodyNode.surfacePoint(MAGNETIC_POLE.latitude, MAGNETIC_POLE.longitude);

    this.addSun(0.09, { coronaScale: 3.0, at: v3(SUN_X, 0, 0) });
    /** A point between the Sun and Earth, for framing the solar wind. */
    this.windFocus = new THREE.Object3D();
    this.windFocus.position.set(-0.12, 0, 0);
    this.root.add(this.windFocus);

    // Lean the pole towards the viewer so sunlight arrives side-on.
    this.earth.tilt.quaternion.copy(quat(Astronomy.obliquityDegrees * Math.PI / 180, X_AXIS));
    this.addBody(this.earth);
    this.earth.addAxisLine();
    this.addLabel('North Pole', { size: 0.024, at: v3(0, RADIUS * 1.7, 0), to: this.earth.tilt });

    this._magneticFrame = new THREE.Group();
    this._magneticFrame.quaternion.copy(quatFromTo(Y_AXIS, this._magneticNorth));
    this.earth.spinFrame.add(this._magneticFrame);

    this._buildDipole();
    this._buildSweptField();
    this._buildShieldOutline();
    this._buildWind();
    this._buildCompass();
    this._buildAuroras();

    this._applyVisibility();
    this._placeCompass();
    this._sizeAuroras();
  }

  // ---- State

  get fieldStyle() { return this._fieldStyle; }
  set fieldStyle(value) { this._fieldStyle = value; this._applyVisibility(); }

  get showCompass() { return this._showCompass; }
  set showCompass(value) { this._showCompass = value; this._applyVisibility(); }

  get showWind() { return this._showWind; }
  set showWind(value) { this._showWind = value; this._applyVisibility(); }

  get shieldOn() { return this._shieldOn; }
  set shieldOn(value) { this._shieldOn = value; this._applyVisibility(); }

  get showAurora() { return this._showAurora; }
  set showAurora(value) { this._showAurora = value; this._applyVisibility(); }

  get showShieldOutline() { return this._showShieldOutline; }
  set showShieldOutline(value) { this._showShieldOutline = value; this._applyVisibility(); }

  /** Latitude of the compass along its meridian, in degrees. */
  get compassLatitude() { return this._compassLatitude; }
  set compassLatitude(value) { this._compassLatitude = value; this._placeCompass(); }

  /** 0 = quiet Sun, 1 = solar storm. */
  get storm() { return this._storm; }
  set storm(value) { this._storm = value; this._sizeAuroras(); }

  update(dt) {
    this._time += dt;
    const earth = this.earth, time = this._time;
    earth.cloudAngle += dt * 0.012;
    if (this.isSpinning) {
      earth.spinAngle += dt * 0.12;
    } else {
      // Turn the compass's meridian to the sunlit side facing the viewer.
      const target = -Math.PI / 2 - COMPASS_LONGITUDE * Math.PI / 180 - 0.6;
      let delta = (target - earth.spinAngle) % (2 * Math.PI);
      if (delta > Math.PI) delta -= 2 * Math.PI;
      if (delta < -Math.PI) delta += 2 * Math.PI;
      earth.spinAngle += delta * (1 - Math.exp(-dt * 4));
    }

    if (this._showAurora) {
      this._auroras.forEach((aurora, index) => {
        aurora.group.rotation.y = time * 0.4 * aurora.sign;
        aurora.group.children.forEach((ring, layer) => {
          const flicker = 1 + 0.05 * Math.sin(time * (2.1 + layer) + (index + layer) * 1.7);
          ring.scale.y = ring.scale.x * flicker * 1.6;
        });
      });
    }

    if (!this._showWind) return;
    this._moveWind(dt * 0.26 * (1 + 1.3 * this._storm));
  }

  frame(camera) {
    super.frame(camera);
    camera.getWorldQuaternion(_q);

    if (this._showCompass) {
      // Swift hangs the label straight out from the ground, which hides the needle whenever the compass
      // faces the viewer. Here it floats beside the needle on screen instead: above it, swinging round
      // to the right in the far north so it stays clear of the "North Pole" label.
      const swing = smoothstep(40, 75, this._compassLatitude) * Math.PI / 2;
      _offset.set(Math.sin(swing), Math.cos(swing), 0).multiplyScalar(0.07).applyQuaternion(_q);
      _offset.applyQuaternion(this.earth.spinFrame.getWorldQuaternion(_q2).invert());
      this._compassLabel.position.copy(this._compass.position).add(_offset);
    }

    if (this._showWind) {
      // Hide the "Solar wind" label rather than show it cut in half by the side of the screen.
      const width = camera.view ? camera.view.fullWidth : 800;
      const x = (this._windLabel.getWorldPosition(_offset).project(camera).x * 0.5 + 0.5) * width;
      this._windLabel.visible = x > 66 && x < width - 66;
    }
  }

  dispose() {
    super.dispose();
    this._dots.dispose();
  }

  _applyVisibility() {
    const shield = this._shieldOn;
    this._dipole.visible = this._fieldStyle === 'dipole';
    this._swept.visible = this._fieldStyle === 'windswept' && shield;
    this._shieldOutline.visible = this._showWind && shield && this._showShieldOutline;
    this._wind.visible = this._showWind;
    this._compass.visible = this._showCompass;
    this._compassStem.visible = this._showCompass;
    this._compassLabel.visible = this._showCompass;
    for (const aurora of this._auroras) aurora.group.visible = this._showAurora && shield;
  }

  /** Direction of a dipole field at a point on the unit globe (globe coordinates). */
  _fieldDirection(up, out) {
    const north = this._magneticNorth;
    return out.copy(north).addScaledVector(up, -3 * north.dot(up)).normalize();
  }

  _placeCompass() {
    const up = BodyNode.surfacePoint(this._compassLatitude, COMPASS_LONGITUDE);
    const field = this._fieldDirection(up, _field);
    this.compassDip = Math.asin(clamp(-field.dot(up), -1, 1)) * 180 / Math.PI;
    this._compass.position.copy(up).multiplyScalar(RADIUS + 0.06);
    this._needle.quaternion.setFromUnitVectors(Y_AXIS, field);
    this._compassStem.position.copy(up).multiplyScalar(RADIUS + 0.03);
    this._compassStem.quaternion.setFromUnitVectors(Y_AXIS, up);
    // The label is placed in `frame`, once the camera is known.
    this._compassLabel.position.copy(up).multiplyScalar(RADIUS + 0.125);
  }

  _sizeAuroras() {
    const colatitude = (17 + 9 * this._storm) * Math.PI / 180;
    for (const aurora of this._auroras) {
      aurora.group.children.forEach((ring, layer) => {
        const height = RADIUS * (1.02 + 0.03 * layer);
        ring.scale.setScalar(height * Math.sin(colatitude));
        ring.position.set(0, aurora.sign * height * Math.cos(colatitude), 0);
      });
    }
  }

  // ---- Solar wind

  /** Radius of the magnetic shield around the Sun–Earth line at a given x. */
  _shieldRadius(x) {
    const sunward = -x;
    if (sunward >= NOSE) return 0;
    const flare = Math.sqrt(2 * NOSE * (NOSE - sunward));
    const limit = NOSE * 1.85;
    return limit * Math.tanh(flare / limit);
  }

  /** Distance of particle `i` from the Sun–Earth line. Fans out from the Sun, then travels in a straight stream. */
  _windDistance(i) {
    const x = this._windX[i];
    const spread = clamp((x - SUN_X) / 0.4, 0, 1);
    const eased = spread * spread * (3 - 2 * spread);
    const offset = this._windOffset[i] * (0.14 + 0.86 * eased);
    const bulge = this._shieldOn ? this._shieldRadius(x) : 0;
    return Math.sqrt(offset * offset + bulge * bulge);
  }

  /** Advance every particle by `step` metres (scaled by its own pace) and place its dot. */
  _moveWind(step) {
    const xs = this._windX, shield = this._shieldOn;
    for (let i = 0; i < PARTICLES; i++) {
      xs[i] += step * this._windPace[i];
      let distance = this._windDistance(i);
      if (xs[i] > TAIL_X || (!shield && Math.hypot(xs[i], distance) < RADIUS)) {
        xs[i] = SUN_X + 0.08;
        distance = this._windDistance(i);
      }
      _m.elements[12] = xs[i];
      _m.elements[13] = distance * this._windCos[i];
      _m.elements[14] = distance * this._windSin[i];
      this._dots.setMatrixAt(i, _m);
    }
    this._dots.instanceMatrix.needsUpdate = true;
  }

  _buildWind() {
    const generator = new SeededGenerator(11);
    this._wind = new THREE.Group();
    this._windX = new Float32Array(PARTICLES);
    this._windOffset = new Float32Array(PARTICLES);
    this._windCos = new Float32Array(PARTICLES);
    this._windSin = new Float32Array(PARTICLES);
    this._windPace = new Float32Array(PARTICLES);

    // One instanced mesh for all the dots; the two colours alternate.
    const colours = [col([1, 0.82, 0.42]), col([1, 0.62, 0.3])];
    this._dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 12, 8), assets.glow(1), PARTICLES);
    this._dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._dots.frustumCulled = false;
    for (let i = 0; i < PARTICLES; i++) {
      this._windX[i] = SUN_X + 0.08 + generator.next() * (TAIL_X - SUN_X - 0.08);
      this._windOffset[i] = 0.5 * Math.sqrt(generator.next());
      const angle = generator.next() * 2 * Math.PI;
      this._windCos[i] = Math.cos(angle);
      this._windSin[i] = Math.sin(angle);
      this._windPace[i] = 0.75 + 0.5 * generator.next();
      this._dots.setColorAt(i, colours[i % 2]);
    }
    this._dots.instanceColor.needsUpdate = true;
    _m.identity();
    this._moveWind(0);
    this._wind.add(this._dots);
    this.root.add(this._wind);
    this._windLabel = this.addLabel('Solar wind', { size: 0.026, color: [1, 0.82, 0.42], at: v3(-0.5, 0.2, 0), to: this._wind });
  }

  _buildShieldOutline() {
    this._shieldOutline = new THREE.Group();
    const limit = Math.sqrt(2 * NOSE * (NOSE + TAIL_X));
    const paths = [];
    for (let k = 0; k < 3; k++) {
      const angle = k * Math.PI / 3;
      const path = [];
      for (let i = 0; i <= 80; i++) {
        const flare = limit * (i / 40 - 1);
        const x = flare * flare / (2 * NOSE) - NOSE;
        const distance = this._shieldRadius(x) * (flare < 0 ? -1 : 1);
        path.push(v3(x, distance * Math.cos(angle), distance * Math.sin(angle)));
      }
      paths.push(path);
    }
    this._shieldOutline.add(new THREE.Mesh(assets.polyTubes(paths, 0.0011), assets.line([0.5, 0.42, 0.95])));
    this.root.add(this._shieldOutline);
    this.addLabel('Magnetic shield', { size: 0.026, color: [0.72, 0.66, 1], at: v3(-0.3, -0.3, 0), to: this._shieldOutline });
  }

  // ---- Field lines

  /** Dipole field lines around `axis`. Each line obeys r = L·cos²(latitude). */
  _fieldLines(shells, meridians, axis) {
    const turn = quatFromTo(Y_AXIS, axis);
    const paths = [];
    for (const shell of shells) {
      const limit = Math.acos(Math.sqrt(1 / shell));
      for (let m = 0; m < meridians; m++) {
        const longitude = 2 * Math.PI * (m + 0.5) / meridians;
        const path = [];
        for (let i = 0; i <= 48; i++) {
          const latitude = limit * (i / 24 - 1);
          const r = shell * RADIUS * Math.cos(latitude) * Math.cos(latitude);
          path.push(v3(r * Math.cos(latitude) * Math.cos(longitude), r * Math.sin(latitude), -r * Math.cos(latitude) * Math.sin(longitude))
            .applyQuaternion(turn));
        }
        paths.push(path);
      }
    }
    return paths;
  }

  _buildDipole() {
    this._dipole = new THREE.Group();
    const shells = [1.6, 2.3, 3.2];
    const lines = this._fieldLines(shells, 8, Y_AXIS);
    this._dipole.add(new THREE.Mesh(assets.polyTubes(lines, 0.0012), assets.line(BLUE)));

    // Arrowheads: outside the planet the field runs from south to north.
    const cone = new THREE.ConeGeometry(0.0065, 0.02, 20);
    const arrowMaterial = assets.glow([0.62, 0.88, 1]);
    for (let m = 0; m < 8; m++) {
      const longitude = 2 * Math.PI * (m + 0.5) / 8;
      const arrow = new THREE.Mesh(cone, arrowMaterial);
      const r = shells[1] * RADIUS;
      arrow.position.set(r * Math.cos(longitude), 0, -r * Math.sin(longitude));
      this._dipole.add(arrow);
    }

    const pink = [1, 0.42, 0.68];
    this._dipole.add(new THREE.Mesh(new THREE.BoxGeometry(RADIUS * 0.025, RADIUS * 3.1, RADIUS * 0.025), assets.glow(pink)));
    this.addLabel('Magnetic axis', { size: 0.024, color: pink, at: v3(0, -RADIUS * 1.75, 0), to: this._dipole });
    this._magneticFrame.add(this._dipole);
  }

  /** The same field as the solar wind leaves it: squashed towards the Sun, stretched away from it. */
  _buildSweptField() {
    this._swept = new THREE.Group();
    const lines = this._fieldLines([1.6, 2.3, 3.2], 8, this.earth.axis);
    for (const path of lines) {
      for (const point of path) point.x *= 1.1 + 0.5 * Math.tanh(point.x / (2 * RADIUS));
    }
    this._swept.add(new THREE.Mesh(assets.polyTubes(lines, 0.0012), assets.line(BLUE)));
    this.root.add(this._swept);
  }

  // ---- Compass and auroras

  _buildCompass() {
    this._compass = new THREE.Group();
    this._needle = new THREE.Group();
    const cone = new THREE.ConeGeometry(0.009, 0.048, 24);
    const north = new THREE.Mesh(cone, assets.glow([1, 0.27, 0.3]));
    north.position.set(0, 0.024, 0);
    const south = new THREE.Mesh(cone, assets.glow(1));
    south.position.set(0, -0.024, 0);
    south.quaternion.copy(quat(Math.PI, X_AXIS));
    this._needle.add(north, south);
    this._compass.add(this._needle);
    this._compass.add(new THREE.Mesh(new THREE.SphereGeometry(0.007, 16, 10), assets.glow(0.8)));
    this.earth.spinFrame.add(this._compass);
    // The stem and label sit in the globe's frame too, but outside the tilting needle.
    this._compassStem = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.06, 0.003), assets.glow(1));
    this.earth.spinFrame.add(this._compassStem);
    this._compassLabel = this.addLabel('Compass', { size: 0.024, to: this.earth.spinFrame });
  }

  _buildAuroras() {
    const colours = [
      [[0.3, 1, 0.5], 0.95],
      [[0.35, 1, 0.75], 0.6],
      [[0.75, 0.45, 1], 0.4],
    ];
    const mesh = assets.tube(1, 0.06, { segments: 72 });
    this._auroras = [];
    for (const sign of [1, -1]) {
      const group = new THREE.Group();
      for (const [colour, alpha] of colours) {
        const ring = new THREE.Mesh(mesh, assets.glow(colour, alpha));
        ring.renderOrder = 3;   // after the clouds and the blue haze, so the glow stays bright
        group.add(ring);
      }
      this._magneticFrame.add(group);
      this._auroras.push({ group, sign });
    }
  }
}
