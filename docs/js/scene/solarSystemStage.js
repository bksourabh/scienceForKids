// The Sun, the eight planets and the Moon. Sizes and distances are stylised so everything is
// visible at once; orbital periods keep their real ratios. A port of SolarSystemStage.swift.
import { Stage, BodyNode } from './stage.js';
import { v3 } from './util.js';
import { PLANETS, MOON, SUN } from '../data/bodies.js';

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
    this._place();
  }

  get showLabels() { return this._showLabels; }
  set showLabels(value) {
    this._showLabels = value;
    this._nameLabels.forEach(label => { label.visible = value; });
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

  update(dt) {
    if (this.isPaused) return;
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
    // The Moon is slowed relative to the planets so it does not blur into a ring.
    const angle = (2 * Math.PI * this._years / (MOON.periodYears * 3)) % (2 * Math.PI);
    this.moon.root.position.copy(Stage.orbitPosition(MOON.orbitRadius, angle));
    this.moon.spinAngle = angle + Math.PI;   // same face always towards Earth
  }
}
