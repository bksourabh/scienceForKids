// The sky and deep space of the guided meditation (web only): a night sky of thousands of stars with
// the Milky Way across it, a galaxy made of a hundred thousand points of light, and a deep field of
// far galaxies gathered along threads, the way they are in the real universe.
//
// Everything here is drawn as soft points whose light adds up where they crowd together, so that a
// spiral arm or the heart of a galaxy glows the way it does in a photograph.
import * as THREE from 'three';
import * as assets from './assets.js';
import { SeededGenerator } from './util.js';

const TWO_PI = 2 * Math.PI;

function randoms(seed) {
  const generator = new SeededGenerator(seed);
  const random = () => generator.next();
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(random(), 1e-6))) * Math.cos(TWO_PI * random());
  return { random, gauss };
}

const NOISE = /* glsl */`
  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) {
      s += a * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return s;
  }
`;

// ---------------------------------------------------------------- The night sky

/** How far away the sky is drawn: beyond everything else. The stage sets the camera to see this far. */
export const SKY = 300;

/** Star colours from hot to cool, and how common each is among the stars the eye can see. */
const STAR_COLOURS = [
  [[0.62, 0.74, 1], 0.14], [[0.8, 0.87, 1], 0.2], [[1, 1, 1], 0.24], [[1, 0.95, 0.82], 0.2], [[1, 0.84, 0.62], 0.15], [[1, 0.68, 0.46], 0.07],
];

function starColour(u) {
  let sum = 0;
  for (const [colour, share] of STAR_COLOURS) {
    sum += share;
    if (u <= sum) return colour;
  }
  return STAR_COLOURS[2][0];
}

/**
 * The whole sky: the glow of the Milky Way with its dark lanes, and the stars over it.
 * `towards` is where the bright heart of the Milky Way is seen, `along` the way its band runs from there.
 */
