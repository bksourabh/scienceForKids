// Atoms, molecules and the particle zoo. A port of QuantumMatterStages.swift.
// These are models: real atoms and particles are far too small to see, and nothing here is to scale.
import * as THREE from 'three';
import { Stage } from './stage.js';
import * as assets from './assets.js';
import { ball, rod, placeRod, spark, setGlow, ease, approach } from './quantumKit.js';
import { SeededGenerator, v3, quat } from './util.js';

export const PROTON = [0.95, 0.32, 0.3], NEUTRON = [0.62, 0.66, 0.76], ELECTRON = [0.45, 0.78, 1];
const UP_QUARK = [1, 0.6, 0.25], DOWN_QUARK = [0.45, 0.85, 0.55], GLUON = [0.95, 0.9, 0.45];

// ---------------------------------------------------------------- Atoms

export const ELEMENTS = {
  hydrogen: { protons: 1, neutrons: 0 },
  helium: { protons: 2, neutrons: 2 },
  carbon: { protons: 6, neutrons: 6 },
  oxygen: { protons: 8, neutrons: 8 },
};

/**
 * One atom: a nucleus, electrons on their shells, and the same electrons as a fuzzy cloud.
 * Returns { group, nucleus, orbits, cloud, proton, neutron, electron, update(clock) }.
 */
