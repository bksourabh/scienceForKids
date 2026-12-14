// Nebulae, a black hole and the Big Bang. A port of DeepSpaceStages.swift.
import * as THREE from 'three';
import { Stage } from './stage.js';
import * as assets from './assets.js';
import { SeededGenerator, col, v3, quat, clamp } from './util.js';

const X_AXIS = v3(1, 0, 0), Y_AXIS = v3(0, 1, 0), Z_AXIS = v3(0, 0, 1);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _p = v3(), _s = v3();

// The iPhone app mixes its glows in linear light and then tone-maps the picture, so a faint glow
// comes out brighter, wider and more saturated there than the same numbers give in the browser.
// These bring the two in line (fitted to screenshots of the app); the Swift numbers stay as written.
// `gain` is a power applied to the strength, `spread` a factor on the falloff, `saturation` a power
// on the colour. Glows that pile up many deep (the nebulae) need less of a lift than single ones.
export const SINGLE_GLOW = { gain: 0.55, spread: 0.7, saturation: 1.5 };
export const PILED_GLOW = { gain: 0.75, spread: 0.8, saturation: 1.3 };

/** `assets.glowSprite` with the Swift colour ([r, g, b]) and numbers, matched to the iPhone's look. */
export function glowSprite(size, colour, { strength = 1, falloff = 2, core = 0 } = {}, look = SINGLE_GLOW) {
  return assets.glowSprite(size, colour.map(c => Math.pow(c, look.saturation)),
    { strength: Math.pow(strength, look.gain), falloff: falloff * look.spread, core });
}

