// The universe, lesson 5 — nebulae. A port of NebulaLessonView (UniverseLessonViews.swift).
import { NebulaStage } from '../scene/deepSpaceStages.js';
import { chipPicker, row, column, TINT } from '../ui/widgets.js';
import { fitTile } from './deepSpaceTiles.js';

const KINDS = [
  { id: 'nursery', title: 'Star nursery', example: 'Orion Nebula', distance: '1,300 light-years' },
  { id: 'planetary', title: 'Dying star', example: 'Ring Nebula', distance: '2,500 light-years' },
  { id: 'remnant', title: 'Exploded star', example: 'Crab Nebula', distance: '6,500 light-years' },
];

export default {
  createStage: () => new NebulaStage(),

  setup({ stage, controller, widget }) {
    const example = fitTile({ label: 'Famous example', icon: 'telescope', tint: TINT.rose });
    const distance = fitTile({ label: 'How far', icon: 'ruler', tint: TINT.sky });

    const show = id => {
      const kind = KINDS.find(k => k.id === id) || KINDS[0];
      stage.kind = kind.id;
      example.set(kind.example);
      distance.set(kind.distance);
    };
    const picker = chipPicker({ items: KINDS, value: stage.kind, tint: TINT.rose, label: 'Kind of nebula', onChange: show });
    show(stage.kind);

    widget.append(column(picker.el, row(example.el, distance.el)));

    return {
      configure(step) {
        const kind = step === 3 ? 'planetary' : step === 4 ? 'remnant' : 'nursery';
        picker.set(kind);
        show(kind);
        const home = stage.defaultPose;
        switch (step) {
          case 1: controller.setPose({ yaw: -0.4, pitch: 0.15, distance: 1.7 }); break;
          case 2: controller.setPose({ yaw: 0.9, pitch: 0.3, distance: 2.4 }); break;
          case 3:
          case 4: controller.setPose({ yaw: 0.3, pitch: 0.3, distance: 2.0 }); break;
          default: controller.setPose({ yaw: home.yaw, pitch: home.pitch, distance: home.distance });
        }
      },

      dispose() {
        example.dispose();
        distance.dispose();
      },
    };
  },
};
