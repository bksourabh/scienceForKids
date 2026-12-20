// The Higgs field, entangled pairs and a particle collider. A port of QuantumForceStages.swift.
// These are models built to show the ideas; nothing here is to scale.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { EARTH } from '../data/bodies.js';
import { ball, halfBall, box, cylinder, cone, placeRod, dot, beam, group, spark, setGlow, paint, ease, SUNWARD } from './quantumKit.js';
import { SeededGenerator, v3 } from './util.js';

const FIELD = [0.5, 0.56, 0.95], GOLD = [1, 0.8, 0.3], PROTON = [0.95, 0.32, 0.3], ELECTRON = [0.45, 0.78, 1], TOP = [1, 0.6, 0.25];
const FLASH = [1, 0.95, 0.8];

// ---------------------------------------------------------------- The Higgs field

/** How strongly each traveller feels the field, and how fast the same push sends it. */
export const TRAVELLERS = {
  photon: { name: 'Light', pull: 0, speed: 1.7 },
  electron: { name: 'Electron', pull: 0.3, speed: 0.8 },
  top: { name: 'Top quark', pull: 1, speed: 0.2 },
};
const PHOTON_WAYS = [v3(0.85, 0.3, 0.42), v3(-0.85, -0.12, -0.42)].map(v => v.normalize());
const LEPTON_WAYS = [v3(0.8, 0.4, 0.45), v3(-0.8, 0.3, -0.45), v3(0.5, 0.35, -0.75), v3(-0.5, 0.45, 0.75)].map(v => v.normalize());

