// Dark matter, time dilation and the road from quarks to galaxies. A port of QuantumCosmosStages.swift.
// These are models built to show the ideas; nothing here is to scale.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { EARTH } from '../data/bodies.js';
import { GalaxyNode } from './galaxyNode.js';
import { ball, box, cylinder, cone, placeRod, dot, beam, group, spark, setGlow, paint, ease, approach, SUNWARD } from './quantumKit.js';
import { buildAtom, buildMolecule, buildNucleon, ELEMENTS, MOLECULES } from './quantumMatterStages.js';
import { SeededGenerator, v3, quat, clamp } from './util.js';

const GOLD = [1, 0.8, 0.3], VIOLET = [0.62, 0.45, 1], ELECTRON = [0.45, 0.78, 1];

// ---------------------------------------------------------------- Dark matter

const LANES = [0.16, 0.36, 0.56];
const SPEED = 0.16;

/** A galaxy that spins too fast, the halo that explains it, light bent by unseen mass, and what the universe is made of. */
export class DarkMatterStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.55, distance: 2.6 };
    this.distanceRange = [0.6, 5];
    this._clock = 0;
    this._scene = 'galaxy';
    this._showMarkers = false;
    /** Move the marker stars as the visible matter alone would make them move (the outer ones slowly). */
    this.expected = false;
    /** Draw the halo of dark matter around the galaxy. */
    this.showHalo = false;
    this._haloShown = 0;

    // The galaxy, three marker stars and its halo.
    this._home = new THREE.Group();
    this._galaxy = new GalaxyNode('spiral', 0.62, { stars: 5200, seed: 5 });
    this.billboards.push(...this._galaxy.billboards);
    this._home.add(this._galaxy.root);
    this._markers = LANES.map((radius, i) => {
      const lane = this.addOrbitLine(radius, { brightness: 0.5, to: this._home });
      const star = spark(this, 0.11, [1, 0.95, 0.8], { strength: 1, falloff: 2.6, core: 1.2 });
      this._home.add(star);
      return { lane, star, radius, angle: i * 2.1 };
    });
    const generator = new SeededGenerator(41);
    const gauss = () => {
      const u = Math.max(generator.next(), 1e-6), v = generator.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const points = [];
    for (let i = 0; i < 1100; i++) points.push({ position: v3(gauss(), gauss() * 0.8, gauss()).multiplyScalar(0.5), size: 0.006 });
    this._haze = assets.starCloud(points, VIOLET, { opacity: 0 });
    this._halo = spark(this, 2.9, VIOLET, { strength: 0.4, falloff: 1.3 });
    this._halo.renderOrder = -2;
    this._home.add(this._haze, this._halo);

    // Light from a far galaxy bends around a clump of dark matter on its way to us.
    this._lens = new THREE.Group();
    const far = new GalaxyNode('spiral', 0.13, { stars: 900, seed: 9 });
    this.billboards.push(...far.billboards);
    far.root.position.set(-0.68, 0, 0);
    far.root.rotation.set(0.5, 0, 1.0);
    this._far = far;
    const clump = spark(this, 0.85, VIOLET, { strength: 0.5, falloff: 1.5 });
    this._lens.add(far.root, clump);
    for (let i = 0; i < 7; i++) {
      const smudge = assets.miniGalaxy(0.03 + 0.02 * generator.next(), generator);
      smudge.position.set(gauss() * 0.13, gauss() * 0.13, gauss() * 0.1);
      this._lens.add(smudge);
    }
    const us = group(dot(0.022, [0.5, 0.75, 1]), spark(this, 0.14, [0.5, 0.75, 1], { strength: 0.6, falloff: 2.2 }));
    us.position.set(0.68, 0, 0);
    this._lens.add(us);
    this.addLabel('Far galaxy', { size: 0.017, at: v3(-0.62, 0.24, 0), to: this._lens });
    this.addLabel('Dark matter', { size: 0.017, color: [0.8, 0.7, 1], at: v3(0, -0.06, 0), to: this._lens });
    this.addLabel('Us', { size: 0.017, color: [0.7, 0.87, 1], at: v3(0.68, 0.09, 0), to: this._lens });
    // Each ray leaves the galaxy, is pulled round by the clump, and reaches us from a new direction.
    const bend = side => {
      const path = [], from = v3(-0.68, 0, 0), over = v3(0, side * 0.6, 0), to = v3(0.68, 0, 0);
      for (let i = 0; i <= 40; i++) {
        const f = i / 40, g = 1 - f;
        path.push(v3().addScaledVector(from, g * g).addScaledVector(over, 2 * g * f).addScaledVector(to, f * f));
      }
      return path;
    };
    this._rays = [bend(1), bend(-1)];
    this._lens.add(new THREE.Mesh(assets.polyTubes(this._rays, 0.003), assets.line([1, 0.9, 0.6], 0.7)));
    this._pulses = [0, 1, 2, 3].map(i => {
      const pulse = spark(this, 0.09, [1, 0.92, 0.6], { strength: 1, falloff: 2.6, core: 1 });
      this._lens.add(pulse);
      return { pulse, ray: this._rays[i % 2], start: i < 2 ? 0 : 0.5 };
    });

    // A hundred dots: 5 of ordinary matter, 27 of dark matter and 68 of dark energy.
    this._recipe = new THREE.Group();
    const paints = [assets.glow(GOLD), assets.glow(VIOLET), assets.glow([0.17, 0.22, 0.45])];
    this._ordinary = [];
    for (let i = 0; i < 100; i++) {
      const kind = i < 5 ? 0 : i < 32 ? 1 : 2;
      const bead = dot(0.034, null, paints[kind]);
      bead.position.set((i % 10 - 4.5) * 0.1, (4.5 - Math.floor(i / 10)) * 0.1, 0);
      this._recipe.add(bead);
      if (kind === 0) this._ordinary.push(bead);
    }

    this.root.add(this._home, this._lens, this._recipe);
    this._apply();
  }

  /** 'galaxy', 'lens' or 'recipe'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._apply();
  }

  /** Pick out three stars, near, middle and far, and their paths. */
  get showMarkers() { return this._showMarkers; }
  set showMarkers(value) {
    this._showMarkers = value;
    this._apply();
  }

  _apply() {
    this._home.visible = this._scene === 'galaxy';
    this._lens.visible = this._scene === 'lens';
    this._recipe.visible = this._scene === 'recipe';
    for (const { lane, star } of this._markers) lane.visible = star.visible = this._showMarkers;
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    if (this._scene === 'galaxy') {
      this._galaxy.spin.rotation.y += dt * 0.1;
      for (const marker of this._markers) {
        // Seen: every star moves at the same speed. Expected: the farther out, the slower.
        const speed = this.expected ? SPEED * Math.sqrt(LANES[0] / marker.radius) : SPEED;
        marker.angle += dt * speed / marker.radius;
        marker.star.position.copy(Stage.orbitPosition(marker.radius, marker.angle)).setY(0.015);
      }
      this._haloShown = approach(this._haloShown, this.showHalo ? 1 : 0, dt, 3);
      this._halo.visible = this._haze.visible = this._haloShown > 0.01;
      setGlow(this._halo, 0.4 * this._haloShown);
      this._haze.material.uniforms.opacity.value = 0.55 * this._haloShown;
      this._haze.rotation.y = t * 0.03;
    } else if (this._scene === 'lens') {
      this._far.spin.rotation.y += dt * 0.2;
      for (const { pulse, ray, start } of this._pulses) {
        const f = clamp((t * 0.3 + start) % 1, 0, 1) * (ray.length - 1), i = Math.min(Math.floor(f), ray.length - 2);
        pulse.position.lerpVectors(ray[i], ray[i + 1], f - i);
      }
    } else {
      this._ordinary.forEach((bead, i) => bead.scale.setScalar(0.034 * (1 + 0.12 * Math.sin(t * 3 + i))));
    }
  }
}

