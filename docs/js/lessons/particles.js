// Quantum physics, lesson 3 — the particle zoo. A port of ParticlesLessonView (QuantumLessonViews.swift).
import { ParticleStage } from '../scene/quantumMatterStages.js';
import { chipPicker, fact, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const NUCLEONS = [
  { id: 'proton', title: 'Proton', quarks: 'Up, up, down' },
  { id: 'neutron', title: 'Neutron', quarks: 'Up, down, down' },
];
const FAMILIES = [{ id: 'quarks', title: 'Quarks' }, { id: 'leptons', title: 'Leptons' }];
const QUARKS = [
  { id: 'up', title: 'Up', about: 'Up quark. There are two in every proton and one in every neutron.' },
  { id: 'charm', title: 'Charm', about: 'Charm quark. A heavier cousin of the up quark that lasts only an instant.' },
  { id: 'top', title: 'Top', about: 'Top quark. The heaviest particle known: one weighs about as much as a whole atom of gold.' },
  { id: 'down', title: 'Down', about: 'Down quark. There are two in every neutron and one in every proton.' },
  { id: 'strange', title: 'Strange', about: 'Strange quark. A heavier cousin of the down quark, first spotted in cosmic rays.' },
  { id: 'bottom', title: 'Bottom', about: 'Bottom quark. A heavy cousin of the down quark, more than four times as heavy as a proton.' },
];
const LEPTONS = [
  { id: 'electron', title: 'Electron', about: 'Electron. It carries electricity and makes the outside of every atom.' },
  { id: 'muon', title: 'Muon', about: 'Muon. Like an electron but about 207 times heavier. Muons rain down on us from space.' },
  { id: 'tau', title: 'Tau', about: 'Tau. The heaviest cousin of the electron, about 3,500 times heavier.' },
  { id: 'neutrinos', title: 'Neutrinos', about: 'Neutrinos. Three ghostly kinds with almost no mass. About 100 trillion from the Sun pass through you every second.' },
];
const CARRIERS = [
  { id: 'photon', title: 'Photon', about: 'Photon. A particle of light. It carries electricity and magnetism.' },
  { id: 'gluon', title: 'Gluon', about: 'Gluon. It carries the strong force, which glues quarks together.' },
  { id: 'w', title: 'W', about: 'W particle. It carries the weak force, which can change one kind of particle into another.' },
  { id: 'z', title: 'Z', about: 'Z particle. The partner of the W in the weak force, about 97 times heavier than a proton.' },
  { id: 'higgs', title: 'Higgs', about: 'Higgs boson. A ripple in the field that gives particles their mass. The next lesson is all about it.' },
];

export default {
  createStage: () => new ParticleStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: the three particles in every atom.
    const famous = row(
      tile({ label: 'Proton', value: 'Heavy, +', icon: 'circle-dot', tint: TINT.rose }).el,
      tile({ label: 'Neutron', value: 'Heavy, 0', icon: 'circle-dot', tint: TINT.violet }).el,
      tile({ label: 'Electron', value: 'Light, −', icon: 'zap', tint: TINT.sky }).el);

    // Step 2: quarks inside a proton or a neutron.
    const quarks = tile({ label: 'Quarks inside', icon: 'shapes', tint: TINT.gold });
    const showNucleon = id => {
      stage.nucleon = id;
      quarks.set(NUCLEONS.find(n => n.id === id).quarks);
    };
    const nucleonPicker = chipPicker({ items: NUCLEONS, value: 'proton', tint: TINT.gold, label: 'Proton or neutron', onChange: showNucleon });
    const inside = column(nucleonPicker.el, row(quarks.el, tile({ label: 'Held together by', value: 'Gluons', icon: 'git-merge', tint: TINT.mint }).el));

    // Steps 3 and 4: the chart, one particle at a time.
    const about = fact();
    const pick = (items, id) => {
      stage.selected = id;
      about.set(items.find(item => item.id === id).about);
    };
    const quarkPicker = chipPicker({ items: QUARKS, value: 'up', tint: TINT.gold, label: 'Quark', onChange: id => pick(QUARKS, id) });
    const leptonPicker = chipPicker({ items: LEPTONS, value: 'electron', tint: TINT.sky, label: 'Lepton', onChange: id => pick(LEPTONS, id) });
    quarkPicker.el.classList.add('wrap3');
    const showFamily = id => {
      quarkPicker.el.hidden = id !== 'quarks';
      leptonPicker.el.hidden = id !== 'leptons';
      if (id === 'quarks') {
        quarkPicker.set('up');
        pick(QUARKS, 'up');
      } else {
        leptonPicker.set('electron');
        pick(LEPTONS, 'electron');
      }
    };
    const familyPicker = chipPicker({ items: FAMILIES, value: 'quarks', tint: TINT.violet, label: 'Family', onChange: showFamily });
    const matter = column(familyPicker.el, quarkPicker.el, leptonPicker.el);
    const carrierPicker = chipPicker({ items: CARRIERS, value: 'photon', tint: TINT.rose, label: 'Force carrier', onChange: id => pick(CARRIERS, id) });

    // Step 5: antimatter.
    const twins = row(
      tile({ label: "The electron's twin", value: 'The positron', icon: 'arrow-left-right', tint: TINT.rose }).el,
      tile({ label: 'Found', value: '1932, Carl Anderson', icon: 'history', tint: TINT.gold }).el);

    widget.append(famous, inside, matter, carrierPicker.el, about.el, twins);

    return {
      configure(step) {
        famous.hidden = step !== 0;
        inside.hidden = step !== 1;
        matter.hidden = step !== 2;
        carrierPicker.el.hidden = step !== 3;
        about.el.hidden = step !== 2 && step !== 3;
        twins.hidden = step !== 4;

        stage.scene = ['trio', 'inside', 'chart', 'chart', 'antimatter'][step];
        nucleonPicker.set('proton');
        showNucleon('proton');
        if (step === 2) {
          familyPicker.set('quarks');
          showFamily('quarks');
        } else if (step === 3) {
          carrierPicker.set('photon');
          pick(CARRIERS, 'photon');
        } else {
          stage.selected = null;
        }

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: 0, pitch: 0.08, distance: 1.9 }); break;
          case 1: controller.setPose({ yaw: 0, pitch: 0.05, distance: 1.5 }); break;
          case 4: controller.setPose({ yaw: 0, pitch: 0.1, distance: 2.1 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: 0.02, distance: 3.2 });
        }
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
