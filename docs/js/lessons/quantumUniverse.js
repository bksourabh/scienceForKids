// Quantum physics, lesson 9 — from quarks to the cosmos. A port of QuantumUniverseLessonView (QuantumLessonViews.swift).
import { QuantumUniverseStage } from '../scene/quantumCosmosStages.js';
import { playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const RUNGS = [
  ['A quark', 'Too small to measure'],
  ['A proton', '0.000000000000002 m'],
  ['A carbon atom', '0.0000000001 m'],
  ['A water molecule', '0.0000000003 m'],
  ['Planet Earth', '12,742 km'],
  ['A star: the Sun', '1.4 million km'],
  ['A galaxy', '100,000 light-years'],
];
// [what the universe holds, how long after the Big Bang] as the early universe cools.
const AGES = [
  ['Free quarks', 'Under a millionth of a second'],
  ['Protons and neutrons', 'Millionths of a second'],
  ['The first nuclei', 'A few minutes'],
  ['The first atoms', '380,000 years'],
];
const ageAt = time => AGES[Math.min(3, Math.round(time))];

export default {
  createStage: () => new QuantumUniverseStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: the ladder of sizes.
    const what = tile({ label: 'You are looking at', icon: 'eye', tint: TINT.violet });
    const wide = tile({ label: 'About this wide', icon: 'ruler', tint: TINT.gold });
    const setLevel = value => {
      const level = Math.round(value);
      stage.level = level;
      what.set(RUNGS[level][0]);
      wide.set(RUNGS[level][1]);
    };
    const level = slider({ min: 0, max: 6, step: 1, value: 0, tint: TINT.violet, label: 'Size', valueText: value => RUNGS[Math.round(value)][0], onInput: setLevel });
    const ladder = column(row(what.el, wide.el), sliderWithScale(level, ['Smallest', 'Atom', 'Earth', 'Biggest']));

    // Steps 2 and 3: the early universe.
    const holds = tile({ label: 'The universe holds', icon: 'shapes', tint: TINT.gold });
    const age = tile({ label: 'After the Big Bang', icon: 'history', tint: TINT.violet });
    const play = playButton({ playing: true, onChange: playing => { stage.isPlaying = playing; } });
    const time = slider({ min: 0, max: 3, value: 0, tint: TINT.gold, label: 'Time since the Big Bang', valueText: value => ageAt(value)[0], onInput: value => { stage.time = value; } });
    const early = column(row(holds.el, age.el), row(play.el, sliderWithScale(time, ['Quark soup', 'Protons', 'Nuclei', 'Atoms'])));

    // Step 4: made in stars.
    const forge = row(
      tile({ label: 'From the Big Bang', value: 'Hydrogen and helium', icon: 'sparkles', tint: TINT.gold }).el,
      tile({ label: 'Made in stars', value: 'Carbon, oxygen, iron', icon: 'star', tint: TINT.ember }).el);

    // Step 5: open questions.
    const puzzles = row(
      tile({ label: 'Age of the universe', value: '13.8 billion years', icon: 'history', tint: TINT.violet }).el,
      tile({ label: 'Still to be explained', value: 'Most of it!', icon: 'lightbulb', tint: TINT.gold }).el);

    widget.append(ladder, early, forge, puzzles);

    return {
      configure(step) {
        ladder.hidden = step !== 0;
        early.hidden = step !== 1 && step !== 2;
        forge.hidden = step !== 3;
        puzzles.hidden = step !== 4;

        stage.scene = ['scale', 'early', 'early', 'stars', 'puzzles'][step];
        level.set(0);
        setLevel(0);
        stage.playFrom = step === 2 ? 1 : 0;
        stage.playUntil = step === 2 ? 3 : 1;
        stage.time = stage.playFrom;
        stage.isPlaying = step === 1 || step === 2;
        play.set(true);

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: 1.9 }); break;
          case 3: controller.setPose({ yaw: 0, pitch: 0.1, distance: 3.1 }); break;
          case 4: controller.setPose({ yaw: 0.2, pitch: 0.3, distance: 2.5 }); break;
          default: controller.setPose({ yaw: 0, pitch: 0.1, distance: 2.5 });
        }
      },
      tick() {
        const [name, when] = ageAt(stage.time);
        holds.set(name);
        age.set(when);
        time.set(stage.time);
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