export function buildAtom(stage, { protons, neutrons }, { nucleon = 0.036, shells = [0.3, 0.52], seed = 7 } = {}) {
  const group = new THREE.Group(), nucleus = new THREE.Group(), orbits = new THREE.Group();
  group.add(nucleus, orbits);

  // The nucleus: protons and neutrons packed into a ball.
  const count = protons + neutrons;
  const reach = count > 1 ? nucleon * 1.02 * Math.cbrt(count) : 0;
  let protonsLeft = protons, neutronsLeft = neutrons, proton = null, neutron = null;
  for (let i = 0; i < count; i++) {
    const isProton = neutronsLeft === 0 || (protonsLeft > 0 && i % 2 === 0);
    if (isProton) protonsLeft--; else neutronsLeft--;
    const mesh = ball(nucleon, isProton ? PROTON : NEUTRON, 0.5);
    const z = 1 - 2 * (i + 0.5) / count, flat = Math.sqrt(1 - z * z), angle = i * 2.39996;
    mesh.position.set(flat * Math.cos(angle), z, flat * Math.sin(angle)).multiplyScalar(reach * Math.cbrt((i + 0.5) / count));
    nucleus.add(mesh);
    if (isProton) proton = mesh; else neutron = mesh;
  }

  // Electrons: two fit on the first shell and eight on the second, two to a ring.
  const generator = new SeededGenerator(seed);
  const gauss = () => {
    const u = Math.max(generator.next(), 1e-6), v = generator.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const electrons = [], points = [];
  let left = protons;
  shells.forEach((radius, level) => {
    const here = Math.min(left, level === 0 ? 2 : 8);
    left -= here;
    const rings = Math.ceil(here / 2);
    for (let k = 0; k < rings; k++) {
      const ring = new THREE.Group();
      const turn = k * Math.PI / rings + level * 0.6;
      ring.quaternion.copy(quat(level === 0 ? 0.45 : 1.05, v3(Math.cos(turn), 0, Math.sin(turn))));
      ring.add(new THREE.Mesh(assets.tube(radius, 0.0012), assets.glow(0.34)));
      const onRing = Math.min(2, here - k * 2);
      for (let e = 0; e < onRing; e++) {
        const holder = new THREE.Group();
        holder.add(ball(0.017, ELECTRON, 0.8), spark(stage, 0.1, ELECTRON, { strength: 0.75, falloff: 2.4 }));
        ring.add(holder);
        electrons.push({ holder, radius, start: e * Math.PI + k * 1.3, speed: (k % 2 ? -1 : 1) * 1.7 / (level + 1) });
      }
      orbits.add(ring);
    }
    for (let i = 0; i < (here ? 420 + 130 * here : 0); i++) {
      const z = generator.next() * 2 - 1, angle = generator.next() * 2 * Math.PI, flat = Math.sqrt(1 - z * z);
      const r = radius * Math.max(0.12, 0.86 + 0.2 * gauss());
      points.push({ position: v3(flat * Math.cos(angle), z, flat * Math.sin(angle)).multiplyScalar(r), size: 0.0042 });
    }
  });
  const cloud = assets.starCloud(points, ELECTRON, { opacity: 0.6 });
  cloud.visible = false;
  group.add(cloud);

  return {
    group, nucleus, orbits, cloud, proton, neutron, electron: electrons[0].holder,
    update(clock) {
      for (const { holder, radius, start, speed } of electrons) {
        const angle = start + speed * clock;
        holder.position.set(Math.cos(angle) * radius, 0, -Math.sin(angle) * radius);
      }
      cloud.rotation.y = clock * 0.25;
      cloud.rotation.x = clock * 0.11;
    },
  };
}

export class AtomStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.35, pitch: 0.3, distance: 2.2 };
    this.distanceRange = [0.2, 4];
    this._clock = 0;
    this._element = 'carbon';
    this._cloudView = false;
    this._showNames = false;
    /** Shrinks the nucleus towards its true, tiny share of the atom. */
    this.tinyNucleus = false;
    this._nucleusSize = 1;

    this._atoms = {};
    for (const [id, element] of Object.entries(ELEMENTS)) {
      const atom = buildAtom(this, element);
      atom.names = [this.addLabel('Proton', { size: 0.017, color: [1, 0.62, 0.6], at: v3(-0.13, 0.1, 0), to: atom.group })];
      if (atom.neutron) atom.names.push(this.addLabel('Neutron', { size: 0.017, color: [0.8, 0.84, 0.94], at: v3(0.14, -0.1, 0), to: atom.group }));
      atom.electronName = this.addLabel('Electron', { size: 0.017, color: [0.65, 0.87, 1], at: v3(0, 0.04, 0), to: atom.electron });
      this.root.add(atom.group);
      this._atoms[id] = atom;
    }
    this._apply();
  }

  /** A key of ELEMENTS. */
  get element() { return this._element; }
  set element(value) {
    this._element = value;
    this._apply();
  }

  /** Show the electrons as a cloud of where they are likely to be, instead of on rings. */
  get cloudView() { return this._cloudView; }
  set cloudView(value) {
    this._cloudView = value;
    this._apply();
  }

  get showNames() { return this._showNames; }
  set showNames(value) {
    this._showNames = value;
    this._apply();
  }

  _apply() {
    for (const [id, atom] of Object.entries(this._atoms)) {
      atom.group.visible = id === this._element;
      atom.orbits.visible = !this._cloudView;
      atom.cloud.visible = this._cloudView;
      atom.names.forEach(label => { label.visible = this._showNames; });
      atom.electronName.visible = this._showNames && !this._cloudView;
    }
  }

  update(dt) {
    this._clock += dt;
    this._nucleusSize = approach(this._nucleusSize, this.tinyNucleus ? 0.14 : 1, dt, 3);
    const atom = this._atoms[this._element];
    atom.nucleus.scale.setScalar(this._nucleusSize);
    atom.nucleus.rotation.y = this._clock * 0.3;
    atom.update(this._clock);
  }
}

// ---------------------------------------------------------------- Molecules

const KINDS = {
  H: { radius: 0.042, colour: [0.96, 0.96, 0.98] },
  O: { radius: 0.064, colour: [0.93, 0.26, 0.24] },
  C: { radius: 0.068, colour: [0.3, 0.31, 0.36] },
};
const BOND = [0.72, 0.74, 0.8];
const HALF_BEND = 104.5 / 2 * Math.PI / 180, REACH = 0.17, CORNER = 0.18 / Math.sqrt(3);

