// The sky and deep space of the guided meditation (web only), made from real astronomical data and
// photographs (see tools/sky, which builds the files in docs/space, and THIRD-PARTY-NOTICES.txt):
//
//   - the night sky is NASA's map of the Milky Way with the ninety thousand brightest stars drawn over
//     it at their true places, brightnesses and colours;
//   - our galaxy seen from outside is ESO's photograph of Messier 83, a barred spiral very like it;
//   - the far galaxies are Hubble's and ESO's photographs of real ones, in front of the Hubble Ultra
//     Deep Field.
//
// Everything is drawn as light added to what is behind it, in linear light: the film (meditationFilm.js)
// turns that into a picture, and what is brighter than white glows.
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

/** How much brighter than NASA's map the Milky Way is drawn, and how much brighter than that its picture is stored. */
const MILKY_WAY = 3, MILKY_WAY_STORED = 5, MILKY_WAY_MOST = 0.32;
/** The light of a star of the third magnitude, how much of the true range of the fainter stars is kept, and how much of their colour. */
const STAR_PEAK = 1.1, STAR_RANGE = 0.75, STAR_COLOUR = 0.8;
/** How much of the Milky Way's glow is broken up into grains of starlight, and how the grain is stored. */
const GRAIN = 0.26, GRAIN_STORED = 12;

/** What the air does to starlight on the way down: it dims and reddens it, the more the lower it is in the sky. */
const AIR = /* glsl */`
  vec3 through(float height, float air) {
    float mass = 1.0 / max(height + 0.025, 0.03);
    return mix(vec3(1.0), exp(-vec3(0.10, 0.13, 0.18) * (min(mass, 30.0) - 1.0)), air);
  }
`;

// ---------------------------------------------------------------- Pictures and data that arrive later

const SPACE = new URL('../../space/', import.meta.url).href;
/** A phone or a small tablet: it is given smaller pictures and fewer points. */
const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const loader = new THREE.TextureLoader();
const pictures = new Map();

/**
 * A picture from docs/space. Until it has arrived it is black; `arrived` is called once it is there
 * (at once, if it already is).
 */
function picture(name, arrived = null) {
  let entry = pictures.get(name);
  if (!entry) {
    entry = { map: null, ready: false, waiting: [] };
    entry.map = loader.load(SPACE + name, () => {
      entry.ready = true;
      for (const call of entry.waiting.splice(0)) call(entry.map);
    }, undefined, () => { entry.waiting.length = 0; });
    entry.map.colorSpace = THREE.SRGBColorSpace;
    entry.map.anisotropy = 8;
    pictures.set(name, entry);
  }
  if (arrived) {
    if (entry.ready) arrived(entry.map);
    else entry.waiting.push(arrived);
  }
  return entry.map;
}

/** A number that goes from 0 to 1 over `seconds` once `start()` has been called: for fading in what has just arrived. */
function fadeIn(seconds = 0.8) {
  let since = null;
  return {
    start() { if (since === null) since = performance.now(); },
    get value() { return since === null ? 0 : Math.min((performance.now() - since) / (1000 * seconds), 1); },
  };
}

let grainTile = null;
/**
 * A square of countless faint stars that repeats, to break the smooth glow of the Milky Way into
 * grains the way a photograph does. Its average is 1 / GRAIN_STORED, so that nothing gets brighter.
 */
function starGrain() {
  if (grainTile) return grainTile;
  const size = 512, light = new Float32Array(size * size);
  const { random } = randoms(8128);
  for (let i = 0; i < 26000; i++) {
    // Many faint stars for each bright one.
    const amount = Math.min(0.35 * Math.pow(Math.max(random(), 1e-4), -0.62), 14);
    const x = random() * size, y = random() * size, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    for (const [dx, dy, share] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
      light[((y0 + dy) % size) * size + (x0 + dx) % size] += amount * share;
    }
  }
  let sum = 0;
  for (let i = 0; i < light.length; i++) sum += light[i];
  const mean = sum / light.length;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < light.length; i++) {
    // Stored the way pictures are (sRGB), so that the faint end keeps its steps.
    const v = Math.min(light[i] / mean / GRAIN_STORED, 1);
    const stored = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = stored;
    data[i * 4 + 3] = 255;
  }
  grainTile = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  grainTile.colorSpace = THREE.SRGBColorSpace;
  grainTile.wrapS = grainTile.wrapT = THREE.RepeatWrapping;
  grainTile.magFilter = THREE.LinearFilter;
  grainTile.minFilter = THREE.LinearMipmapLinearFilter;
  grainTile.generateMipmaps = true;
  grainTile.anisotropy = 4;
  grainTile.needsUpdate = true;
  return grainTile;
}

