// The asteroid belt, the International Space Station, the James Webb Space Telescope and Voyager 1.
// A port of SpaceObjects.swift. Spacecraft are modelled in real metres and then scaled up hugely,
// so their own proportions are about right even though they are giants next to the planets.
import * as THREE from 'three';
import * as assets from './assets.js';
import { SeededGenerator, v3, quat } from './util.js';

const GREY = [0.66, 0.68, 0.72], WHITE = [0.94, 0.94, 0.93], DARK = [0.16, 0.16, 0.2], GOLD = [1, 0.74, 0.2];
const PANEL = [0.13, 0.2, 0.52], COPPER = [0.86, 0.6, 0.28], SILVER = [0.8, 0.82, 0.88], ROSE = [0.86, 0.64, 0.7];

/** Collects simple shapes into one mesh per paint (a colour and how shiny it is). */
class ShapeKit {
  constructor() {
    this.layers = new Map();
    this.paint(GREY);
  }

  paint(color, shine = 0.3) {
    const key = `${color}|${shine}`;
    if (!this.layers.has(key)) this.layers.set(key, { color, shine, positions: [], normals: [] });
    this.layer = this.layers.get(key);
    return this;
  }

  /** Corners run anticlockwise seen from the front. Without `normals` the face is flat. */
  triangle(a, b, c, normals = null) {
    const flat = normals ? null : v3().subVectors(b, a).cross(v3().subVectors(c, a)).normalize();
    [a, b, c].forEach((p, i) => {
      const n = flat || normals[i];
      this.layer.positions.push(p.x, p.y, p.z);
      this.layer.normals.push(n.x, n.y, n.z);
    });
  }

  quad(a, b, c, d, normals = null) {
    this.triangle(a, b, c, normals && [normals[0], normals[1], normals[2]]);
    this.triangle(a, c, d, normals && [normals[0], normals[2], normals[3]]);
  }

  box(center, size) {
    const p = (x, y, z) => v3(center.x + x * size.x / 2, center.y + y * size.y / 2, center.z + z * size.z / 2);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
  }

  /** A closed cylinder, cone or prism between two points. Ten sides or fewer are drawn with flat faces. */
  rod(from, to, r1, r2 = r1, sides = 16) {
    const { u, v, w } = frame(v3().subVectors(to, from));
    const out = [], a = [], b = [];
    for (let j = 0; j <= sides; j++) {
      const t = 2 * Math.PI * j / sides;
      const n = v3().addScaledVector(u, Math.cos(t)).addScaledVector(v, Math.sin(t));
      out.push(n);
      a.push(from.clone().addScaledVector(n, r1));
      b.push(to.clone().addScaledVector(n, r2));
    }
    const back = w.clone().negate();
    for (let j = 0; j < sides; j++) {
      this.quad(a[j], a[j + 1], b[j + 1], b[j], sides > 10 ? [out[j], out[j + 1], out[j + 1], out[j]] : null);
      this.triangle(to, b[j], b[j + 1], [w, w, w]);
      this.triangle(from, a[j + 1], a[j], [back, back, back]);
    }
  }

  /** A bowl that opens towards `axis`, visible from both sides. */
  dish(center, axis, radius, depth, sides = 32, rings = 6) {
    const { u, v, w } = frame(axis);
    const at = (i, j) => {
      const t = i / rings, angle = 2 * Math.PI * j / sides;
      const out = v3().addScaledVector(u, Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      return {
        p: center.clone().addScaledVector(out, radius * t).addScaledVector(w, depth * t * t),
        n: w.clone().multiplyScalar(radius).addScaledVector(out, -2 * depth * t).normalize(),
      };
    };
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < sides; j++) {
        const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        this.quad(...c.map(x => x.p), c.map(x => x.n));
        c.reverse();
        this.quad(...c.map(x => x.p), c.map(x => x.n.clone().negate()));
      }
    }
  }

  /** A thin flat sheet, visible from both sides. */
  sheet(points) {
    for (let i = 1; i < points.length - 1; i++) {
      this.triangle(points[0], points[i], points[i + 1]);
      this.triangle(points[0], points[i + 1], points[i]);
    }
  }

  build() {
    const group = new THREE.Group();
    for (const { color, shine, positions, normals } of this.layers.values()) {
      if (!positions.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      group.add(new THREE.Mesh(geometry, assets.craftMaterial(color, shine)));
    }
    return group;
  }
}

