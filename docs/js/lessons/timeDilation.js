// Quantum physics, lesson 7 — time dilation. A port of TimeDilationLessonView (QuantumLessonViews.swift).
import { TimeStage, stretch } from '../scene/quantumCosmosStages.js';
import { playButton, slider, sliderWithScale, note, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

// The slider is squeezed towards the top so the last part of it covers 90% to 99.9% of light speed.
const speedAt = position => 1 - Math.pow(10, -3 * position);
const percent = speed => `${speed < 0.99 ? Math.round(speed * 100) : (speed * 100).toFixed(1)}% of light speed`;
const onBoard = speed => {
  const minutes = 60 / stretch(speed);
  return `${minutes >= 10 ? Math.round(minutes) : minutes.toFixed(1)} minutes on board`;
};

export default {
  createStage: () => new TimeStage(),

  setup({ stage, controller, widget }) {
    const tiles = [];
    const tile = options => {
      const made = fitTile(options);
      tiles.push(made);
      return made;
    };

    // Step 1: the idea.
    const idea = row(
      tile({ label: 'Worked out by', value: 'Albert Einstein', icon: 'lightbulb', tint: TINT.gold }).el,
      tile({ label: 'A moving clock', value: 'Ticks slower', icon: 'timer', tint: TINT.sky }).el);

    // Step 2: the faster, the slower.
    const pace = tile({ label: 'Rocket speed', icon: 'rocket', tint: TINT.ember });
    const hour = tile({ label: 'One hour on Earth is', icon: 'timer', tint: TINT.sky });
    const setSpeed = position => {
      stage.speed = speedAt(position);
      pace.set(percent(stage.speed));
      hour.set(onBoard(stage.speed));
    };
    const speed = slider({ min: 0, max: 1, value: 0.3, tint: TINT.sky, label: "The rocket's speed", valueText: position => percent(speedAt(position)), onInput: setSpeed });
    const fast = column(row(pace.el, hour.el), sliderWithScale(speed, ['Standing still', 'Half', 'Almost light speed']));

    // Step 3: the twins.
    const home = tile({ label: 'Twin on Earth', icon: 'earth', tint: TINT.sky });
    const away = tile({ label: 'Twin on the rocket', icon: 'rocket', tint: TINT.ember });
    const play = playButton({ playing: false, onChange: playing => {
      if (playing && stage.trip >= 1) stage.trip = 0;
      stage.isPlaying = playing;
    } });
    const journey = slider({ min: 0, max: 1, value: 0, tint: TINT.sky, label: 'The trip', onInput: value => { stage.trip = value; } });
    const twins = column(row(home.el, away.el), row(play.el, sliderWithScale(journey, ['Leaving', 'At the star', 'Home again'])));

    // Step 4: gravity.
    const gravity = row(
      tile({ label: 'Stronger gravity', value: 'Slower clock', icon: 'magnet', tint: TINT.mint }).el,
      tile({ label: 'The difference here', value: 'Made much bigger', icon: 'expand', tint: TINT.gold }).el);

    // Step 5: navigation satellites.
    const satellites = column(row(
      tile({ label: 'Speed', value: 'Lose 7', icon: 'rocket', tint: TINT.ember }).el,
      tile({ label: 'Gravity', value: 'Gain 45', icon: 'magnet', tint: TINT.mint }).el,
      tile({ label: 'In total', value: 'Gain 38', icon: 'timer', tint: TINT.sky }).el),
      note('Counted in millionths of a second each day.'));

    const groups = [idea, fast, twins, gravity, satellites];
    widget.append(...groups);

    return {
      configure(step) {
        groups.forEach((group, index) => { group.hidden = index !== step; });
        stage.scene = ['clocks', 'clocks', 'trip', 'gravity', 'satellites'][step];
        const position = step === 0 ? 0.3 : 0.12;
        speed.set(position);
        setSpeed(position);
        stage.trip = 0;
        stage.isPlaying = step === 2;
        play.set(step === 2);

        switch (step) {
          case 2: controller.setPose({ yaw: 0, pitch: 0.08, distance: 3.3 }); break;
          case 3: controller.setPose({ yaw: 0, pitch: 0.1, distance: 2.8 }); break;
          case 4: controller.setPose({ yaw: 0.4, pitch: 0.35, distance: 2.9 }); break;
          default: controller.setPose({ yaw: 0, pitch: 0.1, distance: 2.7 });
        }
      },
      tick() {
        home.set(`${(10 + stage.trip * 10).toFixed(1)} years old`);
        away.set(`${(10 + stage.trip).toFixed(1)} years old`);
        journey.set(stage.trip);
        play.set(stage.isPlaying);
      },
      dispose() { tiles.forEach(made => made.dispose()); },
    };
  },
};
