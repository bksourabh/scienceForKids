// Textures, shader materials and procedural meshes shared by every stage.
// A port of scienceForKids/Scene/SceneAssets.swift and Shaders.metal.
//
// Everything is unlit and works out sunlight itself, so the day/night line is crisp.
// Shader maths is done in linear light, as in the Metal shaders, and converted for the screen at the end.
import * as THREE from 'three';
import { SeededGenerator, col, v3 } from './util.js';

/** Uniforms every material shares; the view keeps them up to date. */
export const SHARED = {
  time: { value: 0 },
  /** Height of the drawing buffer in pixels (for sizing point stars). */
  viewportHeight: { value: 800 },
};

const TEXTURE_BASE = new URL('../../textures/', import.meta.url).href;
const TEXTURE_FILES = { '2k_saturn_ring_alpha': 'png' };
const textures = new Map();
const loader = new THREE.TextureLoader();

export function texture(name) {
  if (textures.has(name)) return textures.get(name);
  const map = loader.load(`${TEXTURE_BASE}${name}.${TEXTURE_FILES[name] || 'jpg'}`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  textures.set(name, map);
  return map;
}

const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
black.needsUpdate = true;

// ---------------------------------------------------------------- Shaders

const VERTEX = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const COMMON = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  #define sat(x) clamp(x, 0.0, 1.0)

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

const PLANET = COMMON + /* glsl */`
  uniform sampler2D map;
  uniform sampler2D nightMap;
  uniform vec3 sunDir;
  uniform float nightStrength;
  uniform vec3 atmosphere;
  void main() {
    vec3 L = normalize(sunDir);
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndl = dot(N, L);
    float ndv = abs(dot(N, V));

    vec3 albedo = texture2D(map, vUv).rgb;
    float atmoAmount = max(max(atmosphere.r, atmosphere.g), atmosphere.b);

    // Soft terminator; planets with air scatter light a little past the edge.
    float soft = mix(0.04, 0.16, sat(atmoAmount * 2.0));
    float day = smoothstep(-soft, soft * 1.6, ndl);
    float diffuse = sat(ndl * 0.92 + 0.08) * day;
    vec3 color = albedo * (diffuse * 1.12 + 0.03);

    // City lights only where it is dark.
    if (nightStrength > 0.001) {
      vec3 night = texture2D(nightMap, vUv).rgb;
      float dark = 1.0 - smoothstep(-0.25, 0.05, ndl);
      color += night * vec3(1.0, 0.86, 0.62) * dark * nightStrength;
    }

    // Atmospheric rim on the sunlit limb, warm tint at the terminator.
    if (atmoAmount > 0.001) {
      float fresnel = pow(1.0 - ndv, 3.0);
      float lit = smoothstep(-0.25, 0.35, ndl);
      color += atmosphere * fresnel * lit * 1.5;
      float twilight = exp(-pow(ndl / 0.12, 2.0));
      color += vec3(1.0, 0.45, 0.2) * twilight * 0.05 * atmoAmount;
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const CLOUD = COMMON + /* glsl */`
  uniform sampler2D map;
  uniform vec3 sunDir;
  void main() {
    vec3 L = normalize(sunDir);
    vec3 N = normalize(vNormalW);
    float ndl = dot(N, L);
    float cloud = texture2D(map, vUv).r;
    float day = smoothstep(-0.12, 0.3, ndl);
    vec3 color = mix(vec3(1.0, 0.62, 0.42), vec3(1.0), smoothstep(0.0, 0.35, ndl)) * (day * 1.05 + 0.01);
    gl_FragColor = vec4(color, sat(cloud * 0.92));
    #include <colorspace_fragment>
  }
`;

const ATMOSPHERE = COMMON + /* glsl */`
  uniform vec3 sunDir;
  uniform vec3 tint;
  uniform float limbValue;
  void main() {
    vec3 L = normalize(sunDir);
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndv = abs(dot(N, V));
    float ndl = dot(N, L);
    // limbValue = ndv at which the shell crosses the planet's limb.
    float limb = max(limbValue, 0.05);
    float outside = pow(sat(ndv / limb), 2.6);
    float inside = 1.0 - smoothstep(limb, min(limb + 0.45, 1.0), ndv);
    float lit = smoothstep(-0.35, 0.4, ndl);
    gl_FragColor = vec4(tint * 1.25, sat(outside * inside * lit * 0.85));
    #include <colorspace_fragment>
  }
`;

const SUN = COMMON + /* glsl */`
  uniform sampler2D map;
  uniform float time;
  void main() {
    float t = time;
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndv = abs(dot(N, V));

    // Slowly churning plasma: warp the texture lookup with drifting noise.
    vec2 p = vUv * vec2(16.0, 8.0);
    vec2 warp = vec2(fbm(p + vec2(t * 0.11, t * 0.07)), fbm(p + vec2(-t * 0.09, t * 0.05) + 7.3)) - 0.5;
    vec3 tex = texture2D(map, vUv + warp * 0.012).rgb;
    float cells = fbm(p * 3.0 + warp * 2.0 + vec2(0.0, t * 0.16));
    vec3 color = tex * (1.05 + 0.6 * cells);

    // Limb darkening, as on the real Sun.
    color *= mix(0.62, 1.12, pow(ndv, 0.55));
    color += vec3(1.0, 0.42, 0.08) * pow(1.0 - ndv, 2.5) * 0.35;
    gl_FragColor = vec4(color * 1.25, 1.0);
    #include <colorspace_fragment>
  }
`;

// Any star: the Sun's churning surface in a colour of its own (red dwarf, blue giant, ...).
const STAR = COMMON + /* glsl */`
  uniform sampler2D map;
  uniform float time;
  uniform vec3 tint;
  void main() {
    float t = time;
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndv = abs(dot(N, V));

    vec2 p = vUv * vec2(16.0, 8.0);
    vec2 warp = vec2(fbm(p + vec2(t * 0.11, t * 0.07)), fbm(p + vec2(-t * 0.09, t * 0.05) + 7.3)) - 0.5;
    vec3 tex = texture2D(map, vUv + warp * 0.012).rgb;
    float cells = fbm(p * 3.0 + warp * 2.0 + vec2(0.0, t * 0.16));

    // The Sun's picture gives the pattern of light and dark; the colour comes from the tint.
    float pattern = dot(tex, vec3(0.5, 0.4, 0.1));
    vec3 color = tint * (0.35 + 0.8 * pattern) * (0.8 + 0.75 * cells);
    // The brightest patches run towards white, as glowing-hot things do.
    color = mix(color, vec3(1.0), sat(pattern * cells - 0.42) * 0.6);

    color *= mix(0.6, 1.12, pow(ndv, 0.55));
    color += tint * pow(1.0 - ndv, 2.5) * 0.25;
    gl_FragColor = vec4(color * 1.25, 1.0);
    #include <colorspace_fragment>
  }
`;

const CORONA = COMMON + /* glsl */`
  uniform float time;
  uniform float discFraction;
  void main() {
    vec2 uv = vUv - 0.5;
    float disc = max(discFraction, 0.05);
    float d = length(uv) * 2.0;
    float angle = atan(uv.y, uv.x);
    float x = max(d - disc * 0.9, 0.0) / (1.0 - disc * 0.9);
    float glow = exp(-x * 5.5) * 0.9 + exp(-x * 16.0) * 0.8;
    float rays = fbm(vec2(angle * 3.2, time * 0.07 + d * 1.5));
    rays = 0.72 + 0.56 * rays;
    float edge = 1.0 - smoothstep(0.78, 1.0, d);
    float alpha = sat(glow * rays * edge);
    vec3 color = mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.88, 0.6), sat(glow));
    gl_FragColor = vec4(color * 1.3, alpha);
    #include <colorspace_fragment>
  }
