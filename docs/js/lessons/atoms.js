// Quantum physics, lesson 1 — atoms. A port of AtomsLessonView (QuantumLessonViews.swift).
import { AtomStage, ELEMENTS } from '../scene/quantumMatterStages.js';
import { chipPicker, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const KINDS = [
  { id: 'hydrogen', title: 'Hydrogen' },
  { id: 'helium', title: 'Helium' },
  { id: 'carbon', title: 'Carbon' },
  { id: 'oxygen', title: 'Oxygen' },
];
const PICTURES = [{ id: 'rings', title: 'Rings' }, { id: 'cloud', title: 'Fuzzy cloud' }];

export default {
  createStage: () => new AtomStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: how many and how small.
    const intro = row(
      tile({ label: 'Kinds of atom', value: '118 known', icon: 'atom', tint: TINT.sky }).el,
      tile({ label: 'In a grown-up', value: '7 billion billion billion', icon: 'users', tint: TINT.gold }).el);

    // Step 2: the three parts.
    const parts = row(
      tile({ label: 'Proton', value: 'Positive +', icon: 'circle-dot', tint: TINT.rose }).el,
      tile({ label: 'Neutron', value: 'No charge', icon: 'circle-dot', tint: TINT.violet }).el,
      tile({ label: 'Electron', value: 'Negative −', icon: 'zap', tint: TINT.sky }).el);

    // Step 3: four elements to compare.
    const protons = tile({ label: 'Protons', icon: 'circle-dot', tint: TINT.rose });
    const neutrons = tile({ label: 'Neutrons', icon: 'circle-dot', tint: TINT.violet });
    const electrons = tile({ label: 'Electrons', icon: 'zap', tint: TINT.sky });
    const show = id => {
      stage.element = id;
      protons.set(ELEMENTS[id].protons);
      neutrons.set(ELEMENTS[id].neutrons);
      electrons.set(ELEMENTS[id].protons);
    };
    const kindPicker = chipPicker({ items: KINDS, value: 'carbon', tint: TINT.sky, label: 'Element', onChange: show });
    const elements = column(kindPicker.el, row(protons.el, neutrons.el, electrons.el));

    // Step 4: the nucleus at something nearer its real size.
    const empty = row(
      tile({ label: 'The nucleus holds', value: 'Over 99.9% of the weight', icon: 'scale', tint: TINT.rose }).el,
      tile({ label: 'The rest is', value: 'Mostly empty space', icon: 'expand', tint: TINT.sky }).el);

    // Step 5: two pictures of the electrons.
    const picturePicker = chipPicker({
      items: PICTURES, value: 'cloud', tint: TINT.sky, label: 'Picture of the electrons',
      onChange: id => { stage.cloudView = id === 'cloud'; },
    });

    const groups = [intro, parts, elements, empty, picturePicker.el];
    widget.append(...groups);

    return {
      configure(step) {
        groups.forEach((group, index) => { group.hidden = index !== step; });
        kindPicker.set('carbon');
        show('carbon');
        stage.showNames = step === 1;
        stage.tinyNucleus = step === 3;
        stage.cloudView = step === 4;
        picturePicker.set('cloud');
        const home = stage.defaultPose;
        controller.setPose({ yaw: home.yaw, pitch: step === 1 ? 0.2 : home.pitch, distance: step === 1 ? 1.7 : home.distance });
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
