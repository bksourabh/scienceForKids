// Controls used inside lesson panels: the web versions of StatTile, PlayButton, Slider,
// ChipPicker and friends from the iPhone app. Each returns an object with `el` (the element
// to place) plus a few methods to keep it up to date.
import { h, icon, fill } from './dom.js';

export const TINT = {
  gold: '#ffc254', ember: '#ff733d', sky: '#6bccff', violet: '#9e80ff', mint: '#73f2d1', rose: '#ff668c',
};

/** Lay children out side by side (equal widths unless a child has class `fixed`). */
export const row = (...children) => h('div', { class: 'w-row' }, ...children);
/** Stack children with the standard gap. */
export const column = (...children) => h('div', { class: 'w-col' }, ...children);
/** A sentence about whatever is picked. `set(text)` changes it. */
export function fact(text = '') {
  const el = h('p', { class: 'w-fact', text });
  return { el, set(next) { if (el.textContent !== next) el.textContent = next; } };
}

/** Small grey caption. */
export const note = text => h('p', { class: 'w-note', text });

/**
 * Small labelled value. `set(value)` updates the number, `setLabel`, `setVisible` do the obvious.
 * Safe to call `set` every frame: the DOM is only touched when the text changes.
 */
export function statTile({ label, value = '', icon: iconName = null, tint = TINT.gold } = {}) {
  const labelText = h('span', { text: label });
  const valueText = h('div', { class: 'stat-value', text: value });
  const el = h('div', { class: 'stat-tile' },
    h('div', { class: 'stat-label', style: { '--tint': tint } }, iconName ? icon(iconName, { size: 12, strokeWidth: 2.6 }) : null, labelText),
    valueText);
  let current = String(value), currentLabel = label;
  return {
    el,
    set(next) {
      next = String(next);
      if (next !== current) valueText.textContent = current = next;
    },
    setLabel(next) {
      if (next !== currentLabel) labelText.textContent = currentLabel = next;
    },
    setVisible(visible) { el.hidden = !visible; },
  };
}

/** Round play / pause button. `onChange(playing)` fires on click; `set(playing)` updates it silently. */
export function playButton({ playing = true, onChange = () => {} } = {}) {
  const el = h('button', { class: 'circle-button prominent fixed', type: 'button' });
  const render = () => {
    fill(el, icon(playing ? 'pause' : 'play', { size: 18, filled: true, strokeWidth: 1.5 }));
    el.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };
  el.addEventListener('click', () => {
    playing = !playing;
    render();
    onChange(playing);
  });
  render();
  return {
    el,
    get playing() { return playing; },
    set(next) {
      if (next === playing) return;
      playing = next;
      render();
    },
  };
}

/**
 * A range slider. `onInput(value)` fires while the user drags.
 * `set(value)` moves the thumb from code (ignored while the user is dragging, so an animation
 * that drives the slider every frame does not fight the finger).
 * `valueText(value)` gives screen readers a friendly description.
 */
export function slider({ min = 0, max = 1, step = 'any', value = 0, tint = TINT.sky, label = '', onInput = () => {}, valueText = null } = {}) {
  const input = h('input', { type: 'range', class: 'w-slider', min, max, step, 'aria-label': label, style: { '--tint': tint } });
  let dragging = false;
  const paint = () => {
    const fraction = (Number(input.value) - min) / (max - min || 1);
    input.style.setProperty('--fill', `${(fraction * 100).toFixed(2)}%`);
    if (valueText) input.setAttribute('aria-valuetext', valueText(Number(input.value)));
  };
  input.value = value;
  paint();
  input.addEventListener('input', () => {
    paint();
    onInput(Number(input.value));
  });
  input.addEventListener('pointerdown', () => { dragging = true; });
  const release = () => { dragging = false; };
  input.addEventListener('pointerup', release);
  input.addEventListener('pointercancel', release);
  input.addEventListener('blur', release);
  return {
    el: input,
    input,
    get value() { return Number(input.value); },
    get dragging() { return dragging; },
    set(next) {
      if (dragging || Math.abs(Number(input.value) - next) < 1e-9) return;
      input.value = next;
      paint();
    },
  };
}

/** Small captions under a slider, spread from end to end. */
export const sliderScale = labels => h('div', { class: 'slider-scale', 'aria-hidden': 'true' }, labels.map(text => h('span', { text })));

/** A slider with its scale underneath, as one block. */
export const sliderWithScale = (sliderWidget, labels) => h('div', { class: 'slider-block' }, sliderWidget.el, sliderScale(labels));

/**
 * A row of pill buttons for choosing one of a few options.
 * items: [{ id, title }]. `onChange(id)` fires on a click; `set(id)` updates it silently.
 */
export function chipPicker({ items, value, tint = TINT.sky, label = '', onChange = () => {} }) {
  const el = h('div', { class: 'chip-picker', role: 'group', 'aria-label': label, style: { '--tint': tint } });
  const buttons = new Map();
  const render = () => {
    for (const [id, button] of buttons) {
      button.classList.toggle('selected', id === value);
      button.setAttribute('aria-pressed', id === value ? 'true' : 'false');
    }
  };
  for (const item of items) {
    const button = h('button', { type: 'button', class: 'chip', text: item.title, onclick: () => {
      if (item.id === value) return;
      value = item.id;
      render();
      onChange(value);
    } });
    buttons.set(item.id, button);
    el.append(button);
  }
  render();
  return {
    el,
    get value() { return value; },
    set(next) {
      value = next;
      render();
    },
  };
}

/** A pill button that does something when pressed. `setLabel(text)` renames it. */
export function actionButton({ label, icon: iconName = null, tint = TINT.sky, onClick = () => {} }) {
  const text = h('span', { text: label });
  const el = h('button', { type: 'button', class: 'chip action selected', style: { '--tint': tint }, onclick: onClick },
    iconName ? icon(iconName, { size: 15, strokeWidth: 2.6 }) : null, text);
  return { el, setLabel(next) { if (text.textContent !== next) text.textContent = next; } };
}

/** An on/off pill. `onChange(value)` fires on a click; `set(value)` updates it silently. */
export function toggle({ label, icon: iconName = null, value = false, tint = TINT.sky, onChange = () => {} }) {
  const el = h('button', { type: 'button', class: 'chip toggle', style: { '--tint': tint } },
    iconName ? icon(iconName, { size: 15 }) : null, h('span', { text: label }));
  const render = () => {
    el.classList.toggle('selected', value);
    el.setAttribute('aria-pressed', value ? 'true' : 'false');
  };
  el.addEventListener('click', () => {
    value = !value;
    render();
    onChange(value);
  });
  render();
  return {
    el,
    get value() { return value; },
    set(next) {
      value = next;
      render();
    },
  };
}