`;

const RING = COMMON + /* glsl */`
  uniform sampler2D map;
  uniform vec3 sunDir;
  void main() {
    vec4 tex = texture2D(map, vec2(vUv.x, 0.5));
    vec3 L = normalize(sunDir);
    vec3 N = normalize(vNormalW);
    float facing = abs(dot(N, L));
    float lit = 0.55 + 0.6 * smoothstep(0.0, 0.5, facing);
    gl_FragColor = vec4(tex.rgb * lit, tex.a * 0.95);
    #include <colorspace_fragment>
  }
`;

const GLOW = COMMON + /* glsl */`
  uniform vec3 tint;
  uniform float strength;
  uniform float falloff;
  uniform float core;
  void main() {
    float d = sat(length(vUv - 0.5) * 2.0);
    float fall = pow(1.0 - d, max(falloff, 0.1));
    vec3 color = mix(tint, vec3(1.0), sat(core * fall * fall));
    gl_FragColor = vec4(color, sat(fall * strength));
    #include <colorspace_fragment>
  }
`;

// Spacecraft and asteroids: plain colour, sunlight from a point, and a soft fill so the shaded side can still be seen.
const CRAFT = COMMON + /* glsl */`
  uniform vec3 tint;
  uniform vec3 sunPosition;
  uniform float shine;   // 0...1 for spacecraft, negative for rock
  void main() {
    vec3 L = normalize(sunPosition - vPosW);
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float ndl = sat(dot(N, L));
    float ndv = abs(dot(N, V));
    vec3 color;
    if (shine < 0.0) {
      color = tint * (0.1 + 0.08 * ndv + 1.1 * ndl);
    } else {
      color = tint * (0.12 + 0.42 * ndv + 0.75 * ndl);
      float glint = pow(sat(dot(N, normalize(L + V))), 36.0);
      color += mix(tint, vec3(1.0), 0.4) * shine * (glint * 0.7 + pow(1.0 - ndv, 3.0) * 0.12);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function shader(fragmentShader, uniforms, options = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, ...options });
}