/** Two directions across `axis`, so that u, v and w form a right-handed set. */
function frame(axis) {
  const w = axis.clone().normalize();
  const u = v3().crossVectors(w, Math.abs(w.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)).normalize();
  return { u, v: v3().crossVectors(w, u), w };
}

/**
 * Something to visit that is not a globe. `focus` says how the camera looks at it:
 * `yaw` is measured from the line to the Sun, or from the line away from `awayFrom` if that is set.
 */
export class SpaceObject {
  constructor(id, model, { distance, yaw, pitch, pickRadius, awayFrom = null }) {
    this.id = id;
    this.root = new THREE.Group();
    this.model = model;
    this.root.add(model);
    this.pickRadius = pickRadius;
    this.focus = { object: this.root, distance, yaw, pitch, awayFrom };
  }
}

function basis(x, y, z) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// ---------------------------------------------------------------- International Space Station

/** Local axes: y away from Earth, z the way it flies, x along the truss. */
export function spaceStation(earth) {
  const kit = new ShapeKit();
  kit.paint(GREY).box(v3(0, 3.2, 0), v3(100, 2.6, 2.6));
  for (const x of [-48.5, -33, 33, 48.5]) {
    for (const side of [-1, 1]) {
      // One wing: two long blankets of solar cells with a mast between them.
      for (const dx of [-3, 3]) {
        kit.paint(PANEL, 0.6).box(v3(x + dx, 3.2, side * 20), v3(5.4, 0.3, 33));
        kit.paint(COPPER, 0.4);
        for (let i = 0; i <= 8; i++) kit.box(v3(x + dx, 3.2, side * (3.6 + i * 4.1)), v3(5.6, 0.5, 0.4));
      }
      kit.paint(WHITE).box(v3(x, 3.2, side * 19), v3(0.5, 0.8, 36));
    }
  }
  kit.paint(WHITE);
  for (const x of [-18, -14.5, -11, 11, 14.5, 18]) kit.box(v3(x, 2.6, -13), v3(3, 0.35, 21));   // radiators
  // The rooms, joined end to end.
  kit.rod(v3(0, 0, -4), v3(0, 0, 19), 2.3);
  kit.rod(v3(0, 0, -17), v3(0, 0, -5), 2);
  kit.rod(v3(0, 0, -24), v3(0, 0, -18), 2.1);
  kit.rod(v3(0, 0, -31), v3(0, 0, -24), 2.1, 1.5);
  kit.rod(v3(2, 0, 16), v3(13.5, 0, 16), 2.3);
  kit.rod(v3(-2, 0, 16), v3(-9, 0, 16), 2.3);
  kit.rod(v3(-2, 0, 0), v3(-9, 0, 0), 2.2);
  kit.paint(GREY);
  for (const z of [-17.5, -4.5, 3, 11.5]) kit.rod(v3(0, 0, z - 0.5), v3(0, 0, z + 0.5), 2.45);
  kit.box(v3(16.5, -0.6, 16), v3(5.5, 1.4, 5));
  kit.rod(v3(0, -2, -10), v3(0, -9, -10), 1.3);
  kit.rod(v3(0, 0, 19), v3(0, 0, 24), 2, 1.1);
  kit.paint(PANEL, 0.6);
  for (const x of [-9.5, 9.5]) kit.box(v3(x, 0, -25), v3(14, 0.3, 3.6));

  const model = kit.build();
  model.scale.setScalar(0.006 / 54.5);
  // At the start of its orbit it sits on +X and flies towards -Z.
  model.quaternion.copy(basis(v3(0, 1, 0), v3(1, 0, 0), v3(0, 0, -1)));
  return new SpaceObject('iss', model, { distance: 0.031, yaw: 0.5, pitch: 0.5, pickRadius: 0.007, awayFrom: earth.root });
}

