// Shared frame for every full-screen 3D page: the canvas, the top bar, and keeping the scene
// centred in whatever space the floating panels leave free.
import { h, icon } from './dom.js';
import { StageView, webglAvailable } from '../scene/view.js';

const HINT_KEY = 'sfk.dragHintShown';

/**
 * @param {HTMLElement} root       Page container.
 * @param {object} options
 *   stage     – the Stage to show
 *   title, subtitle – top bar text
 *   onBack    – back button handler
 *   trailing  – optional elements for the right of the top bar
 *   hint      – false for a scene that cannot be turned, so no hint about dragging is shown
 * @returns {{ el, view, overlay, setPanels(elements), dispose() }} `overlay` is where panels go;
 *   pass the panels that cover the scene to `setPanels` so the camera can avoid them.
 */
export function stageScreen(root, { stage, title, subtitle = null, onBack, trailing = [], hint: wantsHint = true }) {
  const host = h('div', { class: 'stage-host' });
  const topbar = h('header', { class: 'stage-topbar' },
    h('button', { class: 'circle-button', type: 'button', 'aria-label': 'Back', onclick: onBack }, icon('chevron-left', { size: 20 })),
    h('div', { class: 'stage-title' },
      subtitle ? h('div', { class: 'eyebrow', text: subtitle }) : null,
      h('h1', { text: title })),
    h('div', { class: 'spacer' }),
    ...trailing);
  const overlay = h('div', { class: 'stage-overlay' });
  const el = h('main', { class: 'stage-screen' }, host, topbar, overlay);
  root.append(el);

  if (!webglAvailable()) {
    host.append(h('div', { class: 'stage-fallback glass' },
      icon('eye-off', { size: 30 }),
      h('h2', { text: 'This browser cannot show 3D scenes' }),
      h('p', { text: 'The 3D scenes need WebGL, which is switched off or not supported here. The quizzes still work, and the scenes will appear in another browser or on another device.' })));
    return { el, view: null, overlay, setPanels() {}, dispose() { el.remove(); } };
  }

  const view = new StageView(host, stage);
  let panels = [];

  const measure = () => {
    const width = el.clientWidth, height = el.clientHeight;
    const insets = { top: topbar.offsetHeight, right: 0, bottom: 0, left: 0 };
    for (const panel of panels) {
      if (!panel.isConnected || panel.hidden || panel.offsetWidth === 0) continue;
      const rect = panel.getBoundingClientRect();
      // A panel that spans most of the width, or sits in the middle, is a bottom sheet; otherwise it is docked to a side.
      const centred = Math.abs(rect.left + rect.width / 2 - width / 2) < width * 0.04;
      if (rect.width > width * 0.62 || centred) insets.bottom = Math.max(insets.bottom, height - rect.top);
      else if (rect.left + rect.width / 2 > width / 2) insets.right = Math.max(insets.right, width - rect.left);
      else insets.left = Math.max(insets.left, rect.right);
    }
    view.setInsets(insets);
  };
  const observer = new ResizeObserver(measure);
  observer.observe(el);
  observer.observe(topbar);

  // First-visit hint: how to move the camera.
  let hint = null, hintTimer = 0;
  if (wantsHint && !sessionStorage.getItem(HINT_KEY)) {
    sessionStorage.setItem(HINT_KEY, '1');
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    hint = h('div', { class: 'stage-hint' }, icon('hand', { size: 16 }),
      h('span', { text: coarse ? 'Drag to look around · Pinch to zoom' : 'Drag to look around · Scroll to zoom' }));
    el.append(hint);
    hintTimer = setTimeout(() => hint.classList.add('gone'), 6000);
  }

  return {
    el,
    view,
    overlay,
    setPanels(elements) {
      panels.forEach(panel => observer.unobserve(panel));
      panels = elements;
      panels.forEach(panel => observer.observe(panel));
      measure();
    },
    measure,
    dispose() {
      clearTimeout(hintTimer);
      observer.disconnect();
      view.dispose();
      el.remove();
    },
  };
}
