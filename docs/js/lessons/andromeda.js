// The universe, lesson 4 — Andromeda and our neighbours. A port of AndromedaLessonView.
import { LocalGroupStage } from '../scene/galaxyStages.js';
import { slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './galaxyTiles.js';

const timeText = approach => (approach < 0.02 ? 'Today' : `${(approach * 6).toFixed(1)} billion years`);
const stateText = approach =>
  approach < 0.02 ? 'Far apart' : approach < 0.6 ? 'Getting closer' : approach <= 0.9 ? 'Meeting' : 'Merged into one';

export default {
  createStage: () => new LocalGroupStage(),

  setup({ stage, controller, widget }) {
    let approach = 0;

    const distance = fitTile({ label: 'Distance', value: '2.5 million light-years', icon: 'ruler', tint: TINT.violet });
    const stars = fitTile({ label: 'Stars', value: 'About 1 trillion', icon: 'star', tint: TINT.gold });
    const today = row(distance.el, stars.el);
    const time = fitTile({ label: 'Time from now', icon: 'clock', tint: TINT.violet });
    const state = fitTile({ label: 'The two galaxies', icon: 'arrow-left-right', tint: TINT.gold });
    const future = row(time.el, state.el);

    const setApproach = value => {
      approach = value;
      stage.approach = value;
      time.set(timeText(value));
      state.set(stateText(value));
    };
    const forward = slider({
      min: 0, max: 1, value: 0, tint: TINT.violet, label: 'Fast-forward', valueText: timeText, onInput: setApproach,
    });
    const forwardBlock = sliderWithScale(forward, ['Today', 'Billions of years from now']);
    setApproach(0);

    widget.append(column(today, future, forwardBlock));

    return {
      configure(step) {
        today.hidden = step >= 3;
        future.hidden = step < 3;
        forwardBlock.hidden = step < 3;
        stage.showSmallNeighbours = step >= 2;
        if (step < 3) setApproach(0);
        if (step === 4 && approach < 0.5) setApproach(0.95);
        forward.set(approach);
        const base = stage.defaultPose;
        switch (step) {
          // Swift: yaw 0.5, distance 2.3. Turned a touch and pulled back so Andromeda and its
          // (larger) label stay on a phone screen.
          case 0: controller.setPose({ yaw: 0.4, pitch: 0.45, distance: 2.8 }); break;
          case 1: controller.setPose({ yaw: -0.9, pitch: 0.25, distance: 2.5 }); break;
          default: controller.setPose({ yaw: base.yaw, pitch: base.pitch, distance: base.distance });
        }
      },

      dispose() { [distance, stars, time, state].forEach(tile => tile.dispose()); },
    };
  },
};
