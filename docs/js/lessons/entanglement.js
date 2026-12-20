// Quantum physics, lesson 6 — entanglement. A port of EntanglementLessonView (QuantumLessonViews.swift).
import { EntanglementStage } from '../scene/quantumForceStages.js';
import { actionButton, row, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const NAME = { up: 'Up', down: 'Down' };

export default {
  createStage: () => new EntanglementStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };
    const measureButton = () => {
      const button = actionButton({ label: 'Measure', icon: 'eye', tint: TINT.rose, onClick: () => stage.measure() });
      button.el.classList.add('fixed');
      return button;
    };

    // Step 1: one particle, measured again and again.
    const ups = tile({ label: 'Up', icon: 'circle-dot', tint: TINT.gold });
    const downs = tile({ label: 'Down', icon: 'circle-dot', tint: TINT.sky });
    const one = row(measureButton().el, ups.el, downs.el);

    // Step 2: a pair is sent out.
    const linked = row(
      tile({ label: 'The pair is', value: 'Entangled', icon: 'arrow-left-right', tint: TINT.rose }).el,
      tile({ label: 'Each one alone', value: 'Undecided', icon: 'circle-dot', tint: TINT.violet }).el);

    // Steps 3 and 4: measure both.
    const left = tile({ label: 'Left', tint: TINT.gold });
    const right = tile({ label: 'Right', tint: TINT.sky });
    const opposite = tile({ label: 'Linked', tint: TINT.rose });
    const two = row(measureButton().el, left.el, right.el, opposite.el);

    // Step 5: what it is used for.
    const uses = row(
      tile({ label: 'Satellite', value: 'Micius, 2017', icon: 'satellite', tint: TINT.rose }).el,
      tile({ label: 'Used for', value: 'Secret codes', icon: 'eye-off', tint: TINT.violet }).el);

    widget.append(one, linked, two, uses);

    return {
      configure(step) {
        one.hidden = step !== 0;
        linked.hidden = step !== 1;
        two.hidden = step !== 2 && step !== 3;
        uses.hidden = step !== 4;

        stage.scene = step === 0 ? 'single' : step === 4 ? 'satellite' : 'pair';
        stage.autoEmit = step === 1;
        stage.separation = step === 3 ? 0.75 : 0.42;
        stage.counts = { up: 0, down: 0, pairs: 0 };

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: 0.2, pitch: 0.12, distance: 1.1 }); break;
          case 3: controller.setPose({ yaw: 0, pitch: 0.12, distance: 3.6 }); break;
          case 4: controller.setPose({ yaw: 0, pitch: 0.1, distance: 3.2 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance });
        }
      },
      tick() {
        ups.set(stage.counts.up);
        downs.set(stage.counts.down);
        const pair = stage.last && stage.last.length === 2 ? stage.last : null;
        left.set(pair ? NAME[pair[0]] : '?');
        right.set(pair ? NAME[pair[1]] : '?');
        opposite.set(`${stage.counts.pairs} of ${stage.counts.pairs}`);
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
