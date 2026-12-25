// The Earth as the soul sees it on the way out: the meditation fills the screen with it, so it is
// drawn with more care than the globes in the rest of the site. The sea shines where the Sun
// glances off it, clouds cast shadows on the ground, mountains catch the light, cities glow on the
// night side, and the air is a thin blue line around the edge — red where the Sun is setting.
//
// Its pictures are in docs/earth (see tools/earth). Until they arrive it wears the site's ordinary ones.

import * as THREE from 'three';
import { BodyNode } from './stage.js';
import * as assets from './assets.js';
import { EARTH } from '../data/bodies.js';

const MAPS = new URL('../../earth/', import.meta.url).href;

/** The top of the air, in Earth radii. Far thicker than the real thing (1.016), or it could not be seen. */
const AIR = 1.05;

/** Phones and tablets are given smaller pictures: they have less memory to spare. */
const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const VERTEX = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec3 vEastW;
  varying vec3 vCentre;
  varying float vSize;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    // East along the ground (nothing at the poles).
    vEastW = mat3(modelMatrix) * vec3(position.z, 0.0, -position.x);
    vCentre = modelMatrix[3].xyz;
    vSize = length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const GROUND = /* glsl */`
  uniform sampler2D dayMap;
  uniform sampler2D cloudMap;
  uniform sampler2D nightMap;
  uniform sampler2D waterMap;
  uniform sampler2D reliefMap;
  uniform vec3 sunDir;
  uniform float cloudShift;
  uniform float curve;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec3 vEastW;
  #define sat(x) clamp(x, 0.0, 1.0)

  float clouds(vec2 uv) { return pow(texture2D(cloudMap, uv).r, curve); }

  void main() {
    vec3 L = normalize(sunDir);
    vec3 up = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float eastLength = length(vEastW);
    vec3 east = eastLength > 0.00001 ? vEastW / eastLength : vec3(1.0, 0.0, 0.0);
    vec3 north = cross(up, east);

    // The lie of the land tilts the ground a little.
    vec3 relief = texture2D(reliefMap, vUv).xyz * 2.0 - 1.0;
    vec3 N = normalize(up + 1.6 * (relief.x * east + relief.y * north));

    float sun = dot(up, L);
    // Sunlight thins and reddens where it comes in low through the air.
    float day = smoothstep(-0.08, 0.2, sun);
    vec3 sunlight = mix(vec3(1.0, 0.52, 0.28), vec3(1.0, 0.97, 0.93), smoothstep(-0.02, 0.2, sun));

    // Clouds drift slowly east over the ground; their shadows fall away from the Sun.
    vec2 cloudUv = vUv - vec2(cloudShift, 0.0);
    float cosLatitude = max(cos((vUv.y - 0.5) * 3.14159), 0.2);
    vec2 lean = vec2(dot(L, east) / (6.28318 * cosLatitude), dot(L, north) / 3.14159) * 0.011;
    float cloud = clouds(cloudUv);
    float shadow = clouds(cloudUv + lean);

    vec3 ground = texture2D(dayMap, vUv).rgb;
    float water = texture2D(waterMap, vUv).r;
    float lit = sat(dot(N, L) * 0.95 + 0.05) * day;
    lit *= 1.0 - 0.6 * smoothstep(0.05, 0.6, shadow) * smoothstep(0.0, 0.3, sun);
    vec3 color = ground * sunlight * lit * 1.12;

    // The Sun's glint on the sea: a small bright heart in a wide soft sheen.
    vec3 H = normalize(L + V);
    float towards = max(dot(up, H), 0.0);
    float glint = pow(towards, 160.0) * 2.2 + pow(towards, 34.0) * 0.2;
    color += sunlight * water * glint * day * (1.0 - 0.6 * smoothstep(0.05, 0.6, shadow));

    // City lights, only where it is dark.
    float dark = 1.0 - smoothstep(-0.22, 0.02, sun);
    float lights = pow(texture2D(nightMap, vUv).r, curve);
    color += vec3(1.0, 0.76, 0.42) * lights * dark * 1.7;

    // The clouds themselves, brightest on the edge that faces the Sun.
    float edge = cloud - clouds(cloudUv + lean * 0.4);
    vec3 white = sunlight * sat(sun * 0.9 + 0.1) * day * (1.1 + 1.2 * edge) + vec3(0.006, 0.007, 0.011);
    color = mix(color, white, smoothstep(0.02, 0.8, cloud));

    // Looking through more and more air towards the edge.
    float through = pow(1.0 - max(dot(up, V), 0.0), 3.0);
    float haze = sat(0.05 + 0.85 * through);
    float airLit = smoothstep(-0.12, 0.3, sun);
    vec3 air = mix(vec3(0.55, 0.24, 0.12), vec3(0.2, 0.46, 1.0), smoothstep(-0.1, 0.12, sun));
    color = color * (1.0 - 0.7 * haze) + air * airLit * haze;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const AIR_GLOW = /* glsl */`
  uniform vec3 sunDir;
  uniform float top;
  varying vec3 vPosW;
  varying vec3 vCentre;
  varying float vSize;
  void main() {
    // Where this line of sight passes closest to the middle of the Earth.
    vec3 ray = normalize(vPosW - cameraPosition);
    vec3 nearest = cameraPosition + ray * dot(vCentre - cameraPosition, ray) - vCentre;
    float ground = vSize / top;
    float height = (length(nearest) - ground) / (vSize - ground);
    float thick = exp(-max(height, 0.0) * 5.5) * (1.0 - smoothstep(0.6, 1.0, height)) * smoothstep(-0.35, 0.0, height);
    float sun = dot(normalize(nearest), normalize(sunDir));
    vec3 air = mix(vec3(0.6, 0.25, 0.1), vec3(0.24, 0.5, 1.0), smoothstep(-0.1, 0.12, sun));
    gl_FragColor = vec4(air * thick * smoothstep(-0.14, 0.22, sun) * 1.5, 1.0);
    #include <colorspace_fragment>
  }