// ---------------------------------------------------------------- Time dilation

const DARK = [0.12, 0.13, 0.18];
const TURN = 2 * Math.PI / 4;      // a clock hand goes round once in four seconds

/** A clock face that looks along +Z. `set(time)` turns its hand. */
function buildClock(radius, rim) {
  const face = cylinder(radius, 0.012, [0.96, 0.96, 0.98], 0.2);
  face.rotation.x = Math.PI / 2;
  const edge = new THREE.Mesh(assets.tube(radius, radius * 0.09), paint(rim, 0.6));
  edge.rotation.x = Math.PI / 2;
  const holder = group(face, edge);
  for (let i = 0; i < 12; i++) {
    const mark = box(radius * 0.05, radius * (i % 3 ? 0.1 : 0.2), 0.004, DARK, 0.2);
    const angle = i * Math.PI / 6;
    mark.position.set(Math.sin(angle) * radius * 0.8, Math.cos(angle) * radius * 0.8, 0.008);
    mark.rotation.z = -angle;
    holder.add(mark);
  }
  const needle = box(radius * 0.09, radius * 0.72, 0.006, [0.9, 0.25, 0.25], 0.4);
  needle.position.set(0, radius * 0.32, 0.013);
  const hub = ball(radius * 0.09, DARK, 0.4);
  hub.position.z = 0.013;
  const hand = group(needle);
  holder.add(hand, hub);
  return { group: holder, set(time) { hand.rotation.z = -time * TURN; } };
}

