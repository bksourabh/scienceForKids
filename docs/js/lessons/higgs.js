// Quantum physics, lesson 4 — the Higgs boson. A port of HiggsLessonView (QuantumLessonViews.swift).
import { HiggsStage } from '../scene/quantumForceStages.js';
import { chipPicker, actionButton, note, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const TRAVELLERS = [
  { id: 'photon', title: 'Light', feels: 'Not at all', mass: 'None' },
  { id: 'electron', title: 'Electron', feels: 'A little', mass: 'Tiny' },
  { id: 'top', title: 'Top quark', feels: 'A lot', mass: '340,000 electrons' },
];
const PIECES = [{ id: 'photons', title: 'Two flashes of light' }, { id: 'leptons', title: 'Four particles' }];
const PHASES = { approach: 'Protons racing in', smash: 'Smash!', higgs: 'A Higgs boson', pieces: 'It has broken apart' };

export default {
  createStage: () => new HiggsStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: the field.
    const field = row(
      tile({ label: 'The Higgs field is', value: 'Everywhere', icon: 'waves', tint: TINT.sky }).el,
      tile({ label: 'Can we see it?', value: 'No', icon: 'eye-off', tint: TINT.violet }).el);

    // Step 2: three travellers.
    const feels = tile({ label: 'Feels the field', icon: 'waves', tint: TINT.sky });
    const mass = tile({ label: 'Mass', icon: 'scale', tint: TINT.gold });
    const send = id => {
      const kind = TRAVELLERS.find(k => k.id === id) || TRAVELLERS[1];
      stage.traveller = kind.id;
      feels.set(kind.feels);
      mass.set(kind.mass);
    };
    const travellerPicker = chipPicker({ items: TRAVELLERS, value: 'electron', tint: TINT.gold, label: 'Particle', onChange: send });
    const massive = column(travellerPicker.el, row(feels.el, mass.el));

    // Steps 3 and 4: make a Higgs boson and watch it break apart.
    const now = tile({ label: 'What is happening', icon: 'activity', tint: TINT.gold });
    const smash = actionButton({ label: 'Smash protons', icon: 'zap', tint: TINT.gold, onClick: () => stage.fire() });
    smash.el.classList.add('fixed');
    const piecePicker = chipPicker({ items: PIECES, value: 'photons', tint: TINT.sky, label: 'What the Higgs boson breaks into', onChange: id => { stage.decay = id; } });
    const slowed = note('A real Higgs boson lasts less than a billionth of a trillionth of a second. This one is slowed down.');
    const making = column(piecePicker.el, row(now.el, smash.el), slowed);

    // Step 5: the discovery.
    const found = row(
      tile({ label: 'Predicted', value: '1964', icon: 'lightbulb', tint: TINT.sky }).el,
      tile({ label: 'Found', value: '4 July 2012', icon: 'target', tint: TINT.gold }).el,
      tile({ label: 'Weighs', value: '133 protons', icon: 'scale', tint: TINT.rose }).el);

    widget.append(field, massive, making, found);

    return {
      configure(step) {
        field.hidden = step !== 0;
        massive.hidden = step !== 1;
        making.hidden = step !== 2 && step !== 3;
        piecePicker.el.hidden = slowed.hidden = step !== 3;
        found.hidden = step !== 4;

        stage.mode = ['field', 'mass', 'make', 'make', 'portrait'][step];
        travellerPicker.set('electron');
        send('electron');
        stage.decay = 'photons';
        piecePicker.set('photons');

        const home = stage.defaultPose;
        switch (step) {
          case 1: controller.setPose({ yaw: 0.25, pitch: 0.42, distance: 2.2 }); break;
          case 4: controller.setPose({ yaw: 0.4, pitch: 0.35, distance: 1.7 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance });
        }
      },
      tick() { now.set(PHASES[stage.phase]); },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