`;

const flat = (r, g, b) => {
  const texture = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

/**
 * Loads one of docs/earth's pictures. `colour` ones are photographs and the rest are measurements;
 * `grey` ones have a single number at each point, and are kept that way to save memory.
 */
function picture(name, { colour = false, grey = false, limit = 4096 } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.ImageLoader().load(`${MAPS}${name}.webp`, image => {
      let source = image;
      if (image.width > limit) {
        source = document.createElement('canvas');
        source.width = limit;
        source.height = Math.round(image.height * limit / image.width);
        source.getContext('2d').drawImage(image, 0, 0, source.width, source.height);
      }
      const texture = new THREE.Texture(source);
      texture.wrapS = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      if (colour) texture.colorSpace = THREE.SRGBColorSpace;
      if (grey) texture.format = THREE.RedFormat;
      texture.needsUpdate = true;
      resolve(texture);
    }, undefined, reject);
  });
}

export class RealEarth extends BodyNode {
  constructor() {
    super(EARTH);
    const plain = [this.globe.material, this.clouds.material, this.shell.material];
    this._flats = [flat(0, 0, 0), flat(128, 128, 255)];
    this._own = [];
    this._gone = false;

    const sunDir = { value: new THREE.Vector3(1, 0, 0) };
    this._ground = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: GROUND,
      uniforms: {
        dayMap: { value: assets.texture(EARTH.texture) },
        cloudMap: { value: assets.texture(EARTH.cloudTexture) },
        nightMap: { value: assets.texture(EARTH.nightTexture) },
        waterMap: { value: this._flats[0] },
        reliefMap: { value: this._flats[1] },
        cloudShift: { value: 0 },
        // The site's ordinary pictures are photographs; the sharp ones store their numbers plainly.
        curve: { value: 1 },
        sunDir,
      },
    });
    const glow = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: AIR_GLOW,
      uniforms: { top: { value: AIR }, sunDir },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // The clouds are painted with the ground, so their shadows always sit under them.
    this.tilt.remove(this.clouds);
    this.clouds = null;
    this.globe.material = this._ground;
    this.shell.material = glow;
    this.shell.scale.setScalar(this.radius * AIR);
    this._lit = [this._ground];
    plain.forEach(material => material.dispose());

    const limit = SMALL ? 2048 : 4096;
    Promise.all([
      picture('day', { colour: true, limit }),
      picture('clouds', { grey: true, limit }),
      picture('night', { grey: true, limit }),
      picture('water', { grey: true, limit: SMALL ? 1024 : 2048 }),
      picture('relief', { limit: SMALL ? 1024 : 2048 }),
    ]).then(pictures => {
      if (this._gone) {
        pictures.forEach(texture => texture.dispose());
        return;
      }
      this._own = pictures;
      const uniforms = this._ground.uniforms;
      [uniforms.dayMap.value, uniforms.cloudMap.value, uniforms.nightMap.value, uniforms.waterMap.value, uniforms.reliefMap.value] = pictures;
      uniforms.curve.value = 2.2;
    }).catch(error => console.warn('The sharp pictures of the Earth could not be loaded', error));
  }

  /** How far the clouds have drifted over the ground, in radians. */
  get cloudAngle() { return this._cloud; }
  set cloudAngle(value) {
    this._cloud = value;
    if (this._ground) this._ground.uniforms.cloudShift.value = value / (2 * Math.PI);
  }

  dispose() {
    this._gone = true;
    [...this._own, ...this._flats].forEach(texture => texture.dispose());
  }
}