/** Glowing clouds of gas: a star nursery, a dying star's shell and the wreck of an exploded star. */
export class NebulaStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.25, distance: 2.7 };
    this.distanceRange = [0.5, 4.0];
    this._time = 0;
    this._kind = 'nursery';
    /** Camera-facing glows of each cloud; only the cloud on show is turned each frame. */
    this._sprites = { nursery: [], planetary: [], remnant: [] };

    const generator = new SeededGenerator(77);
    const random = () => generator.next();
    const gauss = () => {
      const u = Math.max(random(), 1e-6), v = random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const onSphere = () => {
      const z = random() * 2 - 1, angle = random() * 2 * Math.PI;
      const flat = Math.sqrt(1 - z * z);
      return v3(flat * Math.cos(angle), z, flat * Math.sin(angle));
    };
    const blob = (kind, parent, position, size, colour, strength, falloff = 1.8, core = 0) => {
      const sprite = glowSprite(size, colour, { strength, falloff, core }, PILED_GLOW);
      sprite.position.copy(position);
      parent.add(sprite);
      this._sprites[kind].push(sprite);
    };
    const stars = (parent, count, spread, colour) => {
      const points = [];
      for (let i = 0; i < count; i++) {
        const x = gauss(), y = gauss(), z = gauss();
        // Round dots look bigger than the app's little diamonds of the same radius, hence the 0.8.
        points.push({ position: v3(x, y, z).multiply(spread), size: 0.8 * (0.0022 + 0.004 * Math.pow(random(), 3)) });
      }
      parent.add(assets.starCloud(points, colour));
    };

    // Star nursery: lumpy pink hydrogen with blue dust and newborn stars inside.
    const nursery = new THREE.Group();
    const gasColours = [[1, 0.32, 0.52], [0.88, 0.28, 0.72], [1, 0.45, 0.4], [0.4, 0.55, 1], [0.6, 0.45, 1]];
    const clumps = [v3(-0.42, 0.05, 0), v3(-0.18, 0.2, 0.08), v3(0.05, 0.02, -0.06),
      v3(0.3, 0.16, 0.05), v3(0.42, -0.14, 0), v3(-0.08, -0.22, 0.04)];
    clumps.forEach((clump, index) => {
      for (let i = 0; i < 9; i++) {
        const x = gauss(), y = gauss(), z = gauss() * 0.7;
        const p = v3(x, y, z).multiplyScalar(0.12).add(clump);
        const colour = gasColours[(index + Math.floor(random() * 2.99)) % gasColours.length];
        const size = 0.26 + 0.32 * random();
        blob('nursery', nursery, p, size, colour, 0.2 + 0.14 * random());
      }
    });
    for (let i = 0; i < 7; i++) {
      const clump = clumps[Math.floor(random() * 5.99)];
      const x = gauss(), y = gauss(), z = gauss();
      const p = v3(x, y, z).multiplyScalar(0.07).add(clump);
      blob('nursery', nursery, p, 0.05 + 0.04 * random(), [0.8, 0.88, 1], 1, 3, 1);
    }
    stars(nursery, 170, v3(0.4, 0.22, 0.2), [0.82, 0.9, 1]);

    // Planetary nebula: shells of gas puffed off by a dying Sun-like star.
    const planetary = new THREE.Group();
    for (let i = 0; i < 80; i++) {
      blob('planetary', planetary, onSphere().multiplyScalar(0.26), 0.27, [0.3, 0.95, 0.8], 0.1);
    }
    for (let i = 0; i < 90; i++) {
      blob('planetary', planetary, onSphere().multiplyScalar(0.4), 0.26, [1, 0.4, 0.3], 0.075);
    }
    blob('planetary', planetary, v3(), 0.34, [0.4, 0.6, 1], 0.3);
    blob('planetary', planetary, v3(), 0.07, [0.85, 0.92, 1], 1, 3, 1);
    stars(planetary, 60, v3(0.5, 0.4, 0.4), [1, 1, 1]);

    // Supernova remnant: a ragged, expanding shell of threads.
    const remnant = new THREE.Group();
    const threadColours = [[1, 0.55, 0.25], [1, 0.78, 0.4], [0.35, 0.8, 0.9], [1, 0.4, 0.35]];
    const squash = v3(1.15, 0.85, 1);
    for (let i = 0; i < 120; i++) {
      const direction = onSphere();
      const reach = 0.4 * (0.82 + 0.3 * random());
      const size = 0.15 + 0.13 * random();
      blob('remnant', remnant, direction.multiplyScalar(reach).multiply(squash), size,
        threadColours[Math.floor(random() * 3.99)], 0.17, 1.6);
    }
    blob('remnant', remnant, v3(), 0.75, [0.35, 0.5, 0.95], 0.26, 1.4);
    blob('remnant', remnant, v3(), 0.05, [0.8, 0.9, 1], 1, 3, 1);
    stars(remnant, 60, v3(0.5, 0.4, 0.4), [1, 1, 1]);

    this._clouds = { nursery, planetary, remnant };
    this.root.add(nursery, planetary, remnant);
    this._applyKind();
  }

  /** 'nursery' | 'planetary' | 'remnant' */
  get kind() { return this._kind; }
  set kind(value) {
    if (!this._clouds[value]) return;
    this._kind = value;
    this._applyKind();
  }

  update(dt) {
    this._time += dt;
    const cloud = this._clouds[this._kind];
    cloud.quaternion.setFromAxisAngle(Y_AXIS, this._time * 0.05);
    if (this._kind === 'remnant') cloud.scale.setScalar(1 + 0.035 * Math.sin(this._time * 0.6));
  }

  frame(camera) {
    super.frame(camera);
    // Every glow of a cloud shares one parent, so one turn fits them all.
    const cloud = this._clouds[this._kind];
    cloud.getWorldQuaternion(_q).invert().multiply(camera.getWorldQuaternion(_q2));
    for (const sprite of this._sprites[this._kind]) sprite.quaternion.copy(_q);
  }

  _applyKind() {
    for (const [key, cloud] of Object.entries(this._clouds)) cloud.visible = key === this._kind;
  }
}

