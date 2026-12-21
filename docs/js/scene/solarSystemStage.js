// The Sun, the eight planets, the Moon, the asteroid belt and three spacecraft. Sizes and distances are stylised so everything is
// visible at once; orbital periods keep their real ratios. A port of SolarSystemStage.swift.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { v3, lerp, Y_AXIS } from './util.js';
import { PLANETS, MOON, SUN, BODIES } from '../data/bodies.js';
import { AsteroidBelt, spaceStation, webbTelescope, voyagerProbe } from './spaceObjects.js';

/** Distance from the Sun to the middle of the asteroid belt. */
const BELT_MIDDLE = 0.37;
const _eye = new THREE.Vector3();

/** Close to Earth these names would sit on top of each other, so they wait until you visit. */
const NEAR_EARTH = ['earth', 'iss', 'webb'];
/** Visiting a spacecraft slows the planets down. For the station it is enough that one Earth day lasts 16 laps. */
const SLOWED = { iss: 1 / 96, webb: 1 / 4 };
/** Seconds per lap of the Space Station: seen from afar, and while visiting it. */
const LAP = [4, 30];

export class SolarSystemStage extends Stage {
  constructor() {
    super();
    /** Earth years that pass per second. */
    this.yearsPerSecond = 1 / 24;
    this.isPaused = false;
    this.defaultPose = { yaw: 0.55, pitch: 0.5, distance: 2.3 };
    this.distanceRange = [0.07, 6];

    this._years = 0;
    this._orbitLines = [];
    this._nameLabels = [];
    this._planets = [];
    this._showLabels = true;
    this._showOrbits = true;
    this._closeUp = false;
    this._selectedID = null;
    this._rate = 1;
    this._lapRate = 1 / LAP[0];

    this.addSun(SUN.radius);

    const phases = [0.9, 2.6, 4.1, 5.5, 0.2, 1.7, 3.3, 4.9];
    PLANETS.forEach((body, index) => {
      const node = this.addBody(new BodyNode(body));
      this._planets.push({ node, phase: phases[index] });
      this._orbitLines.push(this.addOrbitLine(body.orbitRadius, { brightness: 0.36 }));
      const offset = body.id === 'saturn' ? node.radius * 1.5 : node.radius;
      this._nameLabels.push(this.addLabel(body.name, { size: 0.018, at: v3(0, offset + 0.02, 0), to: node.root }));

      if (body.id === 'earth') {
        this.earth = node;
        this.moon = this.addBody(new BodyNode(MOON), node.root);
      }
    });
    this._nameLabels.push(this.addLabel('Sun', { size: 0.02, color: [1, 0.9, 0.6], at: v3(0, SUN.radius + 0.035, 0) }));
    this._addObjects();
    this._applyLabels();
    this._place();
  }

  _addObjects() {
    this.belt = new AsteroidBelt();
    this.root.add(this.belt.root);

    // The station's orbit leans 51.6° from the equator. Leaning it the opposite way to Earth's own
    // 23.4° tilt leaves it 28.2° from level.
    this._stationOrbit = new THREE.Group();
    this._stationOrbit.quaternion.setFromAxisAngle(v3(0, 0, 1), 28.2 * Math.PI / 180);
    this._stationArm = new THREE.Group();
    this._stationAngle = 0;
    this.station = spaceStation(this.earth);
    this.station.root.position.set(this.earth.radius * 1.3, 0, 0);
    this.earth.root.add(this._stationOrbit.add(this._stationArm.add(this.station.root)));

    this.webb = webbTelescope();
    this.root.add(this.webb.root);

    // Voyager 1 left to the north, about 35° above the plane of the planets.
    const north = 35 * Math.PI / 180, around = 2.95;
    const heading = v3(Math.cos(north) * Math.cos(around), Math.sin(north), -Math.cos(north) * Math.sin(around));
    this.voyager = voyagerProbe(heading.clone().multiplyScalar(0.88));
    this.root.add(this.voyager.root);
    // Too small to see from here, so a point of light marks it until you visit.
    this._voyagerLight = assets.glowSprite(0.045, [0.75, 0.85, 1], { strength: 0.95, falloff: 3, core: 1 });
    this.voyager.root.add(this._voyagerLight);
    this.billboards.push(this._voyagerLight);

    this.objects = [this.belt.vesta, this.station, this.webb, this.voyager];
    this._objectLabels = {};
    const above = { asteroidBelt: 0.02, iss: 0.0075, webb: 0.0085, voyager: 0.0155 };
    for (const object of this.objects) {
      this._objectLabels[object.id] = this.addLabel(BODIES[object.id].shortName, { size: 0.018, at: v3(0, above[object.id], 0), to: object.root });
    }
    this._vestaLabel = this.addLabel('Vesta', { size: 0.018, at: v3(0, 0.009, 0), to: this.belt.vesta.root });
  }

  focus(id) {
    return this.objects.find(object => object.id === id)?.focus || super.focus(id);
  }

