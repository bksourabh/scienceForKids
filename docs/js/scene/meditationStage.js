// The guided meditation: a soul's journey from a quiet room, out past the planets and galaxies,
// through a world of white light to Paramdham, and home again. A port of MeditationStage.swift.
//
// The whole film is a function of one number, `time` (seconds). Six sets are built once: the house,
// the solar system, the Milky Way, the far galaxies, the world of angels and Paramdham. Only one is
// on show at a time. The camera always circles the middle of the stage; a set is slid and shrunk
// under it (see `_place`), which is how the journey covers such distances. Between sets the picture
// dips through a veil of colour, which the screen draws over the scene (see `veil`).
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { glowSprite } from './deepSpaceStages.js';
import { GalaxyNode } from './galaxyNode.js';
import { ball, box, cylinder, cone, dot, rod, placeRod, setGlow } from './quantumKit.js';
import { SeededGenerator, v3, clamp } from './util.js';
import { PLANETS, MOON, SUN } from '../data/bodies.js';
import { TOTAL, chapterAt, chapterById } from '../data/meditation.js';

// ---------------------------------------------------------------- Timing helpers

const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** 0 before `a`, 1 after `b`, easing between. */
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The second of the film at which a chapter is this far through (0...1). */
const when = (id, fraction) => {
  const chapter = chapterById(id);
  return chapter.start + chapter.length * fraction;
};

function segment(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  return i;
}

/** A flowing curve through keys of [time, [values]]: it passes each key without stopping. */
function curve(keys) {
  const last = keys.length - 1;
  const tangents = keys.map((_, i) => {
    const a = keys[Math.max(i - 1, 0)], b = keys[Math.min(i + 1, last)];
    return a[1].map((value, k) => (b[1][k] - value) / (b[0] - a[0]));
  });
  return t => {
    if (t <= keys[0][0]) return keys[0][1].slice();
    if (t >= keys[last][0]) return keys[last][1].slice();
    const i = segment(keys, t);
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    const h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
    return p0.map((value, k) => h00 * value + h10 * h * tangents[i][k] + h01 * p1[k] + h11 * h * tangents[i + 1][k]);
  };
}

/** Keys of [time, [values]] joined by eased moves: it comes to rest at each key. */
function steps(keys) {
  return t => {
    const i = segment(keys, t);
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    const u = smooth((t - t0) / (t1 - t0));
    return p0.map((value, k) => mix(value, p1[k], u));
  };
}

// ---------------------------------------------------------------- The script of the journey

/** The point of light sits here on the meditator, in the house's own measurements. */
const FOREHEAD = [0, 0.688, 0.107];
const HEAD = [0, 0.6, 0];

// Room shots: [look-at x, y, z, yaw, pitch, distance].
const ROOM_CAMERA = steps([
  [when('sit', 0), [0, 0.45, 0, 0.5, 0.2, 4.4]],
  [when('sit', 0.75), [0, 0.4, 0, 0.14, 0.12, 2.35]],
  [when('light', 0.1), [0, 0.42, 0, 0.1, 0.1, 2.2]],
  [when('light', 0.55), [0, 0.6, 0.02, 0.04, 0.04, 0.8]],
  [when('light', 1), [0, 0.62, 0.03, 0, 0.03, 0.66]],
  [when('soul', 0.3), [...FOREHEAD, 0, 0, 0.24]],
  [when('soul', 0.66), [...FOREHEAD, 0, 0, 0.22]],
  [when('soul', 0.9), [0, 0.45, 0, -0.22, 0.1, 1.9]],
  [when('wish', 0.3), [0, 0.48, 0, -0.2, 0.06, 2.0]],
  [when('wish', 1), [...HEAD, -0.1, -0.02, 2.1]],
]);
const WAKE_CAMERA = steps([
  [0, [...HEAD, -0.1, -0.02, 2.1]],
  [0.3, [0, 0.5, 0, 0.1, 0.06, 1.7]],
  [0.75, [0, 0.45, 0, 0.25, 0.12, 2.6]],
  [1, [0, 0.45, 0, 0.4, 0.2, 4.0]],
]);

// The journey is measured in `j`: 0 leaving the body, 1 the clouds, 2 the Moon's distance,
// 3 the edge of the solar system, 4 the edge of the universe, 5 the far side of the world of
// angels, 6 at rest in Paramdham. Going out, each chapter covers one step; coming back, `j` runs down.
const RETURN = [[0, 6], [7, 6], [13, 5], [21, 4], [28, 3], [34, 2], [40, 1], [51, 0]];

function returnJourney(tau) {
  const last = RETURN.length - 1;
  if (tau >= RETURN[last][0]) return 0;
  const i = segment(RETURN, tau);
  const [t0, j0] = RETURN[i], [t1, j1] = RETURN[i + 1];
  let u = clamp((tau - t0) / (t1 - t0), 0, 1);
  // Set off and land gently.
  if (i === 1) u = u * u * (2 - u);
  if (i === last - 1) u = 1 - (1 - u) * (1 - u);
  return mix(j0, j1, u);
}

// Leaving the body: where the soul is in the house, and the camera's [yaw, pitch, distance].
const LEAVE_SOUL = curve([
  [0, FOREHEAD], [0.2, [0, 0.93, 0.03]], [0.45, [0, 1.6, 0]], [0.65, [0, 3, 0]], [0.85, [0, 7, 0]], [1, [0, 14, 0]],
]);
const LEAVE_CAMERA = curve([[0, [-0.1, -0.02, 2.1]], [0.45, [0, -0.03, 2.4]], [0.75, [0.2, 0.8, 2.3]], [1, [0.25, 1.1, 2.0]]]);

