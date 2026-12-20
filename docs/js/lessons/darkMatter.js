// Quantum physics, lesson 5 — dark matter. A port of DarkMatterLessonView (QuantumLessonViews.swift).
import { DarkMatterStage } from '../scene/quantumCosmosStages.js';
import { chipPicker, toggle, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const VIEWS = [{ id: 'expected', title: 'What we expected' }, { id: 'seen', title: 'What we see' }];

export default {
  createStage: () => new DarkMatterStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: not enough to hold a galaxy together.
    const missing = row(
      tile({ label: 'We can see', value: 'Stars, gas and dust', icon: 'eye', tint: TINT.gold }).el,
      tile({ label: 'Their gravity is', value: 'Far too weak', icon: 'scale', tint: TINT.violet }).el);

    // Step 2: how fast the stars go round.
    const outer = tile({ label: 'Star at the edge', icon: 'gauge', tint: TINT.violet });
    const setView = id => {
      stage.expected = id === 'expected';
      outer.set(id === 'expected' ? 'Slow' : 'Just as fast!');
    };
    const viewPicker = chipPicker({ items: VIEWS, value: 'seen', tint: TINT.violet, label: 'Expected or seen', onChange: setView });
    const spin = column(viewPicker.el, row(tile({ label: 'Star near the middle', value: 'Fast', icon: 'gauge', tint: TINT.gold }).el, outer.el));

    // Step 3: the halo.
    const haloToggle = toggle({ label: 'Dark matter halo', icon: 'eye', value: true, tint: TINT.violet, onChange: on => { stage.showHalo = on; } });
    const halo = column(haloToggle.el, row(
      tile({ label: 'Dark matter is', value: 'Invisible', icon: 'eye-off', tint: TINT.violet }).el,
      tile({ label: 'It holds stars in by', value: 'Gravity', icon: 'magnet', tint: TINT.gold }).el));

    // Step 4: bent light.
    const lens = row(
      tile({ label: 'The light is', value: 'Bent by gravity', icon: 'waves', tint: TINT.gold }).el,
      tile({ label: 'This is called', value: 'Gravitational lensing', icon: 'telescope', tint: TINT.violet }).el);

    // Step 5: what the universe is made of.
    const recipe = row(
      tile({ label: 'Stars and us', value: '5%', tint: TINT.gold }).el,
      tile({ label: 'Dark matter', value: '27%', tint: TINT.violet }).el,
      tile({ label: 'Dark energy', value: '68%', tint: TINT.sky }).el);

    const groups = [missing, spin, halo, lens, recipe];
    widget.append(...groups);

    return {
      configure(step) {
        groups.forEach((group, index) => { group.hidden = index !== step; });
        stage.scene = step === 3 ? 'lens' : step === 4 ? 'recipe' : 'galaxy';
        stage.showMarkers = step === 1 || step === 2;
        viewPicker.set('seen');
        setView('seen');
        stage.showHalo = step === 2;
        haloToggle.set(true);

        const home = stage.defaultPose;
        switch (step) {
          case 1: controller.setPose({ yaw: 0.3, pitch: 0.95, distance: 2.3 }); break;
          case 2: controller.setPose({ yaw: 0.3, pitch: 0.5, distance: 3.6 }); break;
          case 3: controller.setPose({ yaw: 0, pitch: 0.12, distance: 3.4 }); break;
          case 4: controller.setPose({ yaw: 0, pitch: 0, distance: 2.0 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance });
        }
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
