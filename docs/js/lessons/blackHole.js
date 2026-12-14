// The universe, lesson 6 — black holes. A port of BlackHoleLessonView (UniverseLessonViews.swift).
import { BlackHoleStage } from '../scene/deepSpaceStages.js';
import { slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const FACTS = [
  [['Escape speed', 'Faster than light'], ['So it looks', 'Completely black']],
  [['Made from', 'A collapsed giant star'], ['Our Sun', 'Too small to be one']],
  [['', ''], ['', '']],
  [['Disc heat', 'Millions of degrees'], ['We find them by', 'Their glowing gas']],
  [['First picture', '2019, galaxy M87'], ['Its mass', '6.5 billion Suns']],
];

// The iPhone app slides its camera down to lift the scene clear of the panel, which also makes it
// look at the scene from this much lower. Here the picture is only shifted, so the disc would look
// rounder than in the app; lowering the camera by the same angle keeps the app's view.
const DROP = Math.atan(0.2);

const statusText = distance => distance < 1 ? 'Gone for good' : distance < 3 ? 'Being stretched!' : 'In a safe orbit';

export default {
  createStage: () => new BlackHoleStage(),

  setup({ stage, controller, widget }) {
    let step = 0;
    let distance = 5;

    const factA = fitTile({ label: '', icon: 'circle-dot', tint: TINT.gold });
    const factB = fitTile({ label: '', icon: 'lightbulb', tint: TINT.sky });
    const speed = fitTile({ label: "Star's speed", icon: 'gauge', tint: TINT.gold });
    // The tile's icon and colour change with the news, so there is one tile for each.
    const safe = fitTile({ label: 'The star is', icon: 'circle-check', tint: TINT.mint });
    const danger = fitTile({ label: 'The star is', icon: 'circle-x', tint: TINT.rose });

    const showStar = () => {
      const orbiting = step === 2;
      speed.setVisible(orbiting);
      safe.setVisible(orbiting && distance >= 3);
      danger.setVisible(orbiting && distance < 3);
      speed.set(distance < 1 ? '—' : `${(stage.starSpeed * 100).toFixed(0)}% of light speed`);
      safe.set(statusText(distance));
      danger.set(statusText(distance));
    };

    const distanceSlider = slider({
      min: 0.8, max: 7, value: distance, tint: TINT.gold, label: 'Distance of the star from the black hole',
      valueText: statusText,
      onInput: value => {
        distance = value;
        stage.starDistance = value;
        showStar();
      },
    });
    const sliderBlock = sliderWithScale(distanceSlider, ['Inside', 'Far away']);
    stage.starDistance = distance;

    widget.append(column(row(factA.el, factB.el, speed.el, safe.el, danger.el), sliderBlock));

    return {
      configure(next) {
        step = next;
        stage.showStar = step === 2;
        stage.showJets = step >= 3;

        const facts = FACTS[Math.min(step, 4)];
        factA.setLabel(facts[0][0]);
        factA.set(facts[0][1]);
        factB.setLabel(facts[1][0]);
        factB.set(facts[1][1]);
        factA.setVisible(step !== 2);
        factB.setVisible(step !== 2);
        sliderBlock.hidden = step !== 2;
        showStar();

        const home = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: home.yaw, pitch: home.pitch - DROP, distance: home.distance }); break;
          case 1: controller.setPose({ yaw: 1.2, pitch: 0.3 - DROP, distance: 1.2 }); break;
          case 2: controller.setPose({ yaw: 0.2, pitch: 0.55 - DROP, distance: 1.9 }); break;
          case 3: controller.setPose({ yaw: -0.5, pitch: 0.4 - DROP, distance: 1.9 }); break;
          default: controller.setPose({ yaw: 0.9, pitch: 0.35 - DROP, distance: 1.6 });
        }
      },

      dispose() {
        [factA, factB, speed, safe, danger].forEach(tile => tile.dispose());
      },
    };
  },
};
