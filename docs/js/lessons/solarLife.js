// The universe, lesson 7 — the life of a solar system. A port of SolarLifeLessonView (UniverseLessonViews.swift).
import { SolarLifeStage, TODAY } from '../scene/solarLifeStage.js';
import { chipPicker, playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const KINDS = [
  { id: 'redDwarf', title: 'Red dwarf', life: 'Trillions of years', outlook: 'Steady light for ages' },
  { id: 'sunLike', title: 'Like the Sun', life: '10 billion years', outlook: 'Billions of calm years' },
  { id: 'blueGiant', title: 'Blue giant', life: 'A few million years', outlook: 'Barely time to form' },
];

const PHASE_TEXT = {
  cloud: 'Cloud of gas and dust',
  forming: 'Planets are forming',
  young: 'Steady sunshine',
  today: 'Today',
  warming: 'Sun grows brighter',
  dry: 'Earth has no oceans',
  swelling: 'The Sun swells up',
  giant: 'Red giant',
  shedding: 'Shedding its layers',
  dwarf: 'White dwarf',
};

const phaseText = time => PHASE_TEXT[SolarLifeStage.phase(time)];

function ageText(time) {
  const years = SolarLifeStage.age(time);
  if (years < 1e6) return 'Just born';
  if (years < 9.995e8) return `${(years / 1e6).toFixed(0)} million years`;
  return `${(years / 1e9).toFixed(1)} billion years`;
}

// Where each step starts on the timeline, the stretch it plays over and for how many seconds,
// and whether it plays by itself.
const PLANS = [
  { time: 0, from: 0, until: 0.125, seconds: 10, plays: true },
  { time: TODAY, from: 0, until: 1, seconds: 32, plays: false },
  { time: TODAY, from: TODAY, until: 0.5, seconds: 9, plays: true },
  { time: 0.5, from: 0.5, until: 0.745, seconds: 11, plays: true },
  { time: 0.7, from: 0.7, until: 1, seconds: 12, plays: true },
  { time: TODAY, from: 0, until: 1, seconds: 32, plays: false },
];

export default {
  createStage: () => new SolarLifeStage(),

  setup({ stage, controller, widget }) {
    // Steps 1 to 5: the whole life of the solar system.
    const age = fitTile({ label: 'Age of the Sun', icon: 'hourglass', tint: TINT.gold });
    const phase = fitTile({ label: 'What is happening', icon: 'sparkles', tint: TINT.sky });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const time = slider({
      min: 0, max: 1, value: stage.time, tint: TINT.mint, label: 'Time in the life of the solar system',
      valueText: phaseText,
      onInput: value => { stage.time = value; },
    });
    const life = column(row(age.el, phase.el),
      row(play.el, sliderWithScale(time, ['Birth', 'Today', 'Red giant', 'White dwarf'])));

    // Step 6: other stars in the Sun's place.
    const lifetime = fitTile({ label: 'Star shines for', icon: 'hourglass', tint: TINT.gold });
    const outlook = fitTile({ label: 'For its planets', icon: 'earth', tint: TINT.sky });
    const showKind = id => {
      const kind = KINDS.find(k => k.id === id) || KINDS[1];
      stage.showcase = kind.id;
      lifetime.set(kind.life);
      outlook.set(kind.outlook);
    };
    const kindPicker = chipPicker({ items: KINDS, value: 'sunLike', tint: TINT.mint, label: 'Kind of star', onChange: showKind });
    const compare = column(kindPicker.el, row(lifetime.el, outlook.el));

    widget.append(life, compare);

    return {
      configure(step) {
        const comparing = step >= 5;
        life.hidden = comparing;
        compare.hidden = !comparing;

        const plan = PLANS[Math.min(step, PLANS.length - 1)];
        stage.isPlaying = plan.plays;
        play.set(plan.plays);
        stage.playFrom = plan.from;
        stage.playUntil = plan.until;
        stage.playSeconds = plan.seconds;
        stage.time = plan.time;

        if (comparing) {
          kindPicker.set('sunLike');
          showKind('sunLike');
        } else {
          stage.showcase = null;
        }

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: 0.3, pitch: 0.6, distance: 2.5 }); break;
          case 1: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance }); break;
          case 2: controller.setPose({ yaw: 0.9, pitch: 0.6, distance: 1.25 }); break;
          case 3: controller.setPose({ yaw: 0.2, pitch: 0.5, distance: 1.9 }); break;
          case 4: controller.setPose({ yaw: -0.3, pitch: 0.6, distance: 3.4 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: 0.55, distance: 2.4 });
        }
      },

      tick() {
        const t = stage.time;
        age.set(ageText(t));
        phase.set(phaseText(t));
        time.set(t);
      },

      dispose() {
        [age, phase, lifetime, outlook].forEach(tile => tile.dispose());
      },
    };
  },
};