export function nightSky({ towards = [-0.42, 0.27, -0.87], along = [0.45, 0.85, 0.25], count = 11000 } = {}) {
  const root = new THREE.Group();
  const x = new THREE.Vector3(...towards).normalize();
  const z = new THREE.Vector3(...along).addScaledVector(x, -new THREE.Vector3(...along).dot(x)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const galactic = new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);

  const uniforms = { galactic: { value: galactic }, band: { value: 1 } };
  const glow = new THREE.Mesh(new THREE.SphereGeometry(SKY, 48, 24), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: NOISE + /* glsl */`
      varying vec3 vDir;
      uniform mat3 galactic;
      uniform float band;
      void main() {
        vec3 d = galactic * normalize(vDir);
        float lat = asin(clamp(d.y, -1.0, 1.0));
        float lon = atan(d.z, d.x);
        float heart = exp(-lon * lon / 1.1);
        float width = mix(0.1, 0.2, heart);
        float clouds = fbm(d * 5.0), fine = fbm(d * 19.0 + 3.0);
        float light = exp(-lat * lat / (width * width)) * (0.3 + heart) * (0.2 + 1.6 * clouds * clouds * 1.6) * (0.55 + 0.9 * fine);
        float bulge = exp(-(lon * lon / 0.13 + lat * lat / 0.05));
        light += 0.9 * bulge * (0.5 + clouds);
        // Dust along the middle of the band hides the stars behind it.
        float middle = lat - 0.03 * sin(lon * 3.0) - 0.015;
        float lane = exp(-middle * middle / ((0.03 + 0.035 * heart) * (0.03 + 0.035 * heart)));
        float dust = smoothstep(0.36, 0.62, fbm(d * 8.0 + 11.0)) * lane + 0.6 * smoothstep(0.5, 0.7, fbm(d * 13.0 + 5.0)) * exp(-lat * lat / 0.03);
        light *= 1.0 - 0.9 * clamp(dust, 0.0, 1.0);
        vec3 colour = mix(vec3(0.4, 0.54, 1.0), vec3(1.0, 0.72, 0.44), clamp(0.8 * heart + bulge, 0.0, 1.0));
        colour = mix(colour, vec3(1.0, 0.55, 0.4), 0.3 * clamp(dust, 0.0, 1.0));
        vec3 sky = colour * light * 0.045 * band + vec3(0.0012, 0.0018, 0.0045);
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false,
  }));
  glow.renderOrder = -12;
  glow.frustumCulled = false;
  root.add(glow);

  // The stars: there are many more faint ones than bright ones, and they crowd towards the Milky Way.
  const { random, gauss } = randoms(2024);
  const positions = new Float32Array(count * 3), colours = new Float32Array(count * 3), flux = new Float32Array(count), phase = new Float32Array(count);
  const point = new THREE.Vector3();
  const inverse = galactic.clone().transpose();
  for (let i = 0; i < count; i++) {
    if (random() < 0.5) {
      const up = random() * 2 - 1, angle = random() * TWO_PI, flat = Math.sqrt(1 - up * up);
      point.set(flat * Math.cos(angle), up, flat * Math.sin(angle));
    } else {
      const lat = gauss() * 0.17, lon = random() < 0.55 ? gauss() * 0.95 : random() * TWO_PI;
      point.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).applyMatrix3(inverse);
    }
    point.multiplyScalar(SKY * 0.96).toArray(positions, i * 3);
    starColour(random()).forEach((value, k) => { colours[i * 3 + k] = value; });
    flux[i] = Math.min(0.035 * Math.pow(Math.max(random(), 1e-4), -0.92), 4);
    phase[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('flux', new THREE.BufferAttribute(flux, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  const starUniforms = { viewportHeight: assets.SHARED.viewportHeight, time: assets.SHARED.time, stars: { value: 1 }, twinkle: { value: 0 } };
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: /* glsl */`
      attribute vec3 tint;
      attribute float flux;
      attribute float phase;
      uniform float viewportHeight, time, stars, twinkle;
      varying vec3 vTint;
      varying float vLight;
      varying float vBright;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float shimmer = 1.0 + twinkle * 0.3 * sin(time * (1.5 + 3.0 * fract(phase * 7.0)) + phase * 40.0);
        float light = flux * shimmer * stars;
        // A faint star is a dot that only dims; a bright one grows a soft glow.
        gl_PointSize = (1.7 + 3.4 * sqrt(light)) * viewportHeight / 900.0;
        vLight = min(light * 2.4, 1.0);
        vBright = smoothstep(0.7, 2.5, light);
        vTint = tint;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vTint;
      varying float vLight;
      varying float vBright;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = length(p);
        float core = exp(-d * d * mix(5.0, 14.0, vBright));
        float halo = 0.22 * vBright * exp(-d * 3.0);
        float spikes = 0.3 * vBright * (exp(-abs(p.x) * 26.0 - abs(p.y) * 3.0) + exp(-abs(p.y) * 26.0 - abs(p.x) * 3.0));
        float a = (core + halo + spikes) * (1.0 - smoothstep(0.8, 1.0, d));
        gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.5 * core), a * vLight);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = -11;
  stars.frustumCulled = false;
  root.add(stars);

  return {
    root,
    /** `band`: the Milky Way's glow; `stars`: the stars; `twinkle`: how much the air makes them shimmer. All 0...1. */
    set({ band, stars: starlight, twinkle }) {
      uniforms.band.value = band;
      starUniforms.stars.value = starlight;
      starUniforms.twinkle.value = twinkle;
      stars.visible = starlight > 0.003;
    },
  };
}

// ---------------------------------------------------------------- Clouds of points

const POINT_VERTEX = /* glsl */`
  attribute float size;
  attribute vec4 tint;
  uniform float viewportHeight, minPixels, maxPixels, gain, soft;
  varying vec4 vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float worldScale = length(modelMatrix[0].xyz);
    float pixels = size * worldScale * projectionMatrix[1][1] * viewportHeight / max(-mv.z, 1e-4);
    // Smaller than a dot on the screen: keep the dot and dim it instead, so the light adds up the same.
    float fade = clamp(pixels / minPixels, 0.0, 1.0);
    // Larger than a few dots: spread the same light over the wider dot, so crowded places do not burn out.
    float shown = clamp(pixels, minPixels, maxPixels);
    float spread = min(1.0, pow(5.0 / shown, 1.4));
    vTint = vec4(tint.rgb, tint.a * fade * fade * gain * mix(spread, 1.0, soft));
    gl_PointSize = shown;
  }
`;
const POINT_FRAGMENT = /* glsl */`
  varying vec4 vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = max(exp(-d * d * 4.5) - 0.011, 0.0);
    gl_FragColor = vec4(vTint.rgb, a * vTint.a);
    #include <colorspace_fragment>
  }
`;