// The solar system. Earth is on the far side of the Sun; the soul leaves it heading up and towards us.
const EARTH_PLACE = [0.02, 0, -0.2442];
const UPWARD = [0.12, 0.5, 0.86];
const fromEarth = height => EARTH_PLACE.map((value, k) => value + UPWARD[k] * height);
// [x, y, z, log of the set's size] at each moment: first away from Earth, then across the whole system.
const SOLAR_PATH = curve([
  [0, [...fromEarth(0.03), Math.log(30)]],
  [0.25, [...fromEarth(0.0485), Math.log(19)]],
  [0.5, [...fromEarth(0.079), Math.log(12)]],
  [0.75, [...fromEarth(0.128), Math.log(7.8)]],
  [1, [...fromEarth(0.207), Math.log(5)]],
  [1.25, [0.03, 0.2, 0.2, Math.log(3.2)]],
  [1.5, [0, 0.36, 0.65, Math.log(1.8)]],
  [1.7, [0, 0.7, 1.3, Math.log(0.8)]],
  [1.85, [0, 1.6, 2.6, Math.log(0.25)]],
  [2, [0, 4, 6.5, Math.log(0.02)]],
]);
const SOLAR_CAMERA = curve([[0, [0.2, 0.85, 1.6]], [1, [0.1, 0.72, 1.6]], [2, [0, 0.5, 1.6]]]);
/** Where each planet waits, so that the soul passes them one after another. */
const PLANET_SIDE = { mercury: 0.09, venus: -0.13, earth: 0.02, mars: 0.12, jupiter: -0.19, saturn: 0.22, uranus: -0.26, neptune: 0.24 };

const GALAXY_PATH = curve([
  [0, [0.45, 0.03, 0.3, Math.log(1.8)]],
  [0.3, [0.42, 0.25, 0.55, Math.log(1.5)]],
  [0.65, [0.25, 0.9, 1.4, Math.log(0.8)]],
  [1, [0.1, 3, 4.6, Math.log(0.06)]],
]);
const COSMOS_PATH = curve([
  [0, [0, 0, -0.2, Math.log(5)]],
  [0.4, [0, 0.15, 0.5, Math.log(2.4)]],
  [0.75, [0, 0.5, 1.6, Math.log(0.9)]],
  [1, [0, 1.2, 3.6, Math.log(0.22)]],
]);

// Paramdham: the Supreme Soul, where the visiting soul comes to rest, and the point between them.
const SUPREME = [0, 1.2, 0];
const SEAT = [0, -0.35, 0.25];
const BETWEEN = [0, 0.2, 0.1];
const ARRIVAL = curve([[0, [0, -4.2, 3]], [0.4, [0, -1.6, 1.2]], [0.75, SEAT], [1, SEAT]]);
const ARRIVAL_CAMERA = curve([[0, [0, 0.1, 1.6]], [0.5, [0, -0.15, 1.9]], [1, [0, -0.08, 2.5]]]);

/** The colour the picture passes through between one set and the next, by `j`. */
const VEILS = [
  { at: 1, up: 0.05, hold: 0.012, down: 0.07, color: [0.8, 0.85, 0.95] },      // clouds
  { at: 3, up: 0.04, hold: 0.008, down: 0.035, color: [0.01, 0.012, 0.04] },    // the dark between the stars
  { at: 3.5, up: 0.03, hold: 0.008, down: 0.03, color: [0.01, 0.012, 0.04] },
  { at: 4, up: 0.09, hold: 0.02, down: 0.1, color: [1, 1, 1] },                 // into the white light
  { at: 5, up: 0.07, hold: 0.02, down: 0.09, color: [1, 0.9, 0.65] },           // into the golden red light
];

function veilAt(j) {
  let color = VEILS[0].color, alpha = 0;
  for (const veil of VEILS) {
    const x = j - veil.at;
    const a = x < -veil.hold ? 1 - smooth((-veil.hold - x) / veil.up) : x <= veil.hold ? 1 : 1 - smooth((x - veil.hold) / veil.down);
    if (a > alpha) {
      alpha = a;
      color = veil.color;
    }
  }
  return { color, alpha };
}

// ---------------------------------------------------------------- Building blocks

const SKIN = [0.8, 0.58, 0.44], CLOTH = [0.8, 0.8, 0.82], HAIR = [0.1, 0.08, 0.07], DARK = [0.12, 0.08, 0.07];
const SOUL_WHITE = [0.92, 0.96, 1], WARM_WHITE = [1, 0.96, 0.84];

const shared = geometry => {
  geometry.userData.shared = true;
  return geometry;
};
const UNIT_BOX = shared(new THREE.BoxGeometry(1, 1, 1));

/** A ball squashed or stretched to the given half-sizes. */
function blob(x, y, z, colour, shine = 0.15) {
  const mesh = ball(1, colour, shine);
  mesh.scale.set(x, y, z);
  return mesh;
}

/** An unlit box, for things that give off their own light. */
function panel(x, y, z, colour) {
  const mesh = new THREE.Mesh(UNIT_BOX, assets.glow(colour));
  mesh.scale.set(x, y, z);
  return mesh;
}

const at = (object, x, y, z) => {
  object.position.set(x, y, z);
  return object;
};

/** An arm or a leg: a rod with rounded ends. */
function limb(parent, from, to, radius, colour) {
  const a = v3(...from), b = v3(...to);
  parent.add(placeRod(rod(colour, 0.15), a, b, radius), at(ball(radius, colour, 0.15), ...from), at(ball(radius, colour, 0.15), ...to));
}

/** A soft glow stretched into a needle of light. */
function needle(length, thickness, colour, angle, strength = 0.9) {
  const sprite = glowSprite(1, colour, { strength, falloff: 2.2, core: 0.8 });
  sprite.scale.set(length, thickness, 1);
  sprite.rotation.z = angle;
  return sprite;
}

/**
 * A point of light with a halo and rays. `group` faces the camera (give it to `stage.billboards`);
 * `rays` can be turned, `halo` and `core` resized.
 */
function lightPoint({ core, halo, haloTint, rays, tint = SOUL_WHITE, rayStrength = 0.9 }) {
  const group = new THREE.Group();
  const wide = glowSprite(halo, haloTint || tint, { strength: 0.55, falloff: 1.7 });
  const spokes = new THREE.Group();
  rays.forEach(([length, thickness], index) => spokes.add(needle(length, thickness, tint, Math.PI * index / rays.length, rayStrength)));
  const centre = glowSprite(core, [1, 1, 1], { strength: 1, falloff: 2.6, core: 1 });
  wide.renderOrder = 6;
  spokes.children.forEach(ray => { ray.renderOrder = 7; });
  centre.renderOrder = 8;
  group.add(wide, spokes, centre);
  return { group, halo: wide, rays: spokes, core: centre };
}

