// One star from birth to death, on two life stories. A port of StarLifeStage.swift.
import * as THREE from 'three';
import { Stage } from './stage.js';
import * as assets from './assets.js';
import { glowSprite, SINGLE_GLOW, PILED_GLOW } from './deepSpaceStages.js';
import { SeededGenerator, col, v3, clamp, lerp, smoothstep } from './util.js';

const ramp = (value, from, to) => clamp((value - from) / (to - from), 0, 1);

const EMBER = [1, 0.45, 0.22], YELLOW = [1, 0.82, 0.42], ORANGE = [1, 0.42, 0.2], WHITE = [0.85, 0.92, 1];
const BLUE = [0.6, 0.75, 1], RED = [1, 0.33, 0.16];

// Each life as [time, radius, colour] marks; between two marks the star blends from one to the next.
// Sizes are squeezed to fit: a real red giant is a hundred times wider than the Sun, not four.
const LIVES = {
  sunLike: [[0.10, 0, EMBER], [0.20, 0.05, EMBER], [0.28, 0.075, YELLOW], [0.55, 0.08, YELLOW],
    [0.72, 0.30, ORANGE], [0.78, 0.30, ORANGE], [0.88, 0.02, WHITE], [1, 0.016, WHITE]],
  massive: [[0.10, 0, EMBER], [0.18, 0.07, EMBER], [0.26, 0.13, BLUE], [0.50, 0.14, BLUE],
    [0.68, 0.44, RED], [0.745, 0.44, RED], [0.758, 0.011, WHITE], [1, 0.011, WHITE]],
};

const PHASES = ['cloud', 'protostar', 'main', 'giant', 'ending', 'remnant'];
/** When each phase but the last one ends. */
const PHASE_ENDS = { sunLike: [0.12, 0.26, 0.58, 0.80, 0.92], massive: [0.11, 0.24, 0.52, 0.745, 0.86] };

/** Steady stars to compare side by side in colour and size. */
export const STAR_KINDS = {
  redDwarf: { radius: 0.045, colour: [1, 0.4, 0.22] },
  sunLike: { radius: 0.075, colour: YELLOW },
  blueGiant: { radius: 0.15, colour: BLUE },
};

function lifeLook(path, time) {
  const marks = LIVES[path];
  if (time <= marks[0][0]) return { radius: 0, colour: marks[0][2] };
  for (let i = 1; i < marks.length; i++) {
    if (time > marks[i][0]) continue;
    const [t0, r0, c0] = marks[i - 1], [t1, r1, c1] = marks[i];
    const s = smoothstep(t0, t1, time);
    return { radius: lerp(r0, r1, s), colour: c0.map((c, k) => lerp(c, c1[k], s)) };
  }
  const last = marks[marks.length - 1];
  return { radius: last[1], colour: last[2] };
}

