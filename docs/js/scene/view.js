// StageView: draws one Stage and owns the orbiting camera.
// A port of the 3D half of StageController.swift (the AR half stays in the iPhone app).
import * as THREE from 'three';
import { SHARED, starfield } from './assets.js';
import { Stage } from './stage.js';
import { clamp, v3 } from './util.js';

/** Half-width of the iPhone's portrait view at distance 1 — scenes are composed to fit this. */
const REFERENCE_HALF_WIDTH = Math.tan(Math.PI / 6) * 9 / 19.5;

let shared = null;

/** One WebGL context for the whole site, moved between screens. */
function sharedRenderer() {
  if (shared) return shared;
  // Drawn straight to the screen: soft glows then blend the way they do in the iPhone app.
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  shared = { renderer, sky: starfield(), owner: null };
  return shared;
}

export function webglAvailable() {
  try {
    sharedRenderer();
    return true;
  } catch (error) {
    console.warn('WebGL is not available', error);
    return false;
  }
}

const wrap = angle => {
  let a = angle % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

const _p = v3(), _c = v3(), _d = v3(), _o = v3(), _s = v3();

export class StageView {
  /**
   * @param {HTMLElement} container  Element the canvas fills (give it a size and `position: relative`).
   * @param {Stage} stage
   */
  constructor(container, stage) {
    this.container = container;
    this.stage = stage;
    this.selectedBodyID = null;
    /** Called with the body id (or null) whenever the selection changes. */
    this.onSelect = null;
    /** Called every frame with dt in seconds, after the stage has updated. */
    this.onTick = null;

    const gfx = sharedRenderer();
    if (gfx.owner) gfx.owner.dispose();
    gfx.owner = this;
    this.gfx = gfx;
    this.canvas = gfx.renderer.domElement;
    this.canvas.className = 'stage-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', '3D scene. Drag to look around, scroll or pinch to zoom, double-click to reset the view.');
    container.appendChild(this.canvas);
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'label-layer';
    container.appendChild(this.labelLayer);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.005, 150);
    this.scene.add(gfx.sky, this.camera, stage.root);
    // A stage may need the renderer set up its own way (the meditation lights its house for real).
    stage.attach?.(this);

    this.pose = { ...stage.defaultPose };
    this.targetPose = { ...stage.defaultPose };
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calm) this.pose.distance = this.targetPose.distance * 1.6;   // gentle fly-in
    this.focusObject = null;
    this.focusOffset = v3();
    this.lastFocusPoint = v3();
    /** While a planet is selected the camera keeps the Sun behind it, so the day side stays in view. */
    this.sunRelative = false;
    /** When set, the camera keeps its back to open space and faces this object instead (the Space Station over Earth). */
    this.awayFrom = null;
    this.yawBase = 0;

    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.frameFit = null;
    this.size = { width: 1, height: 1 };

    this._pointers = new Map();
    this._pinch = null;
    this._tap = null;
    this._lastTapTime = 0;
    this._bind();

    this._resizeObserver = new ResizeObserver(() => this._resize());
    this._resizeObserver.observe(container);
    this._resize();

    this._last = performance.now();
    this._running = true;
    this._loop = now => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(this._loop);
      this._tick(Math.min((now - this._last) / 1000, 0.1));
      this._last = now;
    };
    this._raf = requestAnimationFrame(this._loop);
  }

  // ---------------------------------------------------------------- Camera API (as StageController)

  /** Select a body by id (null clears). The camera glides over to it. */
  select(id) {
    const changed = id !== this.selectedBodyID;
    this.selectedBodyID = id;
    const previous = this.lastFocusPoint.clone();
    const effectiveYaw = this.yawBase + this.pose.yaw;
    const focus = id ? this.stage.focus(id) : null;
    if (focus) {
      this.focusObject = focus.object;
      this.targetPose.distance = focus.distance;
      this.sunRelative = id !== 'sun' && !!this.stage.sun;
      this.awayFrom = focus.awayFrom || null;
      this.yawBase = this.sunRelative ? this._sunYaw() : 0;
      this.pose.yaw = wrap(effectiveYaw - this.yawBase);
      this.targetPose.yaw = this.sunRelative ? focus.yaw ?? 0.55 : this.pose.yaw;
      if (this.sunRelative) this.targetPose.pitch = focus.pitch ?? 0.22;
    } else {
      this.focusObject = null;
      this.sunRelative = false;
      this.yawBase = 0;
      this.pose.yaw = effectiveYaw;
      this.targetPose.yaw = effectiveYaw;
      this.targetPose.pitch = this.stage.defaultPose.pitch;
      this.targetPose.distance = this.stage.defaultPose.distance;
    }
    this.focusOffset.copy(previous).sub(this._rawFocusPoint(_p));
    if (changed && this.onSelect) this.onSelect(id);
  }

  /** Look at an Object3D (null = the stage centre) from `distance`, without selecting anything. */
  follow(object, distance) {
    const previous = this.lastFocusPoint.clone();
    this.pose.yaw += this.yawBase;
    this.targetPose.yaw += this.yawBase;
    this.yawBase = 0;
    this.sunRelative = false;
    this.focusObject = object || null;
    this.targetPose.distance = distance;
    this.focusOffset.copy(previous).sub(this._rawFocusPoint(_p));
  }

  /** Glide to a new camera angle. Any of yaw, pitch (radians) and distance (metres). */
  setPose({ yaw, pitch, distance } = {}) {
    if (yaw !== undefined) this.targetPose.yaw += wrap(yaw - this.targetPose.yaw);   // the short way round
    if (pitch !== undefined) this.targetPose.pitch = pitch;
    if (distance !== undefined) this.targetPose.distance = distance;
  }

  resetCamera() {
    this.select(null);
    this.setPose(this.stage.defaultPose);
  }

  /** Space covered by panels, in CSS pixels; the scene is centred in what is left. */
  setInsets(insets) {
    Object.assign(this.insets, insets);
  }

  dispose() {
    if (!this._running) return;
    this._running = false;
    cancelAnimationFrame(this._raf);
    this._resizeObserver.disconnect();
    this._unbind();
    this.scene.remove(this.gfx.sky);
    this.canvas.remove();
    this.labelLayer.remove();
    this.stage.detach?.(this);
    this.stage.dispose();
    if (this.gfx.owner === this) this.gfx.owner = null;
  }

  // ---------------------------------------------------------------- Frame loop

  _tick(dt) {
    SHARED.time.value += dt;
    this.stage.update(dt);
    this._updateCamera(dt);
    this.stage.frame(this.camera);
    if (this.onTick) this.onTick(dt);

    // A stage may photograph itself (the meditation develops its picture like film).
    if (!this.stage.draw?.(this)) this.gfx.renderer.render(this.scene, this.camera);
    this._layoutLabels();
  }

  _rawFocusPoint(out) {
    return this.focusObject ? this.focusObject.getWorldPosition(out) : out.set(0, 0, 0);
  }

  /** Yaw that puts the camera on the line from the focused body towards the Sun (or straight away from `awayFrom`). */
  _sunYaw() {
    if (!this.stage.sun) return 0;
    if (this.awayFrom) {
      this.awayFrom.getWorldPosition(_s).sub(this._rawFocusPoint(_p));
      return Math.atan2(-_s.x, -_s.z);
    }
    this.stage.sun.root.getWorldPosition(_s).sub(this._rawFocusPoint(_p));
    return Math.atan2(_s.x, _s.z);
  }

  _updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 5);
    const { pose, targetPose } = this;
    pose.yaw += (targetPose.yaw - pose.yaw) * k;
    pose.pitch += (targetPose.pitch - pose.pitch) * k;
    pose.distance += (targetPose.distance - pose.distance) * k;
    this.focusOffset.multiplyScalar(1 - k);

    this.stage.root.updateMatrixWorld(true);
    const focus = this._rawFocusPoint(_p).add(this.focusOffset);
    this.lastFocusPoint.copy(focus);
    if (this.sunRelative) this.yawBase = this._sunYaw();
    const yaw = this.yawBase + pose.yaw;
    _d.set(Math.cos(pose.pitch) * Math.sin(yaw), Math.sin(pose.pitch), Math.cos(pose.pitch) * Math.cos(yaw));
    this.camera.position.copy(focus).addScaledVector(_d, pose.distance);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(focus);

    // Fit the scene into the space the panels leave free, and centre it there.
    const { width, height } = this.size;
    const { top, right, bottom, left } = this.insets;
    const freeW = Math.max(width - left - right, 80), freeH = Math.max(height - top - bottom, 80);
    // Above a bottom sheet (phones) the scene fills the width, as in the iPhone app, even when the
    // space left is short; beside a docked panel it must fit the height too.
    const sheet = bottom > height * 0.25;
    const goal = { x: left + freeW / 2, y: top + freeH / 2, fit: sheet ? Math.min(freeW, freeH * 1.4) : Math.min(freeW, freeH / 1.1) };
    if (!this.frameFit) this.frameFit = goal;
    for (const key of ['x', 'y', 'fit']) this.frameFit[key] += (goal[key] - this.frameFit[key]) * k;
    const tanHalf = clamp(REFERENCE_HALF_WIDTH * height / this.frameFit.fit, 0.12, 0.85);
    this.camera.fov = 2 * Math.atan(tanHalf) * 180 / Math.PI;
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, width / 2 - this.frameFit.x, height / 2 - this.frameFit.y, width, height);
    this.camera.updateMatrixWorld(true);
  }

  _resize() {
    const width = Math.max(this.container.clientWidth, 1), height = Math.max(this.container.clientHeight, 1);
    this.size = { width, height };
    const { renderer } = this.gfx;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    SHARED.viewportHeight.value = Math.round(height * ratio);
    this.labelLayer.style.setProperty('--label-scale', clamp(Math.min(width, height) / 640, 0.85, 1.15).toFixed(3));
  }

  _layoutLabels() {
    const { width, height } = this.size;
    const cameraPosition = this.camera.getWorldPosition(_c);
    for (const label of this.stage.labels) {
      const element = label.element;
      if (element.parentNode !== this.labelLayer) this.labelLayer.appendChild(element);
      let shown = Stage.isShown(label) && label.parent !== null;
      if (shown) {
        label.getWorldPosition(_p);
        _d.copy(_p).project(this.camera);
        shown = _d.z > -1 && _d.z < 1 && Math.abs(_d.x) < 1.2 && Math.abs(_d.y) < 1.2 && !this._occluded(_p, cameraPosition);
        if (shown) {
          const x = (_d.x * 0.5 + 0.5) * width, y = (-_d.y * 0.5 + 0.5) * height;
          element.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        }
      }
      if (element._shown !== shown) {
        element._shown = shown;
        element.style.visibility = shown ? 'visible' : 'hidden';
      }
    }
  }

  /** True when a planet or the Sun sits between the camera and `point`. */
  _occluded(point, cameraPosition) {
    for (const { object, radius } of this.stage.occluders) {
      if (!Stage.isShown(object)) continue;
      object.getWorldPosition(_o);
      const r = radius * object.getWorldScale(_s).x * 0.985;
      const segment = _s.copy(point).sub(cameraPosition);
      const t = clamp(_o.clone().sub(cameraPosition).dot(segment) / segment.lengthSq(), 0, 1);
      if (t >= 1) continue;
      const closest = segment.multiplyScalar(t).add(cameraPosition);
      if (closest.distanceToSquared(_o) < r * r && point.distanceToSquared(_o) > r * r) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- Pointer input

  _bind() {
    const canvas = this.canvas;
    this._handlers = {
      pointerdown: e => this._down(e),
      pointermove: e => this._move(e),
      pointerup: e => this._up(e),
      pointercancel: e => this._up(e, true),
      wheel: e => this._wheel(e),
      dblclick: e => { e.preventDefault(); this.resetCamera(); },
      contextmenu: e => e.preventDefault(),
    };
    for (const [type, handler] of Object.entries(this._handlers)) {
      canvas.addEventListener(type, handler, { passive: false });
    }
  }

  _unbind() {
    for (const [type, handler] of Object.entries(this._handlers)) this.canvas.removeEventListener(type, handler);
  }

  _down(event) {
    this.canvas.setPointerCapture?.(event.pointerId);
    this._pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this._pointers.size === 1) {
      this._tap = { x: event.clientX, y: event.clientY, time: performance.now(), moved: false };
    } else if (this._pointers.size === 2) {
      this._tap = null;
      this._pinch = { span: this._span(), distance: this.targetPose.distance };
    }
  }

  _move(event) {
    const pointer = this._pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (this._pointers.size >= 2 && this._pinch) {
      const scale = this._span() / Math.max(this._pinch.span, 1);
      this.targetPose.distance = clamp(this._pinch.distance / scale, ...this.stage.distanceRange);
      return;
    }
    if (this._tap && Math.hypot(event.clientX - this._tap.x, event.clientY - this._tap.y) > 6) this._tap.moved = true;
    if (this._tap && !this._tap.moved) return;
    this.targetPose.yaw -= dx * 0.008;
    this.targetPose.pitch = clamp(this.targetPose.pitch + dy * 0.006, -1.45, 1.45);
  }

  _up(event, cancelled = false) {
    this._pointers.delete(event.pointerId);
    if (this._pointers.size < 2) this._pinch = null;
    const tap = this._tap;
    if (this._pointers.size === 0) this._tap = null;
    if (cancelled || !tap || tap.moved || performance.now() - tap.time > 450) return;
    // Touch screens do not send dblclick reliably, so detect a double tap here.
    const now = performance.now();
    if (event.pointerType !== 'mouse' && now - this._lastTapTime < 320) {
      this._lastTapTime = 0;
      this.resetCamera();
      return;
    }
    this._lastTapTime = now;
    const id = this._pick(event.clientX, event.clientY);
    if (id) this.select(id);
  }

  _wheel(event) {
    event.preventDefault();
    const amount = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    this.targetPose.distance = clamp(this.targetPose.distance * Math.exp(amount * 0.0016), ...this.stage.distanceRange);
  }

  _span() {
    const [a, b] = [...this._pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  /** The id of the body under a screen point, if the stage lets it be selected. */
  _pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const candidates = this.stage.bodies.map(node => ({ id: node.body.id, object: node.root, radius: Math.max(node.radius * 1.25, 0.022) }));
    if (this.stage.sun) candidates.push({ id: 'sun', object: this.stage.sun.root, radius: this.stage.sun.radius * 1.1 });
    candidates.push(...this.stage.pickTargets());
    let best = null, bestDistance = Infinity;
    const sphere = new THREE.Sphere();
    for (const candidate of candidates) {
      if (!Stage.isShown(candidate.object) || !this.stage.focus(candidate.id)) continue;
      candidate.object.getWorldPosition(sphere.center);
      sphere.radius = candidate.radius * candidate.object.getWorldScale(_s).x;
      const hit = ray.ray.intersectSphere(sphere, _o);
      if (!hit) continue;
      const distance = hit.distanceTo(ray.ray.origin);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate.id;
      }
    }
    return best;
  }
}