/** A sheet of dots stands in for the Higgs field: particles drag through it, and a hard knock makes it ripple. */
export class HiggsStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.4, pitch: 0.5, distance: 2.7 };
    this.distanceRange = [0.5, 5];
    this._clock = 0;
    this._mode = 'field';
    this._traveller = 'electron';
    this._x = -1.05;
    this._event = 0;
    /** What the Higgs boson breaks into: 'photons' (two flashes of light) or 'leptons' (four light particles). */
    this.decay = 'photons';

    const material = assets.glow(FIELD);
    this._dots = [];
    for (let i = 0; i < 19; i++) for (let j = 0; j < 13; j++) {
      const mesh = dot(0.009, FIELD, material);
      this.root.add(mesh);
      this._dots.push({ mesh, home: v3((i - 9) * 0.1, 0, (j - 6) * 0.1) });
    }

    // Three travellers that cross the field.
    this._shapes = {
      photon: spark(this, 0.16, GOLD, { strength: 1, falloff: 2.6, core: 1 }),
      electron: group(ball(0.022, ELECTRON, 0.7), spark(this, 0.1, ELECTRON, { strength: 0.6, falloff: 2.4 })),
      top: ball(0.06, TOP, 0.6),
    };
    this._runner = group(...Object.values(this._shapes));
    this._runnerName = this.addLabel('', { size: 0.018, at: v3(0, 0.11, 0), to: this._runner });

    // Two protons, the crash, the Higgs boson and what is left of it.
    this._protons = [0, 1].map(() => group(ball(0.035, PROTON, 0.5), spark(this, 0.16, PROTON, { strength: 0.5, falloff: 2.2 })));
    this._flash = spark(this, 1, FLASH, { strength: 1, falloff: 2.2, core: 1.5 });
    this._boson = group(ball(0.06, GOLD, 0.7), spark(this, 0.34, GOLD, { strength: 0.8, falloff: 2 }));
    this.addLabel('Higgs boson', { size: 0.02, color: [1, 0.88, 0.55], at: v3(0, 0.14, 0), to: this._boson });
    this._photons = PHOTON_WAYS.map(() => spark(this, 0.17, GOLD, { strength: 1, falloff: 2.6, core: 1 }));
    this._leptons = LEPTON_WAYS.map(() => spark(this, 0.13, ELECTRON, { strength: 1, falloff: 2.6, core: 0.8 }));
    this.root.add(this._runner, ...this._protons, this._flash, this._boson, ...this._photons, ...this._leptons);
    this._apply();
  }

  /** 'field' (just the field), 'mass' (a traveller crossing it), 'make' (making a Higgs boson) or 'portrait'. */
  get mode() { return this._mode; }
  set mode(value) {
    this._mode = value;
    this._event = 0;
    this._apply();
  }

  /** A key of TRAVELLERS. */
  get traveller() { return this._traveller; }
  set traveller(value) {
    this._traveller = value;
    this._x = -1.05;
    this._apply();
  }

  /** Start the collision again from the beginning. */
  fire() { this._event = 0; }

  /** Where the collision has got to: 'approach', 'smash', 'higgs' or 'pieces'. */
  get phase() {
    const since = this._event - 1.5;
    return since < 0 ? 'approach' : since < 0.25 ? 'smash' : since < 3 ? 'higgs' : 'pieces';
  }

  _apply() {
    this._runner.visible = this._mode === 'mass';
    for (const [kind, shape] of Object.entries(this._shapes)) shape.visible = kind === this._traveller;
    this._runnerName.text = TRAVELLERS[this._traveller].name;
    const making = this._mode === 'make';
    for (const object of [...this._protons, this._flash, ...this._photons, ...this._leptons]) object.visible = making;
    this._boson.visible = this._mode === 'portrait';
    this._boson.position.set(0, 0.27, 0);
    this._boson.scale.setScalar(1);
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    let pull = 0, ring = 0, height = 0;

    if (this._mode === 'mass') {
      const kind = TRAVELLERS[this._traveller];
      this._x += kind.speed * dt;
      if (this._x > 1.05) this._x = -1.05;
      this._runner.position.set(this._x, 0.07, 0);
      pull = kind.pull;
    } else if (this._mode === 'make') {
      this._event += dt;
      if (this._event > 8) this._event = 0;
      const e = this._event, since = e - 1.5, after = since - 3;
      this._protons.forEach((proton, i) => {
        proton.visible = since < 0;
        const p = e / 1.5;
        proton.position.set((i ? 1 : -1) * 0.95 * (1 - p * p), 0.07, 0);
      });
      this._flash.visible = (since >= 0 && since < 0.7) || (after >= 0 && after < 0.4);
      if (after >= 0) {
        this._flash.position.set(0, 0.27, 0);
        this._flash.scale.setScalar(0.2 + after);
        setGlow(this._flash, 1 - after / 0.4);
      } else {
        this._flash.position.set(0, 0.07, 0);
        this._flash.scale.setScalar(0.3 + Math.max(since, 0) * 1.4);
        setGlow(this._flash, 1 - since / 0.7);
      }
      this._boson.visible = since >= 0.15 && after < 0;
      this._boson.position.set(0, 0.07 + 0.2 * ease((since - 0.15) / 1.2), 0);
      this._boson.scale.setScalar(Math.max(ease((since - 0.15) / 0.6), 0.01) * (1 + 0.06 * Math.sin(t * 9)));
      const pieces = (sprites, ways, shown) => sprites.forEach((sprite, i) => {
        sprite.visible = shown && after >= 0 && after < 2.4;
        sprite.position.set(0, 0.27, 0).addScaledVector(ways[i], Math.max(after, 0) * 0.75);
      });
      pieces(this._photons, PHOTON_WAYS, this.decay === 'photons');
      pieces(this._leptons, LEPTON_WAYS, this.decay === 'leptons');
      if (since >= 0) {
        ring = since * 0.5;
        height = 0.1 * Math.max(0, 1 - since / 3);
      }
    } else if (this._mode === 'portrait') {
      this._boson.scale.setScalar(1 + 0.06 * Math.sin(t * 5));
    }

    const portrait = this._mode === 'portrait';
    for (const { mesh, home } of this._dots) {
      let x = home.x, z = home.z;
      let y = 0.014 * Math.sin(t * 1.3 + home.x * 3.1) * Math.cos(t * 1.1 + home.z * 2.7);
      if (pull) {
        // The field crowds around a particle that feels it.
        const dx = this._x - home.x, dz = -home.z, weight = pull * Math.exp(-(dx * dx + dz * dz) / 0.05);
        x += dx * weight * 0.55;
        z += dz * weight * 0.55;
        y += 0.07 * weight;
      }
      const distance = Math.hypot(home.x, home.z);
      if (height) y += height * Math.exp(-((distance - ring) ** 2) / 0.012);
      if (portrait) y += 0.035 * Math.sin(distance * 12 - t * 3) * Math.exp(-distance * 1.6);
      mesh.position.set(x, y, z);
    }
  }
}

