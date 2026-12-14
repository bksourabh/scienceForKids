// Solar system, lesson 2 — Earth's rotation on its axis, and why the Sun rises in the east.
// A port of RotationLessonView.swift (including SkyView).
import { EarthRotationStage } from '../scene/earthRotationStage.js';
import * as Astronomy from '../data/astronomy.js';
import { SeededGenerator, clamp, smoothstep } from '../scene/util.js';
import { h } from '../ui/dom.js';
import { playButton, slider, sliderWithScale, row, column, TINT } from '../ui/widgets.js';

const DEG = 180 / Math.PI;

const blend = (a, b, t) => {
  const f = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
};
const css = ([r, g, b], alpha = 1) =>
  `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;

const STARS = (() => {
  const generator = new SeededGenerator(7);
  return Array.from({ length: 45 }, () => ({
    x: generator.next(), y: generator.next() * 0.72, size: 0.6 + generator.next() * 1.3,
  }));
})();

function skyCaption(hours, altitude) {
  if (Math.abs(altitude) < 7 && hours < 12) return 'Sunrise in the east';
  if (Math.abs(altitude) < 7) return 'Sunset in the west';
  if (altitude < 0) return 'Night';
  if (hours < 11) return 'Morning';
  if (hours < 13) return 'Midday: Sun at its highest';
  return 'Afternoon';
}

/**
 * What the person at the pin would see: looking south, east on the left, west on the right.
 * `update(hours)` redraws it when the time (or its size) has changed.
 */
function skyView({ latitude, declination }) {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const context = canvas.getContext('2d');
  const clock = h('div', { class: 'sky-clock' });
  const caption = h('div', { class: 'sky-caption' });
  const place = (azimuth, altitude) => ({ x: (azimuth - 62) / (298 - 62), y: altitude / 78 });
  const el = h('div', { class: 'sky-view', role: 'img' },
    canvas,
    h('div', { class: 'sky-readout' }, clock, caption),
    [['EAST', 90], ['SOUTH', 180], ['WEST', 270]].map(([text, azimuth]) =>
      h('span', { class: 'sky-compass', text, style: { left: `${(place(azimuth, 0).x * 100).toFixed(2)}%` } })));

  // Today's path of the Sun across the sky, as runs of points above the horizon.
  const runs = [];
  let run = null;
  for (let i = 0; i <= 96; i++) {
    const p = Astronomy.sunPosition(latitude, declination, -Math.PI + 2 * Math.PI * i / 96);
    if (p.altitude > -0.02) {
      if (!run) runs.push(run = []);
      run.push(place(p.azimuth * DEG, p.altitude * DEG));
    } else {
      run = null;
    }
  }

  let width = 0, height = 0, dirty = true, drawnHours = NaN, clockText = '', captionText = '';
  const observer = new ResizeObserver(entries => {
    const rect = entries[entries.length - 1].contentRect;
    width = rect.width;
    height = rect.height;
    dirty = true;
  });
  observer.observe(el);

  function draw(hours) {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const sun = Astronomy.sunPosition(latitude, declination, (hours - 12) / 24 * 2 * Math.PI);
    const altitude = sun.altitude * DEG;
    const horizonY = height * 0.8;
    const px = point => point.x * width;
    const py = point => horizonY - point.y * horizonY * 0.92;

    // Sky colour follows the Sun's height.
    const day = smoothstep(-10, 10, altitude);
    const glow = Math.exp(-Math.pow(altitude / 9, 2));
    const top = blend([0.02, 0.03, 0.12], [0.16, 0.45, 0.9], day);
    const mid = blend([0.05, 0.07, 0.2], [0.45, 0.72, 0.98], day);
    const low = blend(blend([0.08, 0.1, 0.26], [0.72, 0.88, 1.0], day), [1.0, 0.55, 0.25], glow * 0.85);
    const sky = context.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, css(top));
    sky.addColorStop(0.5, css(mid));
    sky.addColorStop(1, css(low));
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    if (day < 0.995) {
      context.fillStyle = `rgba(255, 255, 255, ${(0.85 * (1 - day)).toFixed(3)})`;
      context.beginPath();
      for (const star of STARS) {
        const r = star.size / 2, x = star.x * width + r, y = star.y * height + r;
        context.moveTo(x + r, y);
        context.arc(x, y, r, 0, 2 * Math.PI);
      }
      context.fill();
    }

    context.beginPath();
    for (const points of runs) {
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(px(point), py(point));
        else context.lineTo(px(point), py(point));
      });
    }
    context.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    context.lineWidth = 1.5;
    context.lineCap = 'round';
    context.setLineDash([2, 5]);
    context.stroke();
    context.setLineDash([]);

    // The Sun.
    if (altitude > -8) {
      const centre = place(sun.azimuth * DEG, altitude);
      const x = px(centre), y = py(centre);
      const halo = context.createRadialGradient(x, y, 4, x, y, 30);
      halo.addColorStop(0, 'rgba(255, 230, 128, 0.75)');
      halo.addColorStop(1, 'rgba(255, 230, 128, 0)');
      context.fillStyle = halo;
      context.beginPath();
      context.arc(x, y, 30, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = css(blend([1, 0.55, 0.2], [1, 0.96, 0.75], smoothstep(0, 25, altitude)));
      context.beginPath();
      context.arc(x, y, 9.5, 0, 2 * Math.PI);
      context.fill();
    }

    // Ground with gentle hills.
    context.beginPath();
    context.moveTo(0, height);
    context.lineTo(0, horizonY);
    const hills = 48;
    for (let i = 0; i <= hills; i++) {
      const wave = Math.sin(i * 0.55) * 2.2 + Math.sin(i * 0.21 + 1) * 3.0;
      context.lineTo(width * i / hills, horizonY + wave);
    }
    context.lineTo(width, height);
    context.closePath();
    context.fillStyle = css(blend([0.03, 0.05, 0.1], [0.12, 0.32, 0.24], day));
    context.fill();

    return altitude;
  }

  return {
    el,
    update(hours) {
      if (!width || !height || (!dirty && hours === drawnHours)) return;
      const altitude = draw(hours);
      dirty = false;
      drawnHours = hours;
      const nextClock = Astronomy.clockString(hours), nextCaption = skyCaption(hours, altitude);
      if (nextClock === clockText && nextCaption === captionText) return;
      if (nextClock !== clockText) clock.textContent = clockText = nextClock;
      if (nextCaption !== captionText) caption.textContent = captionText = nextCaption;
      el.setAttribute('aria-label', `Sky at the pin: ${clockText}, ${captionText}`);
    },
    dispose() { observer.disconnect(); },
  };
}

export default {
  createStage: () => new EarthRotationStage(),

  setup({ stage, controller, widget }) {
    const sky = skyView({ latitude: stage.observer.latitude, declination: stage.declination });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const time = slider({
      min: 0, max: 24, value: stage.hours, tint: TINT.gold, label: 'Time of day at the pin',
      valueText: Astronomy.clockString,
      onInput: value => { stage.hours = Math.min(value, 23.99); },
    });

    widget.append(column(
      sky.el,
      row(play.el, sliderWithScale(time, ['Midnight', '6 AM', 'Noon', '6 PM', 'Midnight']))));

    return {
      configure(step) {
        stage.showDayNightLabels = step === 1;
        stage.showCompass = step >= 2;
        stage.showSpinArrow = true;
        const base = stage.defaultPose;
        switch (step) {
          case 0:
            stage.hoursPerSecond = 1.6;
            controller.setPose({ yaw: base.yaw, pitch: base.pitch, distance: base.distance });
            break;
          case 1:
            stage.hoursPerSecond = 1.6;
            controller.setPose({ yaw: 0, pitch: 0.2, distance: 1.6 });
            break;
          case 2:
            stage.hoursPerSecond = 1.6;
            controller.setPose({ yaw: -0.2, pitch: 1.25, distance: 1.6 });
            break;
          case 3:
            // Stand on the morning side of Earth and watch the pin come into the light.
            stage.hoursPerSecond = 0.8;
            stage.hours = 4.2;
            controller.setPose({ yaw: -2.5, pitch: 0.42, distance: 1.5 });
            break;
          default:
            stage.hoursPerSecond = 0.8;
            stage.hours = 15.5;
            controller.setPose({ yaw: -0.45, pitch: 0.42, distance: 1.5 });
        }
      },

      tick() {
        const hours = stage.hours;
        sky.update(hours);
        time.set(hours);
      },

      dispose() { sky.dispose(); },
    };
  },
};
