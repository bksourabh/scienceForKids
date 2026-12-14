// Stat tiles for the Big Bang, nebula, star and black hole lessons. A value that is too long for its
// tile shrinks to fit, down to 70% (as `minimumScaleFactor(0.7)` does in the iPhone app),
// instead of being cut off. Same methods as `statTile`, plus `dispose()`.
import { statTile } from '../ui/widgets.js';

const FULL = 16, SMALLEST = FULL * 0.7;

export function fitTile(options) {
  const tile = statTile(options);
  const value = tile.el.querySelector('.stat-value');
  tile.el.classList.add('ds-fit');
  let current = null;
  /** The longest text (in characters) known to fit at full size, so readouts that tick every frame are not measured every frame. */
  let roomy = 0;

  const range = document.createRange();
  const fit = () => {
    const room = value.getBoundingClientRect().width;
    if (!room) return;                           // hidden: the observer runs again when it is shown
    value.style.fontSize = '';
    // Measured as a range, the text keeps its fractions of a pixel (scrollWidth rounds them away).
    range.selectNodeContents(value);
    const ratio = (room - 1) / range.getBoundingClientRect().width;
    if (ratio < 1) value.style.fontSize = `${Math.max(SMALLEST, Math.floor(FULL * ratio * 10) / 10)}px`;
    else roomy = Math.max(roomy, value.textContent.length);
  };
  const refit = () => {
    roomy = 0;
    fit();
  };
  const observer = new ResizeObserver(refit);
  observer.observe(tile.el);
  // The web font can arrive after the first layout and is wider than the fallback.
  document.fonts?.ready.then(refit);
  document.fonts?.addEventListener('loadingdone', refit);

  return {
    el: tile.el,
    set(next) {
      next = String(next);
      if (next === current) return;
      current = next;
      tile.set(next);
      if (value.style.fontSize || next.length > roomy) fit();
    },
    setLabel: tile.setLabel,
    setVisible: tile.setVisible,
    dispose() {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', refit);
    },
  };
}