// atoms: [kind, x, y, z]; bonds: [from, to, how many shared pairs]
export const MOLECULES = {
  water: {
    atoms: [['O', 0, 0.04, 0], ['H', -REACH * Math.sin(HALF_BEND), 0.04 - REACH * Math.cos(HALF_BEND), 0],
      ['H', REACH * Math.sin(HALF_BEND), 0.04 - REACH * Math.cos(HALF_BEND), 0]],
    bonds: [[0, 1, 1], [0, 2, 1]],
  },
  oxygen: { atoms: [['O', -0.09, 0, 0], ['O', 0.09, 0, 0]], bonds: [[0, 1, 2]] },
  carbonDioxide: { atoms: [['C', 0, 0, 0], ['O', -0.2, 0, 0], ['O', 0.2, 0, 0]], bonds: [[0, 1, 2], [0, 2, 2]] },
  methane: {
    atoms: [['C', 0, 0, 0], ['H', CORNER, CORNER, CORNER], ['H', CORNER, -CORNER, -CORNER],
      ['H', -CORNER, CORNER, -CORNER], ['H', -CORNER, -CORNER, CORNER]],
    bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]],
  },
};

/** A ball-and-stick molecule. Returns { group, atoms: [{ mesh, home }], sticks, pairs, shared }. */
export function buildMolecule(stage, plan, { electrons = false } = {}) {
  const group = new THREE.Group(), sticks = new THREE.Group(), pairs = new THREE.Group();
  group.add(sticks, pairs);
  pairs.visible = false;
  const atoms = plan.atoms.map(([kind, x, y, z]) => {
    const mesh = ball(KINDS[kind].radius, KINDS[kind].colour, 0.5);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return { mesh, home: v3(x, y, z) };
  });
  const shared = [];
  for (const [a, b, order] of plan.bonds) {
    const from = atoms[a].home, to = atoms[b].home;
    const along = v3().subVectors(to, from).normalize();
    const side = v3().crossVectors(along, v3(0, 0, 1));
    if (side.lengthSq() < 1e-4) side.crossVectors(along, v3(0, 1, 0));
    side.normalize();
    for (let k = 0; k < order; k++) {
      const offset = side.clone().multiplyScalar((k - (order - 1) / 2) * 0.034);
      sticks.add(placeRod(rod(BOND, 0.3), from.clone().add(offset), to.clone().add(offset), 0.012));
      if (!electrons) continue;
      // Each bond is a pair of electrons that the two atoms share.
      for (let e = 0; e < 2; e++) {
        const sprite = spark(stage, 0.055, ELECTRON, { strength: 1, falloff: 2.6, core: 0.7 });
        pairs.add(sprite);
        shared.push({ sprite, from: from.clone().add(offset), to: to.clone().add(offset), side, phase: e * Math.PI + k * 1.1 + a + b });
      }
    }
  }
  return { group, atoms, sticks, pairs, shared };
}

