// Our solar system from its birth to its far-off ending. A port of SolarLifeStage.swift.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { glowSprite, SINGLE_GLOW, PILED_GLOW } from './deepSpaceStages.js';
import { SeededGenerator, col, v3, clamp, lerp } from './util.js';
import { PLANETS, EARTH } from '../data/bodies.js';

const ramp = (value, from, to) => clamp((value - from) / (to - from), 0, 1);
const smooth = t => t * t * (3 - 2 * t);

const EMBER = [1, 0.45, 0.22], YELLOW = [1, 0.82, 0.42], GOLD = [1, 0.86, 0.5], ORANGE = [1, 0.42, 0.2];
const WHITE = [0.85, 0.92, 1];

/** Where "today" is on the timeline, and when Earth has become too hot for oceans. */
export const TODAY = 0.33, DRY = 0.45;

// The Sun's life as [time, radius, colour] marks; between two marks it blends from one to the next.
// Sizes are squeezed to fit: the real red giant will be more than 200 times wider than today's Sun, not three.
const MARKS = [[0.02, 0, EMBER], [0.08, 0.05, EMBER], [0.12, 0.068, YELLOW], [0.33, 0.075, YELLOW], [0.56, 0.09, GOLD],
  [0.70, 0.215, ORANGE], [0.74, 0.215, ORANGE], [0.80, 0.016, WHITE], [1, 0.012, WHITE]];

/** [time, age of the solar system in years]. */
const AGES = [[0, 0], [0.12, 0.1e9], [0.33, 4.6e9], [0.45, 5.6e9], [0.56, 10e9], [0.70, 12.2e9], [0.80, 12.4e9], [1, 20e9]];

const PHASES = ['cloud', 'forming', 'young', 'today', 'warming', 'dry', 'swelling', 'giant', 'shedding', 'dwarf'];
/** When each phase but the last one ends. */
const PHASE_ENDS = [0.04, 0.12, 0.30, 0.36, 0.45, 0.56, 0.685, 0.745, 0.80];

/**
 * Other kinds of star to put in the Sun's place. `moment` is the point in the story the planets are
 * shown at: a giant blue star dies while its planets are still forming.
 */
export const SYSTEM_KINDS = {
  redDwarf: { radius: 0.04, colour: [1, 0.4, 0.22], moment: TODAY },
  sunLike: { radius: 0.075, colour: YELLOW, moment: TODAY },
  blueGiant: { radius: 0.115, colour: [0.6, 0.75, 1], moment: 0.085 },
};

function lifeLook(time) {
  if (time <= MARKS[0][0]) return { radius: 0, colour: MARKS[0][2] };
  for (let i = 1; i < MARKS.length; i++) {
    if (time > MARKS[i][0]) continue;
    const [t0, r0, c0] = MARKS[i - 1], [t1, r1, c1] = MARKS[i];
    const s = smooth(ramp(time, t0, t1));
    return { radius: lerp(r0, r1, s), colour: c0.map((c, k) => lerp(c, c1[k], s)) };
  }
  const last = MARKS[MARKS.length - 1];
  return { radius: last[1], colour: last[2] };
}

