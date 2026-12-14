// Stat tiles for the galaxy lessons: a long value shrinks to fit its tile, down to 70%
// (as `minimumScaleFactor(0.7)` does in the iPhone app), instead of being cut off.
import { statTile } from '../ui/widgets.js';

const FULL = 16, SMALLEST = FULL * 0.7;

export function fitTile(options) {
  const tile = statTile(options);
  const value = tile.el.querySelector('.stat-value');
  tile.el.classList.add('fit');

  const range = document.createRange();
  const fit = () => {
    const room = value.getBoundingClientRect().width;
    if (!room) return;                           // hidden: the observer runs again when it is shown
    value.style.fontSize = '';
    // Measured as a range, the text keeps its fractions of a pixel (scrollWidth rounds them away).
    range.selectNodeContents(value);
    const ratio = (room - 1) / range.getBoundingClientRect().width;
    if (ratio < 1) value.style.fontSize = `${Math.max(SMALLEST, Math.floor(FULL * ratio * 10) / 10)}px`;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(tile.el);
  // The web font can arrive after the first layout and is wider than the fallback.
  document.fonts?.addEventListener('loadingdone', fit);

  return {
    ...tile,
    set(next) {
      const before = value.textContent;
      tile.set(next);
      if (value.textContent !== before) fit();
    },
    dispose() {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    },
  };
}
