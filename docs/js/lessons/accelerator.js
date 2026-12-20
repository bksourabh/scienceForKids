// Quantum physics, lesson 8 — particle accelerators. A port of AcceleratorLessonView (QuantumLessonViews.swift).
import { AcceleratorStage } from '../scene/quantumForceStages.js';
import { actionButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

// At full power the protons are 0.0000009% short of the speed of light.
const speedAt = power => 1 - Math.pow(10, -(0.5 + 7.55 * power));
const percent = power => {
  const places = Math.max(0, Math.ceil(0.5 + 7.55 * power) - 2);
  return `${(Math.floor(speedAt(power) * Math.pow(10, places + 2)) / Math.pow(10, places)).toFixed(places)}%`;
};
const laps = power => Math.round(11245 * speedAt(power)).toLocaleString('en-US');

export default {
  createStage: () => new AcceleratorStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: the ring.
    const ring = row(
      tile({ label: 'The ring is', value: '27 km around', icon: 'ruler', tint: TINT.sky }).el,
      tile({ label: 'Buried', value: 'About 100 m deep', icon: 'layers', tint: TINT.gold }).el);

    // Step 2: speeding up.
    const pace = tile({ label: 'Share of light speed', icon: 'gauge', tint: TINT.ember });
    const round = tile({ label: 'Laps each second', icon: 'orbit', tint: TINT.sky });
    const setPower = power => {
      stage.power = power;
      pace.set(percent(power));
      round.set(laps(power));
    };
    const power = slider({ min: 0, max: 1, value: 0.3, tint: TINT.ember, label: 'Power', valueText: percent, onInput: setPower });
    const faster = column(row(pace.el, round.el), sliderWithScale(power, ['Just started', 'Full power']));

    // Step 3: collisions.
    const made = tile({ label: 'Watched', icon: 'sparkles', tint: TINT.gold });
    const collideButton = () => {
      const button = actionButton({ label: 'Collide', icon: 'zap', tint: TINT.ember, onClick: () => stage.collide() });
      button.el.classList.add('fixed');
      return button;
    };
    const smash = row(collideButton().el, tile({ label: 'Real ring', value: '1 billion a second', icon: 'activity', tint: TINT.ember }).el, made.el);

    // Step 4: the layers of a detector.
    const layers = column(row(
      tile({ label: 'Tracker', value: 'Draws paths', tint: TINT.sky }).el,
      tile({ label: 'Calorimeter', value: 'Stops particles', tint: TINT.gold }).el,
      tile({ label: 'Muon layer', value: 'Catches muons', tint: TINT.mint }).el),
      collideButton().el);

    // Step 5: everyday accelerators.
    const uses = row(
      tile({ label: 'In the world', value: 'About 30,000', icon: 'earth', tint: TINT.sky }).el,
      tile({ label: 'Invented at CERN', value: 'The Web, 1989', icon: 'globe', tint: TINT.gold }).el);

    const groups = [ring, faster, smash, layers, uses];
    widget.append(...groups);

    return {
      configure(step) {
        groups.forEach((group, index) => { group.hidden = index !== step; });
        stage.scene = step === 2 || step === 3 ? 'collision' : 'ring';
        stage.showDetector = step === 3;
        stage.collisions = 0;
        const start = step === 1 ? 0.15 : 0.3;
        power.set(start);
        setPower(start);

        const home = stage.defaultPose;
        switch (step) {
          case 1: controller.setPose({ yaw: 0.5, pitch: 0.8, distance: 3.1 }); break;
          case 2: controller.setPose({ yaw: 0.55, pitch: 0.2, distance: 2.3 }); break;
          case 3: controller.setPose({ yaw: 1.3, pitch: 0.1, distance: 3.1 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance });
        }
      },
      tick() { made.set(`${stage.collisions} ${stage.collisions === 1 ? 'collision' : 'collisions'}`); },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
