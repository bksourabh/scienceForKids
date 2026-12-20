// Small building blocks for the quantum physics scenes: shaded balls, rods, cones and glows.
// A port of QuantumKit.swift. Everything is lit from one far-off lamp, up and to the right.
import * as THREE from 'three';
import * as assets from './assets.js';
import { glowSprite } from './deepSpaceStages.js';
import { v3, col } from './util.js';

export const LIGHT = v3(30, 50, 40);

const shared = geometry => {
  geometry.userData.shared = true;
  return geometry;
};
const SPHERE = shared(new THREE.SphereGeometry(1, 32, 20));
const TOP_HALF = shared(new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2));
const BOTTOM_HALF = shared(new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
const CYLINDER = shared(new THREE.CylinderGeometry(1, 1, 1, 20));
const CONE = shared(new THREE.ConeGeometry(1, 1, 24));
const BOX = shared(new THREE.BoxGeometry(1, 1, 1));
const DISC = shared(new THREE.CircleGeometry(1, 48));
const UP = v3(0, 1, 0);

/** Shaded paint; `shine` 0...1. */
export const paint = (colour, shine = 0.4) => assets.craftMaterial(colour, shine, LIGHT);

function solid(geometry, colour, shine, x, y, z) {
  const mesh = new THREE.Mesh(geometry, paint(colour, shine));
  mesh.scale.set(x, y, z);
  return mesh;
}

export const ball = (radius, colour, shine) => solid(SPHERE, colour, shine, radius, radius, radius);
/** Half a ball: the top half (y > 0) or the bottom half. */
export const halfBall = (radius, colour, top, shine) => solid(top ? TOP_HALF : BOTTOM_HALF, colour, shine, radius, radius, radius);
export const box = (x, y, z, colour, shine) => solid(BOX, colour, shine, x, y, z);
/** Stands along Y, centred. */
export const cylinder = (radius, height, colour, shine) => solid(CYLINDER, colour, shine, radius, height, radius);
/** Point up (+Y), centred on half its height. */
export const cone = (radius, height, colour, shine) => solid(CONE, colour, shine, radius, height, radius);

/** A flat unlit disc facing +Z. */
export function disc(radius, colour) {
  const mesh = new THREE.Mesh(DISC, assets.glow(colour));
  mesh.scale.setScalar(radius);
  return mesh;
}

/** An unlit ball. Pass a `material` to share one between many dots. */
export function dot(radius, colour, material = null) {
  const mesh = new THREE.Mesh(SPHERE, material || assets.glow(colour));
  mesh.scale.setScalar(radius);
  return mesh;
}

/** An unlit stick to stretch between two points with `placeRod`. */
export const beam = (colour, alpha = 1) => new THREE.Mesh(CYLINDER, assets.glow(colour, alpha));

/** A group holding the given objects. */
export function group(...children) {
  const holder = new THREE.Group();
  holder.add(...children);
  return holder;
}

/** The way to the lamp, for lighting globes (`BodyNode.setSunDirection`). */
export const SUNWARD = LIGHT.clone().normalize();

/** A stick to stretch between two points with `placeRod`. */
export const rod = (colour, shine) => solid(CYLINDER, colour, shine, 1, 1, 1);

const _d = v3();
export function placeRod(mesh, from, to, thickness) {
  _d.subVectors(to, from);
  const length = Math.max(_d.length(), 1e-6);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, _d.divideScalar(length));
  mesh.scale.set(thickness, length, thickness);
  return mesh;
}

/** A camera-facing glow, registered with the stage. Colour as [r, g, b]; options as `glowSprite`. */
export function spark(stage, size, colour, options) {
  const sprite = glowSprite(size, colour, options);
  stage.billboards.push(sprite);
  return sprite;
}

/** Change how strongly a spark glows (0...1). */
export function setGlow(sprite, strength) {
  sprite.material.uniforms.strength.value = Math.pow(Math.max(strength, 0), 0.55);
}

export function setTint(mesh, colour) {
  mesh.material.uniforms.tint.value.copy(col(colour));
}

/** Smooth start and stop for a value 0...1. */
export const ease = t => {
  const x = Math.min(Math.max(t, 0), 1);
  return x * x * (3 - 2 * x);
};

/** Move `current` a fraction of the way to `target`, the same amount per second at any frame rate. */
export const approach = (current, target, dt, rate = 5) => current + (target - current) * (1 - Math.exp(-dt * rate));
