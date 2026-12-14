import * as THREE from 'three';

/** Deterministic pseudo-random numbers (same sequence as the iPhone app) so scenes look the same every visit. */
export class SeededGenerator {
  constructor(seed) {
    this.state = (BigInt(seed) * SeededGenerator.M + SeededGenerator.A) & SeededGenerator.MASK;
  }

  /** Next value in 0...1. */
  next() {
    this.state = (this.state * SeededGenerator.M + SeededGenerator.A) & SeededGenerator.MASK;
    return Number((this.state >> 33n) & 0xFFFFFFn) / 0xFFFFFF;
  }
}
SeededGenerator.M = 6364136223846793005n;
SeededGenerator.A = 1442695040888963407n;
SeededGenerator.MASK = (1n << 64n) - 1n;

/**
 * Colour from what the Swift code writes as UIColor(red:green:blue:) — sRGB components 0...1.
 * Accepts [r, g, b], a single grey level 0...1 (so `col(1)` is white), a hex number such as 0xffcc66,
 * a CSS string, or an existing THREE.Color.
 */
export function col(value) {
  if (value instanceof THREE.Color) return value;
  if (Array.isArray(value)) return new THREE.Color().setRGB(value[0], value[1], value[2], THREE.SRGBColorSpace);
  if (typeof value === 'number' && value >= 0 && value <= 1) {
    return new THREE.Color().setRGB(value, value, value, THREE.SRGBColorSpace);
  }
  return new THREE.Color(value);
}

export const WHITE = 0xffffff;

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const Y_AXIS = Object.freeze(new THREE.Vector3(0, 1, 0));

/** Quaternion for a turn of `angle` radians about `axis` (need not be unit length). */
export function quat(angle, axis = Y_AXIS) {
  return new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(), angle);
}

/** Quaternion that turns unit vector `from` onto unit vector `to`. */
export function quatFromTo(from, to) {
  return new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
}