/** Molecules one at a time, water coming together, a crowd of water molecules, and a piece of DNA. */
export class MoleculeStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0.3, pitch: 0.2, distance: 1.5 };
    this.distanceRange = [0.3, 4];
    this._clock = 0;
    this._mode = 'single';
    this._molecule = 'water';
    this._showElectrons = false;
    /** How the crowd of water molecules behaves: 'ice', 'water' or 'steam'. */
    this.state = 'water';
    this._spread = 1;
    this._wander = 0.05;
    this._drift = 0;
    this._tumble = 0;

    this._models = {};
    for (const [id, plan] of Object.entries(MOLECULES)) {
      const model = buildMolecule(this, plan, { electrons: true });
      this.root.add(model.group);
      this._models[id] = model;
    }

    // A crowd of water molecules, to show ice, water and steam.
    const generator = new SeededGenerator(19);
    const random = () => generator.next();
    this._crowd = new THREE.Group();
    this._members = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const { group } = buildMolecule(this, MOLECULES.water);
      group.scale.setScalar(0.5);
      this._crowd.add(group);
      this._members.push({
        group, home: v3(x, y, z).multiplyScalar(0.24), phase: v3(random(), random(), random()).multiplyScalar(6.28),
        pace: v3(0.7 + random(), 0.7 + random(), 0.7 + random()),
        axis: v3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        rest: quat((x + y + z) % 2 ? 0.5 : -0.5, v3(0, 0, 1)),
      });
    }
    this.root.add(this._crowd);

    // DNA: two twisting rails joined by pairs of coloured rungs.
    this._dna = new THREE.Group();
    const rail = [0.55, 0.62, 0.85], rungs = [[0.4, 0.85, 0.5], [0.95, 0.4, 0.4], [0.4, 0.65, 1], [1, 0.8, 0.3]];
    let before = null;
    for (let i = 0; i < 24; i++) {
      const angle = i * 0.52, y = (i - 11.5) * 0.05;
      const a = v3(Math.cos(angle) * 0.16, y, Math.sin(angle) * 0.16), b = v3(-a.x, y, -a.z), middle = v3(0, y, 0);
      for (const point of [a, b]) {
        const bead = ball(0.027, rail, 0.5);
        bead.position.copy(point);
        this._dna.add(bead);
      }
      const pair = Math.floor(random() * 3.99), flip = pair % 2 ? pair - 1 : pair + 1;
      this._dna.add(placeRod(rod(rungs[pair], 0.4), a, middle, 0.013), placeRod(rod(rungs[flip], 0.4), middle, b, 0.013));
      if (before) this._dna.add(placeRod(rod(rail, 0.4), before[0], a, 0.012), placeRod(rod(rail, 0.4), before[1], b, 0.012));
      before = [a, b];
    }
    this.root.add(this._dna);
    this._apply();
  }

  /** 'single' (one molecule), 'form' (water coming together), 'crowd' or 'dna'. */
  get mode() { return this._mode; }
  set mode(value) {
    this._mode = value;
    this._apply();
  }

  /** A key of MOLECULES. */
  get molecule() { return this._molecule; }
  set molecule(value) {
    this._molecule = value;
    this._apply();
  }

  /** Show the shared electrons that make each bond. */
  get showElectrons() { return this._showElectrons; }
  set showElectrons(value) {
    this._showElectrons = value;
    this._apply();
  }

  _apply() {
    const alone = this._mode === 'single' || this._mode === 'form';
    const shown = this._mode === 'form' ? 'water' : this._molecule;
    for (const [id, model] of Object.entries(this._models)) {
      model.group.visible = alone && id === shown;
      model.pairs.visible = this._showElectrons && this._mode === 'single';
    }
    this._crowd.visible = this._mode === 'crowd';
    this._dna.visible = this._mode === 'dna';
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    if (this._mode === 'crowd') {
      const [spread, wander, pace, tumble] = { ice: [1, 0.006, 9, 0], water: [0.95, 0.05, 1.5, 1.3], steam: [2.3, 0.3, 1.6, 4] }[this.state];
      this._spread = approach(this._spread, spread, dt, 3);
      this._wander = approach(this._wander, wander, dt, 3);
      this._drift += dt * pace;
      this._tumble += dt * tumble;
      const settle = this.state === 'ice' ? approach(0, 1, dt, 4) : 0;
      for (const member of this._members) {
        const { group, home, phase, pace: own, axis, rest } = member;
        group.position.set(
          home.x * this._spread + this._wander * Math.sin(this._drift * own.x + phase.x),
          home.y * this._spread + this._wander * Math.sin(this._drift * own.y + phase.y),
          home.z * this._spread + this._wander * Math.sin(this._drift * own.z + phase.z));
        if (settle) group.quaternion.slerp(rest, settle);
        else group.quaternion.copy(quat(this._tumble * (0.6 + own.x * 0.4) + phase.x, axis));
      }
      this._crowd.rotation.y = t * 0.12;
      return;
    }
    if (this._mode === 'dna') {
      this._dna.rotation.y = t * 0.5;
      return;
    }
    const model = this._models[this._mode === 'form' ? 'water' : this._molecule];
    // Coming together: three seconds to meet, two joined, one to drift apart again.
    const beat = t % 6;
    const joined = this._mode !== 'form' ? 1 : beat < 3 ? ease(beat / 3) : beat < 5 ? 1 : 1 - ease(beat - 5);
    model.atoms.forEach(({ mesh, home }, index) => {
      const away = index === 0 ? v3(0, 0.3, 0) : home.clone().sub(model.atoms[0].home).normalize().multiplyScalar(0.5);
      mesh.position.copy(home).addScaledVector(away, 1 - joined);
    });
    model.sticks.visible = joined > 0.97;
    model.group.rotation.y = this._mode === 'form' ? 0 : t * 0.4;
    for (const { sprite, from, to, side, phase } of model.shared) {
      sprite.position.lerpVectors(from, to, 0.5 + 0.2 * Math.sin(t * 2.6 + phase)).addScaledVector(side, 0.018 * Math.cos(t * 2.6 + phase));
    }
  }
}