// ---------------------------------------------------------------- James Webb Space Telescope

/** Local axes: y away from the Sun (through the sunshield), z the way the mirror looks. */
export function webbTelescope() {
  const kit = new ShapeKit();
  for (let i = 0; i < 5; i++) {
    const s = 1 - i * 0.035, y = -0.8 + i * 0.4;
    kit.paint(i < 2 ? ROSE : SILVER, 0.7);
    kit.sheet([[1.6, 10.6], [7.1, 1.4], [7.1, -2], [1.6, -10.6], [-1.6, -10.6], [-7.1, -2], [-7.1, 1.4], [-1.6, 10.6]]
      .map(([x, z]) => v3(x * s, y, z * s)));
  }
  // Sun side: the box with the computers, the solar panel and the antenna.
  kit.paint(SILVER).box(v3(0, -1.9, -0.5), v3(3, 1.7, 3));
  kit.paint(PANEL, 0.6).box(v3(0, -2.5, -5), v3(2.4, 0.15, 5.6));
  kit.paint(WHITE).dish(v3(0, -2.9, 0.4), v3(0, -1, 0), 0.6, 0.15, 20, 3);

  // Cold side: the telescope. Eighteen six-sided mirrors in two rings around a dark centre.
  const centre = 5.4, R = 1.32 / Math.sqrt(3);
  kit.paint(DARK, 0.1).rod(v3(0, 0.8, -1), v3(0, 3, -1), 0.7);
  kit.box(v3(0, centre, -0.7), v3(3.6, 4.4, 1));
  kit.box(v3(0, centre - 0.6, -2), v3(2.8, 2.8, 1.8));
  kit.paint(GOLD, 1);
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring === 0 || ring > 2) continue;
      const x = 1.5 * R * q, y = centre + Math.sqrt(3) * R * (r + q / 2);
      // Tipped in slightly, so the mirror is a shallow bowl.
      const lift = 0.045 * ring * ring;
      kit.rod(v3(x, y, -0.15 + lift), v3(x * 0.995, centre + (y - centre) * 0.995, lift), R * 0.96, R * 0.96, 6);
    }
  }
  kit.paint(DARK, 0.2).rod(v3(0, centre, -0.1), v3(0, centre, 1.3), 0.45, 0.3);
  const tip = v3(0, centre, 7);
  for (const foot of [v3(0, centre + 3.2, 0.1), v3(2.6, centre - 2.2, 0.1), v3(-2.6, centre - 2.2, 0.1)]) kit.rod(foot, tip, 0.1, 0.1, 6);
  kit.paint(GOLD, 1).rod(v3(0, centre, 6.95), v3(0, centre, 7.15), 0.45);

  const model = kit.build();
  model.scale.setScalar(0.0065 / 10.6);
  // Earth's direction from the Sun is +X here, so the sunshield faces -X.
  model.quaternion.copy(basis(v3(0, -1, 0), v3(1, 0, 0), v3(0, 0, 1)));
  return new SpaceObject('webb', model, { distance: 0.034, yaw: 1.95, pitch: 0.2, pickRadius: 0.007 });
}

// ---------------------------------------------------------------- Voyager 1