/** A star's whole life: gas cloud, protostar, steady star, giant, and its ending. */
export class StarLifeStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.2, distance: 2.3 };
    this.distanceRange = [0.4, 4.5];
    this.isPlaying = false;
    /** Playback runs to here, waits a moment and starts again from the beginning. */
    this.playUntil = 1;
    this._time = 0;
    this._path = 'sunLike';
    this._showcase = null;
    this._hold = 0;
    this._clock = 0;
    this._radius = 0;
    this._colour = [...YELLOW];
    this._sparkSize = 0;

    const generator = new SeededGenerator(41);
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
    const blob = (group, home, size, colour, strength, falloff = 1.8) => {
      const sprite = glowSprite(size, colour, { strength, falloff }, PILED_GLOW);
      group.node.add(sprite);
      group.blobs.push({ sprite, home, size });
      this.billboards.push(sprite);
    };
    const group = () => {
      const made = { node: new THREE.Group(), blobs: [] };
      this.root.add(made.node);
      return made;
    };

    // The cloud the star is born from: pink hydrogen and blue dust, as in the star nursery.
    this._cloud = group();
    const gasColours = [[1, 0.32, 0.52], [0.88, 0.28, 0.72], [1, 0.45, 0.4], [0.4, 0.55, 1], [0.6, 0.45, 1]];
    for (let i = 0; i < 36; i++) {
      const x = gauss(), y = gauss(), z = gauss();
      const colour = gasColours[Math.floor(random() * 4.99)];
      const size = 0.26 + 0.3 * random();
      blob(this._cloud, v3(x * 0.26, y * 0.19, z * 0.2), size, colour, 0.2 + 0.14 * random());
    }

    // What a Sun-like star puffs off at the end: a planetary nebula.
    this._shell = group();
    for (let i = 0; i < 44; i++) blob(this._shell, onSphere().multiplyScalar(0.3), 0.27, [0.3, 0.95, 0.8], 0.1);
    for (let i = 0; i < 50; i++) blob(this._shell, onSphere().multiplyScalar(0.46), 0.26, [1, 0.4, 0.3], 0.075);
    blob(this._shell, v3(0, 0, 0), 0.4, [0.4, 0.6, 1], 0.3);

    // What a giant star leaves when it explodes: a ragged, spreading supernova remnant.
    this._wreck = group();
    const threadColours = [[1, 0.55, 0.25], [1, 0.78, 0.4], [0.35, 0.8, 0.9], [1, 0.4, 0.35]];
    for (let i = 0; i < 84; i++) {
      const direction = onSphere();
      const reach = 0.52 * (0.82 + 0.3 * random());
      const size = 0.15 + 0.13 * random();
      blob(this._wreck, direction.multiplyScalar(reach).multiply(v3(1.15, 0.85, 1)), size,
        threadColours[Math.floor(random() * 3.99)], 0.17, 1.6);
    }
    blob(this._wreck, v3(0, 0, 0), 0.9, [0.35, 0.5, 0.95], 0.26, 1.4);

    // The star itself: a churning ball, a halo of its own colour, and a spark for the tiny leftovers.
    this._ball = new THREE.Mesh(assets.sphereGeometry(), assets.starMaterial(YELLOW));
    this._halo = glowSprite(1, YELLOW, { strength: 0.5, falloff: 2 });
    this._spark = glowSprite(1, WHITE, { strength: 1, falloff: 3, core: 1 });
    this._flash = glowSprite(1, [1, 0.93, 0.8], { strength: 1, falloff: 2.2, core: 1.6 });
    this.root.add(this._ball);
    [this._halo, this._spark, this._flash].forEach((sprite, index) => {
      sprite.renderOrder = index + 1;
      this.root.add(sprite);
      this.billboards.push(sprite);
    });

    this._labels = {
      sunLike: this.addLabel('White dwarf', { size: 0.014, at: v3(0, 0.075, 0) }),
      massive: this.addLabel('Neutron star', { size: 0.014, at: v3(0, 0.075, 0) }),
    };
    this._apply();
  }

  /** 0 = a cloud of gas, 1 = what is left at the end. Not to scale: short stages are stretched out. */
  get time() { return this._time; }
  set time(value) {
    this._time = value;
    this._apply();
  }

  /** Which life story the timeline follows: 'sunLike' or 'massive'. */
  get path() { return this._path; }
  set path(value) {
    this._path = value;
    this._apply();
  }

  /** A key of STAR_KINDS to show that steady star instead of the timeline, or null. */
  get showcase() { return this._showcase; }
  set showcase(value) {
    this._showcase = value;
    this._apply();
  }

  /** The part of its life the star is in: cloud, protostar, main, giant, ending or remnant. */
  static phase(path, time) {
    const index = PHASE_ENDS[path].findIndex(end => time < end);
    return PHASES[index < 0 ? PHASES.length - 1 : index];
  }

  update(dt) {
    this._clock += dt;
    this._ball.rotation.y = this._clock * 0.1;
    for (const part of [this._cloud, this._shell, this._wreck]) part.node.rotation.y = this._clock * 0.05;
    // A neutron star spins many times a second and flickers like a lighthouse.
    const pulse = this._path === 'massive' ? 1 + 0.3 * Math.sin(this._clock * 14) : 1;
    this._spark.scale.setScalar(this._sparkSize * pulse);

    if (this._showcase) {
      // Swapping one star for another: grow or shrink into the new one.
      const target = STAR_KINDS[this._showcase], ease = 1 - Math.exp(-dt * 6);
      this._radius = lerp(this._radius, target.radius, ease);
      this._colour = this._colour.map((c, k) => lerp(c, target.colour[k], ease));
      this._drawStar();
      return;
    }
    if (!this.isPlaying) return;
    if (this._time >= this.playUntil) {
      this._hold += dt;
      if (this._hold > 2.5) {
        this._hold = 0;
        this.time = 0;
      }
    } else {
      this.time = Math.min(this.playUntil, this._time + dt * 0.05);
    }
  }

  _place(group, grown, spread) {
    const shown = grown > 0.01;
    group.node.visible = shown;
    if (!shown) return;
    for (const { sprite, home, size } of group.blobs) {
      sprite.position.copy(home).multiplyScalar(spread);
      sprite.scale.setScalar(size * grown);
    }
  }

  _drawStar() {
    const radius = this._radius, [r, g, b] = this._colour;
    const shown = radius > 0.002;
    this._ball.visible = shown;
    this._halo.visible = shown;
    if (!shown) return;
    this._ball.scale.setScalar(radius);
    this._ball.material.uniforms.tint.value.setRGB(r, g, b, THREE.SRGBColorSpace);
    this._halo.scale.setScalar(radius * 5.5 + 0.08 * Math.min(1, radius / 0.01));
    this._halo.material.uniforms.tint.value.copy(col(this._colour.map(c => Math.pow(c, SINGLE_GLOW.saturation))));
  }

  _apply() {
    const t = this._time, path = this._path;
    const life = !this._showcase;
    if (life) ({ radius: this._radius, colour: this._colour } = lifeLook(path, t));
    this._drawStar();

    // Gravity gathers the cloud: it falls inwards and is used up as the star switches on.
    this._place(this._cloud, life ? 1 - ramp(t, 0.08, 0.26) : 0, 1 - 0.88 * ramp(t, 0, 0.24));

    // A Sun-like star's outer layers drift away as a glowing shell.
    const drift = ramp(t, 0.78, 1);
    this._place(this._shell, life && path === 'sunLike' ? ramp(t, 0.78, 0.9) * (0.6 + 0.4 * drift) : 0, 0.3 + 0.7 * drift);

    // A giant star blows apart: a flash, then wreckage racing outwards.
    const blast = Math.sqrt(ramp(t, 0.755, 1));
    const exploding = life && path === 'massive';
    this._place(this._wreck, exploding ? ramp(t, 0.755, 0.8) * (0.55 + 0.45 * blast) : 0, 0.12 + 0.88 * blast);
    const flash = exploding ? ramp(t, 0.745, 0.76) * (1 - ramp(t, 0.77, 0.85)) : 0;
    this._flash.visible = flash > 0.004;
    this._flash.material.uniforms.strength.value = Math.pow(flash, SINGLE_GLOW.gain);
    this._flash.scale.setScalar(0.6 + 14 * Math.max(0, t - 0.745));

    // What is left is tiny, so a spark and a name help to find it.
    const leftover = life && t > (path === 'sunLike' ? 0.86 : 0.757);
    this._spark.visible = leftover;
    this._sparkSize = path === 'sunLike' ? 0.075 : 0.06;
    this._spark.scale.setScalar(this._sparkSize);
    const named = life && StarLifeStage.phase(path, t) === 'remnant';
    this._labels.sunLike.visible = named && path === 'sunLike';
    this._labels.massive.visible = named && path === 'massive';
  }
}