const TRANSPARENT = { transparent: true, depthWrite: false };
const sunDirUniform = () => ({ value: new THREE.Vector3(1, 0, 0) });

// ---------------------------------------------------------------- Materials

/** Lit globe for a body from data/bodies.js. Has a `sunDir` uniform (world space, towards the Sun). */
export function planetMaterial(body) {
  return shader(PLANET, {
    map: { value: texture(body.texture) },
    nightMap: { value: body.nightTexture ? texture(body.nightTexture) : black },
    nightStrength: { value: body.nightTexture ? 1.6 : 0 },
    atmosphere: { value: col(body.atmosphere).clone() },
    sunDir: sunDirUniform(),
  });
}

export function cloudMaterial(name) {
  return shader(CLOUD, { map: { value: texture(name) }, sunDir: sunDirUniform() }, TRANSPARENT);
}

export function atmosphereMaterial(tint, limb) {
  return shader(ATMOSPHERE, {
    tint: { value: col(tint).clone() }, limbValue: { value: limb }, sunDir: sunDirUniform(),
  }, TRANSPARENT);
}

export function sunMaterial() {
  return shader(SUN, { map: { value: texture('2k_sun') }, time: SHARED.time });
}

/** A star's surface in any colour; change `material.uniforms.tint.value` to recolour it. */
export function starMaterial(tint) {
  return shader(STAR, { map: { value: texture('2k_sun') }, time: SHARED.time, tint: { value: col(tint).clone() } });
}

export function coronaMaterial(discFraction) {
  return shader(CORONA, { time: SHARED.time, discFraction: { value: discFraction } },
    { ...TRANSPARENT, side: THREE.DoubleSide });
}

export function ringMaterial() {
  return shader(RING, { map: { value: texture('2k_saturn_ring_alpha') }, sunDir: sunDirUniform() },
    { ...TRANSPARENT, side: THREE.DoubleSide });
}

/**
 * Painted metal (`shine` 0...1) or bare rock (`shine` below 0), lit from `light` (a world position;
 * by default a Sun at the centre of the stage).
 */
export function craftMaterial(color, shine, light = null) {
  return shader(CRAFT, { tint: { value: col(color).clone() }, sunPosition: { value: light ? light.clone() : v3() }, shine: { value: shine } });
}

/** Flat unlit colour (Swift: SceneAssets.glow). `color` is anything `col()` accepts. */
export function glow(color, alpha = 1) {
  return new THREE.MeshBasicMaterial({
    color: col(color), transparent: alpha < 1, opacity: alpha, depthWrite: alpha >= 1,
  });
}

/**
 * Soft round glow for a quad that fades to nothing at the edge (Swift: SceneAssets.glowMaterial).
 * strength = opacity at the centre, falloff = how sharply it fades, core = how much the centre whitens.
 * Change it later through `material.uniforms.strength.value` and friends.
 */
export function glowMaterial(color, { strength = 1, falloff = 2, core = 0 } = {}) {
  return shader(GLOW, {
    tint: { value: col(color).clone() }, strength: { value: strength }, falloff: { value: falloff }, core: { value: core },
  }, { ...TRANSPARENT, side: THREE.DoubleSide });
}