/** Local axes: y the way the big dish points, back towards the Sun and Earth. */
export function voyagerProbe(position) {
  const kit = new ShapeKit();
  kit.paint(WHITE, 0.2).dish(v3(0, 0, 0), v3(0, 1, 0), 1.83, 0.55);
  kit.paint(GREY).rod(v3(0, 0, 0), v3(0, 0.5, 0), 0.3, 0.16);
  for (let i = 0; i < 3; i++) {
    const a = 2 * Math.PI * i / 3;
    kit.rod(v3(Math.cos(a) * 1.2, 0.24, Math.sin(a) * 1.2), v3(0, 1.35, 0), 0.03, 0.03, 6);
    kit.rod(v3(Math.cos(a) * 0.7, -0.3, Math.sin(a) * 0.7), v3(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8), 0.04, 0.04, 6);
  }
  kit.paint(WHITE, 0.2).rod(v3(0, 1.3, 0), v3(0, 1.4, 0), 0.28);
  // The ten-sided body, with the Golden Record on its side.
  kit.paint([0.3, 0.3, 0.35], 0.4).rod(v3(0, -0.8, 0), v3(0, -0.28, 0), 0.92, 0.92, 10);
  const side = v3(0.35, 0, 0.94).normalize();
  kit.paint(GOLD, 1).rod(side.clone().multiplyScalar(0.8).setY(-0.54), side.clone().multiplyScalar(0.98).setY(-0.54), 0.25);
  // Long boom for the magnetometer (shortened), then the camera arm, the power supply and two whip antennas.
  kit.paint(COPPER, 0.2).rod(v3(0.8, -0.5, 0.2), v3(6.4, -0.7, 1.6), 0.05, 0.05, 6);
  kit.paint(WHITE).rod(v3(6.3, -0.7, 1.57), v3(6.6, -0.71, 1.65), 0.13);
  kit.paint(GREY).rod(v3(-0.8, -0.5, 0.1), v3(-3, -0.4, 0.5), 0.07, 0.07, 6);
  kit.paint(WHITE).box(v3(-3.1, -0.5, 0.55), v3(0.55, 0.7, 0.5));
  kit.paint(DARK).rod(v3(-3.25, -0.95, 0.4), v3(-3.25, -0.95, 1.25), 0.15);
  kit.rod(v3(-2.9, -0.95, 0.4), v3(-2.9, -0.95, 1.05), 0.12);
  kit.rod(v3(-0.3, -0.6, -0.8), v3(-0.9, -0.7, -2.1), 0.05, 0.05, 6);
  const arm = v3(-0.42, -0.07, -0.9).normalize(), start = v3(-0.9, -0.7, -2.1);
  for (let i = 0; i < 3; i++) {
    kit.rod(start.clone().addScaledVector(arm, i * 0.62), start.clone().addScaledVector(arm, i * 0.62 + 0.52), 0.21);
  }
  kit.paint(GREY).rod(v3(0.2, -0.7, -0.8), v3(3.2, -1.6, -3.6), 0.025, 0.025, 6);
  kit.rod(v3(0.2, -0.7, 0.8), v3(0.9, -1.9, 5), 0.025, 0.025, 6);

  const model = kit.build();
  model.scale.setScalar(0.012 / 4.5);
  // Dish towards the Sun, Golden Record towards the side the camera visits from.
  const y = position.clone().normalize().negate(), z = v3(y.z, 0, -y.x).normalize();
  model.quaternion.copy(basis(v3().crossVectors(y, z), y, z));
  const object = new SpaceObject('voyager', model, { distance: 0.06, yaw: 1.25, pitch: -0.1, pickRadius: 0.03 });
  object.root.position.copy(position);
  return object;
}

// ---------------------------------------------------------------- Asteroid belt

const GOLDEN = (1 + Math.sqrt(5)) / 2;
const ICO_POINTS = [[-1, GOLDEN, 0], [1, GOLDEN, 0], [-1, -GOLDEN, 0], [1, -GOLDEN, 0], [0, -1, GOLDEN], [0, 1, GOLDEN],
  [0, -1, -GOLDEN], [0, 1, -GOLDEN], [GOLDEN, 0, -1], [GOLDEN, 0, 1], [-GOLDEN, 0, -1], [-GOLDEN, 0, 1]].map(p => v3(...p).normalize());