/** A ring of light that can be faded: flat, facing +Z. */
function ringOfLight(colour) {
  const mesh = new THREE.Mesh(assets.annulus(0.94, 1), new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(...colour, THREE.SRGBColorSpace), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
  }));
  mesh.rotation.x = Math.PI / 2;
  mesh.renderOrder = 5;
  const holder = new THREE.Group();
  holder.add(mesh);
  holder.visible = false;
  return { holder, set(radius, alpha) {
    holder.visible = alpha > 0.004;
    holder.scale.setScalar(radius);
    mesh.material.opacity = alpha;
  } };
}

/** The inside of a huge ball of one colour: the sky of a world of light. */
function worldOfLight(colour) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 16), new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(...colour, THREE.SRGBColorSpace), side: THREE.BackSide, depthWrite: false,
  }));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------- The stage

export class MeditationStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.5, pitch: 0.2, distance: 4.4 };
    this.distanceRange = [0.15, 6];
    /** The film runs while this is true. */
    this.isPlaying = false;
    /** Where the camera should be now: { yaw, pitch, distance }. The screen passes it on to the view. */
    this.pose = { ...this.defaultPose };
    /** Goes up by one whenever the picture cuts to another set, so the camera can jump instead of gliding. */
    this.cuts = 0;
    /** How far above and below the middle the shot must show, in metres (0 = no need). Wide screens step back to fit it. */
    this.reach = 0;
    /** A colour to draw over the whole picture: { color: [r, g, b], alpha }. */
    this.veil = { color: [0, 0, 0], alpha: 1 };
    this._time = 0;
    this._clock = 0;
    this._scene = '';
    this._sets = {};

    this._buildHome();
    this._buildSolar();
    this._buildGalaxy();
    this._buildCosmos();
    this._buildAngels();
    this._buildParamdham();
    this._buildSoul();
    this._apply();
  }

  /** Seconds into the film, 0...TOTAL. */
  get time() { return this._time; }
  set time(value) {
    this._time = clamp(value, 0, TOTAL);
    this._apply();
  }

  get finished() { return this._time >= TOTAL; }

  update(dt) {
    this._clock += dt;
    if (this.isPlaying) {
      this._time = Math.min(TOTAL, this._time + dt);
      if (this._time >= TOTAL) this.isPlaying = false;
    }
    this._apply();
  }

  // ---------------------------------------------------------------- Sets

  _addSet(name, ...extras) {
    const set = new THREE.Group();
    set.visible = false;
    this.root.add(set);
    this._sets[name] = { set, extras };
    for (const extra of extras) {
      extra.visible = false;
      this.root.add(extra);
    }
    return set;
  }

  /** Show one set and hide the rest. */
  _use(name) {
    if (name === this._scene) return;
    this._scene = name;
    this.cuts += 1;
    for (const [key, { set, extras }] of Object.entries(this._sets)) {
      set.visible = key === name;
      for (const extra of extras) extra.visible = key === name;
    }
  }

  /** Slide and resize a set so that its point `anchor` is at the middle of the stage. */
  _place(name, size, anchor, drift = 0) {
    const { set } = this._sets[name];
    set.scale.setScalar(size);
    // `drift` lowers the set in the picture, so that what the soul has left behind shows beneath it.
    set.position.set(-anchor[0] * size, -anchor[1] * size - 0.44 * drift, -anchor[2] * size + 0.26 * drift);
  }

  _spark(parent, size, colour, options, position = null) {
    const sprite = glowSprite(size, colour, options);
    if (position) sprite.position.set(...position);
    parent.add(sprite);
    this.billboards.push(sprite);
    return sprite;
  }

  _buildHome() {
    const home = this._addSet('home');
    const generator = new SeededGenerator(31);
    const random = () => generator.next();

    // The land at night, a garden, and the lights of the town.
    home.add(at(cylinder(40, 0.02, [0.03, 0.065, 0.045], 0), 0, -0.06, 0));
    home.add(at(cylinder(2.3, 0.02, [0.06, 0.15, 0.075], 0), 0, -0.045, 0));
    home.add(at(box(0.5, 0.012, 1.7, [0.36, 0.31, 0.24], 0), 0, -0.03, 1.55));
    const lights = [];
    for (let i = 0; i < 420; i++) {
      const reach = 5 + 33 * Math.sqrt(random()), angle = random() * 2 * Math.PI;
      lights.push({ position: v3(Math.cos(angle) * reach, 0.02, Math.sin(angle) * reach), size: 0.03 + 0.05 * random() });
    }
    home.add(assets.starCloud(lights, [1, 0.8, 0.5]));

    // Neighbours' houses and trees.
    for (let i = 0; i < 9; i++) {
      const angle = 0.5 + i * 0.7 + 0.3 * random(), reach = 2.9 + 1.9 * random();
      const wide = 0.8 + 0.5 * random(), tall = 0.6 + 0.3 * random(), deep = 0.7 + 0.4 * random();
      const house = new THREE.Group();
      house.add(at(box(wide, tall, deep, [0.2, 0.19, 0.2], 0), 0, tall / 2, 0));
      house.add(at(box(wide + 0.1, 0.05, deep + 0.1, [0.16, 0.1, 0.09], 0), 0, tall + 0.025, 0));
      house.add(at(panel(0.16, 0.18, 0.012, [1, 0.8, 0.42]), wide * 0.2, tall * 0.55, deep / 2 + 0.004));
      house.position.set(Math.cos(angle) * reach, -0.05, -Math.sin(angle) * reach);
      house.rotation.y = random() * 0.6 - 0.3;
      home.add(house);
    }
    for (let i = 0; i < 14; i++) {
      const angle = i * 0.449 + 0.2 * random(), reach = 1.45 + 1.4 * random(), tall = 0.5 + 0.5 * random();
      // Keep the view from the front of the house clear.
      if (Math.sin(angle) < -0.55 && reach < 2.4) continue;
      const tree = new THREE.Group();
      tree.add(at(cylinder(0.035, tall * 0.4, [0.2, 0.13, 0.08], 0), 0, tall * 0.2, 0));
      tree.add(at(cone(tall * 0.3, tall * 0.8, [0.05, 0.17, 0.08], 0), 0, tall * 0.7, 0));
      tree.position.set(Math.cos(angle) * reach, -0.05, -Math.sin(angle) * reach);
      home.add(tree);
    }

    // The house: open at the front, like a doll's house, with a flat roof.
    const wall = [0.78, 0.7, 0.58], wood = [0.42, 0.27, 0.16];
    home.add(at(box(1.74, 0.04, 1.54, wood, 0.1), 0, -0.02, -0.05));
    home.add(at(box(1.74, 1.0, 0.05, wall, 0), 0, 0.5, -0.8));
    home.add(at(box(0.05, 1.0, 1.54, wall, 0), -0.845, 0.5, -0.05));
    home.add(at(box(0.05, 1.0, 1.54, wall, 0), 0.845, 0.5, -0.05));
    home.add(at(box(1.94, 0.06, 1.74, [0.56, 0.27, 0.17], 0), 0, 1.03, -0.05));
    // A window on the night.
    home.add(at(panel(0.44, 0.5, 0.012, [0.16, 0.24, 0.5]), 0.42, 0.6, -0.772));
    home.add(at(panel(0.5, 0.03, 0.02, wood), 0.42, 0.6, -0.768), at(panel(0.03, 0.56, 0.02, wood), 0.42, 0.6, -0.768));
    home.add(at(panel(0.5, 0.03, 0.02, wood), 0.42, 0.865, -0.768), at(panel(0.5, 0.03, 0.02, wood), 0.42, 0.335, -0.768));
    home.add(at(panel(0.03, 0.56, 0.02, wood), 0.185, 0.6, -0.768), at(panel(0.03, 0.56, 0.02, wood), 0.655, 0.6, -0.768));
    home.add(at(dot(0.035, [0.95, 0.95, 0.85]), 0.52, 0.72, -0.765));
    // A rug, a lamp on a little table, and a plant.
    home.add(at(cylinder(0.52, 0.012, [0.5, 0.13, 0.16], 0), 0, 0.006, 0.02));
    home.add(at(cylinder(0.4, 0.014, [0.62, 0.42, 0.2], 0), 0, 0.007, 0.02));
    home.add(at(box(0.18, 0.22, 0.18, wood, 0.2), -0.6, 0.11, -0.52));
    home.add(at(dot(0.03, [1, 0.86, 0.55]), -0.6, 0.27, -0.52));
    this._lamp = this._spark(home, 0.7, [1, 0.72, 0.36], { strength: 0.42, falloff: 1.8 }, [-0.6, 0.27, -0.5]);
    home.add(at(cylinder(0.07, 0.11, [0.5, 0.26, 0.18], 0.1), 0.62, 0.055, -0.55));
    for (const [x, z, lean] of [[0, 0, 0], [0.04, 0.02, 0.35], [-0.04, -0.01, -0.35]]) {
      const leaf = at(cone(0.05, 0.3, [0.1, 0.36, 0.16], 0.2), 0.62 + x, 0.25, -0.55 + z);
      leaf.rotation.z = lean;
      home.add(leaf);
    }

    // Thin clouds high above the roof.
    for (let i = 0; i < 9; i++) {
      const cloud = assets.glowDisc(2.2 + 2.4 * random(), [0.8, 0.85, 0.98], { strength: 0.5, falloff: 1.4 });
      cloud.position.set(4 * random() - 2, 8 + 5 * random(), 4 * random() - 2);
      home.add(cloud);
    }

    this._buildFigure(home);
  }

  /** Someone sitting cross-legged on a cushion, in plain white clothes. */
  _buildFigure(home) {
    const figure = new THREE.Group();
    figure.position.y = 0.06;
    home.add(at(cylinder(0.27, 0.06, [0.3, 0.27, 0.6], 0.1), 0, 0.03, 0));

    // Legs, crossed in front.
    figure.add(at(blob(0.165, 0.078, 0.15, CLOTH), 0, 0.1, 0.02));
    for (const side of [-1, 1]) {
      limb(figure, [side * 0.07, 0.1, 0.04], [side * 0.215, 0.085, 0.17], 0.058, CLOTH);
      limb(figure, [side * 0.215, 0.075, 0.17], [-side * 0.05, 0.06, 0.24], 0.047, CLOTH);
      figure.add(at(blob(0.04, 0.022, 0.03, SKIN, 0.25), -side * 0.09, 0.05, 0.255));
    }

    // Body and arms; the hands rest in the lap.
    this._chest = new THREE.Group();
    this._chest.add(at(blob(0.127, 0.19, 0.097, CLOTH), 0, 0.3, 0));
    this._chest.add(at(blob(0.168, 0.06, 0.088, CLOTH), 0, 0.42, 0));
    figure.add(this._chest);
    for (const side of [-1, 1]) {
      limb(figure, [side * 0.162, 0.415, 0], [side * 0.207, 0.245, 0.035], 0.043, CLOTH);
      limb(figure, [side * 0.207, 0.245, 0.035], [side * 0.05, 0.155, 0.165], 0.037, CLOTH);
      figure.add(at(blob(0.045, 0.022, 0.034, SKIN, 0.25), side * 0.02, 0.147 + (side > 0 ? 0.012 : 0), 0.182));
    }

    // Head.
    const head = new THREE.Group();
    head.add(at(cylinder(0.034, 0.07, SKIN, 0.25), 0, 0.485, 0));
    head.add(at(blob(0.082, 0.094, 0.086, SKIN, 0.25), 0, 0.585, 0.005));
    head.add(at(blob(0.089, 0.086, 0.093, HAIR, 0.35), 0, 0.612, -0.014));
    for (const side of [-1, 1]) head.add(at(blob(0.014, 0.022, 0.016, SKIN, 0.25), side * 0.083, 0.58, 0));
    head.add(at(blob(0.011, 0.014, 0.012, SKIN, 0.25), 0, 0.57, 0.09));
    head.add(at(blob(0.02, 0.0032, 0.004, [0.5, 0.2, 0.18], 0), 0, 0.543, 0.079));
    this._eyes = [-1, 1].map(side => {
      const eye = at(blob(0.014, 0.012, 0.006, DARK, 0.5), side * 0.031, 0.589, 0.079);
      head.add(eye);
      return eye;
    });
    figure.add(head);
    home.add(figure);

    // The glow of a soul at peace, and the way up.
    this._aura = this._spark(home, 1.7, WARM_WHITE, { strength: 0.4, falloff: 1.5 }, [0, 0.46, -0.14]);
    this._aura.renderOrder = -1;
    this._column = glowSprite(1, WARM_WHITE, { strength: 0.5, falloff: 1.6 });
    this._column.scale.set(0.3, 3.6, 1);
    this._column.position.set(0, 2.5, 0);
    home.add(this._column);
    this.billboards.push(this._column);
  }

  _buildSolar() {
    const solar = this._addSet('solar');
    const sun = this.addSun(SUN.radius);
    solar.add(sun.root);
    this._orbitMaterial = new THREE.MeshBasicMaterial({ color: 0x8f98b8, transparent: true, opacity: 0, depthWrite: false });
    this._spinning = [];
    for (const body of PLANETS) {
      const node = this.addBody(new BodyNode(body), solar);
      const x = PLANET_SIDE[body.id], z = Math.sqrt(body.orbitRadius ** 2 - x * x);
      node.root.position.set(x, 0, body.id === 'earth' ? -z : z);
      this._spinning.push(node);
      solar.add(new THREE.Mesh(assets.tube(body.orbitRadius, 0.0006), this._orbitMaterial));
      if (body.id === 'earth') {
        this._earth = node;
        const moon = this.addBody(new BodyNode(MOON), node.root);
        moon.root.position.set(-0.035, 0.004, 0.022);
      }
    }
    // From far away the whole solar system is one speck of light.
    this._sunSpeck = this._spark(solar, 1, [1, 0.92, 0.72], { strength: 1, falloff: 3, core: 1 });
  }

  _buildGalaxy() {
    const set = this._addSet('galaxy');
    this._galaxy = new GalaxyNode('spiral', 1, { stars: 5200, seed: 7 });
    set.add(this._galaxy.root);
    this.billboards.push(...this._galaxy.billboards);
    this._galaxySpeck = this._spark(set, 1, [0.86, 0.9, 1], { strength: 1, falloff: 3, core: 1 });
  }

  _buildCosmos() {
    const set = this._addSet('cosmos');
    const generator = new SeededGenerator(404);
    const random = () => generator.next();
    const inBall = reach => {
      const z = random() * 2 - 1, angle = random() * 2 * Math.PI, flat = Math.sqrt(1 - z * z);
      return v3(flat * Math.cos(angle), z, flat * Math.sin(angle)).multiplyScalar(reach * Math.cbrt(random()));
    };
    // Galaxies beyond counting, each one a dot from here.
    for (const tint of [[0.78, 0.86, 1], [1, 0.93, 0.78], [1, 0.8, 0.62]]) {
      const points = [];
      for (let i = 0; i < 340; i++) points.push({ position: inBall(1), size: 0.002 + 0.004 * random() });
      set.add(assets.starCloud(points, tint));
    }
    // A few near enough to show their shapes.
    this._heroes = [];
    const kinds = ['spiral', 'barred', 'spiral', 'irregular', 'spiral', 'barred', 'spiral', 'irregular', 'spiral'];
    kinds.forEach((kind, index) => {
      const galaxy = new GalaxyNode(kind, 0.06 + 0.06 * random(), { stars: 260, seed: 50 + index });
      const side = index % 2 ? 1 : -1;
      galaxy.root.position.set(side * (0.17 + 0.22 * random()), -0.08 - 0.25 * random(), -0.35 + index * 0.16);
      galaxy.root.rotation.set(0.4 + 1.2 * random(), random() * 3, random());
      set.add(galaxy.root);
      this.billboards.push(...galaxy.billboards);
      this._heroes.push(galaxy);
    });
    this._cosmosGlow = this._spark(set, 3.4, [0.6, 0.66, 1], { strength: 0.16, falloff: 1.5 });
    this._cosmosGlow.renderOrder = -2;
  }

  _buildAngels() {
    const sky = worldOfLight([0.47, 0.58, 0.9]);
    const pools = new THREE.Group();
    const set = this._addSet('angels', sky, pools);
    const generator = new SeededGenerator(77);
    const random = () => generator.next();

    // Pools of brighter light all around.
    const tints = [[1, 1, 1], [1, 0.97, 0.88], [0.95, 0.93, 1], [1, 1, 1], [0.93, 0.97, 1], [1, 0.94, 0.96]];
    tints.forEach((tint, index) => {
      const angle = index * 1.05 + 0.4, lift = (index % 3 - 1) * 9;
      this._spark(pools, 30, tint, { strength: index % 2 ? 0.3 : 0.45, falloff: 1.5 }, [Math.sin(angle) * 24, lift, -Math.cos(angle) * 24]);
    });
    this._spark(pools, 30, [1, 1, 1], { strength: 0.75, falloff: 1.5 }, [0, 5, -22]);

    // The angels, on either side of the way through.
    this._angels = [];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const home = [side * (0.34 + 0.4 * random()), -0.45 + 0.9 * random(), -0.3 + i * 0.62 + 0.2 * random()];
      const size = 0.85 + 0.4 * random();
      const angel = this._buildAngel(size);
      angel.position.set(...home);
      set.add(angel);
      this.billboards.push(angel);
      this._angels.push({ angel, home, phase: random() * 6.28 });
    }
    const motes = [];
    for (let i = 0; i < 260; i++) {
      motes.push({ position: v3(3 * random() - 1.5, 2.4 * random() - 1.2, -2 + 11 * random()), size: 0.003 + 0.006 * random() });
    }
    set.add(assets.starCloud(motes, [1, 0.96, 0.8], { additive: false }));
  }

  /** A being of light: robe, head, wings and a golden halo. It is flat and always faces the camera. */
  _buildAngel(size) {
    const angel = new THREE.Group();
    const gold = [1, 0.93, 0.72];
    const part = (wide, tall, x, y, turn, tint, options, order) => {
      const sprite = glowSprite(1, tint, options);
      sprite.scale.set(wide, tall, 1);
      sprite.position.set(x, y, 0);
      sprite.rotation.z = turn;
      sprite.renderOrder = order;
      angel.add(sprite);
    };
    part(1.15, 1.15, 0, 0.02, 0, [1, 1, 1], { strength: 0.5, falloff: 1.6 }, 1);
    for (const side of [-1, 1]) {
      part(0.46, 0.17, side * 0.21, 0.14, side * 0.62, [1, 1, 1], { strength: 0.95, falloff: 1.3, core: 0.7 }, 2);
      part(0.32, 0.12, side * 0.18, 0.02, side * 0.3, [1, 1, 1], { strength: 0.85, falloff: 1.3, core: 0.6 }, 2);
    }
    part(0.26, 0.56, 0, -0.07, 0, [1, 1, 1], { strength: 1, falloff: 1.25, core: 1 }, 3);
    part(0.135, 0.135, 0, 0.25, 0, [1, 1, 1], { strength: 1, falloff: 1.7, core: 1 }, 4);
    const halo = new THREE.Mesh(assets.annulus(0.05, 0.062, 48), assets.line([1, 0.82, 0.36]));
    halo.rotation.x = 1.25;
    halo.position.set(0, 0.345, 0);
    halo.renderOrder = 5;
    angel.add(halo);
    angel.scale.setScalar(size);
    return angel;
  }

  _buildParamdham() {
    const sky = worldOfLight([0.5, 0.03, 0.015]);
    const pools = new THREE.Group();
    const set = this._addSet('paramdham', sky, pools);
    const generator = new SeededGenerator(108);
    const random = () => generator.next();

    // Deep red light everywhere, glowing warmer around the Supreme Soul.
    const tints = [[1, 0.12, 0.03], [0.85, 0.06, 0.02], [1, 0.18, 0.04], [0.7, 0.04, 0.02], [0.95, 0.1, 0.03], [0.9, 0.14, 0.03]];
    tints.forEach((tint, index) => {
      const angle = index * 1.05 + 0.2, lift = (index % 3 - 1) * 10;
      this._spark(pools, 36, tint, { strength: 0.45, falloff: 1.5 }, [Math.sin(angle) * 24, lift, -Math.cos(angle) * 24]);
    });
    this._spark(set, 12, [1, 0.3, 0.06], { strength: 0.5, falloff: 1.5 }, [0, 1.5, -5]);
    this._spark(set, 4.5, [1, 0.6, 0.18], { strength: 0.7, falloff: 1.7 }, [SUPREME[0], SUPREME[1], -1.2]);
    // The edge of the realm, far below: clouds of gold, where the red light meets the white.
    const gold = [[1, 0.78, 0.2], [1, 0.9, 0.5], [1, 0.66, 0.12], [1, 0.84, 0.35], [1, 0.72, 0.16]];
    gold.forEach((tint, index) => {
      const angle = index * 1.26 + 0.5, reach = index ? 5.5 : 0;
      this._spark(set, 11, tint, { strength: 0.8, falloff: 1.5 }, [Math.sin(angle) * reach, -7.5 - (index % 2) * 1.5, 1 - Math.cos(angle) * reach]);
    });

    // All the souls, like a tree of tiny stars spreading out below the Supreme Soul.
    const far = [];
    this._souls = [];
    for (let i = 0; i < 330; i++) {
      const y = -1.9 + 2.75 * random();
      const reach = (0.22 + (SUPREME[1] - y) * 0.72) * Math.sqrt(random()), angle = random() * 2 * Math.PI;
      const position = [Math.cos(angle) * reach, y, Math.sin(angle) * reach * 0.8 - 0.5];
      // Keep the way between the visiting soul and the Supreme Soul clear.
      if (Math.abs(position[0]) < 0.2 && position[2] > -0.35) continue;
      if (i % 9 === 0) {
        const soul = this._spark(set, 0.055 + 0.04 * random(), [1, 0.8, 0.4], { strength: 1, falloff: 2.6, core: 0.8 }, position);
        this._souls.push({ soul, size: soul.scale.x, phase: random() * 6.28 });
      } else {
        far.push({ position: v3(...position), size: 0.006 + 0.008 * random() });
      }
    }
    set.add(assets.starCloud(far, [1, 0.74, 0.3]));

    // The Supreme Soul: a point of pure white light in a soft round glow, radiant and still.
    this._supreme = lightPoint({
      core: 0.22, halo: 1.5, haloTint: [1, 0.93, 0.7], tint: [1, 0.98, 0.9], rayStrength: 0.45,
      rays: [[1.5, 0.035], [0.8, 0.025], [1.1, 0.03], [0.8, 0.025], [1.5, 0.035], [0.8, 0.025], [1.1, 0.03], [0.8, 0.025]],
    });
    this._supreme.group.position.set(...SUPREME);
    set.add(this._supreme.group);
    this.billboards.push(this._supreme.group);
    this._waves = [0, 1, 2].map(() => {
      const ring = ringOfLight([1, 0.95, 0.78]);
      this._supreme.group.add(ring.holder);
      return ring;
    });

    // Light flowing down to the visiting soul.
    this._beam = glowSprite(1, WARM_WHITE, { strength: 0.5, falloff: 1.5 });
    this._beam.renderOrder = 4;
    set.add(this._beam);
    this.billboards.push(this._beam);
    this._drops = Array.from({ length: 9 }, (_, index) => {
      const drop = this._spark(set, 0.1, [1, 0.98, 0.88], { strength: 1, falloff: 2.4, core: 1 });
      drop.renderOrder = 5;
      return { drop, phase: index / 9 };
    });
  }

  _buildSoul() {
    this._soul = lightPoint({ core: 0.055, halo: 0.36, rays: [[0.62, 0.02], [0.3, 0.013], [0.62, 0.02], [0.3, 0.013]] });
    this.root.add(this._soul.group);
    this.billboards.push(this._soul.group);
    this._rings = [0, 1, 2].map(() => {
      const ring = ringOfLight(SOUL_WHITE);
      this._soul.group.add(ring.holder);
      return ring;
    });
    // Looking inwards: the outside world dims behind the soul's light. Drawn over the room, under the light.
    this._inner = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(0.015, 0.02, 0.07, THREE.SRGBColorSpace), transparent: true, opacity: 0, depthTest: false, depthWrite: false,
    }));
    this._inner.scale.setScalar(60);
    this._inner.renderOrder = 4;
    this._inner.visible = false;
    this.root.add(this._inner);
    this.billboards.push(this._inner);
  }

  // ---------------------------------------------------------------- The film

  _apply() {
    const time = this._time;
    const chapter = chapterAt(time), tau = time - chapter.start;
    const f = clamp(tau / chapter.length, 0, 1);
    this.veil = { color: [0, 0, 0], alpha: 0 };
    this.reach = 0;
    this._ripple = 0;
    this._inward = 0;
    // The soul comes away from the Supreme Soul brighter than it arrived.
    const stay = chapterById('supreme');
    this._full = ramp(time, stay.start + 23, stay.start + 130);

    switch (chapter.id) {
      case 'leave': this._journey(f); break;
      case 'earth': this._journey(1 + f); break;
      case 'planets': this._journey(2 + f); break;
      case 'stars': this._journey(3 + f); break;
      case 'angels': this._journey(4 + f); break;
      case 'home': this._journey(5 + f); break;
      case 'supreme': this._paramdham(1, tau, chapter); break;
      case 'return': this._journey(returnJourney(tau)); break;
      case 'awake': this._wake(tau, f); break;
      default: this._room(time);
    }
    // The picture fades in at the very start.
    const opening = 1 - ramp(time, 0.2, 2.6);
    if (opening > this.veil.alpha) this.veil = { color: [0, 0, 0], alpha: opening };
    this._animate();
  }

  _camera(yaw, pitch, distance) {
    this.pose = { yaw, pitch, distance };
  }

  /** Put the soul's light at a place on the stage, at a size (1 = as it is in flight). */
  _showSoul(position, size) {
    const { group } = this._soul;
    group.visible = size > 0.003;
    group.position.set(...position);
    this._soulSize = size;
  }

  /** How the meditator looks: eyes 0 closed to 1 open, and the strength of the glow around them and the way up. */
  _showFigure({ eyes, aura, column }) {
    for (const eye of this._eyes) eye.scale.y = 0.0028 + 0.0092 * eyes;
    this._aura.visible = aura > 0.01;
    setGlow(this._aura, 0.4 * aura);
    this._column.visible = column > 0.01;
    setGlow(this._column, 0.5 * column);
  }

  /** Sitting, finding the light within, and wishing to go home. */
  _room(time) {
    this._use('home');
    const [x, y, z, yaw, pitch, distance] = ROOM_CAMERA(time);
    this._place('home', 1, [x, y, z]);
    this._camera(yaw, pitch, distance);

    const star = ramp(time, when('light', 0.28), when('light', 0.6));
    const inward = ramp(time, when('soul', 0.08), when('soul', 0.32)) * (1 - 0.8 * ramp(time, when('soul', 0.68), when('soul', 0.9)));
    const aura = ramp(time, when('soul', 0.6), when('soul', 0.95));
    this._showFigure({
      eyes: 1 - ramp(time, when('sit', 0.55), when('sit', 0.68)),
      aura,
      column: ramp(time, when('wish', 0.35), when('wish', 0.9)),
    });
    this._showSoul([FOREHEAD[0] - x, FOREHEAD[1] - y, FOREHEAD[2] - z], 0.38 * star * (1 + 0.5 * inward));
    this._ripple = Math.max(inward, 0.5 * aura);
    this._inward = inward;
    setGlow(this._lamp, 0.42 * (1 - 0.6 * inward));
  }

  /** Back in the body: the eyes open. */
  _wake(tau, f) {
    this._use('home');
    const [x, y, z, yaw, pitch, distance] = WAKE_CAMERA(f);
    this._place('home', 1, [x, y, z]);
    this._camera(yaw, pitch, distance);
    this._showFigure({ eyes: ramp(tau, 14.5, 17.5), aura: 0.75, column: 0 });
    this._showSoul([FOREHEAD[0] - x, FOREHEAD[1] - y, FOREHEAD[2] - z], 0.38 * (1 - 0.35 * ramp(tau, 16, 30)));
    setGlow(this._lamp, 0.42);
  }

  /** Any moment of the flight, out or back. */
  _journey(j) {
    this.veil = veilAt(j);
    if (j < 1) this._leave(j);
    else if (j < 3) this._solar(j - 1);
    else if (j < 3.5) this._milkyWay((j - 3) * 2);
    else if (j < 4) this._farGalaxies((j - 3.5) * 2);
    else if (j < 5) this._amongAngels(j - 4);
    else this._paramdham(Math.min(j - 5, 1));
  }

  _leave(f) {
    this._use('home');
    const soul = LEAVE_SOUL(f);
    // The camera lets go of the body and follows the soul.
    const anchor = mix3(HEAD, soul, smooth(f / 0.22));
    const size = Math.exp(Math.log(0.3) * ramp(f, 0.5, 1));
    this._place('home', size, anchor);
    this._camera(...LEAVE_CAMERA(f));
    this._showFigure({ eyes: 0, aura: 1 - 0.7 * ramp(f, 0, 0.3), column: 1 - ramp(f, 0.1, 0.4) });
    this._showSoul(soul.map((value, k) => (value - anchor[k]) * size), mix(0.38, 1, ramp(f, 0, 0.5)));
    setGlow(this._lamp, 0.42);
  }

  _solar(g) {
    this._use('solar');
    const [x, y, z, logSize] = SOLAR_PATH(g);
    const size = Math.exp(logSize);
    this._place('solar', size, [x, y, z], ramp(g, 1.4, 1.95));
    this._camera(...SOLAR_CAMERA(g));
    this._showSoul([0, 0, 0], 1);
    this._orbitMaterial.opacity = 0.55 * (1 - ramp(size, 1.2, 3.2));
    const far = 1 - ramp(size, 0.08, 0.4);
    this._sunSpeck.visible = far > 0.01;
    this._sunSpeck.scale.setScalar(0.07 / size);
    setGlow(this._sunSpeck, far);
  }

  _milkyWay(g) {
    this._use('galaxy');
    const [x, y, z, logSize] = GALAXY_PATH(g);
    const size = Math.exp(logSize);
    this._place('galaxy', size, [x, y, z], 0.9 * ramp(g, 0.55, 1));
    this._camera(0, mix(0.55, 0.62, g), 1.6);
    this._showSoul([0, 0, 0], 1);
    const far = 1 - ramp(size, 0.1, 0.4);
    this._galaxySpeck.visible = far > 0.01;
    this._galaxySpeck.scale.setScalar(0.07 / size);
    setGlow(this._galaxySpeck, far);
  }

  _farGalaxies(g) {
    this._use('cosmos');
    const [x, y, z, logSize] = COSMOS_PATH(g);
    this._place('cosmos', Math.exp(logSize), [x, y, z]);
    this._camera(0, mix(0.6, 0.3, g), 1.6);
    this._showSoul([0, 0, 0], 1);
  }

  _amongAngels(f) {
    this._use('angels');
    this._place('angels', 1, [0, 0.05 * Math.sin(f * 5), mix(-1, 7.2, f)]);
    this._camera(0.05 * Math.sin(f * 3), mix(0.06, 0, f), 1.6);
    this._showSoul([0, 0, 0], 1);
  }

  /**
   * Arriving in Paramdham (`f` 0...1), and with `tau` the seconds spent before the Supreme Soul.
   * The camera follows the soul in, then draws back to hold the soul and the Supreme Soul together.
   */
  _paramdham(f, tau = null, chapter = null) {
    this._use('paramdham');
    const soul = ARRIVAL(f);
    const anchor = mix3(soul, BETWEEN, ramp(f, 0.72, 1));
    this._place('paramdham', 1, anchor);
    const [yaw, pitch, distance] = ARRIVAL_CAMERA(f);
    const sway = tau === null ? 0 : ramp(tau, 0, 12) * (1 - ramp(tau, chapter.length - 12, chapter.length));
    this._camera(yaw + 0.07 * sway * Math.sin((tau || 0) * 0.08), pitch + 0.025 * sway * Math.sin((tau || 0) * 0.11), distance);
    this._showSoul(soul.map((value, k) => value - anchor[k]), 1);
    this.reach = 1.3 * ramp(f, 0.6, 1);

    // Peace and love pour down as light, in a fuller wave with each thing the soul asks for.
    let flow = 0, wave = 0;
    if (tau !== null) {
      const lines = chapter.lines;
      flow = ramp(tau, lines[2].at + 1, lines[2].at + 8) * (1 - 0.65 * ramp(tau, chapter.length - 14, chapter.length));
      for (const line of [lines[3], lines[4], lines[5], lines[6]]) {
        wave = Math.max(wave, ramp(tau, line.at + 1, line.at + 3) * (1 - ramp(tau, line.at + 5, line.at + 12)));
      }
    }
    this._flow = flow;
    this._wave = wave;
    this._soulPlace = soul;
  }

  /** Everything that moves by itself: breathing, twinkling, turning. */
  _animate() {
    const t = this._clock;
    const breath = Math.sin(t * 0.9);
    this._chest.scale.set(1 + 0.012 * breath, 1 + 0.008 * breath, 1 + 0.03 * breath);
    this._chest.position.y = 0.003 * breath;

    // The soul: a steady point with slowly turning rays, a little brighter once it is full.
    const full = this._full, size = this._soulSize * (1 + 0.04 * Math.sin(t * 2.3));
    const { group, halo, rays } = this._soul;
    group.scale.setScalar(size);
    rays.rotation.z = t * 0.12;
    this._inner.visible = this._inward > 0.01;
    this._inner.position.copy(group.position);
    this._inner.material.opacity = 0.88 * this._inward;
    halo.scale.setScalar(0.36 * (1 + 0.6 * full + 0.05 * Math.sin(t * 1.7)));
    this._rings.forEach((ring, index) => {
      const u = (t / 4.5 + index / 3) % 1;
      ring.set((0.03 + 0.2 * u) * this.pose.distance / Math.max(size, 0.01), this._ripple * 0.5 * Math.sin(Math.PI * u) * (1 - u));
    });

    if (this._scene === 'solar') {
      for (const node of this._spinning) node.spinAngle = t * (node.body.id === 'earth' ? 0.05 : 0.12);
      this._earth.cloudAngle = t * 0.015;
      this.sun.globe.rotation.y = t * 0.05;
    } else if (this._scene === 'galaxy') {
      this._galaxy.spin.rotation.y = t * 0.02;
    } else if (this._scene === 'cosmos') {
      for (const galaxy of this._heroes) galaxy.spin.rotation.y = t * 0.05;
    } else if (this._scene === 'angels') {
      for (const { angel, home, phase } of this._angels) {
        angel.position.set(home[0] + 0.03 * Math.sin(t * 0.4 + phase), home[1] + 0.05 * Math.sin(t * 0.6 + phase * 2), home[2]);
      }
    } else if (this._scene === 'paramdham') {
      const supreme = this._supreme;
      supreme.rays.rotation.z = -t * 0.035;
      supreme.core.scale.setScalar(0.22 * (1 + 0.06 * Math.sin(t * 0.9)));
      supreme.halo.scale.setScalar(1.5 * (1 + 0.05 * Math.sin(t * 0.9) + 0.25 * this._wave));
      this._waves.forEach((ring, index) => {
        const u = (t / 7 + index / 3) % 1;
        ring.set(0.25 + 1.6 * u, 0.3 * Math.sin(Math.PI * u) * (1 - u));
      });
      for (const { soul, size: own, phase } of this._souls) soul.scale.setScalar(own * (1 + 0.15 * Math.sin(t * 0.8 + phase)));

      // The beam and the drops of light travelling down it.
      const flow = this._flow, wave = this._wave, to = this._soulPlace;
      const length = Math.hypot(SUPREME[0] - to[0], SUPREME[1] - to[1], SUPREME[2] - to[2]);
      this._beam.visible = flow > 0.01;
      this._beam.position.set((SUPREME[0] + to[0]) / 2, (SUPREME[1] + to[1]) / 2, (SUPREME[2] + to[2]) / 2);
      this._beam.scale.set(0.34 + 0.2 * wave, length * 1.15, 1);
      setGlow(this._beam, flow * (0.3 + 0.3 * wave));
      for (const { drop, phase } of this._drops) {
        const u = (t * 0.16 + phase) % 1;
        drop.visible = flow > 0.01;
        drop.position.set(mix(SUPREME[0], to[0], u), mix(SUPREME[1], to[1], u), mix(SUPREME[2], to[2], u));
        drop.scale.setScalar((0.13 - 0.07 * u) * (1 + 0.7 * wave));
        setGlow(drop, flow * Math.sin(Math.PI * u));
      }
    }
  }
}