// ---------------------------------------------------------------- The particle zoo

/** The inside of a proton ('proton': up, up, down) or neutron (up, down, down). */
export function buildNucleon(stage, kind, { names = true } = {}) {
  const group = new THREE.Group();
  const bag = spark(stage, 1.0, kind === 'proton' ? [1, 0.5, 0.45] : [0.6, 0.68, 0.85], { strength: 0.15, falloff: 1.8 });
  bag.renderOrder = -1;
  group.add(bag);
  const flavours = kind === 'proton' ? ['up', 'up', 'down'] : ['up', 'down', 'down'];
  const quarks = flavours.map(flavour => {
    const mesh = ball(0.075, flavour === 'up' ? UP_QUARK : DOWN_QUARK, 0.6);
    group.add(mesh);
    if (names) {
      stage.addLabel(flavour === 'up' ? 'Up quark' : 'Down quark',
        { size: 0.016, color: flavour === 'up' ? [1, 0.78, 0.55] : [0.7, 0.95, 0.75], at: v3(0, 1.6, 0), to: mesh });
    }
    return mesh;
  });
  const gluons = [0, 1, 2].map(() => {
    const stick = rod(GLUON, 0.2);
    group.add(stick);
    return stick;
  });
  return {
    group,
    update(clock) {
      quarks.forEach((mesh, i) => {
        const angle = i * 2.094 + clock * 0.5;
        mesh.position.set(
          Math.cos(angle) * 0.17 + 0.035 * Math.sin(clock * 3.1 + i * 2),
          Math.sin(angle) * 0.17 + 0.035 * Math.sin(clock * 2.7 + i * 4),
          0.06 * Math.sin(clock * 1.9 + i * 1.7));
      });
      gluons.forEach((stick, i) => placeRod(stick, quarks[i].position, quarks[(i + 1) % 3].position, 0.008 + 0.003 * Math.sin(clock * 9 + i * 2)));
    },
  };
}

const QUARK_UP = UP_QUARK, QUARK_DOWN = DOWN_QUARK, LEPTON = ELECTRON, NEUTRINO = [0.82, 0.84, 0.92];
const CARRIER = [1, 0.42, 0.58], HIGGS = [1, 0.8, 0.3];
const COLUMNS = [-0.5, -0.2, 0.1], ROWS = [0.44, 0.22, -0.1, -0.32];

