// Galaxy scenes: one galaxy at a time, the Milky Way, and the Local Group.
// A port of GalaxyStages.swift.
import * as THREE from 'three';
import { Stage } from './stage.js';
import * as assets from './assets.js';
import { SeededGenerator, v3, quat } from './util.js';
import { GalaxyNode, GALAXY_KINDS, screenGlow } from './galaxyNode.js';

const MINI_TINTS = [[0.78, 0.86, 1], [1, 0.93, 0.78], [1, 0.8, 0.6], [0.9, 0.9, 1]];

/** One galaxy at a time, in each of the main shapes, with an optional sky full of distant ones. */
export class GalaxyStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.4, pitch: 0.62, distance: 2.0 };
    this.distanceRange = [0.5, 3.2];

    this._kind = 'spiral';
    this._galaxies = GALAXY_KINDS.map((kind, index) => {
      const galaxy = new GalaxyNode(kind, kind === 'irregular' ? 0.5 : 0.6, { seed: 11 + index });
      this.root.add(galaxy.root);
      this.billboards.push(...galaxy.billboards);
      return galaxy;
    });

    // 800 far-off galaxies, one instanced mesh per tint (same numbers as SceneAssets.miniGalaxy).
    this._field = new THREE.Group();
    const generator = new SeededGenerator(5);
    const byTint = MINI_TINTS.map(() => []);
    const axis = v3(), position = v3(), scale = v3(), turn = new THREE.Quaternion();
    for (let i = 0; i < 800; i++) {
      const z = generator.next() * 2 - 1;
      const angle = generator.next() * 2 * Math.PI;
      const distance = 4.6 + 4.4 * generator.next();
      const flat = Math.sqrt(1 - z * z);
      const size = 0.02 + 0.035 * generator.next();
      const tint = Math.floor(generator.next() * 3.99);
      axis.set(generator.next() - 0.5, generator.next() - 0.5 + 0.01, generator.next() - 0.5).normalize();
      turn.setFromAxisAngle(axis, generator.next() * 2 * Math.PI);
      position.set(flat * Math.cos(angle), z, flat * Math.sin(angle)).multiplyScalar(distance);
      scale.set(size, size * 0.3, size);
      byTint[tint].push(new THREE.Matrix4().compose(position, turn, scale));
    }
    byTint.forEach((matrices, tint) => {
      if (!matrices.length) return;
      const mesh = new THREE.InstancedMesh(assets.ballGeometry(), assets.glow(MINI_TINTS[tint]), matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      this._field.add(mesh);
    });
    this.root.add(this._field);
    this._field.visible = false;
    this._applyKind();
  }

  /** 'spiral' | 'barred' | 'elliptical' | 'irregular' */
  get kind() { return this._kind; }
  set kind(value) {
    this._kind = value;
    this._applyKind();
  }

  get showField() { return this._field.visible; }
  set showField(value) { this._field.visible = value; }

  update(dt) {
    for (const galaxy of this._galaxies) {
      if (galaxy.root.visible) galaxy.spin.rotateY(dt * 0.05);
    }
  }

  _applyKind() {
    for (const galaxy of this._galaxies) galaxy.root.visible = galaxy.kind === this._kind;
  }
}

/** Our own galaxy, with the Sun's place in it marked. */
export class MilkyWayStage extends Stage {
  constructor() {
    super();
    this.galaxy = new GalaxyNode('barred', 0.65, { stars: 7000, seed: 3 });
    this.defaultPose = { yaw: 0.4, pitch: 0.7, distance: 2.1 };
    this.distanceRange = [0.3, 4.5];

    this.root.add(this.galaxy.root);
    this.billboards.push(...this.galaxy.billboards);

    // The Sun is about 26,000 light-years out, in a galaxy roughly 100,000 across.
    const distance = this.galaxy.radius * 0.52;
    const gold = [1, 0.85, 0.35];
    this._sunMarker = new THREE.Group();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 20, 12), assets.glow(gold));
    const halo = assets.glowSprite(0.09, gold, screenGlow({ strength: 0.9, falloff: 2.2, core: 0.5 }));
    this.billboards.push(halo);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.07, 0.002), assets.glow(1));
    stem.position.set(0, 0.045, 0);
    this._sunMarker.add(dot, halo, stem);
    this._sunMarker.position.set(distance * Math.cos(2.2), 0, -distance * Math.sin(2.2));
    this.addLabel('You are here', { size: 0.03, color: gold, at: v3(0, 0.105, 0), to: this._sunMarker });
    this.galaxy.spin.add(this._sunMarker);

    this._orbit = new THREE.Group();
    this._orbit.add(new THREE.Mesh(assets.tube(distance, 0.0012), assets.glow(gold)));
    this.galaxy.spin.add(this._orbit);

    this._centre = new THREE.Group();
    const stemCentre = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.1, 0.002), assets.glow(1));
    stemCentre.position.set(0, 0.06, 0);
    this._centre.add(stemCentre);
    this.addLabel('Sagittarius A*', { size: 0.03, color: [0.8, 0.72, 1], at: v3(0, 0.135, 0), to: this._centre });
    this.root.add(this._centre);

    this._sunMarker.visible = false;
    this._orbit.visible = false;
    this._centre.visible = false;
  }

  get showSun() { return this._sunMarker.visible; }
  set showSun(value) { this._sunMarker.visible = value; }

  get showOrbit() { return this._orbit.visible; }
  set showOrbit(value) { this._orbit.visible = value; }

  get showCentre() { return this._centre.visible; }
  set showCentre(value) { this._centre.visible = value; }

  update(dt) {
    // The real Milky Way turns clockwise when seen from above its north side.
    this.galaxy.spin.rotateY(-dt * 0.06);
  }
}