/** A black hole with its glowing disc, and a star you can move closer to it. */
export class BlackHoleStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.5, pitch: 0.36, distance: 1.5 };
    this.distanceRange = [0.35, 4.0];

    const r = this.horizon = 0.075;
    this._starDistance = 5;
    this._showStar = false;
    this._starAngle = 0;
    this._orbitTilt = quat(0.35, Z_AXIS);

    // Nothing comes back from inside this sphere, so it is simply black.
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), new THREE.MeshBasicMaterial({ color: 0x000000 })));

    // Hot gas spiralling in: white-hot near the hole, cooler and redder further out.
    const bands = [[[1, 0.96, 0.82], 1], [[1, 0.8, 0.45], 1], [[1, 0.6, 0.25], 0.95],
      [[0.9, 0.38, 0.14], 0.8], [[0.62, 0.2, 0.08], 0.55]];
    const edges = [1.55, 1.95, 2.5, 3.15, 3.8, 4.4];
    bands.forEach(([colour, alpha], index) => {
      this.root.add(new THREE.Mesh(assets.annulus(r * edges[index], r * edges[index + 1], 96), assets.line(colour, alpha)));
    });

    // Light bent right around the hole: we see the far side of the disc as a ring.
    const lens = new THREE.Group();
    const upright = quat(Math.PI / 2, X_AXIS);
    for (const [inner, outer, colour, alpha] of [[1.03, 1.13, [1, 0.93, 0.75], 1], [1.13, 1.5, [1, 0.62, 0.26], 0.6]]) {
      const ring = new THREE.Mesh(assets.annulus(r * inner, r * outer, 96), assets.line(colour, alpha));
      ring.quaternion.copy(upright);
      ring.renderOrder = 1;
      lens.add(ring);
    }
    this.root.add(lens);
    this.billboards.push(lens);

    const haze = glowSprite(r * 13, [1, 0.5, 0.2], { strength: 0.22, falloff: 1.8 });
    haze.renderOrder = -1;
    this.root.add(haze);
    this.billboards.push(haze);

    // Specks of gas riding the disc, faster the closer in they are.
    const generator = new SeededGenerator(9);
    const count = 70;
    this._gas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 10, 8), assets.glow(1), count);
    this._gas.frustumCulled = false;
    this._gasRadius = new Float32Array(count);
    this._gasAngle = new Float32Array(count);
    this._gasHeight = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = generator.next();
      this._gasRadius[i] = r * (1.6 + 2.7 * t);
      this._gas.setColorAt(i, col([1, 0.95 - 0.5 * t, 0.8 - 0.7 * t]));
      this._gasAngle[i] = generator.next() * 2 * Math.PI;
      this._gasHeight[i] = 0.004 + 0.004 * generator.next();
    }
    this.root.add(this._gas);
    this._placeGas(0);

    const jetColour = [0.55, 0.72, 1];
    this._jets = new THREE.Group();
    const jetGeometry = new THREE.ConeGeometry(0.02, 0.4, 40);
    const jetMaterial = assets.glow(jetColour, 0.55);
    for (const sign of [1, -1]) {
      const jet = new THREE.Mesh(jetGeometry, jetMaterial);
      // The cone's point sits at the hole and it widens outwards.
      jet.quaternion.copy(quat(sign > 0 ? Math.PI : 0, X_AXIS));
      jet.position.set(0, sign * (0.2 + r * 0.9), 0);
      this._jets.add(jet);
    }
    this.addLabel('Jet', { size: 0.026, color: jetColour, at: v3(0.08, 0.36, 0), to: this._jets });
    this.root.add(this._jets);
    this._jets.visible = false;

    this._star = new THREE.Group();
    this._starBody = new THREE.Mesh(new THREE.SphereGeometry(0.014, 24, 16), assets.glow([1, 0.95, 0.75]));
    const halo = glowSprite(0.1, [1, 0.9, 0.6], { strength: 0.8, falloff: 2.2, core: 0.4 });
    halo.renderOrder = 3;
    this.billboards.push(halo);
    this._star.add(this._starBody, halo);
    this._trackRing = new THREE.Group();
    this._trackRing.quaternion.copy(this._orbitTilt);
    this._trackRing.add(new THREE.Mesh(assets.tube(1, 0.004), assets.glow(0.55)));
    this.root.add(this._star, this._trackRing);
    this._star.visible = false;
    this._trackRing.visible = false;
    this._placeStar(0);
  }

  /** Distance of the orbiting star, in black-hole radii. */
  get starDistance() { return this._starDistance; }
  set starDistance(value) {
    this._starDistance = value;
    this._star.visible = this._showStar && value >= 1;
  }

  get showStar() { return this._showStar; }
  set showStar(value) {
    this._showStar = value;
    this._star.visible = value && this._starDistance >= 1;
    this._trackRing.visible = value;
  }

  get showJets() { return this._jets.visible; }
  set showJets(value) { this._jets.visible = value; }

  /** Speed of a circular orbit at the star's distance, as a fraction of light speed. */
  get starSpeed() { return Math.sqrt(1 / (2 * Math.max(this._starDistance, 1))); }

  frame(camera) {
    super.frame(camera);
    // The see-through outer disc is drawn after the jet on its far side, so that it covers it.
    const above = this.root.worldToLocal(camera.getWorldPosition(_p)).y >= 0;
    const [up, down] = this._jets.children;
    up.renderOrder = above ? 2 : -0.5;
    down.renderOrder = above ? -0.5 : 2;
  }

  update(dt) {
    this._placeGas(dt);
    if (!this._showStar || this._starDistance < 1) return;
    this._placeStar(dt);
  }

  dispose() {
    super.dispose();
    this._gas.dispose();
  }

  _placeGas(dt) {
    const inner = this.horizon * 1.6;
    for (let i = 0; i < this._gasRadius.length; i++) {
      const radius = this._gasRadius[i];
      const angle = this._gasAngle[i] += dt * 1.5 * Math.pow(inner / radius, 1.5);
      this._gas.setMatrixAt(i, _m.makeTranslation(radius * Math.cos(angle), this._gasHeight[i], -radius * Math.sin(angle)));
    }
    this._gas.instanceMatrix.needsUpdate = true;
  }

  _placeStar(dt) {
    const d = this._starDistance;
    this._starAngle += dt * 1.0 * Math.pow(3 / d, 1.5);
    const radial = _p.set(Math.cos(this._starAngle), 0, -Math.sin(this._starAngle));
    // Close in, gravity pulls harder on the near side and stretches the star out.
    const stretch = 1 + 2.2 * clamp((3 - d) / 2, 0, 1);
    this._starBody.quaternion.copy(this._orbitTilt).multiply(_q.setFromUnitVectors(X_AXIS, radial));
    this._starBody.scale.set(stretch, 1 / Math.sqrt(stretch), 1 / Math.sqrt(stretch));
    this._star.position.copy(radial).multiplyScalar(d * this.horizon).applyQuaternion(this._orbitTilt);
    this._trackRing.scale.setScalar(d * this.horizon);
  }
}