/** A little rocket that points along +X. */
function buildRocket(stage) {
  const hull = cylinder(0.035, 0.16, [0.93, 0.94, 0.97], 0.6);
  hull.rotation.z = -Math.PI / 2;
  const nose = cone(0.035, 0.08, [1, 0.45, 0.3], 0.6);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 0.12;
  const rocket = group(hull, nose);
  for (let i = 0; i < 3; i++) {
    const fin = box(0.06, 0.05, 0.006, [1, 0.45, 0.3], 0.5);
    fin.position.set(-0.06, 0.045, 0);
    const turn = group(fin);
    turn.rotation.x = i * 2 * Math.PI / 3;
    rocket.add(turn);
  }
  const porthole = dot(0.012, [0.4, 0.75, 1]);
  porthole.position.set(0.03, 0, 0.034);
  const flame = spark(stage, 0.2, [1, 0.7, 0.3], { strength: 1, falloff: 2.4, core: 1 });
  flame.position.x = -0.13;
  rocket.add(porthole, flame);
  return { group: rocket, flame };
}

/** A small satellite with two solar panels. */
function buildSatellite() {
  const craft = group(box(0.03, 0.022, 0.022, [0.85, 0.85, 0.9], 0.6));
  for (const side of [-1, 1]) {
    const panel = box(0.045, 0.002, 0.022, [0.2, 0.3, 0.7], 0.5);
    panel.position.x = side * 0.04;
    craft.add(panel);
  }
  return craft;
}

/** How many times slower a clock runs at a share of the speed of light (0...1). */
export const stretch = speed => 1 / Math.sqrt(1 - speed * speed);