/** Unlit colour for path tubes, visible from both sides (Swift: SceneAssets.line). */
export function line(color, alpha = 1) {
  const material = glow(color, alpha);
  material.side = THREE.DoubleSide;
  return material;
}

// ---------------------------------------------------------------- Meshes

function geometry(positions, indices, { normals, uvs } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (indices) g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

let unitSphere;
/** Unit globe with equirectangular mapping; longitude 0 faces +X, north is +Y. */
export function sphereGeometry() {
  if (unitSphere) return unitSphere;
  const rows = 64, columns = 128;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, phi = (v - 0.5) * Math.PI;
    for (let j = 0; j <= columns; j++) {
      const u = j / columns, lambda = (u - 0.5) * 2 * Math.PI;
      positions.push(Math.cos(phi) * Math.cos(lambda), Math.sin(phi), -Math.cos(phi) * Math.sin(lambda));
      uvs.push(u, v);
    }
  }
  const stride = columns + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  unitSphere = geometry(positions, indices, { normals: positions, uvs });
  return unitSphere;
}

let ball, quad, floorQuad;
/** Cheap unit ball for small unlit blobs. */
export function ballGeometry() {
  return ball || (ball = new THREE.SphereGeometry(1, 16, 10));
}
const unitQuad = () => quad || (quad = new THREE.PlaneGeometry(1, 1));
const unitFloorQuad = () => floorQuad || (floorQuad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));

/** A thin tube bent into a circle (or part of one) lying flat in the XZ plane. */
export function tube(radius, thickness, { arc = 2 * Math.PI, segments = 160, sides = 6 } = {}) {
  const positions = [], normals = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const a = arc * i / segments, cx = Math.cos(a), cz = -Math.sin(a);
    for (let j = 0; j < sides; j++) {
      const b = 2 * Math.PI * j / sides;
      const nx = cx * Math.cos(b), ny = Math.sin(b), nz = cz * Math.cos(b);
      positions.push(cx * radius + nx * thickness, ny * thickness, cz * radius + nz * thickness);
      normals.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      const c = (i + 1) * sides + j, d = (i + 1) * sides + (j + 1) % sides;
      indices.push(a, c, b, b, c, d);
    }
  }
  return geometry(positions, indices, { normals });
}