const MINI_TINTS = [[0.78, 0.86, 1], [1, 0.93, 0.78], [1, 0.8, 0.6], [0.9, 0.9, 1]];
const ramp = (value, from, to) => clamp((value - from) / (to - from), 0, 1);

/** The history of the universe from the Big Bang to today, as an expanding cloud of galaxies. */
export class BigBangStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.3, distance: 2.4 };
    this.distanceRange = [0.5, 4.5];
    this.isPlaying = false;
    this._time = 0;
    this._hold = 0;

    this._flash = glowSprite(1, [1, 1, 1], { strength: 1, falloff: 2.5, core: 1 });
    // A strong glow keeps more of its own colour than a faint one, so the fire is deepened less.
    this._fire = glowSprite(1, [1, 0.6, 0.22], { strength: 1, falloff: 1.6, core: 0.5 }, { ...SINGLE_GLOW, saturation: 1.15 });
    this._afterglow = glowSprite(1, [0.75, 0.2, 0.2], { strength: 0.3, falloff: 1.2 });
    [this._afterglow, this._fire, this._flash].forEach((sprite, index) => {
      sprite.renderOrder = index;
      this.root.add(sprite);
      this.billboards.push(sprite);
    });

    // The galaxies are one instanced mesh: the same smudges as assets.miniGalaxy, drawn in one go.
    const count = 230;
    const generator = new SeededGenerator(138);
    this._galaxies = new THREE.InstancedMesh(assets.ballGeometry(), assets.glow(1), count);
    this._galaxies.frustumCulled = false;
    this._home = [];
    this._turn = [];
    this._size = new Float32Array(count);
    this._appears = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const z = generator.next() * 2 - 1;
      const angle = generator.next() * 2 * Math.PI;
      const flat = Math.sqrt(1 - z * z);
      const reach = 0.85 * Math.cbrt(generator.next());
      this._size[i] = 0.008 + 0.01 * generator.next();
      this._galaxies.setColorAt(i, col(MINI_TINTS[Math.floor(generator.next() * 3.99)]));
      const ax = generator.next() - 0.5, ay = generator.next() - 0.5 + 0.01, az = generator.next() - 0.5;
      this._turn.push(new THREE.Quaternion().setFromAxisAngle(v3(ax, ay, az).normalize(), generator.next() * 2 * Math.PI));
      this._home.push(v3(flat * Math.cos(angle), z, flat * Math.sin(angle)).multiplyScalar(reach));
      this._appears[i] = 0.4 + 0.2 * generator.next();
    }
    this.root.add(this._galaxies);
    this._apply();
  }

  /** 0 = the Big Bang, 1 = today. Not to scale: early moments are stretched out so they can be seen. */
  get time() { return this._time; }
  set time(value) {
    this._time = value;
    this._apply();
  }

  update(dt) {
    if (!this.isPlaying) return;
    if (this._time >= 1) {
      this._hold += dt;
      if (this._hold > 2.5) {
        this._hold = 0;
        this.time = 0;
      }
    } else {
      this.time = Math.min(1, this._time + dt * 0.055);
    }
  }

  /** How old the universe is at a point on the slider, in years. */
  static age(time) {
    const marks = BigBangStage.AGE_MARKS;
    if (!(time > 0.004)) return 0;
    for (let i = 1; i < marks.length; i++) {
      if (time > marks[i][0]) continue;
      const t = (time - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0]);
      return Math.exp(Math.log(marks[i - 1][1]) + (Math.log(marks[i][1]) - Math.log(marks[i - 1][1])) * t);
    }
    return 13.8e9;
  }

  dispose() {
    super.dispose();
    this._galaxies.dispose();
  }

  _setStrength(sprite, strength) {
    sprite.visible = strength > 0.004;
    sprite.material.uniforms.strength.value = Math.pow(strength, SINGLE_GLOW.gain);
  }

  _apply() {
    const t = this._time;
    const size = 0.1 + 0.9 * t;

    // A blinding speck, then a glowing fog that thins out as space stretches and cools.
    this._flash.scale.setScalar(0.12 + 1.6 * t);
    this._setStrength(this._flash, 1 - ramp(t, 0.02, 0.16));
    this._fire.scale.setScalar(0.1 + 4.2 * t);
    this._setStrength(this._fire, ramp(t, 0, 0.03) * (1 - ramp(t, 0.14, 0.3)));
    this._afterglow.scale.setScalar(0.3 + 3.2 * t);
    this._setStrength(this._afterglow, 0.3 * ramp(t, 0.16, 0.26) * (1 - ramp(t, 0.36, 0.52)));

    const galaxies = this._galaxies;
    let shown = 0;
    for (let i = 0; i < this._home.length; i++) {
      const grown = ramp(t, this._appears[i], this._appears[i] + 0.16);
      if (grown <= 0) {
        galaxies.setMatrixAt(i, _m.makeScale(0, 0, 0));
        continue;
      }
      shown++;
      // Each one starts as a single point of starlight and grows into a galaxy.
      const full = this._size[i], point = full * 0.3;
      const wide = point + (full - point) * grown;
      galaxies.setMatrixAt(i, _m.compose(_p.copy(this._home[i]).multiplyScalar(size), this._turn[i], _s.set(wide, point, wide)));
    }
    galaxies.visible = shown > 0;
    galaxies.instanceMatrix.needsUpdate = true;
  }
}
BigBangStage.AGE_MARKS = [[0, 1], [0.2, 380000], [0.4, 200e6], [0.6, 1e9], [0.8, 9.2e9], [1, 13.8e9]];