/** Clocks on Earth and on a rocket, a trip to a star and back, clocks at different heights, and navigation satellites. */
export class TimeStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0, pitch: 0.1, distance: 2.3 };
    this.distanceRange = [0.5, 5];
    this._clock = 0;
    this._scene = 'clocks';
    /** The rocket's speed as a share of the speed of light, 0...0.999. */
    this.speed = 0;
    this._earthTime = 0;
    this._rocketTime = 0;
    /** How far through the trip to the star and back, 0...1. */
    this.trip = 0;
    this.isPlaying = false;

    // One Earth, moved and resized for each scene.
    this.earth = new BodyNode(EARTH, { radius: 1 });
    this.addBody(this.earth);

    // Two clocks side by side.
    this._pair = new THREE.Group();
    this._earthClock = buildClock(0.17, [0.4, 0.7, 1]);
    this._earthClock.group.position.set(-0.4, 0.3, 0);
    this._rocketClock = buildClock(0.17, [1, 0.5, 0.35]);
    this._rocketClock.group.position.set(0.4, 0.3, 0);
    this._rocket = buildRocket(this);
    this._rocket.group.position.set(0.36, -0.22, 0);
    this._rocket.group.scale.setScalar(1.5);
    this.addLabel('Earth clock', { size: 0.018, color: [0.7, 0.87, 1], at: v3(-0.4, 0.56, 0), to: this._pair });
    this.addLabel('Rocket clock', { size: 0.018, color: [1, 0.75, 0.62], at: v3(0.4, 0.56, 0), to: this._pair });
    const generator = new SeededGenerator(29);
    this._streaks = [];
    for (let i = 0; i < 26; i++) {
      const streak = beam([0.8, 0.88, 1], 0.7);
      this._pair.add(streak);
      this._streaks.push({ streak, x: generator.next(), y: -0.55 + generator.next() * 0.7, z: -0.5 + generator.next() * 0.45, pace: 0.6 + generator.next() * 0.8 });
    }
    this._pair.add(this._earthClock.group, this._rocketClock.group, this._rocket.group);

    // The trip to a star and back.
    this._journey = new THREE.Group();
    const star = group(dot(0.07, [1, 0.9, 0.6]), spark(this, 0.5, [1, 0.85, 0.5], { strength: 0.9, falloff: 2, core: 0.6 }));
    star.position.set(0.72, 0, 0);
    this._journey.add(star, placeRod(beam([0.6, 0.65, 0.8], 0.4), v3(-0.56, 0, 0), v3(0.62, 0, 0), 0.002));
    this.addLabel('A star 5 light-years away', { size: 0.016, color: [1, 0.92, 0.7], at: v3(0.42, -0.2, 0), to: this._journey });
    this._traveller = buildRocket(this);
    this._homeClock = buildClock(0.13, [0.4, 0.7, 1]);
    this._homeClock.group.position.set(-0.72, 0.36, 0);
    this._shipClock = buildClock(0.13, [1, 0.5, 0.35]);
    this._journey.add(this._traveller.group, this._homeClock.group, this._shipClock.group);

    // Clocks at three heights.
    this._heights = new THREE.Group();
    this._levels = [['Seaside', 0, 0.02, 0.82], ['Mountain top', -0.4, 0.27, 1], ['Far out in space', 0.4, 0.52, 1.3]].map(([name, x, y, rate]) => {
      const clock = buildClock(0.12, [0.45, 0.85, 0.75]);
      clock.group.position.set(x, y, 0.35);
      this._heights.add(clock.group);
      this.addLabel(name, { size: 0.016, at: v3(x, y + 0.18, 0.35), to: this._heights });
      return { clock, rate };
    });

    // Navigation satellites, with Earth and their orbits to scale.
    this._fleet = new THREE.Group();
    this._satellites = [];
    for (let i = 0; i < 3; i++) {
      const plane = new THREE.Group();
      plane.quaternion.copy(quat(i * 2 * Math.PI / 3)).multiply(quat(55 * Math.PI / 180, v3(1, 0, 0)));
      this.addOrbitLine(0.83, { brightness: 0.35, to: plane });
      for (let k = 0; k < 2; k++) {
        const craft = buildSatellite();
        craft.scale.setScalar(1.6);
        plane.add(craft);
        this._satellites.push({ craft, start: k * Math.PI + i * 0.9 });
      }
      this._fleet.add(plane);
    }

    this.root.add(this._pair, this._journey, this._heights, this._fleet);
    this._apply();
  }

  /** 'clocks', 'trip', 'gravity' or 'satellites'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._earthTime = this._rocketTime = 0;
    this._apply();
  }

  _apply() {
    const scene = this._scene;
    this._pair.visible = scene === 'clocks';
    this._journey.visible = scene === 'trip';
    this._heights.visible = scene === 'gravity';
    this._fleet.visible = scene === 'satellites';
    const [x, y, radius] = { clocks: [-0.4, -0.22, 0.2], trip: [-0.72, 0, 0.13], gravity: [0, -0.6, 0.45], satellites: [0, 0, 0.2] }[scene];
    this.earth.root.position.set(x, y, 0);
    this.earth.root.scale.setScalar(radius);
  }

  frame(camera) {
    super.frame(camera);
    this.earth.setSunDirection(SUNWARD);
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    this.earth.spinAngle += dt * 0.25;
    if (this._scene === 'clocks') {
      this._earthTime += dt;
      this._rocketTime += dt / stretch(this.speed);
      this._earthClock.set(this._earthTime);
      this._rocketClock.set(this._rocketTime);
      this._rocket.flame.scale.setScalar(0.08 + 0.3 * this.speed);
      // Stars streak past the rocket, faster and longer the faster it goes.
      for (const item of this._streaks) {
        item.x = (item.x + dt * this.speed * item.pace * 1.4) % 1;
        const x = 1.0 - item.x * 1.15, length = 0.004 + 0.16 * this.speed * item.pace;
        placeRod(item.streak, v3(x, item.y, item.z), v3(x + length, item.y, item.z), 0.003);
      }
    } else if (this._scene === 'trip') {
      if (this.isPlaying) {
        this.trip = Math.min(1, this.trip + dt / 14);
        if (this.trip >= 1) this.isPlaying = false;
      }
      const out = this.trip <= 0.5, leg = out ? this.trip * 2 : 2 - this.trip * 2;
      const x = -0.52 + 1.04 * ease(leg);
      this._traveller.group.position.set(x, 0, 0.02);
      this._traveller.group.rotation.y = out ? 0 : Math.PI;
      this._traveller.flame.visible = this.trip > 0 && this.trip < 1;
      this._shipClock.group.position.set(x, 0.3, 0.02);
      // One turn of a hand is one year: ten on Earth, one on board.
      this._homeClock.set(this.trip * 10 * 4);
      this._shipClock.set(this.trip * 4);
    } else if (this._scene === 'gravity') {
      for (const { clock, rate } of this._levels) clock.set(t * rate);
    } else {
      for (const { craft, start } of this._satellites) craft.position.copy(Stage.orbitPosition(0.83, start + t * 0.35));
    }
  }
}

// ---------------------------------------------------------------- From quarks to the cosmos

const UP_QUARK = [1, 0.6, 0.25], DOWN_QUARK = [0.45, 0.85, 0.55];
/** The rungs of the ladder from tiny to enormous. */
export const LEVELS = ['quark', 'proton', 'atom', 'molecule', 'planet', 'star', 'galaxy'];
// Where the first nuclei end up: four nucleons in a helium nucleus, and four protons on their own.
const HELIUM = v3(-0.36, 0.05, 0);
const SPOTS = [v3(0.045, 0.03, 0.03), v3(-0.045, 0.03, -0.03), v3(0.03, -0.035, -0.035), v3(-0.03, -0.035, 0.035)].map(p => p.add(HELIUM))
  .concat([v3(0.22, 0.26, 0.1), v3(0.48, -0.16, -0.1), v3(0.05, -0.3, 0.15), v3(-0.02, 0.36, -0.15)]);