/** Soft points from a list of [x, y, z, size, r, g, b, alpha]. Light adds up, or (for dust) covers what is behind. */
function pointCloud(list, { additive = true, minPixels = 1.2, maxPixels = 14 } = {}) {
  const count = list.length;
  const positions = new Float32Array(count * 3), sizes = new Float32Array(count), tints = new Float32Array(count * 4);
  list.forEach((p, i) => {
    positions.set([p[0], p[1], p[2]], i * 3);
    sizes[i] = p[3];
    tints.set([p[4], p[5], p[6], p[7]], i * 4);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 4));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT,
    uniforms: { viewportHeight: assets.SHARED.viewportHeight, minPixels: { value: minPixels }, maxPixels: { value: maxPixels }, gain: { value: 1 }, soft: { value: additive ? 0 : 1 } },
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  return new THREE.Points(geometry, material);
}

// ---------------------------------------------------------------- A galaxy

const YOUNG = [0.6, 0.74, 1], WHITE = [0.95, 0.97, 1], GOLD = [1, 0.86, 0.62], AMBER = [1, 0.7, 0.44], ROSE = [1, 0.42, 0.58];

/**
 * A galaxy lying flat in the XZ plane, `radius` across its disc. Turn `root` to tilt it and `spin` to rotate it.
 * `kind` is 'spiral', 'barred' or 'elliptical'.
 */
export function starGalaxy(radius, { kind = 'barred', stars: count = 90000, seed = 7, wind = 4, glow = 1, light: brightness = 1 } = {}) {
  const { random, gauss } = randoms(seed);
  const R = radius;
  const root = new THREE.Group(), spin = new THREE.Group();
  root.add(spin);
  const billboards = [];
  const list = [], dustList = [];
  const base = R * 0.0042;
  const star = (x, y, z, colour, light = 1, big = 1) => {
    const r = random();
    list.push([x, y, z, base * big * (0.6 + 1.6 * r * r * r), colour[0], colour[1], colour[2], brightness * light * (0.35 + 0.65 * random())]);
  };

  if (kind === 'elliptical') {
    for (let i = 0; i < count; i++) {
      const reach = Math.pow(random(), 1.6);
      star(gauss() * 0.3 * R * reach, gauss() * 0.2 * R * reach, gauss() * 0.25 * R * reach, random() < 0.6 ? GOLD : random() < 0.6 ? AMBER : WHITE, 0.5);
    }
  } else {
    const barred = kind === 'barred';
    const inner = barred ? 0.2 : 0.1, turn = barred ? 0.45 : 0;
    /** The middle of an arm at a distance `t` (0...1) along it. */
    const arm = (index, t, arms) => index * TWO_PI / arms + turn + wind * Math.log(1 + 3.4 * t) / Math.log(4.4);
    for (let i = 0; i < count; i++) {
      const pick = random();
      if (pick < 0.16) {
        // The bulge of old stars, drawn out into a bar.
        const p = barred ? [gauss() * 0.17, gauss() * 0.045, gauss() * 0.06] : [gauss() * 0.08, gauss() * 0.055, gauss() * 0.08];
        const c = Math.cos(turn), s = Math.sin(turn);
        star((p[0] * c - p[2] * s) * R, p[1] * R, -(p[0] * s + p[2] * c) * R, random() < 0.65 ? GOLD : AMBER, 0.26);
      } else if (pick < 0.46) {
        // The smooth disc under the arms: thinning out from the middle.
        const r = Math.min(-0.27 * Math.log(1 - random() * 0.97), 1.05) * R, angle = random() * TWO_PI;
        star(r * Math.cos(angle), gauss() * 0.011 * R, -r * Math.sin(angle), random() < 0.6 ? GOLD : random() < 0.5 ? AMBER : WHITE, 0.5, 0.9);
      } else {
        // The arms: two great ones, and two fainter between them.
        const major = random() < 0.7;
        const t = Math.pow(random(), major ? 0.8 : 0.6) * (major ? 1 : 0.8);
        const r = R * (inner + (1 - inner) * t) * (1 + gauss() * 0.035);
        // Most stars keep to the arm; some stray well away from it and feather its edges.
        const stray = random() < 0.3 ? 2.6 : 1;
        const angle = arm(Math.floor(random() * 2) + (major ? 0 : 0.5), t, 2) + gauss() * stray * (0.09 + 0.12 * (1 - t)) / (0.35 + t);
        const colour = random();
        star(r * Math.cos(angle), gauss() * 0.009 * R, -r * Math.sin(angle), colour < 0.5 ? YOUNG : colour < 0.8 ? WHITE : GOLD, (major ? 0.7 : 0.5) / (0.6 + 0.4 * stray));
      }
    }
    // Knots of new stars and glowing gas strung along the arms.
    const knots = Math.round(count / 900);
    for (let k = 0; k < knots; k++) {
      const t = 0.08 + 0.9 * random(), r = R * (inner + (1 - inner) * t);
      const angle = arm(Math.floor(random() * 2), t, 2) + gauss() * 0.05;
      const centre = [r * Math.cos(angle), 0, -r * Math.sin(angle)];
      const rosy = random() < 0.6, spread = R * (0.006 + 0.012 * random());
      for (let i = 0; i < 26; i++) {
        star(centre[0] + gauss() * spread, gauss() * spread * 0.5, centre[2] + gauss() * spread, rosy ? ROSE : YOUNG, 0.95, 1.5);
      }
    }
    // Lanes of dust on the inside of each arm, and a ring of it round the bar.
    const grains = Math.round(count / 22);
    for (let i = 0; i < grains; i++) {
      const t = Math.pow(random(), 0.85), r = R * (inner + (1 - inner) * t) * (1 + gauss() * 0.045);
      const angle = arm(Math.floor(random() * 2), t, 2) - 0.09 / (0.35 + t) + gauss() * 0.07 / (0.5 + t);
      // Dust comes in clumps and wisps, not in an even band.
      const clump = 0.5 + 0.5 * Math.sin(angle * 9 + r * 23 / R) * Math.sin(r * 31 / R + 1);
      dustList.push([r * Math.cos(angle), gauss() * 0.004 * R, -r * Math.sin(angle), R * (0.014 + 0.03 * random()), 0.006, 0.003, 0.002, (0.05 + 0.2 * random()) * clump * (1 - 0.6 * t)]);
    }
  }

  if (glow) {
    // The light of all the stars too faint and too many to draw.
    if (kind === 'elliptical') {
      const haze = assets.glowSprite(R * 1.7, [1, 0.84, 0.6], { strength: 0.75 * glow, falloff: 2.1, core: 0.5 });
      spin.add(haze);
      billboards.push(haze);
    } else {
      const disc = assets.glowDisc(R * 2.5, [0.36, 0.45, 0.9], { strength: 0.42 * glow, falloff: 1.35 });
      disc.renderOrder = 0;
      const heart = assets.glowSprite(R * 0.6, [1, 0.8, 0.52], { strength: 0.6 * Math.sqrt(glow), falloff: 2.2, core: 0.35 });
      heart.renderOrder = 3;
      spin.add(disc, heart);
      billboards.push(heart);
    }
  }
  const light = pointCloud(list);
  light.renderOrder = 1;
  spin.add(light);
  let dust = null;
  if (dustList.length) {
    dust = pointCloud(dustList, { additive: false, minPixels: 1, maxPixels: 60 });
    dust.renderOrder = 2;
    spin.add(dust);
  }
  return { root, spin, billboards, light, dust };
}