/** Thin tubes that follow arbitrary paths (arrays of Vector3), all in one mesh. Use with `line()`. */
export function polyTubes(paths, thickness, sides = 5) {
  const positions = [], normals = [], indices = [];
  const tangent = v3(), normal = v3(), binormal = v3(), n = v3(), projected = v3();
  for (const path of paths) {
    if (path.length < 2) continue;
    const base = positions.length / 3;
    for (let i = 0; i < path.length; i++) {
      tangent.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
      if (i === 0) {
        const reference = Math.abs(tangent.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
        normal.crossVectors(tangent, reference).normalize();
      } else {
        // Carry the previous frame along the curve so the tube never twists.
        projected.copy(normal).addScaledVector(tangent, -normal.dot(tangent));
        if (projected.length() > 1e-5) normal.copy(projected).normalize();
      }
      binormal.crossVectors(tangent, normal);
      for (let j = 0; j < sides; j++) {
        const angle = 2 * Math.PI * j / sides;
        n.copy(normal).multiplyScalar(Math.cos(angle)).addScaledVector(binormal, Math.sin(angle));
        positions.push(path[i].x + n.x * thickness, path[i].y + n.y * thickness, path[i].z + n.z * thickness);
        normals.push(n.x, n.y, n.z);
      }
    }
    for (let i = 0; i < path.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = base + i * sides + j, b = base + i * sides + (j + 1) % sides;
        const c = base + (i + 1) * sides + j, d = base + (i + 1) * sides + (j + 1) % sides;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  return geometry(positions, indices, { normals });
}

/** Flat ring in the XZ plane. uv.x = 0 on the inner edge, 1 on the outer edge. */
export function annulus(inner, outer, segments = 160) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const a = 2 * Math.PI * i / segments, x = Math.cos(a), z = -Math.sin(a);
    positions.push(x * inner, 0, z * inner, x * outer, 0, z * outer);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, i / segments, 1, i / segments);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  return geometry(positions, indices, { normals, uvs });
}

const STAR_VERTEX = /* glsl */`
  attribute float size;
  uniform float viewportHeight;
  uniform float minPixels;
  varying float vFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float worldScale = length(modelMatrix[0].xyz);
    float pixels = size * worldScale * projectionMatrix[1][1] * viewportHeight / max(-mv.z, 1e-4);
    vFade = clamp(pixels / minPixels, 0.3, 1.0);
    gl_PointSize = max(pixels, minPixels);
  }
`;
const STAR_FRAGMENT = /* glsl */`
  uniform vec3 tint;
  uniform float opacity;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.55, 1.0, d);
    gl_FragColor = vec4(tint, a * vFade * opacity);
    #include <colorspace_fragment>
  }
`;

/**
 * Many stars drawn as soft round points (the iPhone app uses tiny octahedra).
 * `stars` is an array of { position: Vector3, size } where size is the star's radius in metres.
 * Returns a THREE.Points; fade it through `points.material.uniforms.opacity.value`.
 */
export function starCloud(stars, color = WHITE_STAR, { opacity = 1, additive = true } = {}) {
  const positions = new Float32Array(stars.length * 3);
  const sizes = new Float32Array(stars.length);
  stars.forEach((star, i) => {
    positions[i * 3] = star.position.x;
    positions[i * 3 + 1] = star.position.y;
    positions[i * 3 + 2] = star.position.z;
    sizes[i] = star.size;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  g.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT,
    uniforms: {
      tint: { value: col(color).clone() }, opacity: { value: opacity },
      viewportHeight: SHARED.viewportHeight, minPixels: { value: 1.6 },
    },
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  return new THREE.Points(g, material);
}
const WHITE_STAR = 0xffffff;

// ---------------------------------------------------------------- Entities

/** Upright glowing quad; add it to `stage.billboards` so it faces the camera. Options as `glowMaterial`. */
export function glowSprite(size, color, options) {
  const sprite = new THREE.Mesh(unitQuad(), glowMaterial(color, options));
  sprite.scale.setScalar(size);
  return sprite;
}

/** The same glow lying flat in the XZ plane. */
export function glowDisc(size, color, options) {
  const disc = new THREE.Mesh(unitFloorQuad(), glowMaterial(color, options));
  disc.scale.setScalar(size);
  return disc;
}

const MINI_TINTS = [[0.78, 0.86, 1], [1, 0.93, 0.78], [1, 0.8, 0.6], [0.9, 0.9, 1]];
let miniMaterials;

/** A far-off galaxy seen as a small tilted smudge of light. `generator` is a SeededGenerator. */
export function miniGalaxy(size, generator) {
  miniMaterials = miniMaterials || MINI_TINTS.map(t => glow(t));
  const galaxy = new THREE.Mesh(ballGeometry(), miniMaterials[Math.floor(generator.next() * 3.99)]);
  galaxy.scale.set(size, size * 0.3, size);
  const axis = v3(generator.next() - 0.5, generator.next() - 0.5 + 0.01, generator.next() - 0.5).normalize();
  galaxy.quaternion.setFromAxisAngle(axis, generator.next() * 2 * Math.PI);
  return galaxy;
}

/** Backdrop for every scene: a faint Milky Way plus crisp point stars. */
export function starfield() {
  const sky = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ map: texture('2k_stars_milky_way'), color: col(0.32), side: THREE.BackSide, depthWrite: false });
  const milkyWay = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), material);
  milkyWay.quaternion.setFromAxisAngle(v3(1, 0.2, 0.4).normalize(), 1.1);
  sky.add(milkyWay);

  const generator = new SeededGenerator(2024);
  for (const tint of [[1, 1, 1], [0.75, 0.85, 1], [1, 0.88, 0.72]]) {
    const stars = [];
    for (let i = 0; i < 520; i++) {
      const z = generator.next() * 2 - 1;
      const a = generator.next() * 2 * Math.PI;
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const size = 0.012 + Math.pow(generator.next(), 4) * 0.032;
      stars.push({ position: v3(r * Math.cos(a), z, r * Math.sin(a)).multiplyScalar(50), size: size * 1.3 });
    }
    const cloud = starCloud(stars, tint, { additive: false });
    cloud.material.uniforms.minPixels.value = 1.3;
    sky.add(cloud);
  }
  sky.renderOrder = -10;
  sky.traverse(o => { o.renderOrder = -10; o.frustumCulled = false; });
  return sky;
}
