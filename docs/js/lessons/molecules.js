// Quantum physics, lesson 2 — molecules. A port of MoleculesLessonView (QuantumLessonViews.swift).
import { MoleculeStage } from '../scene/quantumMatterStages.js';
import { chipPicker, toggle, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const KINDS = [
  { id: 'water', title: 'Water', formula: 'H₂O', found: 'Rain, rivers and you', bonds: '2 single bonds' },
  { id: 'oxygen', title: 'Oxygen', formula: 'O₂', found: 'Air we breathe in', bonds: '1 double bond' },
  { id: 'carbonDioxide', title: 'CO₂', formula: 'CO₂', found: 'Air we breathe out', bonds: '2 double bonds' },
  { id: 'methane', title: 'Methane', formula: 'CH₄', found: 'Cooking gas', bonds: '4 single bonds' },
];
const STATES = [
  { id: 'ice', title: 'Ice', moving: 'Locked in place' },
  { id: 'water', title: 'Water', moving: 'Sliding past each other' },
  { id: 'steam', title: 'Steam', moving: 'Flying apart' },
];

export default {
  createStage: () => new MoleculeStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: water comes together.
    const water = row(
      tile({ label: 'Water is written', value: 'H₂O', icon: 'droplet', tint: TINT.sky }).el,
      tile({ label: 'Made of', value: '2 hydrogen + 1 oxygen', icon: 'atom', tint: TINT.mint }).el);

    // Steps 2 and 3: four molecules, then the bonds that hold them.
    const formula = tile({ label: 'Written as', icon: 'shapes', tint: TINT.mint });
    const found = tile({ label: 'Found in', icon: 'earth', tint: TINT.sky });
    const bonds = tile({ label: 'Held by', icon: 'git-merge', tint: TINT.gold });
    const show = id => {
      const kind = KINDS.find(k => k.id === id) || KINDS[0];
      stage.molecule = kind.id;
      formula.set(kind.formula);
      found.set(kind.found);
      bonds.set(kind.bonds);
    };
    const kindPicker = chipPicker({ items: KINDS, value: 'water', tint: TINT.mint, label: 'Molecule', onChange: show });
    const about = row(formula.el, found.el);
    const sharing = toggle({ label: 'Shared electrons', icon: 'zap', value: true, tint: TINT.sky, onChange: on => { stage.showElectrons = on; } });
    const bonding = row(bonds.el, sharing.el);
    const meet = column(kindPicker.el, about, bonding);

    // Step 4: ice, water and steam.
    const moving = tile({ label: 'The molecules are', icon: 'move', tint: TINT.sky });
    const setState = id => {
      const state = STATES.find(s => s.id === id) || STATES[1];
      stage.state = state.id;
      moving.set(state.moving);
    };
    const statePicker = chipPicker({ items: STATES, value: 'water', tint: TINT.sky, label: 'Ice, water or steam', onChange: setState });
    const states = column(statePicker.el, moving.el);

    // Step 5: DNA.
    const life = row(
      tile({ label: 'Shape', value: 'Double helix', icon: 'activity', tint: TINT.mint }).el,
      tile({ label: 'Can hold', value: 'Billions of atoms', icon: 'atom', tint: TINT.gold }).el);

    widget.append(water, meet, states, life);

    return {
      configure(step) {
        water.hidden = step !== 0;
        meet.hidden = step !== 1 && step !== 2;
        about.hidden = step !== 1;
        bonding.hidden = step !== 2;
        states.hidden = step !== 3;
        life.hidden = step !== 4;

        stage.mode = ['form', 'single', 'single', 'crowd', 'dna'][step];
        const first = step === 2 ? 'oxygen' : 'water';
        kindPicker.set(first);
        show(first);
        stage.showElectrons = step === 2;
        sharing.set(true);
        statePicker.set('water');
        setState('water');

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: 0, pitch: 0.1, distance: 1.9 }); break;
          case 3: controller.setPose({ yaw: 0.5, pitch: 0.3, distance: 2.6 }); break;
          case 4: controller.setPose({ yaw: 0.3, pitch: 0.1, distance: 2.4 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: step === 2 ? 1.25 : home.distance });
        }
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