// ---------------------------------------------------------------- Entanglement

const UP = [1, 0.8, 0.3], DOWN = [0.4, 0.7, 1], LINK = [0.75, 0.55, 1];

/** A particle that is 'up', 'down' or, until it is measured, a spinning mix of both. */
function buildCoin(stage) {
  const mixed = group(halfBall(0.085, UP, true, 0.6), halfBall(0.085, DOWN, false, 0.6));
  const haze = spark(stage, 0.42, [0.85, 0.8, 1], { strength: 0.45, falloff: 1.8 });
  const upArrow = cone(0.035, 0.08, UP, 0.5), downArrow = cone(0.035, 0.08, DOWN, 0.5);
  upArrow.position.y = 0.16;
  downArrow.position.y = -0.16;
  downArrow.rotation.x = Math.PI;
  const up = group(ball(0.085, UP, 0.6), upArrow), down = group(ball(0.085, DOWN, 0.6), downArrow);
  const flash = spark(stage, 0.7, FLASH, { strength: 1, falloff: 2.2, core: 1.2 });
  const holder = group(mixed, haze, up, down, flash);
  const label = stage.addLabel('?', { size: 0.022, at: v3(0, 0.27, 0), to: holder });
  const coin = {
    group: holder, mixed, flash, result: null,
    show(result) {
      coin.result = result;
      mixed.visible = haze.visible = result === null;
      up.visible = result === 'up';
      down.visible = result === 'down';
      label.text = result === null ? '?' : result === 'up' ? 'Up' : 'Down';
    },
  };
  coin.show(null);
  flash.visible = false;
  return coin;
}

