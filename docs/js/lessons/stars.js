// The universe, lesson 6 — stars and their life cycles. A port of StarsLessonView (UniverseLessonViews.swift).
import { StarLifeStage } from '../scene/starLifeStage.js';
import { chipPicker, playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const KINDS = [
  { id: 'redDwarf', title: 'Red dwarf', heat: '3,000 °C', life: 'Trillions of years' },
  { id: 'sunLike', title: 'Like the Sun', heat: '5,500 °C', life: '10 billion years' },
  { id: 'blueGiant', title: 'Blue giant', heat: '20,000 °C or more', life: 'A few million years' },
];

const PATHS = [
  { id: 'sunLike', title: 'Star like the Sun' },
  { id: 'massive', title: 'Giant star' },
];

// [what the star is, about how long that lasts] for each part of each life.
const STAGES = {
  sunLike: {
    cloud: ['Cloud of gas', 'Millions of years'],
    protostar: ['Protostar', '50 million years'],
    main: ['Yellow star', '10 billion years'],
    giant: ['Red giant', '1 billion years'],
    ending: ['Planetary nebula', '10,000 years'],
    remnant: ['White dwarf', 'Billions of years'],
  },
  massive: {
    cloud: ['Cloud of gas', 'Millions of years'],
    protostar: ['Protostar', '100,000 years'],
    main: ['Blue giant', '10 million years'],
    giant: ['Red supergiant', '1 million years'],
    ending: ['Supernova!', 'A few weeks'],
    remnant: ['Neutron star', 'Billions of years'],
  },
};

const stageOf = (path, time) => STAGES[path][StarLifeStage.phase(path, time)];

export default {
  createStage: () => new StarLifeStage(),

  setup({ stage, controller, widget }) {
    // Step 1: what a star is.
    const madeOf = fitTile({ label: 'Made of', value: 'Hydrogen and helium', icon: 'atom', tint: TINT.gold });
    const nearest = fitTile({ label: 'Nearest star', value: 'The Sun', icon: 'sun', tint: TINT.sky });
    const facts = row(madeOf.el, nearest.el);

    // Step 2: three stars to compare.
    const heat = fitTile({ label: 'Surface heat', icon: 'thermometer', tint: TINT.ember });
    const lifetime = fitTile({ label: 'Lives for', icon: 'hourglass', tint: TINT.sky });
    const showKind = id => {
      const kind = KINDS.find(k => k.id === id) || KINDS[1];
      stage.showcase = kind.id;
      heat.set(kind.heat);
      lifetime.set(kind.life);
    };
    const kindPicker = chipPicker({ items: KINDS, value: 'sunLike', tint: TINT.gold, label: 'Kind of star', onChange: showKind });
    const compare = column(kindPicker.el, row(heat.el, lifetime.el));

    // Steps 3 to 5: one star's whole life.
    const now = fitTile({ label: 'The star is a', icon: 'star', tint: TINT.gold });
    const lasts = fitTile({ label: 'This lasts about', icon: 'hourglass', tint: TINT.sky });
    const pathPicker = chipPicker({
      items: PATHS, value: stage.path, tint: TINT.gold, label: 'Size of star',
      onChange: path => { stage.path = path; },
    });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const time = slider({
      min: 0, max: 1, value: stage.time, tint: TINT.gold, label: "Time in the star's life",
      valueText: value => stageOf(stage.path, value)[0],
      onInput: value => { stage.time = value; },
    });
    const life = column(pathPicker.el, row(now.el, lasts.el),
      row(play.el, sliderWithScale(time, ['Birth', 'Shining', 'The end'])));

    widget.append(facts, compare, life);

    return {
      configure(step) {
        facts.hidden = step !== 0;
        compare.hidden = step !== 1;
        life.hidden = step < 2;

        const path = step === 4 ? 'massive' : 'sunLike';
        const playing = step >= 2;
        stage.path = path;
        pathPicker.set(path);
        stage.isPlaying = playing;
        play.set(playing);
        stage.playUntil = step === 2 ? 0.42 : 1;
        stage.time = [0.42, 0.42, 0, 0.3, 0.26][Math.min(step, 4)];

        if (step === 1) {
          kindPicker.set('sunLike');
          showKind('sunLike');
        } else {
          stage.showcase = null;
        }

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: 1.0 }); break;
          case 1: controller.setPose({ yaw: 0.7, pitch: 0.15, distance: 1.3 }); break;
          case 2: controller.setPose({ yaw: -0.3, pitch: 0.2, distance: 2.4 }); break;
          case 3: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance }); break;
          default: controller.setPose({ yaw: 0.8, pitch: 0.25, distance: 3.0 });
        }
      },

      tick() {
        const [name, duration] = stageOf(stage.path, stage.time);
        now.set(name);
        lasts.set(duration);
        time.set(stage.time);
      },

      dispose() {
        [madeOf, nearest, heat, lifetime, now, lasts].forEach(tile => tile.dispose());
      },
    };
  },
};