// ---------------------------------------------------------------- The far galaxies

const SMUDGE_VERTEX = /* glsl */`
  attribute float size;
  attribute vec4 tint;
  attribute vec4 shape;   // turn, how edge-on, how spiral, a number of its own
  uniform float viewportHeight, gain;
  varying vec4 vTint;
  varying vec4 vShape;
  varying float vSharp;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float worldScale = length(modelMatrix[0].xyz);
    float pixels = size * worldScale * projectionMatrix[1][1] * viewportHeight / max(-mv.z, 1e-4);
    float fade = clamp(pixels / 2.0, 0.0, 1.0);
    // Close up, a galaxy would fill the picture with one soft blot: let it melt away instead.
    float near = 1.0 - smoothstep(170.0, 250.0, pixels);
    vTint = vec4(tint.rgb, tint.a * fade * fade * gain * near);
    vShape = shape;
    vSharp = smoothstep(5.0, 16.0, pixels);
    gl_PointSize = clamp(pixels, 2.0, 250.0);
  }
`;
const SMUDGE_FRAGMENT = /* glsl */`
  varying vec4 vTint;
  varying vec4 vShape;
  varying float vSharp;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float c = cos(vShape.x), s = sin(vShape.x);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    p.y /= vShape.y;
    float r = length(p);
    float heart = exp(-r * r * 26.0);
    float disc = exp(-r * 3.4);
    float arms = 0.5 + 0.5 * cos(2.0 * atan(p.y, p.x) - 5.5 * log(r + 0.03) + vShape.w);
    float spiral = disc * mix(1.0, 0.2 + 1.9 * arms * arms * arms, vShape.z * vSharp);
    float a = (0.9 * heart + 0.6 * spiral) * (1.0 - smoothstep(0.75, 1.0, r));
    vec3 colour = mix(vTint.rgb, vec3(1.0, 0.84, 0.6), clamp(heart * 2.0 + (1.0 - vShape.z) * 0.7, 0.0, 1.0));
    gl_FragColor = vec4(colour, a * vTint.a);
    #include <colorspace_fragment>
  }
`;

