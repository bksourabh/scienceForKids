// Animated pictures for the landing and topic pages, and the starry page backdrop.
// Ports of OrreryArt, GalaxyArt and SpaceBackground from the iPhone app, drawn on 2D canvases.
import { h, reducedMotion } from './dom.js';
import { SeededGenerator } from '../scene/util.js';

/** A canvas that redraws at ~30 fps while it is on screen. `draw(context, width, height, seconds)`. */
function animatedCanvas(className, draw, { fps = 30 } = {}) {
  const canvas = h('canvas', { class: className, 'aria-hidden': 'true' });
  const context = canvas.getContext('2d');
  let width = 0, height = 0, raf = 0, last = 0, visible = true;
  const still = reducedMotion();

  const paint = now => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    draw(context, width, height, still ? 40 : now / 1000);
  };
  const loop = now => {
    if (!canvas.isConnected) return;
    raf = requestAnimationFrame(loop);
    if (!visible || now - last < 1000 / fps) return;
    last = now;
    paint(now);
  };
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    paint(performance.now());
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(canvas);
  // Start once the canvas is in the page.
  requestAnimationFrame(() => {
    resize();
    if (!still) raf = requestAnimationFrame(loop);
  });
  return canvas;
}

const rgba = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
const GOLD = '#ffc254', EMBER = '#ff733d', SKY = '#6bccff', VIOLET = '#9e80ff';

function radial(context, x, y, r0, r1, stops) {
  const gradient = context.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  return gradient;
}

function disc(context, x, y, r, fill) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

const ORRERY = [
  { orbit: 0.2, size: 5, period: 5, color: '#bfbfbf' },
  { orbit: 0.32, size: 8, period: 9, color: '#f2c773' },
  { orbit: 0.46, size: 9, period: 14, color: SKY },
  { orbit: 0.6, size: 7, period: 22, color: '#f06b42' },
  { orbit: 0.8, size: 17, period: 44, color: '#e6b88c' },
  { orbit: 1.0, size: 14, period: 80, color: '#edd194' },
];

/** Animated miniature of the solar system. */
function orreryArt() {
  return animatedCanvas('topic-art', (context, width, height, t) => {
    const cx = width / 2, cy = height * 0.52;
    const maxRadius = Math.min(width * 0.5, 330), squash = 0.36;
    context.lineWidth = 1;
    context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    for (const planet of ORRERY) {
      context.beginPath();
      context.ellipse(cx, cy, planet.orbit * maxRadius, planet.orbit * maxRadius * squash, 0, 0, Math.PI * 2);
      context.stroke();
    }
    const angles = ORRERY.map((planet, index) => t * 2 * Math.PI / planet.period + index * 1.9);
    const drawPlanet = (planet, angle) => {
      const x = cx + Math.cos(angle) * planet.orbit * maxRadius, y = cy + Math.sin(angle) * planet.orbit * maxRadius * squash;
      const s = planet.size * (0.8 + 0.2 * Math.sin(angle));
      // Lit from the Sun's side.
      const lx = x + Math.sign(cx - x) * s * 0.4, ly = y - s * 0.2;
      disc(context, x, y, s, radial(context, lx, ly, 0, s * 1.7, [[0, planet.color], [0.5, rgba(planet.color, 0.85)], [1, rgba(planet.color, 0.25)]]));
    };
    // Planets behind the Sun first, then the Sun, then those in front.
    ORRERY.forEach((planet, index) => { if (Math.sin(angles[index]) < 0) drawPlanet(planet, angles[index]); });
    const glow = 78 * (1 + 0.03 * Math.sin(t * 1.4));
    disc(context, cx, cy, glow, radial(context, cx, cy, 12, glow, [[0, rgba(GOLD, 0.75)], [0.5, rgba(EMBER, 0.28)], [1, rgba(EMBER, 0)]]));
    disc(context, cx, cy, 27, radial(context, cx - 6, cy - 7, 0, 27 * 1.25, [[0, '#fff7cc'], [0.5, GOLD], [1, EMBER]]));
    ORRERY.forEach((planet, index) => { if (Math.sin(angles[index]) >= 0) drawPlanet(planet, angles[index]); });
  });
}

const GALAXY_TINTS = ['#b8d6ff', '#ffffff', '#ffe6ad', '#ff80b3'];
let galaxyStars = null;

