// Stage: a self-contained 3D scene. A port of Stage.swift and BodyNode.swift.
// Content is authored in metres, as in the iPhone app, and the camera orbits it (see view.js).
import * as THREE from 'three';
import * as assets from './assets.js';
import { col, v3, clamp } from './util.js';

/**
 * A text label that floats at a point in the scene. It is an Object3D, so it can be added to any
 * parent, moved with `.position` and hidden with `.visible` (hiding a parent hides it too).
 * The text itself is drawn as HTML on top of the canvas, so it stays crisp.
 */
export class Label extends THREE.Object3D {
  constructor(text, { size = 0.016, color = 0xffffff } = {}) {
    super();
    this.isLabel = true;
    this.element = document.createElement('div');
    this.element.className = 'scene-label';
    this.element.style.color = '#' + col(color).getHexString();
    this.element.style.setProperty('--label-size', `${clamp(size * 760, 10, 26).toFixed(1)}px`);
    this.text = text;
  }

  get text() { return this.element.textContent; }
  set text(value) { this.element.textContent = value; }
}

const _a = v3(), _b = v3(), _c = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

function isShown(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

export class Stage {
  constructor() {
    this.root = new THREE.Group();
    /** @type {BodyNode[]} */
    this.bodies = [];
    /** @type {SunNode|null} */
    this.sun = null;
    /** Objects kept facing the camera (glow sprites, the corona). */
    this.billboards = [];
    /** @type {Label[]} */
    this.labels = [];
    /** Spheres that hide labels behind them: { object, radius } (radius in the object's own units). */
    this.occluders = [];

    this.defaultPose = { yaw: 0.5, pitch: 0.45, distance: 2.0 };
    this.distanceRange = [0.08, 4.5];
  }

  /** Advance animation. Called once per rendered frame with the seconds since the last one. */
  update(dt) {}

  /** Called after `update` with the current camera so view-dependent parts can follow. */
  frame(camera) {
    this.root.updateMatrixWorld(true);
    const sunPosition = this.sun ? this.sun.root.getWorldPosition(_a) : this.root.getWorldPosition(_a);
    for (const node of this.bodies) {
      _b.copy(sunPosition).sub(node.root.getWorldPosition(_c));
      if (_b.lengthSq() > 1e-10) node.setSunDirection(_b.normalize());
    }
    camera.getWorldQuaternion(_q);
    for (const object of this.billboards) {
      if (!object.visible || !object.parent) continue;
      object.parent.getWorldQuaternion(_q2).invert();
      object.quaternion.copy(_q2).multiply(_q);
    }
  }

  /** Extra things that can be tapped: { id, object, radius }. */
  pickTargets() { return []; }

  node(id) { return this.bodies.find(n => n.body.id === id) || null; }

  /**
   * What the camera should look at, and from how far, for a selected body. Optional `yaw` and `pitch`
   * give the angle; yaw is measured from the line to the Sun, or away from the object `awayFrom`.
   */
  focus(id) {
    if (id === 'sun' && this.sun) return { object: this.sun.root, distance: this.sun.radius * 7 };
    const node = this.node(id);
    if (!node) return null;
    // Saturn needs more room for its rings.
    return { object: node.root, distance: Math.max(node.radius * (node.rings ? 11 : 7.5), 0.1) };
  }

  // ---- Building blocks

  addBody(node, parent = this.root) {
    parent.add(node.root);
    this.bodies.push(node);
    this.occluders.push({ object: node.globe, radius: 1 });
    return node;
  }

  addSun(radius, { coronaScale = 3.4, at = null } = {}) {
    const node = new SunNode(radius, coronaScale);
    if (at) node.root.position.copy(at);
    this.root.add(node.root);
    this.billboards.push(node.corona);
    this.occluders.push({ object: node.globe, radius: 1 });
    this.sun = node;
    return node;
  }

  addOrbitLine(radius, { brightness = 0.42, to = this.root } = {}) {
    const line = new THREE.Mesh(assets.tube(radius, 0.0006), assets.glow(brightness));
    to.add(line);
    return line;
  }

  /**
   * Add a text label. `size` is the Swift font size in metres (0.016–0.03 are typical),
   * `at` a Vector3 in the parent's space, `to` the parent (default: the stage root).
   */
  addLabel(text, { size = 0.016, color = 0xffffff, at = null, to = this.root } = {}) {
    const label = new Label(text, { size, color });
    if (at) label.position.copy(at);
    to.add(label);
    this.labels.push(label);
    return label;
  }

  removeLabel(label) {
    label.removeFromParent();
    label.element.remove();
    this.labels = this.labels.filter(l => l !== label);
  }

  /** Position on a circular orbit, counter-clockwise seen from above the north pole. */
  static orbitPosition(radius, angle) {
    return v3(Math.cos(angle) * radius, 0, -Math.sin(angle) * radius);
  }

  /** Whether an object and all its parents are visible. */
  static isShown(object) { return isShown(object); }

  /** Free GPU resources. Shared textures stay cached. */
  dispose() {
    this.root.traverse(object => {
      if (object.geometry && !object.geometry.userData.shared) object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      materials.forEach(m => m.dispose());
    });
    this.labels.forEach(l => l.element.remove());
  }
}

/**
 * A lit globe: root (position) → tilt (axis lean, fixed in space) → spinFrame (daily spin) → globe.
 * Attach surface markers to `spinFrame`; it is unscaled, so use positions in metres.
 */
export class BodyNode {
  constructor(body, { radius = body.radius, halo = true } = {}) {
    this.body = body;
    this.radius = radius;
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.spinFrame = new THREE.Group();
    this.globe = new THREE.Mesh(assets.sphereGeometry(), assets.planetMaterial(body));
    this.globe.scale.setScalar(radius);
    this.clouds = null;
    this.shell = null;
    this.rings = null;
    this._spin = 0;
    this._cloud = 0;
    this._lit = [this.globe.material];

    // Lean the axis towards +X by default.
    this.tilt.quaternion.setFromAxisAngle(v3(0, 0, 1), -body.tiltDegrees * Math.PI / 180);
    this.root.add(this.tilt);
    this.tilt.add(this.spinFrame);
    this.spinFrame.add(this.globe);

    if (body.cloudTexture) {
      this.clouds = new THREE.Mesh(assets.sphereGeometry(), assets.cloudMaterial(body.cloudTexture));
      this.clouds.scale.setScalar(radius * 1.012);
      this.clouds.renderOrder = 1;
      this.tilt.add(this.clouds);
      this._lit.push(this.clouds.material);
    }

    const hasAir = Math.max(...body.atmosphere) > 0;
    if (halo && hasAir && ['earth', 'venus', 'uranus', 'neptune'].includes(body.id)) {
      const outer = 1.13;
      const limb = Math.sqrt(1 - 1 / (outer * outer));
      this.shell = new THREE.Mesh(assets.sphereGeometry(), assets.atmosphereMaterial(body.atmosphere, limb));
      this.shell.scale.setScalar(radius * outer);
      this.shell.renderOrder = 2;
      this.tilt.add(this.shell);
      this._lit.push(this.shell.material);
    }

    if (body.id === 'saturn') {
      this.rings = new THREE.Mesh(assets.annulus(radius * 1.28, radius * 2.35), assets.ringMaterial());
      this.rings.renderOrder = 3;
      this.tilt.add(this.rings);
      this._lit.push(this.rings.material);
    }
    this.globe.geometry.userData.shared = true;
  }

  /** Daily spin in radians. */
  get spinAngle() { return this._spin; }
  set spinAngle(value) {
    this._spin = value;
    this.spinFrame.rotation.y = value;
  }

  get cloudAngle() { return this._cloud; }
  set cloudAngle(value) {
    this._cloud = value;
    if (this.clouds) this.clouds.rotation.y = value;
  }

  /** The direction the north pole points, in the parent's space. */
  get axis() { return v3(0, 1, 0).applyQuaternion(this.tilt.quaternion); }

  /** `direction` is a world-space unit vector from this body towards the Sun. */
  setSunDirection(direction) {
    for (const material of this._lit) material.uniforms.sunDir.value.copy(direction);
  }

  /** Adds a thin pole-to-pole line so the axis is visible. */
  addAxisLine(color = 0xffffff) {
    const r = this.radius;
    const line = new THREE.Mesh(new THREE.BoxGeometry(r * 0.025, r * 3.1, r * 0.025), assets.glow(color));
    this.tilt.add(line);
    return line;
  }

  /** Unit position on the globe (before spin) for a latitude / longitude in degrees. */
  static surfacePoint(latitude, longitude) {
    const phi = latitude * Math.PI / 180, lambda = longitude * Math.PI / 180;
    return v3(Math.cos(phi) * Math.cos(lambda), Math.sin(phi), -Math.cos(phi) * Math.sin(lambda));
  }

  /** Unit vector pointing east along the surface at a longitude. */
  static eastDirection(longitude) {
    const lambda = longitude * Math.PI / 180;
    return v3(-Math.sin(lambda), 0, -Math.cos(lambda));
  }
}

/** The Sun: an animated glowing globe with a camera-facing corona. */
export class SunNode {
  constructor(radius, coronaScale = 3.4) {
    this.radius = radius;
    this.root = new THREE.Group();
    this.globe = new THREE.Mesh(assets.sphereGeometry(), assets.sunMaterial());
    this.globe.scale.setScalar(radius);
    this.root.add(this.globe);

    const size = radius * 2 * coronaScale;
    this.corona = new THREE.Mesh(new THREE.PlaneGeometry(size, size), assets.coronaMaterial(1 / coronaScale));
    this.corona.renderOrder = -1;
    this.root.add(this.corona);
  }
}
