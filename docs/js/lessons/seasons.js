// Solar system, lesson 3 — how sunrise and sunset times change with the seasons.
// A port of SeasonsLessonView.swift (including DaylightChart).
import { EarthOrbitStage } from '../scene/earthOrbitStage.js';
import * as Astronomy from '../data/astronomy.js';
import { clamp } from '../scene/util.js';
import { h } from '../ui/dom.js';
import { statTile, playButton, row, column, TINT } from '../ui/widgets.js';

/** A scrolling row of city pills, each with its latitude underneath. `onChange(city)` fires on a click. */
function cityPicker({ cities, value, onChange }) {
  const el = h('div', { class: 'city-picker', role: 'group', 'aria-label': 'City', style: { '--tint': TINT.rose } });
  const buttons = new Map();
  // Bring the chosen pill fully into view when it is half hidden (sideways only).
  const reveal = behavior => {
    const button = buttons.get(value);
    const box = el.getBoundingClientRect(), rect = button.getBoundingClientRect();
    if (rect.left < box.left) el.scrollBy({ left: rect.left - box.left - 4, behavior });
    else if (rect.right > box.right) el.scrollBy({ left: rect.right - box.right + 4, behavior });
  };
  const render = () => {
    for (const [city, button] of buttons) {
      button.classList.toggle('selected', city === value);
      button.setAttribute('aria-pressed', city === value ? 'true' : 'false');
    }
  };
  for (const city of cities) {
    const label = Astronomy.latitudeLabel(city);
    const button = h('button', {
      type: 'button', class: 'chip city-chip', 'aria-label': `${city.name}, latitude ${label}`,
      onclick: () => {
        if (city === value) return;
        value = city;
        render();
        reveal('smooth');
        onChange(city);
      },
    }, h('span', { class: 'city-name', text: city.name }), h('span', { class: 'city-latitude', text: label }));
    buttons.set(city, button);
    el.append(button);
  }
  render();
  requestAnimationFrame(() => reveal('instant'));
  return { el };
}

const HOUR_LABELS = ['12a', '6a', '12p', '6p', '12a'];
const SECONDARY = 'rgba(255, 255, 255, 0.66)';

/**
 * Daylight through the year: the bright band is the time between sunrise and sunset.
 * Drag across it (or use the arrow keys) to change the date; `onScrub(day)` reports it.
 * `currentDay()` gives the date the arrow keys step from.
 */
function daylightChart({ onScrub, currentDay }) {
  const canvas = h('canvas', {
    class: 'daylight-chart', role: 'slider', tabindex: 0,
    'aria-label': 'Daylight through the year. Drag to change the date',
    'aria-valuemin': 1, 'aria-valuemax': 365,
  });
  const context = canvas.getContext('2d');
  const gutter = { left: 24, top: 6, bottom: 14, right: 1 };

  let width = 0, height = 0, dirty = true;
  let latitude = null, band = null, bandTop = 0, bandBottom = 0;
  let day = NaN, valueText = '', family = '';

  const observer = new ResizeObserver(entries => {
    const rect = entries[entries.length - 1].contentRect;
    width = rect.width;
    height = rect.height;
    band = null;
    dirty = true;
  });
  observer.observe(canvas);
  // Axis text is drawn with the page font, which may arrive after the first frame.
  document.fonts?.ready.then(() => { dirty = true; });

  const plot = () => ({
    x: gutter.left, y: gutter.top,
    w: Math.max(width - gutter.left - gutter.right, 1), h: Math.max(height - gutter.top - gutter.bottom, 1),
  });
  const xFor = (p, d) => p.x + p.w * (d - 1) / 364;
  const yFor = (p, hours) => p.y + p.h * (1 - hours / 24);

  function buildBand(p) {
    const samples = [];
    for (let d = 1; d <= 365; d += 4) samples.push({ day: d, ...Astronomy.sunTimes(latitude, d) });
    band = new Path2D();
    samples.forEach((s, i) => {
      if (i === 0) band.moveTo(xFor(p, s.day), yFor(p, s.sunset));
      else band.lineTo(xFor(p, s.day), yFor(p, s.sunset));
    });
    for (let i = samples.length - 1; i >= 0; i--) band.lineTo(xFor(p, samples[i].day), yFor(p, samples[i].sunrise));
    band.closePath();
    bandTop = yFor(p, Math.max(...samples.map(s => s.sunset)));
    bandBottom = yFor(p, Math.min(...samples.map(s => s.sunrise)));
  }

  function draw() {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const p = plot();
    if (!band) buildBand(p);
    family = family || getComputedStyle(canvas).fontFamily;

    context.save();
    context.beginPath();
    context.roundRect(p.x, p.y, p.w, p.h, 6);
    context.clip();
    context.fillStyle = 'rgba(10, 15, 51, 0.9)';
    context.fillRect(p.x, p.y, p.w, p.h);

    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let hours = 0; hours <= 24; hours += 6) {
      context.fillRect(p.x, Math.round(yFor(p, hours)) - (hours === 0 ? 1 : 0), p.w, 1);
    }

    const fill = context.createLinearGradient(0, bandBottom, 0, Math.min(bandTop, bandBottom - 1));
    fill.addColorStop(0, 'rgba(255, 115, 61, 0.85)');
    fill.addColorStop(0.5, TINT.gold);
    fill.addColorStop(1, 'rgba(255, 115, 61, 0.85)');
    context.fillStyle = fill;
    context.fill(band);

    context.fillStyle = '#fff';
    context.fillRect(clamp(xFor(p, Math.min(day, 365)) - 1, p.x, p.x + p.w - 2), p.y, 2, p.h);
    context.restore();

    context.fillStyle = SECONDARY;
    context.font = `600 9px ${family}`;
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    HOUR_LABELS.forEach((text, index) => context.fillText(text, p.x - 4, yFor(p, index * 6) + 0.5));
    context.font = `700 9.5px ${family}`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    for (let month = 0; month < 12; month++) {
      context.fillText(Astronomy.monthShort[month][0], xFor(p, Astronomy.firstDayOfMonth(month) + 14), height - 2);
    }
  }

  // ---- Scrubbing
  let scrubbing = false, left = 0;
  const scrub = event => {
    const p = plot();
    onScrub(clamp(1 + (event.clientX - left - p.x) / p.w * 364, 1, 365));
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    scrubbing = true;
    left = canvas.getBoundingClientRect().left;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* a synthetic pointer cannot be captured */ }
    scrub(event);
  });
  canvas.addEventListener('pointermove', event => { if (scrubbing) scrub(event); });
  const release = () => { scrubbing = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('keydown', event => {
    const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[event.key];
    if (!delta) return;
    // Keep the arrow keys for the date while the chart has the keyboard (they otherwise change step).
    event.preventDefault();
    event.stopPropagation();
    onScrub(clamp(Math.floor(Math.min(currentDay(), 365)) + delta, 1, 365));
  });

  return {
    el: canvas,
    update(nextLatitude, nextDay) {
      if (nextLatitude !== latitude) {
        latitude = nextLatitude;
        band = null;
        dirty = true;
      }
      if (nextDay !== day) {
        day = nextDay;
        dirty = true;
        const text = Astronomy.dateString(day);
        if (text !== valueText) {
          valueText = text;
          canvas.setAttribute('aria-valuenow', Math.floor(Math.min(day, 365)));
          canvas.setAttribute('aria-valuetext', text);
        }
      }
      if (!dirty || !width || !height) return;
      draw();
      dirty = false;
    },
    dispose() { observer.disconnect(); },
  };
}

