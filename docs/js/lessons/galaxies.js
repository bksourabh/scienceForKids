// The universe, lesson 2 — Galaxies: cities of stars. A port of GalaxiesLessonView.
import { GalaxyStage } from '../scene/galaxyStages.js';
import { chipPicker, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './galaxyTiles.js';

const KINDS = [
  { id: 'spiral', title: 'Spiral', look: 'A pinwheel', note: 'Arms make new stars' },
  { id: 'barred', title: 'Barred', look: 'Pinwheel with a bar', note: 'Like our Milky Way' },
  { id: 'elliptical', title: 'Elliptical', look: 'A smooth oval', note: 'Mostly old stars' },
  { id: 'irregular', title: 'Irregular', look: 'No clear shape', note: 'Often small' },
];

export default {
  createStage: () => new GalaxyStage(),

  setup({ stage, controller, widget }) {
    const look = fitTile({ label: 'Looks like', icon: 'eye', tint: TINT.sky });
    const note = fitTile({ label: 'Good to know', icon: 'lightbulb', tint: TINT.gold });

    const apply = id => {
      const kind = KINDS.find(k => k.id === id);
      stage.kind = kind.id;
      look.set(kind.look);
      note.set(kind.note);
    };
    const picker = chipPicker({ items: KINDS, value: 'spiral', tint: TINT.sky, label: 'Galaxy shape', onChange: apply });
    apply(picker.value);

    widget.append(column(picker.el, row(look.el, note.el)));

    return {
      configure(step) {
        stage.showField = step === 4;
        const base = stage.defaultPose;
        switch (step) {
          case 0: controller.setPose({ yaw: base.yaw, pitch: base.pitch, distance: base.distance }); break;
          case 1: controller.setPose({ yaw: 0.9, pitch: 0.45, distance: 1.05 }); break;
          case 2: controller.setPose({ yaw: 0.2, pitch: 1.0, distance: 2.1 }); break;
          case 3: controller.setPose({ yaw: -0.3, pitch: 0.18, distance: 2.0 }); break;
          default: controller.setPose({ yaw: 0.6, pitch: 0.5, distance: 2.9 });
        }
      },

      dispose() {
        look.dispose();
        note.dispose();
      },
    };
  },
};
