// A big Earth spinning in steady sunlight, with a "You" pin so a child can watch one place
// travel from night into day and back again. A port of EarthRotationStage.swift.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { v3, quat, quatFromTo } from './util.js';
import { EARTH } from '../data/bodies.js';
import * as Astronomy from '../data/astronomy.js';

const UP = v3(0, 1, 0);

export class EarthRotationStage extends Stage {
  constructor() {
    super();
    const radius = 0.2;
    this.observer = { name: 'You', latitude: 28.6, longitude: 77.2 };
    this.isPlaying = true;
    this.hoursPerSecond = 1.6;
    this._hours = 4.5;
    this._sunPosition = v3(-0.82, 0, 0);

    this.defaultPose = { yaw: -0.38, pitch: 0.34, distance: 1.55 };
    this.distanceRange = [0.4, 3.5];

    this.addSun(0.1, { coronaScale: 3.0, at: this._sunPosition });

    // Lean the pole towards the viewer so sunlight arrives side-on: an equinox.
    this.earth = new BodyNode(EARTH, { radius });
    this.earth.tilt.quaternion.copy(quat(Astronomy.obliquityDegrees * Math.PI / 180, v3(1, 0, 0)));
    this.addBody(this.earth);
    this.earth.addAxisLine();
    this.addLabel('North Pole', { size: 0.026, at: v3(0, radius * 1.66, 0), to: this.earth.tilt });

    this._spinArrow = new THREE.Group();
    this._compass = [];
    this._dayNight = [];
    this._buildSpinArrow(radius);
    this._buildPin(radius);
    this._buildSunRays(radius);

    this._dayNight.push(this.addLabel('DAY', { size: 0.034, color: [1, 0.86, 0.5], at: v3(-radius * 1.25, -radius * 1.2, 0) }));
    this._dayNight.push(this.addLabel('NIGHT', { size: 0.034, color: [0.62, 0.7, 1], at: v3(radius * 1.25, -radius * 1.2, 0) }));

    this.showSpinArrow = true;
    this.showCompass = false;
    this.showDayNightLabels = false;
    this._applySpin();
  }

  /** Sun-clock time at the pin, 0..<24. */
  get hours() { return this._hours; }
  set hours(value) {
    this._hours = value;
    this._applySpin();
  }

  get showSpinArrow() { return this._spinArrow.visible; }
  set showSpinArrow(value) { this._spinArrow.visible = value; }

  get showCompass() { return this._showCompass; }
  set showCompass(value) {
    this._showCompass = value;
    this._compass.forEach(part => { part.visible = value; });
  }

  get showDayNightLabels() { return this._showDayNight; }
  set showDayNightLabels(value) {
    this._showDayNight = value;
    this._dayNight.forEach(part => { part.visible = value; });
  }

  /** Sun's declination as seen from Earth in this scene (zero: an equinox day). */
  get declination() {
    const toSun = this._sunPosition.clone().sub(this.earth.root.position).normalize();
    return Math.asin(Math.max(-1, Math.min(1, this.earth.axis.dot(toSun))));
  }

  update(dt) {
    this.earth.cloudAngle += dt * 0.012;
    if (!this.isPlaying) return;
    this.hours = (this._hours + dt * this.hoursPerSecond) % 24;
  }

  /** Turn the globe so the pin's sun-clock reads `hours`. */
  _applySpin() {
    const toSun = this._sunPosition.clone().normalize().applyQuaternion(this.earth.tilt.quaternion.clone().invert());
    const sunAngle = Math.atan2(-toSun.z, toSun.x);
    const pinAngle = this.observer.longitude * Math.PI / 180;
    const hourAngle = (this._hours - 12) / 24 * 2 * Math.PI;
    this.earth.spinAngle = sunAngle - pinAngle + hourAngle;
  }

  _buildSpinArrow(radius) {
    const material = assets.glow([0.45, 0.95, 0.85]);
    const arcRadius = radius * 0.5;
    const sweep = 1.55 * Math.PI;
    const arc = new THREE.Mesh(assets.tube(arcRadius, 0.0035, { arc: sweep, segments: 72 }), material);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 24), material);
    head.position.set(Math.cos(sweep) * arcRadius, 0, -Math.sin(sweep) * arcRadius);
    // Point the cone along the direction of travel (counter-clockwise from above).
    head.quaternion.copy(quatFromTo(UP, v3(-Math.sin(sweep), 0, -Math.cos(sweep))));
    this._spinArrow.add(arc, head);
    this._spinArrow.position.set(0, radius * 1.3, 0);
    this.earth.tilt.add(this._spinArrow);
  }

  _buildPin(radius) {
    const { latitude, longitude } = this.observer;
    const up = BodyNode.surfacePoint(latitude, longitude);
    const east = BodyNode.eastDirection(longitude);
    const frame = this.earth.spinFrame;

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.03, 0.003), assets.glow(1));
    stem.position.copy(up).multiplyScalar(radius + 0.015);
    stem.quaternion.copy(quatFromTo(UP, up));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.011, 20, 14), assets.glow([1, 0.32, 0.5]));
    head.position.copy(up).multiplyScalar(radius + 0.034);
    frame.add(stem, head);
    this.addLabel('You', { size: 0.028, at: up.clone().multiplyScalar(radius + 0.062), to: frame });

    const coneGeometry = new THREE.ConeGeometry(0.008, 0.022, 20);
    const barGeometry = new THREE.BoxGeometry(0.003, 0.05, 0.003);
    // Direction along the ground at `point`, heading the way of `direction`.
    const along = (direction, point) => direction.clone().addScaledVector(point, -direction.dot(point)).normalize();
    for (const [direction, text, colour] of [[east, 'East', [1, 0.75, 0.3]], [east.clone().negate(), 'West', [0.75, 0.6, 1]]]) {
      const material = assets.glow(colour);
      const tip = up.clone().addScaledVector(direction, 0.42).normalize();
      const arrow = new THREE.Mesh(coneGeometry, material);
      arrow.position.copy(tip).multiplyScalar(radius + 0.012);
      arrow.quaternion.copy(quatFromTo(UP, along(direction, tip)));
      const shaft = up.clone().addScaledVector(direction, 0.2).normalize();
      const bar = new THREE.Mesh(barGeometry, material);
      bar.position.copy(shaft).multiplyScalar(radius + 0.012);
      bar.quaternion.copy(quatFromTo(UP, along(direction, shaft)));
      frame.add(arrow, bar);
      const label = this.addLabel(text, {
        size: 0.026, color: colour, to: frame,
        at: up.clone().addScaledVector(direction, 0.62).normalize().multiplyScalar(radius + 0.03),
      });
      this._compass.push(arrow, bar, label);
    }
  }

  _buildSunRays(radius) {
    const start = -0.66, end = -radius * 1.5;
    const geometry = new THREE.BoxGeometry(end - start, 0.002, 0.002);
    const material = assets.glow([1, 0.85, 0.45], 0.35);
    for (const [y, z] of [[0.12, 0], [-0.12, 0], [0, 0.13], [0, -0.13], [0, 0]]) {
      const ray = new THREE.Mesh(geometry, material);
      ray.position.set((start + end) / 2, y, z);
      this.root.add(ray);
    }
  }
}
