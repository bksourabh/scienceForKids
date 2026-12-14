// Solar system, lesson 1 — Earth's trip around the Sun. A port of OrbitLessonView.swift.
import { EarthOrbitStage } from '../scene/earthOrbitStage.js';
import * as Astronomy from '../data/astronomy.js';
import { statTile, playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';

export default {
  createStage: () => new EarthOrbitStage(),

  setup({ stage, controller, widget }) {
    let step = 0;

    const date = statTile({ label: 'Date', icon: 'calendar', tint: TINT.sky });
    const travelled = statTile({ label: 'Travelled this year', icon: 'route', tint: TINT.mint });
    const fromSun = statTile({ label: 'From Sun', icon: 'sun' });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const day = slider({
      min: 1, max: 365, value: stage.dayOfYear, tint: TINT.sky, label: 'Day of the year',
      valueText: Astronomy.dateString,
      onInput: value => { stage.dayOfYear = value; },
    });

    widget.append(column(
      row(date.el, travelled.el, fromSun.el),
      row(play.el, sliderWithScale(day, ['Jan', 'Apr', 'Jul', 'Oct', 'Dec']))));

    return {
      configure(next) {
        step = next;
        stage.showDistanceMarkers = step === 3;
        stage.showAxis = true;
        fromSun.setVisible(step === 3);
        const home = stage.defaultPose;
        switch (step) {
          case 0:
            stage.daysPerSecond = 18;
            controller.follow(null, home.distance);
            controller.setPose({ yaw: home.yaw, pitch: home.pitch });
            break;
          case 1:
            stage.daysPerSecond = 24;
            controller.follow(null, 2.5);
            controller.setPose({ yaw: 0, pitch: 1.2 });
            break;
          case 2:
            stage.daysPerSecond = 18;
            controller.follow(null, 2.3);
            controller.setPose({ yaw: 0.8, pitch: 0.35 });
            break;
          case 3:
            stage.daysPerSecond = 18;
            controller.follow(null, 2.5);
            controller.setPose({ yaw: 0, pitch: 1.15 });
            break;
          default:
            stage.daysPerSecond = 9;
            controller.follow(stage.earth.root, 0.55);
            controller.setPose({ yaw: 0.2, pitch: 0.3 });
        }
      },

      tick() {
        const d = stage.dayOfYear;
        date.set(Astronomy.dateString(d));
        travelled.set(`${((d - 1) / Astronomy.daysPerYear * Astronomy.orbitCircumferenceKm / 1e6).toFixed(0)} million km`);
        if (step === 3) fromSun.set(`${Astronomy.sunDistanceMillionKm(d).toFixed(1)} M km`);
        day.set(Math.min(d, 365));
      },
    };
  },
};