export default {
  createStage: () => new EarthOrbitStage({ earthRadius: 0.07 }),

  setup({ stage, controller, widget }) {
    let city = Astronomy.CITIES[3];
    stage.showCity = true;
    stage.showSunRay = true;
    stage.showSeasonMarkers = true;
    stage.setCity(city);

    const picker = cityPicker({
      cities: Astronomy.CITIES, value: city,
      onChange: next => {
        city = next;
        stage.setCity(city);
      },
    });
    const sunrise = statTile({ label: 'Sunrise', icon: 'sunrise' });
    const sunset = statTile({ label: 'Sunset', icon: 'sunset', tint: TINT.ember });
    const daylight = statTile({ label: 'Daylight', icon: 'sun' });
    const play = playButton({ playing: stage.isPlaying, onChange: playing => { stage.isPlaying = playing; } });
    const setPlaying = playing => {
      play.set(playing);
      stage.isPlaying = playing;
    };
    const date = h('span', { class: 'season-date' });
    const season = h('span', { class: 'season-name' });
    const chart = daylightChart({
      currentDay: () => stage.dayOfYear,
      onScrub: day => {
        setPlaying(false);
        stage.dayOfYear = day;
      },
    });

    widget.append(column(
      picker.el,
      h('div', { class: 'season-readout' },
        row(sunrise.el, sunset.el, daylight.el),
        row(play.el, h('div', { class: 'season-block' }, h('div', { class: 'season-heading' }, date, season), chart.el)))));

    let dateText = '', seasonText = '';

    return {
      configure(step) {
        const jump = (day, yaw) => {
          setPlaying(false);
          stage.dayOfYear = day;
          controller.follow(stage.earth.root, 0.8);
          controller.setPose({ yaw, pitch: 0.12 });
        };
        const home = stage.defaultPose;
        switch (step) {
          case 1: jump(172, 0); break;
          case 2: jump(355, 0); break;
          case 3: jump(80, Math.PI / 2); break;
          default:
            setPlaying(true);
            stage.daysPerSecond = step === 0 ? 14 : 10;
            controller.follow(null, home.distance);
            controller.setPose({ yaw: home.yaw, pitch: step === 0 ? home.pitch : 0.75 });
        }
      },

      tick() {
        const day = stage.dayOfYear;
        const times = Astronomy.sunTimes(city.latitude, day);
        if (times.kind === 'normal') {
          sunrise.set(Astronomy.clockString(times.sunrise));
          sunset.set(Astronomy.clockString(times.sunset));
        } else {
          const text = times.kind === 'midnightSun' ? 'Never sets' : 'Stays down';
          sunrise.set(text);
          sunset.set(text);
        }
        daylight.set(Astronomy.durationString(times.daylight));

        const nextDate = Astronomy.dateString(day);
        if (nextDate !== dateText) date.textContent = dateText = nextDate;
        const nextSeason = `· ${Astronomy.seasonName(day, city.latitude >= 0)} in ${city.name}`;
        if (nextSeason !== seasonText) season.textContent = seasonText = nextSeason;
        chart.update(city.latitude, day);
      },

      dispose() { chart.dispose(); },
    };
  },
};
