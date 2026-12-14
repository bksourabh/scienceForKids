// A procedurally built galaxy: thousands of stars in a few colour groups plus soft glows.
// It lies flat in the XZ plane; turn `root` to tilt it and `spin` to rotate it.
// A port of GalaxyNode.swift.
import * as THREE from 'three';
import * as assets from './assets.js';
import { SeededGenerator, v3 } from './util.js';

export const GALAXY_KINDS = ['spiral', 'barred', 'elliptical', 'irregular'];

const TINTS = [
  [0.7, 0.82, 1],      // young blue-white stars
  [1, 1, 1],
  [1, 0.9, 0.66],      // older yellow stars
  [1, 0.72, 0.45],
  [1, 0.48, 0.68],     // glowing gas where stars are being born
];

// The iPhone app draws each star as a solid little octahedron and blends its glows in linear light.
// Here stars are soft round dots and glows blend in screen (gamma) space, so:
//  - stars are drawn a little larger and slightly see-through, one on top of another (not added
//    together), which keeps their colours instead of burning dense areas out to white;
//  - a glow of opacity `a` over black comes out near `a ^ (1 / 2.2)` on the iPhone, so the Swift
//    strength / falloff pairs go through `screenGlow` to land on the same picture (the falloff is
//    kept a little steeper than the exact conversion so the quad's rim stays invisible);
//  - on the iPhone a camera-facing glow sits in the middle of its stars, veiling the far half of
//    them. Here the glow is drawn behind every star, plus a fainter copy (`VEIL`) over them all.
const STAR_SCALE = 1.4;
const STAR_OPACITY = 0.9;
const VEIL = 0.4;
export const screenGlow = ({ strength, falloff, core = 0 }) =>
  ({ strength: Math.pow(strength, 1 / 2.2), falloff: falloff * 0.62, core });

export class GalaxyNode {
  /**
   * @param {'spiral'|'barred'|'elliptical'|'irregular'} kind
   * @param {number} radius
   */
  constructor(kind, radius, { stars: count = 5200, seed = 1 } = {}) {
    this.kind = kind;
    this.radius = radius;
    this.root = new THREE.Group();
    this.spin = new THREE.Group();
    /** Glows that must face the camera; hand these to `Stage.billboards`. */
    this.billboards = [];
    this.root.add(this.spin);

    const generator = new SeededGenerator(seed);
    const random = () => generator.next();
    const gauss = () => {
      const u = Math.max(random(), 1e-6), v = random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };

    const groups = TINTS.map(() => []);
    const R = radius;
    const baseSize = R * 0.0047;
    const add = (position, tint, boost = 1) => {
      const r = random();
      groups[tint].push({ position, size: baseSize * boost * (0.55 + 1.5 * r * r * r * r) });
    };

    if (kind === 'spiral' || kind === 'barred') {
      const barred = kind === 'barred';
      for (let i = 0; i < count; i++) {
        const pick = random();
        if (pick < 0.2) {
          // Central bulge of old stars.
          const p = v3(gauss() * 0.085, gauss() * 0.055, gauss() * 0.085).multiplyScalar(R);
          add(p, random() < 0.6 ? 2 : 3);
        } else if (barred && pick < 0.33) {
          const p = v3(Math.max(-0.3, Math.min(0.3, gauss() * 0.15)), gauss() * 0.025, gauss() * 0.035).multiplyScalar(R);
          add(p, random() < 0.7 ? 2 : 3);
        } else if (pick < 0.5) {
          // Smooth disc between the arms.
          const r = R * Math.pow(random(), 0.7) * 0.97;
          const angle = random() * 2 * Math.PI;
          const p = v3(r * Math.cos(angle), gauss() * 0.013 * R, -r * Math.sin(angle));
          add(p, random() < 0.5 ? 1 : 2, 0.8);
        } else {
          const inner = barred ? 0.24 : 0.1;
          const t = Math.pow(random(), 0.8);
          const r = R * (inner + (1 - inner) * t);
          const arm = Math.floor(random() * 2) * Math.PI;
          const winding = barred ? 3.7 : 4.5;
          const angle = arm + winding * Math.sqrt(t) + gauss() * (0.13 + 0.1 * t);
          const p = v3(r * Math.cos(angle), gauss() * 0.012 * R, -r * Math.sin(angle));
          const colour = random();
          if (colour < 0.07) add(p, 4, 1.7); else add(p, colour < 0.72 ? 0 : 1);
        }
      }
    } else if (kind === 'elliptical') {
      for (let i = 0; i < count; i++) {
        const p = v3(gauss() * 0.33, gauss() * 0.22, gauss() * 0.27).multiplyScalar(R);
        const colour = random();
        add(p, colour < 0.5 ? 2 : colour < 0.85 ? 3 : 1);
      }
    } else {
      const clumps = [];
      for (let i = 0; i < 6; i++) {
        const centre = v3(gauss() * 0.3, gauss() * 0.08, gauss() * 0.3).multiplyScalar(R);
        clumps.push({ centre, spread: R * (0.1 + 0.2 * random()) });
      }
      for (let i = 0; i < count; i++) {
        const clump = clumps[Math.floor(random() * 5.99)];
        const p = v3(gauss(), gauss() * 0.5, gauss()).multiplyScalar(clump.spread).add(clump.centre);
        const colour = random();
        if (colour < 0.1) add(p, 4, 1.7); else add(p, colour < 0.65 ? 0 : 1);
      }
    }

    // Soft light from the countless stars too faint to draw one by one. Drawn first, stars on top.
    if (kind === 'spiral' || kind === 'barred') {
      // Swift: (0.45, 0.56, 0.95), strength 0.3, falloff 1.5. A deeper blue and a softer rim match it on screen.
      this.spin.add(assets.glowDisc(R * 2.5, [0.32, 0.44, 0.95], { strength: 0.62, falloff: 1.2 }));
      this._addGlow(R * 0.75, [1, 0.86, 0.62], screenGlow({ strength: 0.95, falloff: 2.6, core: 0.7 }));
    } else if (kind === 'elliptical') {
      this._addGlow(R * 1.9, [1, 0.82, 0.58], screenGlow({ strength: 0.6, falloff: 2.2, core: 0.5 }));
    } else {
      this._addGlow(R * 1.5, [0.5, 0.6, 1], screenGlow({ strength: 0.22, falloff: 1.6 }));
    }

    /** One THREE.Points per colour group. */
    this.clouds = [];
    groups.forEach((group, index) => {
      if (!group.length) return;
      for (const star of group) star.size *= STAR_SCALE;
      const cloud = assets.starCloud(group, TINTS[index], { opacity: STAR_OPACITY, additive: false });
      cloud.renderOrder = 1;
      this.spin.add(cloud);
      this.clouds.push(cloud);
    });
  }

  _addGlow(size, color, options) {
    const sprite = assets.glowSprite(size, color, options);
    const veil = assets.glowSprite(size, color, { ...options, strength: options.strength * VEIL });
    veil.renderOrder = 2;
    this.spin.add(sprite, veil);
    this.billboards.push(sprite, veil);
  }
}
