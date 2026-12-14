// Solar system, lesson 4 — Earth's magnetic field: compasses, the solar wind and auroras.
// A port of MagneticFieldLessonView.swift.
import { MagneticFieldStage } from '../scene/magneticFieldStage.js';
import { statTile, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';
import { h, icon } from '../ui/dom.js';

/** A full-width on/off switch with a title (SwiftUI: Toggle in a rounded row). */
function switchRow({ label, icon: iconName, value, tint, onChange }) {
  const el = h('button', { type: 'button', class: 'magnet-switch', role: 'switch', style: { '--tint': tint } },
    icon(iconName, { size: 17 }), h('span', { text: label }), h('span', { class: 'magnet-switch-track' }));
  const render = () => el.setAttribute('aria-checked', value ? 'true' : 'false');
  el.addEventListener('click', () => {
    value = !value;
    render();
    onChange(value);
  });
  render();
  return { el };
}

const latitudeText = latitude => {
  const rounded = Math.round(latitude);
  if (rounded === 0) return 'Equator';
  return `${Math.abs(rounded)}°${rounded > 0 ? 'N' : 'S'}`;
};
const auroraText = storm => storm < 0.35 ? 'Gentle glow' : storm < 0.7 ? 'Bright' : 'Dazzling!';

export default {
  createStage: () => new MagneticFieldStage(),

  setup({ stage, controller, widget }) {
    let step = 0;
    let showLines = true;
    let shieldOn = true;

    const applyField = () => {
      if (step <= 1) stage.fieldStyle = showLines ? 'dipole' : 'hidden';
      else if (step === 2) stage.fieldStyle = 'dipole';
      else stage.fieldStyle = 'windswept';
    };

    // Steps 1 and 2: the magnet inside Earth.
    const magnetPanel = column(
      row(statTile({ label: 'Made by', value: 'Liquid iron core', icon: 'flame', tint: TINT.ember }).el,
        statTile({ label: 'Reaches', value: '65,000 km +', icon: 'radius', tint: TINT.sky }).el),
      switchRow({ label: 'Show field lines', icon: 'waves', value: showLines, tint: TINT.sky, onChange: value => {
        showLines = value;
        applyField();
      } }).el);

    // Step 3: the compass.
    const compassAt = statTile({ label: 'Compass at', icon: 'navigation', tint: TINT.rose });
    const dip = statTile({ label: 'Red end tips down', icon: 'triangle-right', tint: TINT.sky });
    const showCompassReadout = () => {
      // Read after the stage has moved the compass.
      compassAt.set(latitudeText(stage.compassLatitude));
      dip.setLabel(stage.compassDip >= 0 ? 'Red end tips down' : 'Red end tips up');
      dip.set(`${Math.abs(stage.compassDip).toFixed(0)}°`);
    };
    const latitude = slider({
      min: -75, max: 75, value: stage.compassLatitude, tint: TINT.rose, label: 'Compass latitude',
      valueText: latitudeText,
      onInput: value => {
        stage.compassLatitude = value;
        showCompassReadout();
      },
    });
    const compassPanel = column(row(compassAt.el, dip.el), sliderWithScale(latitude, ['South', 'Equator', 'North']));

    // Step 4: the shield.
    const guarded = statTile({ label: 'Earth is', value: 'Protected', icon: 'badge-check', tint: TINT.mint });
    const exposed = statTile({ label: 'Earth is', value: 'Exposed', icon: 'circle-x', tint: TINT.rose });
    const showShieldReadout = () => {
      guarded.setVisible(shieldOn);
      exposed.setVisible(!shieldOn);
    };
    const shieldPanel = column(
      row(statTile({ label: 'Solar wind', value: '400 km/s', icon: 'wind', tint: TINT.gold }).el, guarded.el, exposed.el),
      switchRow({ label: 'Magnetic shield', icon: 'shield', value: shieldOn, tint: TINT.violet, onChange: value => {
        shieldOn = value;
        stage.shieldOn = value;
        showShieldReadout();
      } }).el);

    // Step 5: auroras and solar storms.
    const windSpeed = statTile({ label: 'Solar wind', icon: 'wind', tint: TINT.gold });
    const auroras = statTile({ label: 'Auroras', icon: 'sparkles', tint: TINT.mint });
    const showStormReadout = () => {
      windSpeed.set(`${(350 + 450 * stage.storm).toFixed(0)} km/s`);
      auroras.set(auroraText(stage.storm));
    };
    const storm = slider({
      min: 0, max: 1, value: stage.storm, tint: TINT.mint, label: 'How stormy the Sun is',
      valueText: value => value < 0.35 ? 'Quiet' : value < 0.7 ? 'Active' : 'Storm',
      onInput: value => {
        stage.storm = value;
        showStormReadout();
      },
    });
    const stormPanel = column(row(windSpeed.el, auroras.el), sliderWithScale(storm, ['Quiet Sun', 'Solar storm']));

    showCompassReadout();
    showShieldReadout();
    showStormReadout();

    return {
      configure(next) {
        step = next;
        widget.replaceChildren(step <= 1 ? magnetPanel : step === 2 ? compassPanel : step === 3 ? shieldPanel : stormPanel);

        applyField();
        stage.showCompass = step === 2;
        stage.isSpinning = step !== 2;
        stage.showWind = step >= 3;
        stage.showAurora = step === 4;
        stage.showShieldOutline = step === 3;
        stage.shieldOn = step === 3 ? shieldOn : true;
        const home = stage.defaultPose;
        switch (step) {
          case 0:
            controller.follow(null, home.distance);
            controller.setPose({ yaw: home.yaw, pitch: home.pitch });
            break;
          case 1:
            controller.follow(null, 1.7);
            controller.setPose({ yaw: 0.25, pitch: 0.12 });
            break;
          case 2:
            controller.follow(null, 0.95);
            controller.setPose({ yaw: -0.6, pitch: 0.2 });
            break;
          case 3:
            controller.follow(stage.windFocus, 2.5);
            controller.setPose({ yaw: 0.6, pitch: 0.32 });
            break;
          default:
            controller.follow(null, 1.15);
            controller.setPose({ yaw: 0.75, pitch: 0.6 });
        }
      },
    };
  },
};