// Helium is two protons and two neutrons; the rest are protons.
const IS_PROTON = [true, true, false, false, true, true, true, true];

/** Everything from a quark to a galaxy, the first minutes of the universe, atoms made in stars, and what is still unknown. */
export class QuantumUniverseStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.25, distance: 2.2 };
    this.distanceRange = [0.5, 5];
    this._clock = 0;
    this._scene = 'scale';
    this._level = 0;
    this._pop = 1;
    /** The early universe: 0 a soup of quarks, 1 protons and neutrons, 2 the first nuclei, 3 the first atoms. */
    this.time = 0;
    this.isPlaying = false;
    this.playFrom = 0;
    this.playUntil = 1;
    this._rest = 0;

    // The ladder.
    const quark = group(ball(0.2, UP_QUARK, 0.6), spark(this, 0.9, UP_QUARK, { strength: 0.35, falloff: 1.8 }));
    this._proton = buildNucleon(this, 'proton', { names: false });
    this._proton.group.scale.setScalar(1.5);
    this._atom = buildAtom(this, ELEMENTS.carbon);
    this._atom.group.scale.setScalar(0.95);
    const molecule = buildMolecule(this, MOLECULES.water).group;
    molecule.scale.setScalar(2.3);
    this.earth = new BodyNode(EARTH, { radius: 0.42 });
    this.addBody(this.earth);
    this._sun = this.addSun(0.3, { coronaScale: 3 });
    this._star = group(this._sun.root);
    this._galaxy = new GalaxyNode('spiral', 0.62, { stars: 4200, seed: 12 });
    this._galaxy.root.rotation.x = 0.7;
    this.billboards.push(...this._galaxy.billboards);
    this._rungs = [quark, this._proton.group, this._atom.group, molecule, this.earth.root, this._star, this._galaxy.root];
    this._spinning = [quark, molecule];

    // The early universe: 24 quarks, which gather into 8 protons and neutrons, then nuclei, then atoms.
    this._early = new THREE.Group();
    const generator = new SeededGenerator(57);
    const roam = (wide, tall, deep, pace) => ({
      reach: v3(wide, tall, deep), phase: v3(generator.next(), generator.next(), generator.next()).multiplyScalar(6.28),
      pace: v3(0.6 + generator.next(), 0.6 + generator.next(), 0.6 + generator.next()).multiplyScalar(pace),
    });
    this._heat = spark(this, 3.2, [1, 0.62, 0.35], { strength: 0.1, falloff: 1.4 });
    this._heat.renderOrder = -2;
    this._early.add(this._heat);
    this._nucleons = IS_PROTON.map((isProton, j) => {
      const bag = spark(this, 0.24, isProton ? [1, 0.45, 0.4] : [0.7, 0.75, 0.9], { strength: 0.5, falloff: 1.8 });
      const quarks = [0, 1, 2].map(i => {
        const up = isProton ? i < 2 : i < 1;
        const mesh = ball(0.022, up ? UP_QUARK : DOWN_QUARK, 0.6);
        this._early.add(mesh);
        return { mesh, path: roam(0.62, 0.42, 0.35, 0.9) };
      });
      this._early.add(bag);
      return { bag, quarks, path: roam(0.5, 0.3, 0.25, 0.45), spot: SPOTS[j] };
    });
    // Two electrons for the helium nucleus and one for each lone proton.
    this._electrons = [0, 0, 4, 5, 6, 7].map((owner, k) => {
      const sprite = spark(this, 0.075, ELECTRON, { strength: 1, falloff: 2.6, core: 0.7 });
      this._early.add(sprite);
      return { sprite, path: roam(0.65, 0.45, 0.35, 1.3), centre: owner === 0 ? HELIUM : SPOTS[owner], radius: owner === 0 ? 0.19 : 0.13, start: k * 2.4, tilt: quat(k * 1.1, v3(1, 0, 0.4).normalize()) };
    });
    this._names = [
      this.addLabel('Helium', { size: 0.017, at: HELIUM.clone().add(v3(0, 0.27, 0)), to: this._early }),
      this.addLabel('Hydrogen', { size: 0.017, at: SPOTS[4].clone().add(v3(0, 0.2, 0)), to: this._early }),
    ];

    // Atoms made in stars and thrown out into space.
    this._forge = new THREE.Group();
    this._made = [['Carbon', [0.34, 0.35, 0.4], 0.5], ['Oxygen', [0.93, 0.26, 0.24], 2.6], ['Iron', [0.72, 0.45, 0.32], 3.7], ['Gold', [1, 0.8, 0.3], 5.8]].map(([name, colour, angle], i) => {
      const atom = ball(0.045, colour, 0.6);
      this.addLabel(name, { size: 0.017, at: v3(0, 1.9, 0), to: atom });
      this._forge.add(atom);
      return { atom, way: v3(Math.cos(angle), Math.sin(angle) * 0.75, 0.15), start: i * 0.25 };
    });

    // What nobody knows yet.
    this._puzzles = new THREE.Group();
    this.addLabel('Dark matter?', { size: 0.02, color: [0.8, 0.7, 1], at: v3(-0.28, 0.44, 0), to: this._puzzles });
    this.addLabel('Missing antimatter?', { size: 0.02, color: [1, 0.7, 0.8], at: v3(0.34, -0.17, 0.2), to: this._puzzles });
    this.addLabel('Quantum gravity?', { size: 0.02, color: [0.7, 0.87, 1], at: v3(-0.2, -0.44, 0), to: this._puzzles });

    this.root.add(quark, this._proton.group, this._atom.group, molecule, this._star, this._galaxy.root, this._early, this._forge, this._puzzles);
    this._apply();
  }

  /** 'scale', 'early', 'stars' or 'puzzles'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._rest = 0;
    this._apply();
  }

  /** Which rung of LEVELS is on show, 0...6. */
  get level() { return this._level; }
  set level(value) {
    if (value === this._level) return;
    this._level = value;
    this._pop = 0.7;
    this._apply();
  }

  _apply() {
    const scene = this._scene;
    this._rungs.forEach((rung, i) => { rung.visible = scene === 'scale' && i === this._level; });
    if (scene === 'stars') this._star.visible = true;
    if (scene === 'puzzles') this._galaxy.root.visible = true;
    this._early.visible = scene === 'early';
    this._forge.visible = scene === 'stars';
    this._puzzles.visible = scene === 'puzzles';
  }

  frame(camera) {
    super.frame(camera);
    this.earth.setSunDirection(SUNWARD);
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    this._pop = approach(this._pop, 1, dt, 9);
    const sizes = [1, 1.5, 0.95, 2.3, 1, 1, 1];
    if (this._scene === 'scale') this._rungs[this._level].scale.setScalar(sizes[this._level] * this._pop);
    else this._rungs.forEach((rung, i) => rung.scale.setScalar(sizes[i]));
    for (const object of this._spinning) object.rotation.y = t * 0.5;
    this._proton.update(t);
    this._atom.update(t);
    this._atom.nucleus.rotation.y = t * 0.3;
    this.earth.spinAngle += dt * 0.3;
    this._galaxy.spin.rotation.y += dt * 0.08;

    if (this._scene === 'early') {
      if (this.isPlaying) {
        if (this.time >= this.playUntil) {
          // Hold the finished picture for a moment, then start again.
          this._rest += dt;
          if (this._rest > 2.2) {
            this._rest = 0;
            this.time = this.playFrom;
          }
        } else {
          this.time = Math.min(this.playUntil, this.time + dt / 4);
        }
      }
      const at = ({ reach, phase, pace }, out = v3()) => out.set(
        reach.x * Math.sin(t * pace.x + phase.x), reach.y * Math.sin(t * pace.y + phase.y), reach.z * Math.sin(t * pace.z + phase.z));
      const joined = ease(this.time), settled = ease(this.time - 1), caught = ease(this.time - 2);
      const centre = v3(), free = v3(), held = v3();
      this._nucleons.forEach(({ bag, quarks, path, spot }, j) => {
        at(path, centre).lerp(spot, settled);
        bag.position.copy(centre);
        bag.visible = joined > 0.6;
        setGlow(bag, 0.5 * clamp((joined - 0.6) / 0.4, 0, 1));
        quarks.forEach(({ mesh, path: own }, i) => {
          const angle = i * 2.094 + t * 1.6 + j;
          held.set(Math.cos(angle) * 0.036, Math.sin(angle) * 0.036, 0.02 * Math.sin(t * 2.3 + i * 2)).add(centre);
          mesh.position.copy(at(own, free)).lerp(held, joined);
        });
      });
      for (const { sprite, path, centre: home, radius, start, tilt } of this._electrons) {
        const angle = start + t * 2.2;
        held.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius).applyQuaternion(tilt).add(home);
        sprite.position.copy(at(path, free)).lerp(held, caught);
        sprite.visible = this.time > 1.9;
      }
      for (const name of this._names) name.visible = this.time > 2.7;
      // The universe cools as it grows.
      setGlow(this._heat, 0.1 * (1 - 0.85 * clamp(this.time / 3, 0, 1)));
    } else if (this._scene === 'stars') {
      for (const { atom, way, start } of this._made) {
        const f = (t / 7 + start) % 1;
        atom.position.copy(way).multiplyScalar(0.3 + 0.5 * f);
        atom.scale.setScalar(0.045 * Math.min(1, f * 6, (1 - f) * 6));
      }
    }
  }
}