let starData = null;
/** The real stars, brightest first: a promise of { count, lon, lat, magnitude, colour } (see tools/sky/sky.py). */
function starCatalogue() {
  starData = starData || fetch(SPACE + 'stars.bin').then(reply => {
    if (!reply.ok) throw new Error(`stars.bin: ${reply.status}`);
    return reply.arrayBuffer();
  }).then(buffer => {
    const view = new DataView(buffer);
    const count = Math.min(view.getUint32(4, true), Math.floor((buffer.byteLength - 64) / 6));
    const low = view.getFloat32(8, true), step = view.getFloat32(12, true);
    const table = new Uint8Array(buffer, 16, 48);
    const direction = new Float32Array(count * 3), magnitude = new Float32Array(count), colour = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      const at = 64 + i * 6;
      const lon = view.getUint16(at, true) / 65535 * TWO_PI, lat = (view.getUint16(at + 2, true) / 65535 - 0.5) * Math.PI;
      direction[i * 3] = Math.cos(lat) * Math.cos(lon);
      direction[i * 3 + 1] = Math.cos(lat) * Math.sin(lon);
      direction[i * 3 + 2] = Math.sin(lat);
      magnitude[i] = low + step * view.getUint8(at + 4);
      // Its colour, between two steps of the table.
      const warmth = view.getUint8(at + 5) / 255 * 15, k = Math.min(Math.floor(warmth), 14), part = warmth - k;
      for (let c = 0; c < 3; c++) colour[i * 4 + c] = Math.round(table[k * 3 + c] * (1 - part) + table[k * 3 + 3 + c] * part);
      // A number of its own, for its twinkle.
      colour[i * 4 + 3] = (i * 2654435761 >>> 24) & 255;
    }
    return { count, direction, magnitude, colour };
  });
  return starData;
}

// ---------------------------------------------------------------- The night sky

/** How far away the sky is drawn: beyond everything else. The stage sets the camera to see this far. */
export const SKY = 300;

/**
 * The whole sky as it really is: the Milky Way with its dust lanes and the two Magellanic Clouds, and
 * over it the stars at their true places, brightnesses and colours, so that the constellations are there.
 * Both are from NASA's Deep Star Maps 2020 (see tools/sky).
 *
 * `towards` is where the centre of the Milky Way is seen, `along` the way its band runs from there
 * (towards Cygnus). `count` is how many of the stars to draw, brightest first; `faint` how many more
 * to scatter below those, where the Milky Way is densest.
 */
