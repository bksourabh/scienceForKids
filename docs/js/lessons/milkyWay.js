// The universe, lesson 3 — Our home, the Milky Way. A port of MilkyWayLessonView.
import { MilkyWayStage } from '../scene/galaxyStages.js';
import { chipPicker, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './galaxyTiles.js';

const ANGLES = [
  { id: 'tilted', title: 'Tilted', pitch: 0.7 },
  { id: 'top', title: 'From above', pitch: 1.45 },
  { id: 'edge', title: 'Edge-on', pitch: 0.04 },
];

const FACTS = [
  [['Stars', '100–400 billion', 'star'], ['Width', '100,000 light-years', 'move-horizontal']],
  [['Sun to centre', '26,000 light-years', 'ruler'], ['Our address', 'Orion Arm', 'house']],
  [['One lap', '230 million years', 'refresh-cw'], ["Sun's speed", '220 km/s', 'gauge']],
  [['We see it', 'From the inside', 'eye'], ['Best seen on', 'Dark, moonless nights', 'moon']],
  [['Black hole', 'Sagittarius A*', 'circle-dot'], ['Mass', '4 million Suns', 'weight']],
];

export default {
  createStage: () => new MilkyWayStage(),

  setup({ stage, controller, widget }) {
    // One pair of tiles per step; only the current pair is shown.
    const tiles = [];
    const facts = FACTS.map(pair => row(...pair.map(([label, value, icon]) => {
      const tile = fitTile({ label, value, icon, tint: TINT.mint });
      tiles.push(tile);
      return tile.el;
    })));
    facts.forEach(pair => { pair.hidden = true; });

    const look = id => controller.setPose({ pitch: ANGLES.find(a => a.id === id).pitch });
    const picker = chipPicker({ items: ANGLES, value: 'tilted', tint: TINT.mint, label: 'Viewing angle', onChange: look });

    widget.append(column(...facts, picker.el));

    return {
      configure(step) {
        facts.forEach((pair, index) => { pair.hidden = index !== Math.min(step, 4); });
        stage.showSun = step >= 1 && step <= 3;
        stage.showOrbit = step === 2;
        stage.showCentre = step === 4;
        const angle = step === 3 ? 'edge' : step === 2 ? 'top' : 'tilted';
        controller.setPose({ yaw: stage.defaultPose.yaw, distance: step === 4 ? 1.0 : stage.defaultPose.distance });
        picker.set(angle);
        look(angle);
      },

      dispose() { tiles.forEach(tile => tile.dispose()); },
    };
  },
};