/**
 * The universe on its largest scale, in a ball of radius 1: galaxies beyond counting, gathered into
 * clusters and along threads with great empty spaces between. Returns `root` and a list of `heroes`,
 * a few galaxies near enough to show their stars.
 */
export function deepField({ seed = 404, count = 6500, clear = null } = {}) {
  const { random, gauss } = randoms(seed);
  const root = new THREE.Group();
  const inBall = reach => {
    const up = random() * 2 - 1, angle = random() * TWO_PI, flat = Math.sqrt(1 - up * up), r = reach * Math.cbrt(random());
    return [flat * Math.cos(angle) * r, up * r, flat * Math.sin(angle) * r];
  };
  // Knots where clusters sit, and the threads between neighbouring knots.
  const knots = Array.from({ length: 70 }, () => inBall(1));
  const threads = [];
  knots.forEach((a, i) => {
    const near = knots.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]);
    for (const [, j] of near.slice(0, 2)) threads.push([a, knots[j]]);
  });
  const place = () => {
    const pick = random();
    if (pick < 0.2) return inBall(1);
    if (pick < 0.42) {
      const knot = knots[Math.floor(random() * knots.length * 0.999)];
      return knot.map(value => value + gauss() * 0.045);
    }
    const [a, b] = threads[Math.floor(random() * threads.length * 0.999)], t = random();
    return a.map((value, k) => value + (b[k] - value) * t + gauss() * 0.022);
  };

  const positions = new Float32Array(count * 3), sizes = new Float32Array(count), tints = new Float32Array(count * 4), shapes = new Float32Array(count * 4);
  const palette = [[0.62, 0.76, 1], [0.8, 0.86, 1], [1, 0.9, 0.74], [1, 0.76, 0.56], [0.72, 0.8, 1]];
  for (let i = 0; i < count; i++) {
    let p = place();
    for (let tries = 0; clear && tries < 8 && clear(p); tries++) p = place();
    positions.set(p, i * 3);
    const large = Math.pow(random(), 5);
    sizes[i] = 0.0016 + 0.004 * random() + 0.03 * large;
    const spiral = random() < 0.68 ? 1 : 0;
    const colour = spiral ? palette[Math.floor(random() * 2.99)] : palette[2 + Math.floor(random() * 1.99)];
    tints.set([...colour, 0.22 + 0.4 * random()], i * 4);
    shapes.set([random() * TWO_PI, spiral ? 0.22 + 0.78 * random() : 0.55 + 0.45 * random(), spiral, random() * TWO_PI], i * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 4));
  geometry.setAttribute('shape', new THREE.BufferAttribute(shapes, 4));
  geometry.computeBoundingSphere();
  const far = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: SMUDGE_VERTEX, fragmentShader: SMUDGE_FRAGMENT,
    uniforms: { viewportHeight: assets.SHARED.viewportHeight, gain: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  far.frustumCulled = false;
  root.add(far);
  return { root, far };
}

/** Galaxies too far to place: a dusting of faint smudges over the whole sky, on a ball of radius `reach`. */
export function farSky(reach = SKY * 0.9, count = 5000, seed = 99) {
  const { random } = randoms(seed);
  const list = [];
  const palette = [[0.7, 0.8, 1], [1, 0.9, 0.76], [1, 0.78, 0.6], [0.9, 0.92, 1]];
  for (let i = 0; i < count; i++) {
    const up = random() * 2 - 1, angle = random() * TWO_PI, flat = Math.sqrt(1 - up * up);
    const colour = palette[Math.floor(random() * 3.99)];
    list.push([flat * Math.cos(angle) * reach, up * reach, flat * Math.sin(angle) * reach, reach * (0.0009 + 0.0022 * Math.pow(random(), 3)), ...colour, 0.25 + 0.6 * Math.pow(random(), 2)]);
  }
  const cloud = pointCloud(list, { minPixels: 1.4, maxPixels: 9 });
  cloud.renderOrder = -9;
  cloud.frustumCulled = false;
  return cloud;
}