const ICO_FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/** Vesta, the biggest asteroid: a battered ball with craters. Radius 1. */
function vesta(generator) {
  let points = ICO_POINTS.map(p => p.clone()), faces = ICO_FACES;
  for (let pass = 0; pass < 4; pass++) {
    const middle = new Map(), next = [];
    const mid = (a, b) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!middle.has(key)) {
        middle.set(key, points.length);
        points.push(points[a].clone().add(points[b]).normalize());
      }
      return middle.get(key);
    };
    for (const [a, b, c] of faces) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const random = () => generator.next() * 2 - 1;
  const craters = [];
  for (let i = 0; i < 26; i++) {
    const direction = v3(random(), random(), random());
    craters.push({ direction: direction.lengthSq() > 1e-4 ? direction.normalize() : v3(0, 1, 0), size: 0.12 + Math.pow(generator.next(), 2) * 0.38 });
  }
  points = points.map(p => {
    let r = 1 + 0.035 * Math.sin(p.x * 5 + 1) * Math.sin(p.y * 4 + 2) + 0.02 * Math.sin(p.z * 11 + p.x * 7);
    for (const { direction, size } of craters) {
      const d = p.distanceTo(direction) / size;
      if (d < 1) r -= size * 0.2 * (1 - d * d);
      else if (d < 1.35) r += size * 0.045 * (1 - Math.abs(d - 1.15) / 0.2);
    }
    return p.clone().multiplyScalar(r).multiply(v3(1.05, 0.86, 1));
  });
  const normals = points.map(() => v3());
  for (const face of faces) {
    const [a, b, c] = face.map(i => points[i]);
    const n = v3().subVectors(b, a).cross(v3().subVectors(c, a));
    face.forEach(i => normals[i].add(n));
  }
  normals.forEach(n => n.normalize());
  return { points, faces, normals };
}

export class AsteroidBelt {
  constructor() {
    this.root = new THREE.Group();
    const generator = new SeededGenerator(77);
    // Three lanes; the inner one laps the outer one, as real orbits do. Periods in years.
    this.lanes = [[0.353, 0.364, 3.6, [0.82, 0.73, 0.62]], [0.364, 0.376, 4.6, [0.7, 0.66, 0.62]], [0.376, 0.388, 5.5, [0.76, 0.63, 0.52]]]
      .map(([inner, outer, years, color]) => {
        const kit = new ShapeKit().paint(color, -1);
        for (let i = 0; i < 420; i++) this._rock(kit, generator, inner, outer);
        const group = kit.build();
        this.root.add(group);
        return { group, years };
      });

    const kit = new ShapeKit().paint([0.66, 0.62, 0.57], -1);
    const { points, faces, normals } = vesta(generator);
    for (const [a, b, c] of faces) kit.triangle(points[a], points[b], points[c], [normals[a], normals[b], normals[c]]);
    const model = kit.build();
    model.scale.setScalar(0.0055);
    this.vesta = new SpaceObject('asteroidBelt', model, { distance: 0.05, yaw: 0.75, pitch: 0.2, pickRadius: 0.022 });
    this.vesta.root.position.set(0.3585, 0, 0);
    this.lanes[0].group.add(this.vesta.root);
  }

  _rock(kit, generator, inner, outer) {
    const angle = generator.next() * 2 * Math.PI;
    const radius = inner + (outer - inner) * generator.next();
    const height = (generator.next() + generator.next() - 1) * 0.011;
    const size = 0.001 + Math.pow(generator.next(), 5) * 0.0018;
    const stretch = v3(1, 0.6 + 0.4 * generator.next(), 0.6 + 0.4 * generator.next());
    const axis = v3(generator.next() - 0.5, generator.next() - 0.5 + 0.01, generator.next() - 0.5);
    const turn = quat(generator.next() * 2 * Math.PI, axis);
    const centre = v3(Math.cos(angle) * radius, height, -Math.sin(angle) * radius);
    const points = ICO_POINTS.map(p => p.clone().multiply(stretch).multiplyScalar(size * (0.72 + 0.5 * generator.next()))
      .applyQuaternion(turn).add(centre));
    // Keep the space around Vesta (at angle 0) clear.
    if (Math.abs(centre.z) < 0.011 && centre.x > 0 && inner < 0.36) return;
    for (const [a, b, c] of ICO_FACES) kit.triangle(points[a], points[b], points[c]);
  }

  update(years, dt) {
    for (const lane of this.lanes) lane.group.rotation.y = (4.4 + 2 * Math.PI * years / lane.years) % (2 * Math.PI);
    this.vesta.model.rotation.y += dt * 0.35;
  }
}
