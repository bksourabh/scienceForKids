// The universe, lesson 1 — the Big Bang. A port of BigBangLessonView (UniverseLessonViews.swift).
import { BigBangStage } from '../scene/deepSpaceStages.js';
import { playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

function ageText(time) {
  const years = BigBangStage.age(time);
  if (years < 1) return '0';
  if (years < 1000) return years < 1.5 ? '1 year' : `${years.toFixed(0)} years`;
  if (years < 1e6) return `${Math.round(years / 1000)},000 years`;
  if (years < 1e9) return `${(years / 1e6).toFixed(0)} million years`;
  return `${(years / 1e9).toFixed(1)} billion years`;
}

function phaseText(time) {
  if (time < 0.03) return 'The Big Bang';
  if (time < 0.18) return 'Hot, glowing fog';
  if (time < 0.4) return 'First atoms form';
  if (time < 0.6) return 'First stars light up';
  if (time < 0.78) return 'Galaxies grow';
  if (time < 0.93) return 'Sun and Earth form';
  return 'Today';
}

const STEP_TIMES = [0, 0.1, 0.24, 0.52, 0.75];

export default {
  createStage: () => new BigBangStage(),

  setup({ stage, controller, widget }) {
    const age = fitTile({ label: 'Age of the universe', icon: 'clock', tint: TINT.gold });
    const phase = fitTile({ label: 'What is happening', icon: 'sparkles', tint: TINT.sky });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const time = slider({
      min: 0, max: 1, value: stage.time, tint: TINT.gold, label: 'Time since the Big Bang',
      valueText: ageText,
      onInput: value => { stage.time = value; },
    });

    widget.append(column(
      row(age.el, phase.el),
      row(play.el, sliderWithScale(time, ['Big Bang', 'First stars', 'Today']))));

    return {
      configure(step) {
        const playing = step === 1 || step === 4;
        stage.isPlaying = playing;
        play.set(playing);
        stage.time = STEP_TIMES[Math.min(step, STEP_TIMES.length - 1)];
        const home = stage.defaultPose;
        controller.setPose({ yaw: home.yaw + step * 0.25, pitch: home.pitch, distance: step === 0 ? 1.6 : home.distance });
      },

      tick() {
        const t = stage.time;
        age.set(ageText(t));
        phase.set(phaseText(t));
        time.set(t);
      },

      dispose() {
        age.dispose();
        phase.dispose();
      },
    };
  },
};