/** Animated spiral galaxy. */
function galaxyArt() {
  if (!galaxyStars) {
    const generator = new SeededGenerator(99);
    galaxyStars = Array.from({ length: 620 }, (_, index) => {
      const t = Math.pow(generator.next(), 0.8);
      if (index % 5 === 0) {
        // Scattered disc stars between the arms.
        return { radius: generator.next(), angle: generator.next() * 2 * Math.PI, size: 0.6 + generator.next() * 0.9, tint: 2 };
      }
      const arm = (index % 2) * Math.PI;
      const scatter = (generator.next() + generator.next() + generator.next() - 1.5) * 0.42;
      const pick = generator.next();
      return {
        radius: 0.08 + 0.92 * t, angle: arm + 4.6 * Math.sqrt(t) + scatter,
        size: 0.7 + Math.pow(generator.next(), 3) * 2.2, tint: pick < 0.08 ? 3 : pick < 0.7 ? 0 : 1,
      };
    });
  }
  return animatedCanvas('topic-art', (context, width, height, t) => {
    const turn = t * 0.05;
    const cx = width / 2, cy = height * 0.52;
    const reach = Math.min(width * 0.47, 310), squash = 0.42, lean = -0.22;
    const cosLean = Math.cos(lean), sinLean = Math.sin(lean);

    // Squash a round gradient so the haze fades out evenly in every direction.
    const haze = reach * 1.05;
    context.save();
    context.translate(cx, cy);
    context.rotate(lean);
    context.scale(1, 0.55);
    disc(context, 0, 0, haze, radial(context, 0, 0, 0, haze, [[0, rgba(VIOLET, 0.42)], [0.5, rgba(SKY, 0.12)], [1, rgba(SKY, 0)]]));
    context.restore();

    for (const star of galaxyStars) {
      const angle = star.angle - turn;
      const x = Math.cos(angle) * star.radius * reach, y = Math.sin(angle) * star.radius * reach * squash;
      context.globalAlpha = 1 - 0.55 * star.radius;
      disc(context, cx + x * cosLean - y * sinLean, cy + x * sinLean + y * cosLean, star.size / 2, GALAXY_TINTS[star.tint]);
    }
    context.globalAlpha = 1;
    const core = reach * 0.3;
    disc(context, cx, cy, core, radial(context, cx, cy, 0, core, [[0, '#fff5d6'], [0.5, rgba(GOLD, 0.55)], [1, rgba(GOLD, 0)]]));
  });
}

const ATOM_RINGS = [0, Math.PI / 3, -Math.PI / 3];
const NUCLEUS = [[0, 0, 0], [-0.62, -0.42, 1], [0.62, -0.42, 0], [-0.7, 0.36, 0], [0.7, 0.36, 1], [0, -0.82, 1], [0, 0.78, 0]];

/** Animated atom: electrons circling a nucleus on three crossed rings. */
function atomArt() {
  return animatedCanvas('topic-art', (context, width, height, t) => {
    const cx = width / 2, cy = height * 0.52;
    const reach = Math.min(width * 0.44, 270), squash = 0.34;
    const place = (lean, angle) => {
      const x = Math.cos(angle) * reach, y = Math.sin(angle) * reach * squash;
      return [cx + x * Math.cos(lean) - y * Math.sin(lean), cy + x * Math.sin(lean) + y * Math.cos(lean)];
    };
    // Kept inside the picture, so its edge never shows as a straight line.
    const haze = Math.min(reach * 0.75, cy, height - cy);
    disc(context, cx, cy, haze, radial(context, cx, cy, 0, haze, [[0, rgba(SKY, 0.4)], [0.5, rgba(VIOLET, 0.14)], [1, rgba(VIOLET, 0)]]));
    context.lineWidth = 1.2;
    context.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    for (const lean of ATOM_RINGS) {
      context.beginPath();
      context.ellipse(cx, cy, reach, reach * squash, lean, 0, Math.PI * 2);
      context.stroke();
    }
    const electrons = ATOM_RINGS.flatMap((lean, ring) => [0, Math.PI].map(start => ({ lean, angle: start + ring * 1.3 + t * (0.9 - ring * 0.17) })));
    const drawElectron = ({ lean, angle }) => {
      const [x, y] = place(lean, angle);
      disc(context, x, y, 15, radial(context, x, y, 0, 15, [[0, rgba(SKY, 0.6)], [1, rgba(SKY, 0)]]));
      disc(context, x, y, 4.5, '#d9f1ff');
    };
    // Electrons on the far side of their ring first, then the nucleus, then the near ones.
    electrons.filter(e => Math.sin(e.angle) < 0).forEach(drawElectron);
    const size = 11;
    for (const [x, y, proton] of NUCLEUS) {
      const px = cx + x * size * 1.25, py = cy + y * size * 1.25;
      const colour = proton ? '#f2524d' : '#9ea8c2';
      disc(context, px, py, size, radial(context, px - 3, py - 4, 0, size * 1.3, [[0, '#ffffff'], [0.35, colour], [1, rgba(colour, 0.55)]]));
    }
    electrons.filter(e => Math.sin(e.angle) >= 0).forEach(drawElectron);
  });
}

/** The picture that stands for a topic. */
export function topicArt(topic) {
  return topic.id === 'universe' ? galaxyArt() : topic.id === 'quantum' ? atomArt() : orreryArt();
}

/** Gently twinkling stars behind the scrolling pages. */
export function twinkleLayer() {
  const generator = new SeededGenerator(42);
  const stars = Array.from({ length: 150 }, () => ({
    x: generator.next(), y: generator.next(), size: 0.5 + Math.pow(generator.next(), 3) * 2.2,
    phase: generator.next() * 6.28, speed: 0.4 + generator.next() * 1.2,
  }));
  return animatedCanvas('twinkle', (context, width, height, t) => {
    context.fillStyle = '#fff';
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * star.speed + star.phase);
      context.globalAlpha = 0.25 + 0.7 * twinkle;
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.size / 2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }, { fps: 12 });
}