/** How long a star and its planets last, with our own solar system as the example. */
export class SolarLifeStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.55, pitch: 0.5, distance: 2.3 };
    this.distanceRange = [0.3, 4.5];
    this.isPlaying = false;
    /** Playback runs from `playFrom` to `playUntil`, waits a moment and starts again. */
    this.playFrom = 0;
    this.playUntil = 1;
    /** How long one run from `playFrom` to `playUntil` takes. */
    this.playSeconds = 32;
    this._time = TODAY;
    this._showcase = null;
    /** The point in the story the planets are drawn at; eases to a new place when the star is swapped. */
    this._moment = TODAY;
    this._hold = 0;
    this._clock = 0;
    this._radius = 0;
    this._colour = [...YELLOW];

    const generator = new SeededGenerator(73);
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

    // The cloud everything is born from. It starts as a ball and settles into a flat, spinning disc:
    // warm and dusty near the middle, cold and blue far out.
    this._disc = group();
    const warm = [[1, 0.62, 0.3], [1, 0.48, 0.28], [0.95, 0.72, 0.45]];
    const cold = [[0.55, 0.6, 1], [0.7, 0.55, 0.95], [0.45, 0.7, 1]];
    for (let i = 0; i < 64; i++) {
      const x = gauss() * 0.34, y = gauss() * 0.24, z = gauss() * 0.34;
      const far = Math.sqrt(x * x + z * z) > 0.36;
      const colour = (far ? cold : warm)[Math.floor(random() * 2.99)];
      const size = 0.24 + 0.26 * random();
      blob(this._disc, v3(x, y, z), size, colour, 0.17 + 0.12 * random());
    }

    // What the Sun puffs off at the end: a planetary nebula.
    this._shell = group();
    for (let i = 0; i < 44; i++) blob(this._shell, onSphere().multiplyScalar(0.3), 0.27, [0.3, 0.95, 0.8], 0.1);
    for (let i = 0; i < 50; i++) blob(this._shell, onSphere().multiplyScalar(0.46), 0.26, [1, 0.4, 0.3], 0.075);

    // The Sun: a churning ball, a halo of its own colour, and a spark for the tiny white dwarf.
    this._ball = new THREE.Mesh(assets.sphereGeometry(), assets.starMaterial(YELLOW));
    this._halo = glowSprite(1, YELLOW, { strength: 0.5, falloff: 2 });
    this._spark = glowSprite(1, WHITE, { strength: 1, falloff: 3, core: 1 });
    this.root.add(this._ball);
    this.occluders.push({ object: this._ball, radius: 1 });
    [this._halo, this._spark].forEach((sprite, index) => {
      sprite.renderOrder = index + 1;
      this.root.add(sprite);
      this.billboards.push(sprite);
    });

    // The planets, at the same sizes and distances as in the solar system explorer.
    const bareEarth = { ...EARTH, id: 'bareEarth', texture: '2k_mercury', nightTexture: null, cloudTexture: null, atmosphere: [0, 0, 0] };
    const phases = [0.9, 2.6, 4.1, 5.5, 0.2, 1.7, 3.3, 4.9];
    this._planets = PLANETS.map((body, index) => {
      const arm = new THREE.Group();
      this.root.add(arm);
      const nodes = [this.addBody(new BodyNode(body), arm)];
      // Earth once its oceans have boiled away: bare rock.
      if (body.id === 'earth') nodes.push(this.addBody(new BodyNode(bareEarth), arm));
      const offset = body.id === 'saturn' ? body.radius * 1.5 : body.radius;
      return {
        arm, nodes,
        line: this.addOrbitLine(body.orbitRadius, { brightness: 0.36 }),
        label: this.addLabel(body.name, { size: 0.018, at: v3(0, offset + 0.02, 0), to: arm }),
        /** Today's distance from the Sun and the planet's own size. */
        orbit: body.orbitRadius, radius: body.radius,
        /** Swallowed by the red giant. */
        doomed: body.id === 'mercury' || body.id === 'venus',
        /** When it starts to gather from the disc. */
        born: 0.04 + 0.006 * index,
        angle: phases[index], distance: body.orbitRadius,
      };
    });
    this._earth = this._planets.find(planet => planet.nodes.length > 1);

    this._sunLabel = this.addLabel('Sun', { size: 0.02, color: [1, 0.9, 0.6], at: v3(0, 0.11, 0) });
    this._dwarfLabel = this.addLabel('White dwarf', { size: 0.02, at: v3(0, 0.07, 0) });
    this._apply();
  }

  /** 0 = a cloud of gas and dust, 1 = a white dwarf long after the Sun has stopped shining. Not to scale. */
  get time() { return this._time; }
  set time(value) {
    this._time = value;
    this._apply();
  }

  /** A key of SYSTEM_KINDS to show that steady star with its planets instead of the timeline, or null. */
  get showcase() { return this._showcase; }
  set showcase(value) {
    this._showcase = value;
    this._apply();
  }

  /** The age of the solar system in years at a point on the timeline. */
  static age(time) {
    if (time <= 0) return 0;
    for (let i = 1; i < AGES.length; i++) {
      if (time > AGES[i][0]) continue;
      const [t0, y0] = AGES[i - 1], [t1, y1] = AGES[i];
      return y0 + (y1 - y0) * (time - t0) / (t1 - t0);
    }
    return AGES[AGES.length - 1][1];
  }

  /** The part of its life the solar system is in; one of PHASES. */
  static phase(time) {
    const index = PHASE_ENDS.findIndex(end => time < end);
    return PHASES[index < 0 ? PHASES.length - 1 : index];
  }

  update(dt) {
    this._clock += dt;
    this._ball.rotation.y = this._clock * 0.1;
    this._disc.node.rotation.y = this._clock * 0.12;
    this._shell.node.rotation.y = this._clock * 0.05;

    // The planets always circle, quicker the nearer they are to the star.
    for (const planet of this._planets) {
      planet.angle = (planet.angle + dt * 0.8 * Math.pow(0.135 / planet.distance, 1.5)) % (2 * Math.PI);
      for (const node of planet.nodes) {
        if (node.body.spinSeconds) node.spinAngle += dt * 2 * Math.PI / node.body.spinSeconds;
      }
    }
    this._earth.nodes[0].cloudAngle += dt * 0.05;
    this._place();

    if (this._showcase) {
      // Swapping one star for another: grow or shrink into the new one, and move the planets to its story.
      const target = SYSTEM_KINDS[this._showcase], ease = 1 - Math.exp(-dt * 6);
      this._radius = lerp(this._radius, target.radius, ease);
      this._colour = this._colour.map((c, k) => lerp(c, target.colour[k], ease));
      this._moment = lerp(this._moment, target.moment, 1 - Math.exp(-dt * 3));
      this._draw();
      return;
    }
    if (!this.isPlaying) return;
    if (this._time >= this.playUntil) {
      this._hold += dt;
      if (this._hold > 2.5) {
        this._hold = 0;
        this.time = this.playFrom;
      }
    } else {
      this.time = Math.min(this.playUntil, Math.max(this._time, this.playFrom) + dt * (this.playUntil - this.playFrom) / this.playSeconds);
    }
  }

  _placeCloud(group, grown, spread, flat = 1) {
    const shown = grown > 0.01;
    group.node.visible = shown;
    if (!shown) return;
    for (const { sprite, home, size } of group.blobs) {
      sprite.position.set(home.x * spread, home.y * spread * flat, home.z * spread);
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

  /** Put each planet on its orbit at its current angle. */
  _place() {
    for (const planet of this._planets) planet.arm.position.copy(Stage.orbitPosition(planet.distance, planet.angle));
  }

  _apply() {
    if (!this._showcase) {
      this._moment = this._time;
      ({ radius: this._radius, colour: this._colour } = lifeLook(this._moment));
    }
    this._draw();
    this._place();
  }

  _draw() {
    const t = this._moment;
    const life = !this._showcase;
    this._drawStar();

    // Gravity flattens the cloud into a disc, and the disc is used up as the planets gather.
    this._placeCloud(this._disc, 1 - ramp(t, 0.05, 0.14), 1, 1 - 0.85 * ramp(t, 0, 0.045));

    // At the end the Sun's outer layers drift away as a glowing shell, which thins out and fades.
    this._placeCloud(this._shell, life ? ramp(t, 0.74, 0.82) * (1 - ramp(t, 0.9, 1)) : 0, 0.5 + 2.2 * ramp(t, 0.74, 1));

    // The dying Sun loses almost half of its material. Its pull weakens, so the planets that are left drift outwards.
    const widen = 1 + 0.45 * smooth(ramp(t, 0.66, 0.82));
    for (const planet of this._planets) {
      let size = smooth(ramp(t, planet.born, 0.12));
      if (planet.doomed && life) {
        // The red giant grows past the nearest planets and swallows them.
        size *= t >= 0.70 ? 0 : 1 - ramp(this._radius, planet.orbit - planet.radius, planet.orbit + planet.radius);
      }
      const factor = planet.doomed ? 1 : widen;
      planet.distance = planet.orbit * factor;
      planet.arm.visible = size > 0.02;
      planet.arm.scale.setScalar(Math.max(size, 0.02));
      planet.line.visible = size > 0.3;
      planet.line.scale.setScalar(factor);
      planet.label.visible = life && size > 0.7;
    }
    this._earth.nodes[0].root.visible = t < DRY;
    this._earth.nodes[1].root.visible = t >= DRY;

    // The white dwarf is tiny, so a spark and a name help to find it.
    this._spark.visible = life && t > 0.775;
    this._spark.scale.setScalar(0.075 - 0.03 * ramp(t, 0.85, 1));
    this._sunLabel.visible = life && t > 0.07 && t < 0.78;
    this._sunLabel.position.set(0, this._radius + 0.035, 0);
    this._dwarfLabel.visible = life && t >= 0.80;
  }
}