/** One particle in two states at once, a linked pair, and a satellite sharing a pair between two cities. */
export class EntanglementStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0, pitch: 0.12, distance: 2.5 };
    this.distanceRange = [0.5, 5];
    this._clock = 0;
    this._scene = 'single';
    this._flight = 0;
    this._hold = 0;
    /** How far each of the pair travels from the source. */
    this.separation = 0.42;
    /** Send pair after pair without waiting for a measurement. */
    this.autoEmit = false;
    /** How the measurements have come out so far. */
    this.counts = { up: 0, down: 0, pairs: 0 };
    /** The last results: [left, right] for a pair, [result] for one particle. */
    this.last = null;

    this._single = buildCoin(this);

    this._left = buildCoin(this);
    this._right = buildCoin(this);
    const source = group(box(0.1, 0.1, 0.1, [0.5, 0.4, 0.8], 0.6), spark(this, 0.4, LINK, { strength: 0.5, falloff: 2 }));
    this.addLabel('Source', { size: 0.016, color: [0.85, 0.75, 1], at: v3(0, -0.12, 0), to: source });
    this._link = beam(LINK, 0.75);
    this._pair = group(source, this._left.group, this._right.group, this._link);

    // A satellite sends one particle of each pair to two stations far apart.
    this._space = new THREE.Group();
    this._space.position.y = 0.12;
    this.earth = new BodyNode(EARTH, { radius: 0.55 });
    this.addBody(this.earth, this._space);
    this.earth.root.position.set(0, -0.68, 0);
    this.earth.root.rotation.x = 0.5;
    this.earth.spinAngle = 2.97;
    const craft = group(box(0.07, 0.05, 0.05, [0.85, 0.85, 0.9], 0.6));
    for (const side of [-1, 1]) {
      const panel = box(0.1, 0.004, 0.05, [0.2, 0.3, 0.7], 0.5);
      panel.position.x = side * 0.09;
      craft.add(panel);
    }
    craft.position.set(0, 0.42, 0);
    this.addLabel('Micius', { size: 0.017, at: v3(0, 0.07, 0), to: craft });
    this._space.add(craft);
    this._beams = [-1, 1].map(side => {
      const ground = v3(side * 0.52, 0.8, 0.3).normalize().multiplyScalar(0.555).add(this.earth.root.position);
      const station = dot(0.014, [1, 0.9, 0.5]);
      station.position.copy(ground);
      const ray = placeRod(beam(LINK, 0.6), craft.position, ground, 0.003);
      const pulse = spark(this, 0.09, LINK, { strength: 1, falloff: 2.6, core: 0.8 });
      this._space.add(station, ray, pulse);
      return { ground, pulse };
    });
    this.addLabel('Stations more than\n1,200 km apart', { size: 0.016, color: [1, 0.92, 0.65], at: v3(0, -0.3, 0.52), to: this._space });

    this.root.add(this._single.group, this._pair, this._space);
    this._apply();
  }

  /** 'single', 'pair' or 'satellite'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._reset();
    this._apply();
  }

  /** Whether a measurement is on show (the particles go back to their mix a moment later). */
  get isMeasured() { return this._hold > 0; }

  /** Look at the particle, or at both of the pair. Does nothing while the last result is still on show. */
  measure() {
    if (this._hold > 0 || this._scene === 'satellite') return;
    const result = Math.random() < 0.5 ? 'up' : 'down';
    if (this._scene === 'single') {
      this._single.show(result);
      this.counts[result] += 1;
      this.last = [result];
    } else {
      if (this._flight < 1.2) return;
      const other = result === 'up' ? 'down' : 'up';
      this._left.show(result);
      this._right.show(other);
      this.counts.pairs += 1;
      this.last = [result, other];
    }
    this._hold = 2.6;
  }

  _reset() {
    this._hold = 0;
    this._flight = 0;
    this.last = null;
    for (const coin of [this._single, this._left, this._right]) coin.show(null);
  }

  _apply() {
    this._single.group.visible = this._scene === 'single';
    this._pair.visible = this._scene === 'pair';
    this._space.visible = this._scene === 'satellite';
  }

  frame(camera) {
    super.frame(camera);
    this.earth.setSunDirection(SUNWARD);
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    if (this._hold > 0) {
      this._hold -= dt;
      if (this._hold <= 0) this._reset();
    }
    const glint = this._hold > 2.1 ? (this._hold - 2.1) / 0.5 : 0;
    for (const coin of [this._single, this._left, this._right]) {
      coin.mixed.rotation.x = t * 9;
      coin.mixed.rotation.z = t * 5;
      coin.flash.visible = glint > 0;
      setGlow(coin.flash, glint);
    }
    if (this._scene === 'pair') {
      if (this._hold <= 0) this._flight += dt;
      if (this.autoEmit && this._flight > 4.2) this._flight = 0;
      const out = ease(this._flight / 1.6), reach = 0.07 + out * this.separation;
      const size = this.autoEmit ? Math.min(1, this._flight * 3, (4.2 - this._flight) * 3) : Math.min(1, this._flight * 3);
      this._left.group.position.x = -reach;
      this._right.group.position.x = reach;
      this._left.group.scale.setScalar(Math.max(size, 0.01));
      this._right.group.scale.setScalar(Math.max(size, 0.01));
      // The pair shares one state until someone looks.
      this._link.visible = this._hold <= 0 && out > 0.3 && size >= 1;
      placeRod(this._link, this._left.group.position, this._right.group.position, 0.004 + 0.002 * Math.sin(t * 8));
    } else if (this._scene === 'satellite') {
      for (const { ground, pulse } of this._beams) {
        pulse.position.set(0, 0.42, 0).lerp(ground, (t * 0.6) % 1);
      }
    }
  }
}