/** Every kind of particle in the Standard Model chart: id, name, group, place, colour and drawn size. */
export const PARTICLES = [
  ['up', 'Up', 'quarks', 0, 0, QUARK_UP, 0.042], ['charm', 'Charm', 'quarks', 1, 0, QUARK_UP, 0.058], ['top', 'Top', 'quarks', 2, 0, QUARK_UP, 0.08],
  ['down', 'Down', 'quarks', 0, 1, QUARK_DOWN, 0.042], ['strange', 'Strange', 'quarks', 1, 1, QUARK_DOWN, 0.05], ['bottom', 'Bottom', 'quarks', 2, 1, QUARK_DOWN, 0.062],
  ['electron', 'Electron', 'leptons', 0, 2, LEPTON, 0.042], ['muon', 'Muon', 'leptons', 1, 2, LEPTON, 0.05], ['tau', 'Tau', 'leptons', 2, 2, LEPTON, 0.058],
  ['electronNeutrino', '', 'leptons', 0, 3, NEUTRINO, 0.03], ['muonNeutrino', '', 'leptons', 1, 3, NEUTRINO, 0.03], ['tauNeutrino', '', 'leptons', 2, 3, NEUTRINO, 0.03],
  ['gluon', 'Gluon', 'forces', 3, 0, CARRIER, 0.042], ['photon', 'Photon', 'forces', 3, 1, CARRIER, 0.042],
  ['z', 'Z', 'forces', 3, 2, CARRIER, 0.068], ['w', 'W', 'forces', 3, 3, CARRIER, 0.066],
  ['higgs', 'Higgs', 'higgs', 4, 1.5, HIGGS, 0.074],
].map(([id, name, group, column, row, colour, size]) => ({
  id, name, group, colour, size,
  x: column < 3 ? COLUMNS[column] : column === 3 ? 0.46 : 0.78,
  y: row === 1.5 ? 0.06 : ROWS[row],
}));

/** Protons, neutrons and electrons; quarks; the whole chart of particles; and antimatter. */
export class ParticleStage extends Stage {
  constructor() {
    super();
    this.defaultPose = { yaw: 0, pitch: 0.08, distance: 2.0 };
    this.distanceRange = [0.4, 5];
    this._clock = 0;
    this._scene = 'trio';
    this._nucleon = 'proton';
    this._selected = null;

    // Three famous particles side by side.
    this._trio = new THREE.Group();
    const famous = [['Proton +', PROTON, 0.11, -0.3, [1, 0.62, 0.6]], ['Neutron', NEUTRON, 0.11, 0, [0.8, 0.84, 0.94]], ['Electron −', ELECTRON, 0.03, 0.27, [0.65, 0.87, 1]]];
    this._famous = famous.map(([name, colour, radius, x, tint]) => {
      const holder = new THREE.Group();
      holder.position.x = x;
      holder.add(ball(radius, colour, 0.5));
      if (radius < 0.1) holder.add(spark(this, 0.2, colour, { strength: 0.6, falloff: 2.2 }));
      this.addLabel(name, { size: 0.02, color: tint, at: v3(0, radius + 0.07, 0), to: holder });
      this._trio.add(holder);
      return holder;
    });

    // Inside a proton and inside a neutron.
    this._inside = { proton: buildNucleon(this, 'proton'), neutron: buildNucleon(this, 'neutron') };

    // The chart of every kind of particle.
    this._chart = new THREE.Group();
    this._chart.position.set(-0.14, -0.1, 0);      // centres the five columns
    this._balls = {};
    for (const particle of PARTICLES) {
      const mesh = ball(particle.size, particle.colour, 0.6);
      mesh.position.set(particle.x, particle.y, 0);
      this._chart.add(mesh);
      this._balls[particle.id] = mesh;
      if (particle.name) this.addLabel(particle.name, { size: 0.014, at: v3(particle.x, particle.y - particle.size - 0.034, 0), to: this._chart });
    }
    this.addLabel('3 kinds of neutrino', { size: 0.014, at: v3(COLUMNS[1], ROWS[3] - 0.07, 0), to: this._chart });
    const caption = (text, colour, x, y) => this.addLabel(text, { size: 0.019, color: colour, at: v3(x, y, 0), to: this._chart });
    caption('Quarks', [1, 0.78, 0.55], COLUMNS[1], 0.6);
    caption('Leptons', [0.65, 0.87, 1], COLUMNS[1], 0.045);
    caption('Forces', [1, 0.66, 0.76], 0.46, 0.6);
    this._halos = [0, 1, 2].map(() => {
      const halo = spark(this, 0.3, [1, 1, 1], { strength: 0.55, falloff: 1.8 });
      halo.renderOrder = -1;
      this._chart.add(halo);
      return halo;
    });

    // Matter meets antimatter.
    this._twins = new THREE.Group();
    const twin = (name, colour, tint) => {
      const holder = new THREE.Group();
      holder.add(ball(0.05, colour, 0.6), spark(this, 0.26, colour, { strength: 0.6, falloff: 2.2 }));
      this.addLabel(name, { size: 0.019, color: tint, at: v3(0, 0.12, 0), to: holder });
      this._twins.add(holder);
      return holder;
    };
    this._electron = twin('Electron −', ELECTRON, [0.65, 0.87, 1]);
    this._positron = twin('Positron +', [1, 0.45, 0.6], [1, 0.7, 0.8]);
    this._flash = spark(this, 1, [1, 0.95, 0.8], { strength: 1, falloff: 2.2, core: 1.5 });
    this._rays = [1, -1].map(() => spark(this, 0.2, [1, 0.9, 0.45], { strength: 1, falloff: 2.6, core: 1 }));
    this._twins.add(this._flash, ...this._rays);

    this.root.add(this._trio, this._inside.proton.group, this._inside.neutron.group, this._chart, this._twins);
    this._apply();
  }