/** The Milky Way and its neighbours, with a fast-forward towards a possible merger with Andromeda. */
export class LocalGroupStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.15, pitch: 0.5, distance: 2.6 };
    this.distanceRange = [0.4, 4.5];

    this._approach = 0;
    this._showSmallNeighbours = true;

    this._milkyWay = new GalaxyNode('barred', 0.2, { stars: 2600, seed: 3 });
    this._andromeda = new GalaxyNode('spiral', 0.29, { stars: 3600, seed: 8 });
    this._triangulum = new GalaxyNode('spiral', 0.1, { stars: 1100, seed: 21 });
    this._largeCloud = new GalaxyNode('irregular', 0.055, { stars: 420, seed: 31 });
    this._smallCloud = new GalaxyNode('irregular', 0.036, { stars: 260, seed: 37 });
    this._merged = new GalaxyNode('elliptical', 0.36, { stars: 5200, seed: 44 });

    this._home = v3(-0.3, -0.04, 0.12);
    this._andromedaStart = v3(0.3, 0.2, -0.25);
    this._triangulumStart = v3(0.36, -0.2, 0.25);
    this._swing = v3(0, 0.1, 0.22);

    const home = this._home;
    this._milkyWay.root.position.copy(home);
    this._milkyWay.root.quaternion.copy(quat(0.35, v3(1, 0, 0)));
    this._andromeda.root.quaternion.copy(quat(-0.75, v3(1, 0, 0.5)));
    this._triangulum.root.quaternion.copy(quat(0.5, v3(0, 0, 1)));
    this._largeCloud.root.position.copy(home).add(v3(0.14, -0.13, 0.16));
    this._smallCloud.root.position.copy(home).add(v3(0.04, -0.17, 0.24));
    this._merged.root.position.copy(home).lerp(this._andromedaStart, 0.12);

    for (const galaxy of [this._milkyWay, this._andromeda, this._triangulum, this._largeCloud, this._smallCloud, this._merged]) {
      this.root.add(galaxy.root);
      this.billboards.push(...galaxy.billboards);
    }

    const cream = [1, 0.93, 0.8];
    this.addLabel('Milky Way', { size: 0.03, color: cream, at: v3(0, 0.15, 0), to: this._milkyWay.root });
    this.addLabel('Andromeda', { size: 0.03, color: cream, at: v3(0, 0.24, 0), to: this._andromeda.root });
    this.addLabel('Triangulum', { size: 0.024, at: v3(0, 0.1, 0), to: this._triangulum.root });
    // Swift: (0.02, -0.065, 0) and (0, -0.05, 0). Web labels are larger, so these two are spread
    // apart sideways to keep the first one off the Small Cloud.
    this.addLabel('Large Magellanic Cloud', { size: 0.02, at: v3(0.15, -0.06, 0), to: this._largeCloud.root });
    this.addLabel('Small Magellanic Cloud', { size: 0.02, at: v3(-0.03, -0.055, 0), to: this._smallCloud.root });
    this._mergedLabel = this.addLabel('One giant galaxy', { size: 0.03, color: cream, at: v3(0, 0.3, 0), to: this._merged.root });

    this._spins = [[this._milkyWay, -0.07], [this._andromeda, 0.05], [this._triangulum, 0.08], [this._merged, 0.02]];
    this._applyApproach();
  }

  /** 0 = today, 1 = the two big galaxies have merged. */
  get approach() { return this._approach; }
  set approach(value) {
    this._approach = value;
    this._applyApproach();
  }

  get showSmallNeighbours() { return this._showSmallNeighbours; }
  set showSmallNeighbours(value) {
    this._showSmallNeighbours = value;
    this._applyApproach();
  }

  update(dt) {
    for (const [galaxy, speed] of this._spins) galaxy.spin.rotateY(dt * speed);
  }

  _applyApproach() {
    const approach = this._approach;
    const isMerged = approach > 0.9;
    // Swing in on a curve rather than a straight line.
    const t = Math.min(approach / 0.9, 1);
    const eased = t * t * (3 - 2 * t);
    this._andromeda.root.position.copy(this._andromedaStart).lerp(this._home, eased * 0.82)
      .addScaledVector(this._swing, Math.sin(t * Math.PI));
    this._triangulum.root.position.copy(this._triangulumStart).lerp(this._home, eased * 0.35);

    this._milkyWay.root.visible = !isMerged;
    this._andromeda.root.visible = !isMerged;
    this._merged.root.visible = isMerged;
    this._mergedLabel.visible = isMerged;
    this._largeCloud.root.visible = this._showSmallNeighbours && !isMerged;
    this._smallCloud.root.visible = this._showSmallNeighbours && !isMerged;
    this._triangulum.root.visible = this._showSmallNeighbours;
  }
}