// ---------------------------------------------------------------- A particle collider

const RING = 0.72, OUTER = 0.62;
// Where the four big detectors sit around the real ring, and a colour for each.
export const DETECTORS = [
  { name: 'ATLAS', angle: 0, colour: [0.4, 0.7, 1] },
  { name: 'ALICE', angle: 45, colour: [1, 0.45, 0.5] },
  { name: 'CMS', angle: 180, colour: [1, 0.75, 0.3] },
  { name: 'LHCb', angle: 315, colour: [0.5, 0.9, 0.6] },
];
// The layers of a detector, from the inside out.
const LAYERS = [
  { name: 'Tracker', radius: 0.26, colour: [0.45, 0.78, 1] },
  { name: 'Calorimeter', radius: 0.4, colour: [1, 0.8, 0.35] },
  { name: 'Muon chambers', radius: OUTER, colour: [0.55, 0.95, 0.6] },
];
// Kinds of track: colour, how far it gets (as a share of the detector) and how much the magnet bends it.
const TRACKS = [
  { colour: [0.45, 0.78, 1], reach: 0.63, bend: 1.5 },     // an electron stops in the calorimeter
  { colour: [1, 0.85, 0.4], reach: 0.63, bend: 0 },        // light flies straight
  { colour: [1, 0.5, 0.55], reach: 0.66, bend: -0.9 },     // heavier particles stop there too
  { colour: [0.55, 0.95, 0.6], reach: 1, bend: 0.5 },      // a muon goes right through
];