  /** 'trio', 'inside', 'chart' or 'antimatter'. */
  get scene() { return this._scene; }
  set scene(value) {
    this._scene = value;
    this._apply();
  }

  /** Whose inside to show: 'proton' or 'neutron'. */
  get nucleon() { return this._nucleon; }
  set nucleon(value) {
    this._nucleon = value;
    this._apply();
  }

  /** The id of the particle picked out on the chart ('neutrinos' for all three of them), or null. */
  get selected() { return this._selected; }
  set selected(value) {
    this._selected = value;
    this._apply();
  }

  _apply() {
    this._trio.visible = this._scene === 'trio';
    for (const [kind, model] of Object.entries(this._inside)) model.group.visible = this._scene === 'inside' && kind === this._nucleon;
    this._chart.visible = this._scene === 'chart';
    this._twins.visible = this._scene === 'antimatter';
    const picked = PARTICLES.filter(p => this._isPicked(p));
    this._halos.forEach((halo, i) => {
      halo.visible = i < picked.length;
      if (!halo.visible) return;
      halo.position.set(picked[i].x, picked[i].y, 0);
      halo.scale.setScalar(picked[i].size * 5.5);
    });
  }

  _isPicked(particle) {
    return particle.id === this._selected || (this._selected === 'neutrinos' && particle.id.endsWith('Neutrino'));
  }

  update(dt) {
    this._clock += dt;
    const t = this._clock;
    if (this._scene === 'trio') {
      this._famous.forEach((holder, i) => { holder.position.y = 0.012 * Math.sin(t * 1.4 + i * 2); });
    } else if (this._scene === 'inside') {
      this._inside[this._nucleon].update(t);
    } else if (this._scene === 'chart') {
      for (const particle of PARTICLES) {
        const grow = this._isPicked(particle) ? 1.3 + 0.08 * Math.sin(t * 5) : 1;
        this._balls[particle.id].scale.setScalar(approach(this._balls[particle.id].scale.x, particle.size * grow, dt, 8));
      }
    } else {
      // Two seconds to meet, a flash, then two rays of light fly apart.
      const beat = t % 5.5;
      const apart = 0.62 * (1 - ease(beat / 2));
      this._electron.position.x = -apart - 0.03;
      this._positron.position.x = apart + 0.03;
      this._electron.visible = this._positron.visible = beat < 2;
      const since = beat - 2;
      this._flash.visible = since > 0 && since < 0.9;
      this._flash.scale.setScalar(0.3 + since * 1.2);
      setGlow(this._flash, 1 - since / 0.9);
      this._rays.forEach((ray, i) => {
        ray.visible = since > 0 && since < 2.6;
        ray.position.set(0.32, 0.58, 0).multiplyScalar((i ? -1 : 1) * since * 0.55);
      });
    }
  }
}