  pickTargets() {
    return this.objects.map(({ id, root, pickRadius }) => ({ id, object: root, radius: pickRadius }));
  }

  /** The body being visited (or null): decides which names show, how close you can zoom and how fast time runs. */
  get selectedID() { return this._selectedID; }
  set selectedID(id) {
    this._selectedID = id;
    const object = this.objects.find(o => o.id === id);
    this._voyagerLight.visible = id !== 'voyager';
    this.distanceRange = [object ? object.focus.distance * 0.55 : 0.07, 6];
    this._applyLabels();
  }

  _applyLabels() {
    const id = this._selectedID;
    this._nameLabels.forEach(label => { label.visible = this._showLabels; });
    for (const [key, label] of Object.entries(this._objectLabels)) {
      label.visible = this._showLabels && (NEAR_EARTH.includes(key) ? NEAR_EARTH.includes(id) : key !== 'asteroidBelt' || id !== key);
    }
    this._objectLabels.voyager.position.y = id === 'voyager' ? 0.0155 : 0.04;   // clear of its light
    this._vestaLabel.visible = this._showLabels && id === 'asteroidBelt';
  }

  get showLabels() { return this._showLabels; }
  set showLabels(value) {
    this._showLabels = value;
    this._applyLabels();
  }

  get showOrbits() { return this._showOrbits; }
  set showOrbits(value) {
    this._showOrbits = value;
    this._applyOrbitVisibility();
  }

  /** Orbit paths get in the way of a close-up, so they hide while a body is in focus. */
  get isCloseUp() { return this._closeUp; }
  set isCloseUp(value) {
    this._closeUp = value;
    this._applyOrbitVisibility();
  }

  _applyOrbitVisibility() {
    this._orbitLines.forEach(line => { line.visible = this._showOrbits && !this._closeUp; });
  }

  frame(camera) {
    super.frame(camera);
    // A close-up can put the camera inside the asteroid belt or right beside another planet, which would then
    // loom in front of the one being visited. Whatever gets in the way like that steps aside.
    const eye = this.root.worldToLocal(camera.getWorldPosition(_eye));
    const visited = this._planets.find(p => p.node.body.id === this._selectedID)?.node;
    const reach = visited ? eye.distanceTo(visited.root.position) : 0;
    for (const { node } of this._planets) {
      const distance = eye.distanceTo(node.root.position);
      node.root.visible = !(visited && node !== visited && distance < reach
        && node.radius / distance > 0.25 * visited.radius / reach);
    }
    const toRing = Math.hypot(Math.hypot(eye.x, eye.z) - BELT_MIDDLE, eye.y);
    this.belt.root.visible = this._selectedID == null || this._selectedID === 'asteroidBelt' || toRing > Math.max(reach, 0.12);
  }

  update(dt) {
    if (this.isPaused) return;
    const k = 1 - Math.exp(-dt * 4);
    this._rate = lerp(this._rate, SLOWED[this._selectedID] ?? 1, k);
    this._lapRate = lerp(this._lapRate, 1 / LAP[this._selectedID === 'iss' ? 1 : 0], k);
    this._stationAngle = (this._stationAngle + dt * 2 * Math.PI * this._lapRate) % (2 * Math.PI);
    this.belt.update(this._years, dt);
    dt *= this._rate;
    this._years += dt * this.yearsPerSecond;
    // Spin is shown at a calm, fixed pace so surfaces stay readable at any orbit speed.
    for (const { node } of this._planets) {
      if (node.body.spinSeconds !== 0) node.spinAngle += dt * 2 * Math.PI / node.body.spinSeconds;
    }
    this.earth.cloudAngle += dt * 0.05;
    this.sun.globe.rotation.y += dt * 0.05;
    this._place();
  }

  _place() {
    for (const { node, phase } of this._planets) {
      const angle = (phase + 2 * Math.PI * this._years / node.body.periodYears) % (2 * Math.PI);
      node.root.position.copy(Stage.orbitPosition(node.body.orbitRadius, angle));
    }
    this._stationArm.rotation.y = this._stationAngle;

    // Webb goes round the Sun in step with Earth, on the far side of it, making a slow loop of its own.
    const earth = this.earth.root.position, loop = 4 * Math.PI * this._years;
    this.webb.root.quaternion.setFromAxisAngle(Y_AXIS, Math.atan2(-earth.z, earth.x));
    this.webb.root.position.set(0.056, Math.sin(loop) * 0.01, Math.cos(loop) * 0.012).applyQuaternion(this.webb.root.quaternion).add(earth);

    // The Moon is slowed relative to the planets so it does not blur into a ring.
    const angle = (2 * Math.PI * this._years / (MOON.periodYears * 3)) % (2 * Math.PI);
    this.moon.root.position.copy(Stage.orbitPosition(MOON.orbitRadius, angle));
    this.moon.spinAngle = angle + Math.PI;   // same face always towards Earth
  }
}