/** The 27 km ring seen from above, and one collision seen close up, with or without a detector around it. */
export class AcceleratorStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.5, pitch: 0.6, distance: 3.2 };
    this.distanceRange = [0.5, 5];
    this._clock = 0;
    this._scene = 'ring';
    this._angle = 0;
    this._beat = 0;
    this._showDetector = false;
    /** 0...1: how hard the protons have been pushed. */
    this.power = 0.3;
    /** How many collisions have been shown. */
    this.collisions = 0;

    // The ring.
    this._ring = new THREE.Group();
    const floor = assets.glowDisc(2.8, [0.25, 0.32, 0.65], { strength: 0.3, falloff: 1.5 });
    floor.position.y = -0.04;
    this._ring.add(floor, new THREE.Mesh(assets.tube(RING, 0.014), paint([0.42, 0.5, 0.66], 0.6)));
    for (const { name, angle, colour } of DETECTORS) {
      const a = angle * Math.PI / 180;
      const hall = cylinder(0.05, 0.12, colour, 0.5);
      hall.position.copy(Stage.orbitPosition(RING, a));
      hall.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(-Math.sin(a), 0, -Math.cos(a)));
      this._ring.add(hall);
      this.addLabel(name, { size: 0.018, color: colour.map(c => 0.5 + c * 0.5), at: Stage.orbitPosition(RING, a).setY(0.1), to: this._ring });
    }
    this._bunches = [[0.5, 0.8, 1], [1, 0.55, 0.45]].map((colour, way) =>
      [0, 1, 2, 3].map(i => {
        const sprite = spark(this, 0.13 - i * 0.025, colour, { strength: 1 - i * 0.2, falloff: 2.6, core: i ? 0 : 0.8 });
        this._ring.add(sprite);
        return { sprite, way: way ? -1 : 1, lag: i * 0.045 };
      })).flat();

    // One collision, close up.
    this._crash = new THREE.Group();
    this._crash.add(placeRod(beam([0.6, 0.65, 0.8], 0.45), v3(-1.3, 0, 0), v3(1.3, 0, 0), 0.004));
    this._protons = [0, 1].map(() => group(ball(0.03, PROTON, 0.5), spark(this, 0.15, PROTON, { strength: 0.5, falloff: 2.2 })));
    this._flash = spark(this, 1, FLASH, { strength: 1, falloff: 2.2, core: 1.5 });
    this._crash.add(...this._protons, this._flash);
    const generator = new SeededGenerator(23);
    const materials = TRACKS.map(track => assets.glow(track.colour));
    this._hits = [];
    for (let i = 0; i < 14; i++) {
      const kind = i % 4, { colour, reach, bend } = TRACKS[kind];
      const start = i * 2 * Math.PI / 14 + (generator.next() - 0.5) * 0.3, lean = (generator.next() - 0.5) * 0.9;
      const at = s => v3(lean * s * OUTER, s * OUTER * Math.cos(start + bend * s), s * OUTER * Math.sin(start + bend * s));
      for (let k = 0; k < 12; k++) {
        const s = (k + 1) / 12 * reach;
        const mesh = dot(0.0075, colour, materials[kind]);
        mesh.position.copy(at(s));
        this._crash.add(mesh);
        this._hits.push({ object: mesh, when: s });
      }
      if (reach < 1) {
        // Where a particle stops, it leaves its energy behind as a splash.
        const splash = spark(this, 0.11, colour, { strength: 0.9, falloff: 2.4, core: 0.5 });
        splash.position.copy(at(reach));
        this._crash.add(splash);
        this._hits.push({ object: splash, when: reach });
      }
    }
    this._layers = new THREE.Group();
    for (const { name, radius, colour } of LAYERS) {
      const hoop = new THREE.Mesh(assets.tube(radius, 0.006), assets.glow(colour, 0.85));
      hoop.rotation.z = Math.PI / 2;
      this._layers.add(hoop);
      this.addLabel(name, { size: 0.016, color: colour, at: v3(0, radius + 0.04, 0), to: this._layers });
    }
    this._crash.add(this._layers);

    this.root.add(this._ring, this._crash);
    this._apply();
  }

  /** 'ring' or 'collision'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._beat = 0;
    this._apply();
  }

  /** Draw the layers of a detector around the collision. */
  get showDetector() { return this._showDetector; }
  set showDetector(value) {
    this._showDetector = value;
    this._apply();
  }

  /** Send in the next two protons now. */
  collide() { this._beat = 0; }

  _apply() {
    this._ring.visible = this._scene === 'ring';
    this._crash.visible = this._scene === 'collision';
    this._layers.visible = this._showDetector;
  }

  update(dt) {
    this._clock += dt;
    if (this._scene === 'ring') {
      this._angle += dt * (0.5 + 5.5 * this.power);
      for (const { sprite, way, lag } of this._bunches) {
        sprite.position.copy(Stage.orbitPosition(RING, way * (this._angle - lag * (1 + 3 * this.power)))).setY(0.012 * way);
      }
      return;
    }
    const before = this._beat;
    this._beat += dt;
    if (this._beat > 4.4) this._beat = 0;
    const since = this._beat - 0.9;
    if (before < 0.9 && since >= 0) this.collisions += 1;
    this._protons.forEach((proton, i) => {
      proton.visible = since < 0;
      proton.position.x = (i ? 1 : -1) * 1.1 * (1 - this._beat / 0.9);
    });
    this._flash.visible = since >= 0 && since < 0.5;
    this._flash.scale.setScalar(0.25 + Math.max(since, 0) * 1.3);
    setGlow(this._flash, 1 - since / 0.5);
    const progress = since / 0.9;
    for (const { object, when } of this._hits) object.visible = since >= 0 && since < 2.9 && when <= progress;
  }
}