export function nightSky({ towards = [-0.42, 0.27, -0.87], along = [0.45, 0.85, 0.25], count = SMALL ? 40000 : 90000 } = {}) {
  const root = new THREE.Group();
  // Galactic coordinates: x to the centre of the galaxy, y along the band, z to the galactic north pole.
  const x = new THREE.Vector3(...towards).normalize();
  const y = new THREE.Vector3(...along).addScaledVector(x, -new THREE.Vector3(...along).dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  const turned = new THREE.Group();
  turned.matrix.makeBasis(x, y, z);
  turned.matrixAutoUpdate = false;
  root.add(turned);

  // The Milky Way: a ball seen from inside, with NASA's map on it. The middle of the map is the centre
  // of the galaxy; longitude grows to the left.
  const rows = 48, columns = 96;
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    const lat = (j / rows - 0.5) * Math.PI;
    for (let i = 0; i <= columns; i++) {
      const lon = (0.5 - i / columns) * TWO_PI;
      positions.push(SKY * Math.cos(lat) * Math.cos(lon), SKY * Math.cos(lat) * Math.sin(lon), SKY * Math.sin(lat));
      uvs.push(i / columns, j / rows);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const ball = new THREE.BufferGeometry();
  ball.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ball.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ball.setIndex(indices);
  const bandShown = fadeIn();
  const uniforms = { map: { value: null }, close: { value: null }, specks: { value: starGrain() }, band: { value: 1 }, air: { value: 0 }, shown: { value: 0 }, sharp: { value: 0 } };
  uniforms.map.value = picture(SMALL ? 'milkyway-2k.webp' : 'milkyway.webp', () => bandShown.start());
  if (!SMALL) {
    // The band itself in finer detail. It has no smaller copies: it is always seen enlarged.
    const sharp = fadeIn();
    uniforms.close.value = picture('milkyway-band.webp', map => {
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      map.needsUpdate = true;
      sharp.start();
    });
    uniforms.sharp = { get value() { return sharp.value; } };
  }
  const glow = new THREE.Mesh(ball, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vUp;
      void main() {
        vUv = uv;
        vUp = (modelMatrix * vec4(position, 0.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: AIR + /* glsl */`
      varying vec2 vUv;
      varying vec3 vUp;
      uniform sampler2D map, close, specks;
      uniform float band, air, shown, sharp;
      void main() {
        vec3 light = texture2D(map, vUv).rgb;
        // Within 22.5 degrees of the galactic equator there is a finer picture, in two halves.
        float across = (vUv.y - 0.5) * 4.0;
        float inside = sharp * (1.0 - smoothstep(0.8, 0.98, abs(across)));
        if (inside > 0.0) {
          float along = vUv.x * 2.0, second = step(1.0, along);
          vec2 at = vec2(clamp(along - second, 0.5 / 4096.0, 1.0 - 0.5 / 4096.0), clamp(0.5 * across + 0.5, 0.5 / 1024.0, 1.0 - 0.5 / 1024.0));
          light = mix(light, texture2D(close, vec2(at.x, 0.5 * at.y + 0.5 * (1.0 - second))).rgb, inside);
        }
        // The glow is the light of stars beyond counting: break it up into them. (Towards the poles
        // of this map the grain would be drawn out, so it is left smooth there, where it is faint anyway.)
        float flat_ = cos((vUv.y - 0.5) * 3.14159);
        vec2 grid = vec2(vUv.x * 2.0, vUv.y - 0.5);
        float grain = texture2D(specks, grid * 26.0).r * 0.6 + texture2D(specks, grid.yx * 41.0 + 0.37).r * 0.4;
        // Empty sky is black: the even glow the map holds away from the band is taken off, and its
        // faint end eased in, so that neither that glow nor the map's own noise is seen.
        light = max(light - 0.03, 0.0);
        float most = max(light.r, max(light.g, light.b));
        light *= most / (most + 0.16);
        light *= mix(1.0, grain * ${GRAIN_STORED.toFixed(1)}, ${GRAIN.toFixed(2)} * smoothstep(0.45, 0.8, flat_));
        light *= ${(MILKY_WAY / MILKY_WAY_STORED).toFixed(4)} * band * shown;
        // Its brightest clouds stay below the light at which things begin to glow.
        most = max(light.r, max(light.g, light.b));
        light *= ${MILKY_WAY_MOST.toFixed(2)} * (1.0 - exp(-most / ${MILKY_WAY_MOST.toFixed(2)})) / max(most, 1e-5);
        light *= through(normalize(vUp).y, air);
        // (Under the air the night is never quite black; out in space it is.)
        gl_FragColor = vec4(light + vec3(0.0012, 0.0018, 0.0045) * air, 1.0);
      }`,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  glow.renderOrder = -12;
  glow.frustumCulled = false;
  glow.onBeforeRender = () => { uniforms.shown.value = bandShown.value; };
  turned.add(glow);

  // The stars. They are made when the list of them has arrived.
  const starsShown = fadeIn();
  const starUniforms = {
    viewportHeight: assets.SHARED.viewportHeight, time: assets.SHARED.time,
    stars: { value: 1 }, twinkle: { value: 0 }, shown: { value: 0 },
  };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  geometry.setAttribute('tint', new THREE.Uint8BufferAttribute([0, 0, 0, 0], 4, true));
  geometry.setAttribute('magnitude', new THREE.Float32BufferAttribute([99], 1));
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: AIR + /* glsl */`
      attribute vec4 tint;        // its colour, and a number of its own
      attribute float magnitude;
      uniform float viewportHeight, time, stars, twinkle, shown;
      varying vec3 vLight;
      varying float vReach;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float height = normalize((modelMatrix * vec4(position, 0.0)).xyz).y;
        // How bright its middle is drawn. The bright stars keep their true range, so that they flood
        // and spread the way they do in a camera; the faint ones are brought up towards them, as a long
        // exposure does, or most of them would not be seen at all.
        float fainter = magnitude - 3.0;
        float peak = ${STAR_PEAK.toFixed(3)} * pow(10.0, -0.4 * fainter * (fainter < 0.0 ? 1.0 : ${STAR_RANGE.toFixed(3)})) * stars * shown;
        // The air makes them shimmer, most of all low in the sky.
        float own = tint.a * 6.2832;
        float shimmer = 0.6 * sin(time * (2.3 + 2.9 * tint.a) + own * 7.0) + 0.4 * sin(time * (5.1 + 3.7 * fract(tint.a * 5.0)) + own * 3.0);
        peak *= 1.0 + twinkle * (0.1 + 0.32 * (1.0 - smoothstep(0.0, 0.75, height))) * shimmer;
        vLight = mix(vec3(1.0), tint.rgb, ${STAR_COLOUR.toFixed(2)}) * peak * through(height, twinkle);
        // The image of a star in a camera: a sharp middle with wide faint wings, the same shape for all.
        // A bright star looks larger only because more of its wings can be seen.
        // (The very brightest are spread a little wider as well, as film and lenses do.)
        float width = max(1.25, 1.2 * viewportHeight / 1000.0) * (1.0 + 0.24 * max(-fainter, 0.0));
        vReach = clamp(sqrt(max(pow(peak / 0.004, 0.4) - 1.0, 0.0)) * (1.0 + 0.6 * smoothstep(3.0, 30.0, peak)), 1.0, 12.0);
        gl_PointSize = 2.0 * vReach * width;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vLight;
      varying float vReach;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0 * vReach;
        float far = dot(p, p);
        float wing = pow(1.0 + far, -2.5) - pow(1.0 + vReach * vReach, -2.5);
        // A lens also throws a little of the light into a wide faint ring of haze, seen only round the brightest.
        float haze = 0.008 * pow(1.0 + far / 12.0, -1.5) * (1.0 - smoothstep(0.6, 1.0, far / (vReach * vReach)));
        gl_FragColor = vec4(vLight * (max(wing, 0.0) + haze), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = -11;
  stars.frustumCulled = false;
  stars.visible = false;
  stars.onBeforeRender = () => { starUniforms.shown.value = starsShown.value; };
  turned.add(stars);
  let wanted = true;
  starCatalogue().then(list => {
    const shown = Math.min(count, list.count);
    const places = new Float32Array(shown * 3);
    for (let i = 0; i < shown * 3; i++) places[i] = list.direction[i] * SKY * 0.96;
    geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(list.colour.subarray(0, shown * 4), 4, true));
    geometry.setAttribute('magnitude', new THREE.BufferAttribute(list.magnitude.subarray(0, shown), 1));
    stars.visible = wanted;
    starsShown.start();
  }).catch(() => {});

  return {
    root,
    /** `band`: the Milky Way's glow; `stars`: the stars; `twinkle`: how much air they are seen through. All 0...1. */
    set({ band, stars: starlight, twinkle }) {
      uniforms.band.value = band;
      uniforms.air.value = twinkle;
      starUniforms.stars.value = starlight;
      starUniforms.twinkle.value = twinkle;
      glow.visible = true;
      wanted = starlight > 0.003;
      stars.visible = wanted && starsShown.value > 0;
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

/** How much wider than the galaxy's bright disc its picture is (see tools/sky/galaxy.py). */
const OWN_REACH = 1.269;

/**
 * A photograph of a galaxy seen face on, laid flat in the XZ plane and given depth: the photograph
 * itself lies in the middle, where the young stars, the glowing clouds and the dust are; above and
 * below it are soft copies, the old stars of the thick disc, which give it body when it is seen
 * from the side.
 *
 * `cell` is the part of the picture to show, as [left, bottom, right, top] in 0...1; `half` is half
 * the width of the picture in the scene.
 */
function photoDisc(map, { cell = [0, 0, 1, 1], half, light = 1, thick = 0.012, soft = 5, grain = 0.3, grains = 24, depth = 0.4, gain = 1.3 }) {
  // [height, share of the light, how blurred]
  const layers = [[0, 1, 0], [-1, 0.16, soft - 0.6], [1, 0.16, soft - 0.6], [-2.2, 0.09, soft + 0.6], [2.2, 0.09, soft + 0.6]];
  const positions = [], uvs = [], shares = [], indices = [];
  layers.forEach(([height, share, blurred], k) => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      positions.push(x * half, height * thick * half, z * half);
      uvs.push(0.5 + 0.5 * x, 0.5 - 0.5 * z);
      shares.push(share, blurred);
    }
    indices.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('layer', new THREE.Float32BufferAttribute(shares, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const uniforms = {
    map: { value: map }, specks: { value: starGrain() }, cell: { value: new THREE.Vector4(...cell) },
    light: { value: light }, shown: { value: 0 }, grain: { value: grain }, grains: { value: grains },
    depth: { value: depth }, gain: { value: gain },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      attribute vec2 layer;
      varying vec2 vUv;
      varying vec2 vLayer;
      varying float vFlat;
      void main() {
        vUv = uv;
        vLayer = layer;
        // Seen from the side a flat picture is only a line: it gives way to the picture of a galaxy on edge.
        vec3 centre = modelMatrix[3].xyz;
        vec3 normal = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vFlat = smoothstep(0.05, 0.24, abs(dot(normal, normalize(cameraPosition - centre))));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: DEVELOP + /* glsl */`
      varying vec2 vUv;
      varying vec2 vLayer;
      varying float vFlat;
      uniform sampler2D map, specks;
      uniform vec4 cell;
      uniform float light, shown, grain, grains, depth, gain;
      void main() {
        vec3 colour = texture2D(map, mix(cell.xy, cell.zw, vUv), vLayer.y).rgb;
        // A photograph is printed so that the faint arms can be seen beside the bright middle. Here the
        // camera does that itself, so give the middle back some of the brightness it had.
        colour = develop(colour, depth, gain);
        if (vLayer.y == 0.0) {
          // Close to, the smooth light breaks up into stars.
          float stars = texture2D(specks, vUv * grains).r * 0.6 + texture2D(specks, vUv.yx * grains * 1.7 + 0.31).r * 0.4;
          colour *= mix(1.0, stars * ${GRAIN_STORED.toFixed(1)}, grain);
        }
        // (The soft copies are averages of the whole picture when it is small: none of it may reach the edge.)
        float rim = 1.0 - smoothstep(0.82, 1.0, length(vUv * 2.0 - 1.0));
        gl_FragColor = vec4(colour * (light * shown * vLayer.x * vFlat * rim), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  return { mesh, uniforms };
}

/** A round glow that always faces the camera, brightest by far in the middle: a bulge, a halo, an elliptical galaxy. */
function glowBall(size, colour, { peak = 1, steep = 7.3, power = 0.5 } = {}) {
  const ball = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(...colour) }, peak: { value: peak }, steep: { value: steep }, power: { value: power } },
    vertexShader: /* glsl */`
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vAt;
      uniform vec3 tint;
      uniform float peak, steep, power;
      void main() {
        float r = length(vAt);
        float glow = max(exp(-steep * pow(r, power)) - exp(-steep), 0.0) * (1.0 - smoothstep(0.85, 1.0, r));
        gl_FragColor = vec4(mix(tint, vec3(1.0), 0.5 * glow) * (glow * peak), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  ball.scale.setScalar(size);
  return ball;
}

/**
 * Points of light scattered where a photograph is bright: the stars and clusters near enough to be
 * told apart, at their own heights above and below the disc, so that they slide over the picture as
 * the camera moves. `image` is the picture, `cell` the part of it in pixels [left, top, width, height].
 */
function sampleStars(image, cell, { count, half, radius, seed, light }) {
  const side = Math.min(1024, cell[2]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, cell[0], cell[1], cell[2], cell[3], 0, 0, side, side);
  const pixels = context.getImageData(0, 0, side, side).data;
  // Where to put them: on the knots, the places brighter than what is round them, where a telescope
  // would show single clusters and clouds; and a few everywhere there is light.
  const bright = new Float32Array(side * side), around = new Float32Array(side * side), across = new Float32Array(side * side);
  for (let i = 0; i < side * side; i++) bright[i] = (pixels[i * 4] + pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 765;
  const reach = Math.max(2, Math.round(side / 170));
  const smear = (from, into, step, limit) => {
    // A running average along rows (step 1) or columns (step `side`).
    for (let line = 0; line < side; line++) {
      const start = step === 1 ? line * side : line;
      let total = 0, counted = 0;
      for (let k = -reach; k < limit + reach; k++) {
        const enter = k + reach, leave = k - reach - 1;
        if (enter < limit) { total += from[start + enter * step]; counted++; }
        if (leave >= 0) { total -= from[start + leave * step]; counted--; }
        if (k >= 0 && k < limit) into[start + k * step] = total / counted;
      }
    }
  };
  smear(bright, across, 1, side);
  smear(across, around, side, side);
  const sums = new Float32Array(side * side);
  let sum = 0;
  for (let i = 0; i < side * side; i++) {
    // (Not out where the picture is all but dark: a few stray specks there would stand out as dots.)
    sum += (Math.max(bright[i] - around[i], 0) * 3 + 0.2 * bright[i]) * Math.min(Math.max((around[i] - 0.07) / 0.1, 0), 1);
    sums[i] = sum;
  }
  const { random, gauss } = randoms(seed);
  const list = [];
  const linear = v => Math.pow(v / 255, 2.2);
  for (let n = 0; n < count && sum > 0; n++) {
    const wanted = random() * sum;
    let low = 0, high = side * side - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sums[middle] < wanted) low = middle + 1;
      else high = middle;
    }
    const column = low % side, row = Math.floor(low / side);
    const x = ((column + random()) / side - 0.5) * 2 * half, z = ((row + random()) / side - 0.5) * 2 * half;
    const out = Math.hypot(x, z) / radius;
    // The disc is thin; the bulge in the middle is as tall as it is wide.
    const height = gauss() * radius * (0.007 + 0.07 * Math.exp(-out * out / 0.012));
    let r = linear(pixels[low * 4]), g = linear(pixels[low * 4 + 1]), b = linear(pixels[low * 4 + 2]);
    const most = Math.max(r, g, b, 1e-3);
    // Their own colours, a little stronger than in the picture, where the light of many is mixed.
    const mean = (r + g + b) / 3;
    r = Math.max(mean + (r - mean) * 1.5, 0) / most; g = Math.max(mean + (g - mean) * 1.5, 0) / most; b = Math.max(mean + (b - mean) * 1.5, 0) / most;
    const big = random();
    list.push([x, height, z, radius * 0.0014 * (0.6 + 1.6 * big * big * big), r, g, b, light * (0.25 + 0.75 * random()) * Math.min(1, 0.35 + most)]);
  }
  return list;
}

/**
 * A galaxy lying flat in the XZ plane, `radius` across its disc. Turn `root` to tilt it and `spin` to rotate it.
 *
 * With `own` (the default for one of 40,000 stars or more) it is our own galaxy seen from outside:
 * a large photograph of Messier 83, a barred spiral very like it. Otherwise it is one of the far
 * galaxies, and `kind` ('spiral', 'barred' or 'elliptical') and `seed` choose which real galaxy's
 * photograph it is. `stars` is how many separate points of light are scattered over the picture,
 * `light` how bright it is, and `glow` how strong the bulge in its middle.
 */
export function starGalaxy(radius, { kind = 'barred', stars: count = 90000, seed = 7, wind = 4, glow = 1, light: brightness = 1, own = count >= 40000 } = {}) {
  const R = radius;
  const root = new THREE.Group(), spin = new THREE.Group();
  root.add(spin);
  const billboards = [];
  const shown = fadeIn(1.2);
  const points = Math.round(count * (SMALL ? 0.5 : 1));
  const light = pointCloud([], { minPixels: 1.1, maxPixels: 9 });
  light.renderOrder = 2;
  light.visible = false;
  spin.add(light);
  const scatter = (image, cell, half, strength) => {
    const cloud = pointCloud(sampleStars(image, cell, { count: points, half, radius: R, seed, light: strength }), { minPixels: 1.1, maxPixels: 9 });
    light.geometry.dispose();
    light.geometry = cloud.geometry;
    cloud.material.dispose();
    light.visible = true;
  };

  if (own) {
    const half = R * OWN_REACH;
    const disc = photoDisc(null, { half, light: 0.62 * brightness, thick: 0.011, soft: 5.5, grain: 0.16, grains: 30 });
    disc.uniforms.map.value = picture(SMALL ? 'galaxy-2k.webp' : 'galaxy.webp', map => {
      shown.start();
      scatter(map.image, [0, 0, map.image.width, map.image.height], half, 0.8 * brightness);
    });
    disc.mesh.renderOrder = 1;
    disc.mesh.onBeforeRender = () => { disc.uniforms.shown.value = shown.value; };
    spin.add(disc.mesh);
    if (glow) {
      // The bulge is round, not flat: a ball of old stars in the middle. And round it all, very faint, the halo.
      const bulge = glowBall(R * 0.5, [1, 0.8, 0.56], { peak: 0.9 * glow * brightness, steep: 8.5 });
      bulge.renderOrder = 3;
      const halo = glowBall(R * 2.6, [0.62, 0.72, 1], { peak: 0.05 * glow * brightness, steep: 5.5, power: 0.8 });
      halo.renderOrder = 0;
      spin.add(halo, bulge);
      billboards.push(halo, bulge);
    }
  }
  if (!own) {
    const strength = 0.55 * Math.sqrt(brightness);
    if (kind === 'elliptical') {
      // A ball of old stars looks the same from every side: its photograph simply faces the camera.
      const which = Math.floor(seed / 4) % 2;
      const card = photoCard(null, { cell: [0.75 + which * 0.125, 0, 0.875 + which * 0.125, 0.25], size: R * 1.9, light: strength, turn: seed * 1.7 });
      card.uniforms.map.value = nearGalaxies(() => shown.start());
      card.mesh.onBeforeRender = () => { card.uniforms.shown.value = shown.value; };
      spin.add(card.mesh);
      billboards.push(card.mesh);
    } else {
      // Which real galaxy: neighbours in the film get different ones.
      const square = kind === 'barred' ? 5 + Math.floor(seed / 4) % 2 : Math.floor(seed / 2) % 5;
      const column = square % 4, row = Math.floor(square / 4);
      const half = R * 1.25;
      const disc = photoDisc(null, { cell: [column / 4, 0.5 - row / 2, (column + 1) / 4, 1 - row / 2], half, light: strength, thick: 0.014, soft: 4, grain: 0.14, grains: 14 });
      const edge = edgeOn(null, { cell: [0.75, 0.375, 1, 0.5], half: R * 1.15, light: 0.8 * strength });
      disc.uniforms.map.value = edge.uniforms.map.value = nearGalaxies(map => {
        shown.start();
        const unit = map.image.width / 4;
        if (points > 0) scatter(map.image, [column * unit, row * unit, unit, unit], half, 0.6 * strength);
      });
      disc.mesh.renderOrder = 1;
      disc.mesh.onBeforeRender = () => { disc.uniforms.shown.value = edge.uniforms.shown.value = shown.value; };
      spin.add(disc.mesh, edge.mesh);
      // (The pair of Messier 51 has two hearts, neither of them in the middle of its picture.)
      if (glow && square !== 0) {
        const bulge = glowBall(R * 0.42, [1, 0.82, 0.6], { peak: 2.2 * glow * strength, steep: 8.5 });
        bulge.renderOrder = 3;
        spin.add(bulge);
        billboards.push(bulge);
      }
    }
  }
  return { root, spin, billboards, light, dust: null };
}

let nearMap = null;
/** The photographs of the galaxies the film flies past, all in one picture (smaller on a phone). */
function nearGalaxies(arrived) {
  if (!SMALL) return picture('galaxies.webp', arrived);
  if (!nearMap) {
    nearMap = { map: new THREE.Texture(), waiting: [], ready: false };
    nearMap.map.colorSpace = THREE.SRGBColorSpace;
    picture('galaxies.webp', full => {
      // Half the size is plenty for a small screen, and a quarter of the memory.
      const canvas = document.createElement('canvas');
      canvas.width = full.image.width / 2;
      canvas.height = full.image.height / 2;
      canvas.getContext('2d').drawImage(full.image, 0, 0, canvas.width, canvas.height);
      nearMap.map.image = canvas;
      nearMap.map.needsUpdate = true;
      nearMap.ready = true;
      full.dispose();
      for (const call of nearMap.waiting.splice(0)) call(nearMap.map);
    });
  }
  if (arrived) {
    if (nearMap.ready) arrived(nearMap.map);
    else nearMap.waiting.push(arrived);
  }
  return nearMap.map;
}

/** Brings back the brightness a photograph's bright middle had before it was printed (see photoDisc). */
const DEVELOP = /* glsl */`
  vec3 develop(vec3 colour, float depth, float gain) {
    return colour * pow(max(colour.r, max(colour.g, colour.b)) + 0.02, depth) * gain;
  }
`;

/** A photograph that always faces the camera, turned by `turn` in its own plane. */
function photoCard(map, { cell, size, light = 1, turn = 0 }) {
  const uniforms = { map: { value: map }, cell: { value: new THREE.Vector4(...cell) }, light: { value: light }, shown: { value: 0 }, turn: { value: turn } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float turn;
      varying vec2 vUv;
      void main() {
        float c = cos(turn), s = sin(turn);
        vUv = 0.5 + 0.5 * vec2(c * position.x - s * position.y, s * position.x + c * position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: DEVELOP + /* glsl */`
      varying vec2 vUv;
      uniform sampler2D map;
      uniform vec4 cell;
      uniform float light, shown;
      void main() {
        // (Turned, the corners of the picture fall outside it: only the round middle is shown.)
        float rim = 1.0 - smoothstep(0.9, 1.0, length(vUv * 2.0 - 1.0));
        vec3 colour = develop(texture2D(map, mix(cell.xy, cell.zw, clamp(vUv, 0.0, 1.0))).rgb, 0.4, 1.3);
        gl_FragColor = vec4(colour * (light * shown * rim), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  mesh.scale.setScalar(size / 2);
  return { mesh, uniforms };
}

/**
 * A galaxy seen from the side: the photograph of a real one on edge, laid along the long axis of the
 * disc as the camera sees it. It appears as the flat picture of the disc thins to a line.
 */
function edgeOn(map, { cell, half, light = 1 }) {
  const uniforms = { map: { value: map }, cell: { value: new THREE.Vector4(...cell) }, span: { value: half }, light: { value: light }, shown: { value: 0 } };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), half * 1.1);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float span;
      varying vec2 vUv;
      varying float vEdge;
      void main() {
        vec3 centre = modelMatrix[3].xyz;
        vec3 normal = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 toEye = normalize(cameraPosition - centre);
        float facing = dot(normal, toEye);
        // The long axis of the disc as it is seen, and across it the way the disc's own pole leans.
        vec3 along = normalize(cross(normal, toEye) + vec3(1e-5, 0.0, 0.0));
        vec3 across = normalize(cross(toEye, along)) * (facing < 0.0 ? -1.0 : 1.0);
        float scale = length(modelMatrix[0].xyz);
        vec3 world = centre + (along * position.x + across * position.y * 0.25) * (span * scale);
        vUv = 0.5 + 0.5 * position.xy;
        vEdge = 1.0 - smoothstep(0.08, 0.26, abs(facing));
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: DEVELOP + /* glsl */`
      varying vec2 vUv;
      varying float vEdge;
      uniform sampler2D map;
      uniform vec4 cell;
      uniform float light, shown;
      void main() {
        vec3 colour = develop(texture2D(map, mix(cell.xy, cell.zw, vUv)).rgb, 0.4, 1.3);
        gl_FragColor = vec4(colour * (light * shown * vEdge), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------- The far galaxies

const SPRITE_VERTEX = /* glsl */`
  attribute float size;
  attribute vec4 tint;
  attribute vec3 shape;   // which square of the picture, how far turned, mirrored or not
  uniform float viewportHeight, gain, shown;
  varying vec4 vTint;
  varying vec3 vShape;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float worldScale = length(modelMatrix[0].xyz);
    float pixels = size * worldScale * projectionMatrix[1][1] * viewportHeight / max(-mv.z, 1e-4);
    float fade = clamp(pixels / 2.5, 0.0, 1.0);
    // Close up, its small photograph would be a blur across the screen: let it melt away instead.
    float near = 1.0 - smoothstep(260.0, 380.0, pixels);
    vTint = vec4(tint.rgb, tint.a * fade * fade * gain * near * shown);
    vShape = shape;
    gl_PointSize = clamp(pixels, 2.5, 380.0);
  }
`;
const SPRITE_FRAGMENT = DEVELOP + /* glsl */`
  varying vec4 vTint;
  varying vec3 vShape;
  uniform sampler2D map;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float c = cos(vShape.y), s = sin(vShape.y);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    p.x *= vShape.z;
    // Each galaxy fills the round middle of its square, one of eight by eight.
    float inside = 1.0 - smoothstep(0.92, 1.0, length(p));
    vec2 square = vec2(mod(vShape.x, 8.0), floor(vShape.x / 8.0));
    vec2 at = (square + 0.5 + 0.5 * p) / 8.0;
    vec3 colour = develop(texture2D(map, vec2(at.x, 1.0 - at.y)).rgb, 0.4, 1.3);
    gl_FragColor = vec4(colour * vTint.rgb * (vTint.a * inside), 1.0);
  }
`;

/**
 * The universe on its largest scale, in a ball of radius 1: galaxies beyond counting, gathered into
 * clusters and along threads with great empty spaces between. Each is the photograph of a real
 * galaxy: spirals, barred spirals, ellipticals, galaxies on edge, pairs pulling each other apart, and
 * far ones cut from the Hubble Ultra Deep Field. `clear(p)` says where none may be.
 */
export function deepField({ seed = 404, count = SMALL ? 2200 : 4200, clear = null } = {}) {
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
    if (pick < 0.2) return [inBall(1), false];
    if (pick < 0.42) {
      const knot = knots[Math.floor(random() * knots.length * 0.999)];
      return [knot.map(value => value + gauss() * 0.07), true];
    }
    const [a, b] = threads[Math.floor(random() * threads.length * 0.999)], t = random();
    return [a.map((value, k) => value + (b[k] - value) * t + gauss() * 0.022), false];
  };

  const positions = new Float32Array(count * 3), sizes = new Float32Array(count), tints = new Float32Array(count * 4), shapes = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let [p, crowded] = place();
    for (let tries = 0; clear && tries < 8 && clear(p); tries++) [p, crowded] = place();
    positions.set(p, i * 3);
    const large = Math.pow(random(), 5);
    sizes[i] = 0.003 + 0.005 * random() + 0.034 * large;
    // In the crowded middle of a cluster the galaxies are mostly old and round; out in the field, spirals.
    // (These squares of the picture hold the ellipticals and lens-shaped ones; from 32 on, the deep field.)
    const round = [8, 9, 10, 18, 29, 30];
    let square = Math.floor(random() * 63.99);
    if (crowded && random() < 0.5) square = round[Math.floor(random() * round.length * 0.999)];
    // The small ones are the far ones: take those mostly from the deep field itself.
    else if (large < 0.05 && random() < 0.6) square = 32 + Math.floor(random() * 31.99);
    const warmth = 0.86 + 0.28 * random();
    tints.set([warmth, 1, 2 - warmth, (0.2 + 0.3 * random()) * (1 - 0.45 * large)], i * 4);
    shapes.set([square, random() * TWO_PI, random() < 0.5 ? -1 : 1], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 4));
  geometry.setAttribute('shape', new THREE.BufferAttribute(shapes, 3));
  geometry.computeBoundingSphere();
  const shown = fadeIn();
  const uniforms = { viewportHeight: assets.SHARED.viewportHeight, gain: { value: 1 }, shown: { value: 0 }, map: { value: null } };
  uniforms.map.value = picture('far.webp', () => shown.start());
  const far = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: SPRITE_VERTEX, fragmentShader: SPRITE_FRAGMENT, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  far.frustumCulled = false;
  far.onBeforeRender = () => { uniforms.shown.value = shown.value; };
  root.add(far);
  return { root, far };
}

/**
 * Galaxies too far to place: the Hubble Ultra Deep Field, the deepest photograph of the sky there
 * was when it was made, spread over the whole sky on a ball of radius `reach`. The real field is a
 * speck of sky; here it is laid side by side, each copy turned another way, in three sheets that
 * overlap so that no edge shows.
 */
export function farSky(reach = SKY * 0.9, { light = 1 } = {}) {
  const shown = fadeIn();
  const uniforms = { map: { value: null }, light: { value: light }, shown: { value: 0 } };
  uniforms.map.value = picture('deepfield.webp', map => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.needsUpdate = true;
    shown.start();
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(reach, 48, 24), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: DEVELOP + /* glsl */`
      varying vec3 vWay;
      uniform sampler2D map;
      uniform float light, shown;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // One sheet: the sky as the six sides of a box, each side so many copies across.
      vec4 sheet(vec3 way, float count, float own) {
        vec3 a = abs(way);
        vec2 at;
        float side;
        if (a.x >= a.y && a.x >= a.z) { at = way.yz / a.x; side = way.x > 0.0 ? 0.0 : 1.0; }
        else if (a.y >= a.z) { at = way.zx / a.y; side = way.y > 0.0 ? 2.0 : 3.0; }
        else { at = way.xy / a.z; side = way.z > 0.0 ? 4.0 : 5.0; }
        // Even out the stretch of a flat side towards its corners.
        at = atan(at) * 1.2732395;
        vec2 tile = (at * 0.5 + 0.5) * count;
        vec2 which = floor(tile), p = fract(tile) - 0.5;
        // Each copy is turned by a quarter turn or more, and may be mirrored.
        float pick = hash(which + side * 7.3 + own * 31.7);
        float quarter = floor(pick * 4.0) * 1.5707963;
        float c = cos(quarter), s = sin(quarter);
        vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        if (fract(pick * 8.0) > 0.5) q.x = -q.x;
        // It fades out towards its edges, where the next sheet takes over.
        float edge = max(abs(p.x), abs(p.y));
        float weight = 1.0 - smoothstep(0.26, 0.5, edge);
        // (The copies do not join up, so the picture must not be read across their seams.)
        vec2 dx = dFdx(tile), dy = dFdy(tile);
        vec2 ddx = vec2(c * dx.x - s * dx.y, s * dx.x + c * dx.y), ddy = vec2(c * dy.x - s * dy.y, s * dy.x + c * dy.y);
        return vec4(textureGrad(map, q * 0.94 + 0.5, ddx * 0.94, ddy * 0.94).rgb, 1.0) * weight;
      }
      void main() {
        vec3 way = normalize(vWay);
        // Three sheets, each turned its own way, so that their seams never meet.
        const mat3 second = mat3(0.6667, -0.3333, 0.6667, 0.6667, 0.6667, -0.3333, -0.3333, 0.6667, 0.6667);
        const mat3 third = mat3(0.2857, 0.8571, -0.4286, -0.4286, 0.5143, 0.7429, 0.8571, -0.0286, 0.5143);
        vec4 sum = sheet(way, 2.0, 0.0) + sheet(second * way, 2.0, 1.0) + sheet(third * way, 2.0, 2.0);
        vec3 colour = max(sum.rgb / max(sum.a, 0.7) - 0.012, 0.0);
        gl_FragColor = vec4(develop(colour, 0.5, 0.75) * (light * shown), 1.0);
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  ball.renderOrder = -9;
  ball.frustumCulled = false;
  ball.onBeforeRender = () => { uniforms.shown.value = shown.value; };
  return ball;
}
