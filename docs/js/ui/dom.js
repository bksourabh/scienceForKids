// Tiny helpers for building DOM without a framework.
import { ICONS } from './icon-data.js';

/**
 * Create an element. `props`: class, style (string or object; `--custom` keys allowed), text,
 * dataset, on<event> handlers, and anything else as an attribute (false / null / undefined are skipped).
 * Children may be nodes, strings, arrays or null.
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key === 'style' && typeof value === 'object') setStyle(element, value);
    else if (key === 'dataset') Object.assign(element.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') element.addEventListener(key.slice(2).toLowerCase(), value);
    else element.setAttribute(key, value === true ? '' : value);
  }
  append(element, children);
  return element;
}

export function setStyle(element, style) {
  for (const [key, value] of Object.entries(style)) {
    if (key.startsWith('--')) element.style.setProperty(key, value);
    else element.style[key] = value;
  }
}

function append(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else parent.append(child);
  }
}

/** Remove everything inside an element and put `children` there instead. */
export function fill(element, ...children) {
  element.replaceChildren();
  append(element, children);
  return element;
}

/** Inline SVG icon by Lucide name (see icon-data.js for the available names). Decorative by default. */
export function icon(name, { size = 18, strokeWidth = 2.2, filled = false } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', filled ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', strokeWidth);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  if (!ICONS[name]) console.warn(`Unknown icon "${name}"`);
  svg.innerHTML = ICONS[name] || ICONS.circle;
  return svg;
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
