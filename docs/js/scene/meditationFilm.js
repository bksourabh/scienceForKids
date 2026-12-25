// How the meditation is photographed. The scene is drawn in real light levels into an off-screen
// picture, and one more pass turns that into what a camera would have recorded:
//
//   - corners and creases gather shade (ambient occlusion, worked out from the depth of the picture);
//   - bright things glow into what is around them (bloom);
//   - one thing in the picture, the meditator, can be given an aura: light that follows its outline;
//   - what is nearer or further than the subject goes soft (depth of field);
//   - light levels are squeezed onto the screen the way film does it (ACES), with a little grain
//     and darker corners.
//
// It needs a graphics card that can draw into half-float pictures, which nearly all can: see
// `Film.supported`. Everything here is three.js core; no add-on passes are used.
import * as THREE from 'three';

const VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** Where a point of the picture is in front of the camera, from the depth stored for it. */
const VIEW_POSITION = /* glsl */`
  uniform sampler2D tDepth;
  uniform mat4 unproject;
  vec3 viewPosition(vec2 uv) {
    float depth = texture2D(tDepth, uv).x;
    vec4 point = unproject * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    return point.xyz / point.w;
  }`;

const HASH = /* glsl */`
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }`;

/** Half the size, keeping bright specks from flickering: thirteen samples of the picture above. */
const SHRINK = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tSource;
  uniform vec2 texel;
  uniform float threshold;
  uniform float knee;
  // A pixel that has gone wrong (not a number at all) or wildly bright would spread through every level.
  vec3 take(vec2 uv) {
    vec3 colour = texture2D(tSource, uv).rgb;
    if (any(isnan(colour)) || any(isinf(colour))) return vec3(0.0);
    return clamp(colour, 0.0, 48.0);
  }
  void main() {
    vec3 e = take(vUv);
    vec3 a = take(vUv + texel * vec2(-2.0, 2.0)), b = take(vUv + texel * vec2(0.0, 2.0));
    vec3 c = take(vUv + texel * vec2(2.0, 2.0)), d = take(vUv + texel * vec2(-2.0, 0.0));
    vec3 f = take(vUv + texel * vec2(2.0, 0.0)), g = take(vUv + texel * vec2(-2.0, -2.0));
    vec3 h = take(vUv + texel * vec2(0.0, -2.0)), i = take(vUv + texel * vec2(2.0, -2.0));
    vec3 j = take(vUv + texel * vec2(-1.0, 1.0)), k = take(vUv + texel * vec2(1.0, 1.0));
    vec3 l = take(vUv + texel * vec2(-1.0, -1.0)), m = take(vUv + texel * vec2(1.0, -1.0));
    vec3 colour = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
    colour = min(colour, vec3(48.0));
    if (threshold > 0.0) {
      // Only what is brighter than the threshold glows, easing in over the knee.
      float bright = max(colour.r, max(colour.g, colour.b));
      float soft = clamp(bright - threshold + knee, 0.0, 2.0 * knee);
      soft = soft * soft / (4.0 * knee + 0.0001);
      colour *= max(soft, bright - threshold) / max(bright, 0.0001);
    }
    gl_FragColor = vec4(colour, 1.0);
  }`;

/** Back up to twice the size, softly: added onto the picture already there. */
const GROW = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tSource;
  uniform vec2 texel;
  uniform float weight;
  void main() {
    vec3 sum = texture2D(tSource, vUv).rgb * 4.0;
    sum += (texture2D(tSource, vUv + texel * vec2(1.0, 0.0)).rgb + texture2D(tSource, vUv - texel * vec2(1.0, 0.0)).rgb
          + texture2D(tSource, vUv + texel * vec2(0.0, 1.0)).rgb + texture2D(tSource, vUv - texel * vec2(0.0, 1.0)).rgb) * 2.0;
    sum += texture2D(tSource, vUv + texel).rgb + texture2D(tSource, vUv - texel).rgb
         + texture2D(tSource, vUv + texel * vec2(1.0, -1.0)).rgb + texture2D(tSource, vUv + texel * vec2(-1.0, 1.0)).rgb;
    gl_FragColor = vec4(sum / 16.0 * weight, 1.0);
  }`;

/** The picture out of focus: a disc of samples around each point. */
const SOFTEN = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tSource;
  uniform vec2 texel;
  uniform float radius;
  ${HASH}
  void main() {
    const int TAPS = 22;
    float turn = hash(gl_FragCoord.xy) * 6.2832;
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float along = sqrt((float(i) + 0.5) / float(TAPS)), angle = turn + float(i) * 2.39996;
      vec3 colour = texture2D(tSource, vUv + vec2(cos(angle), sin(angle)) * along * radius * texel).rgb;
      // Bright points keep their shape when out of focus, as they do through a lens.
      float share = 1.0 + 0.6 * max(colour.r, max(colour.g, colour.b));
      sum += colour * share;
      total += share;
    }
    gl_FragColor = vec4(sum / total, 1.0);
  }`;

/** How much of the sky each point can see: red is the share of light it keeps, green its distance. */
const SHADE = /* glsl */`
  varying vec2 vUv;
  uniform mat4 project;
  uniform vec2 texel;
  uniform float radius;
  uniform float strength;
  ${VIEW_POSITION}
  ${HASH}
  void main() {
    if (texture2D(tDepth, vUv).x >= 0.99999) {
      gl_FragColor = vec4(1.0, 10000.0, 0.0, 1.0);
      return;
    }
    vec3 here = viewPosition(vUv);
    // Which way the surface faces, from its neighbours: on each axis, the side that is not across an edge.
    vec3 right = viewPosition(vUv + vec2(texel.x, 0.0)), left = viewPosition(vUv - vec2(texel.x, 0.0));
    vec3 up = viewPosition(vUv + vec2(0.0, texel.y)), down = viewPosition(vUv - vec2(0.0, texel.y));
    vec3 across = abs(right.z - here.z) < abs(here.z - left.z) ? right - here : here - left;
    vec3 along = abs(up.z - here.z) < abs(here.z - down.z) ? up - here : here - down;
    vec3 normal = normalize(cross(across, along));

    const int TAPS = 14;
    vec2 reach = radius * 0.5 * vec2(project[0][0], project[1][1]) / -here.z;
    // Not more than a sixth of the picture: very near things would otherwise cost a great deal.
    float fits = min(1.0, 0.16 / max(reach.x, reach.y));
    reach *= fits;
    float within = radius * fits, turn = hash(gl_FragCoord.xy) * 6.2832, sum = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float out_ = (float(i) + 0.5) / float(TAPS), angle = turn + out_ * 6.2832 * 5.0;
      vec3 to = viewPosition(vUv + vec2(cos(angle), sin(angle)) * out_ * reach) - here;
      float far = length(to);
      // What rises above this surface shades it: more the higher it stands, less the further away it is.
      float above = max(dot(to, normal) / max(far, 0.00001) - 0.12, 0.0) / 0.88;
      float close = clamp(1.0 - far * far / (within * within), 0.0, 1.0);
      sum += above * close * close;
    }
    float open = max(0.0, 1.0 - strength * 3.4 * sum / float(TAPS));
    // Far-off things (hills, the Moon) are left alone.
    open = mix(open, 1.0, smoothstep(60.0, 140.0, -here.z / radius));
    gl_FragColor = vec4(open, -here.z, 0.0, 1.0);
  }`;

/** Smooths the shade along one direction, without letting it spread from one object to another. */
const SMOOTH = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tSource;
  uniform vec2 step_;
  void main() {
    vec2 here = texture2D(tSource, vUv).rg;
    float sum = here.r * 0.2, total = 0.2;
    for (int i = 1; i <= 4; i++) {
      float weight = 0.2 * exp(-float(i * i) / 9.0);
      for (int side = -1; side <= 1; side += 2) {
        vec2 there = texture2D(tSource, vUv + step_ * float(i * side)).rg;
        float same = weight * max(0.0, 1.0 - abs(there.g - here.g) / (0.03 * here.g + 0.002));
        sum += there.r * same;
        total += same;
      }
    }
    gl_FragColor = vec4(sum / total, here.g, 0.0, 1.0);
  }`;

/** Everything put together, and developed for the screen. */
const DEVELOP = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform sampler2D tSoft;
  uniform sampler2D tShade;
  uniform vec2 shadeSize;
  uniform vec2 bloomTexel;
  uniform sampler2D tAura;
  uniform sampler2D tOutline;
  uniform float aura;
  uniform float auraGain;
  uniform float auraNear;
  uniform vec3 auraTint;
  uniform float bloom;
  uniform float shade;
  uniform float focus;
  uniform float blur;
  uniform float exposure;
  uniform float film;
  uniform float grain;
  uniform float vignette;
  uniform float aspect;
  uniform float time;
  ${VIEW_POSITION}
  ${HASH}

  vec3 fit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }
  /** The ACES film curve, as three.js applies it. */
  vec3 aces(vec3 colour) {
    const mat3 into = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 out_ = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    return clamp(out_ * fit(into * (colour / 0.6)), 0.0, 1.0);
  }
  vec3 encode(vec3 c) {
    return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
  }

  void main() {
    vec3 colour = texture2D(tScene, vUv).rgb;
    if (any(isnan(colour)) || any(isinf(colour))) colour = vec3(0.0);
    colour = clamp(colour, 0.0, 48.0);
    float depth = texture2D(tDepth, vUv).x;
    float away = -viewPosition(vUv).z;

    #ifdef SHADE
      if (shade > 0.0 && depth < 0.99999) {
        // The shade was worked out at half size: take it only from neighbours at this point's own distance.
        vec2 at = vUv * shadeSize - 0.5, corner = floor(at), part = at - corner;
        float sum = 0.0, total = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 offset = vec2(float(i - i / 2 * 2), float(i / 2));
          vec2 there = texture2D(tShade, (corner + offset + 0.5) / shadeSize).rg;
          float share = mix(1.0 - part.x, part.x, offset.x) * mix(1.0 - part.y, part.y, offset.y);
          share *= max(0.02, 1.0 - abs(there.g - away) / (0.03 * away + 0.002));
          sum += there.r * share;
          total += share;
        }
        colour *= mix(1.0, sum / total, shade);
      }
    #endif

    #ifdef SOFT
      if (blur > 0.0) {
        // A lens blurs by how far a point's distance is from the focus, measured in 1 / distance.
        float spread = clamp(blur * abs(1.0 / focus - 1.0 / away), 0.0, 1.0);
        colour = mix(colour, texture2D(tSoft, vUv).rgb, smoothstep(0.06, 0.6, spread));
      }
    #endif

    if (bloom > 0.0) {
      vec3 glow = texture2D(tBloom, vUv).rgb * 4.0;
      glow += (texture2D(tBloom, vUv + bloomTexel * vec2(1.0, 0.0)).rgb + texture2D(tBloom, vUv - bloomTexel * vec2(1.0, 0.0)).rgb
             + texture2D(tBloom, vUv + bloomTexel * vec2(0.0, 1.0)).rgb + texture2D(tBloom, vUv - bloomTexel * vec2(0.0, 1.0)).rgb) * 2.0;
      glow += texture2D(tBloom, vUv + bloomTexel).rgb + texture2D(tBloom, vUv - bloomTexel).rgb
            + texture2D(tBloom, vUv + bloomTexel * vec2(1.0, -1.0)).rgb + texture2D(tBloom, vUv + bloomTexel * vec2(-1.0, 1.0)).rgb;
      colour += glow / 16.0 * bloom;
    }

    if (aura > 0.0) {
      // The outline of the subject, spread out: about 1 inside it, a half at its edge, fading away from it.
      float spread = clamp(texture2D(tAura, vUv).r * auraGain, 0.0, 1.0);
      // Brightest against the body, about as bright round a hand or the head as round the chest,
      // and only a breath of it over the body itself.
      float near = 1.0 - exp(-3.0 * spread);
      float light = 1.25 * near * near * (1.0 - 0.94 * texture2D(tOutline, vUv).r);
      // Whatever stands nearer the camera than the subject is not lit by it.
      light *= smoothstep(auraNear * 0.8, auraNear, away);
      colour += mix(auraTint, vec3(1.0), 0.55 * spread * spread) * light * aura;
    }

    colour *= exposure;
    colour = mix(clamp(colour, 0.0, 1.0), aces(colour), film);

    vec2 fromCentre = (vUv - 0.5) * vec2(min(aspect, 1.0), min(1.0 / aspect, 1.0)) * 2.0;
    colour *= 1.0 - vignette * smoothstep(0.55, 1.5, length(fromCentre));

    colour = encode(colour);
    // Grain, strongest in the mid-tones; a trace of it everywhere keeps dark skies from banding.
    float speck = hash(gl_FragCoord.xy + fract(time) * 517.0) + hash(gl_FragCoord.yx + fract(time * 1.3) * 311.0) - 1.0;
    float luma = dot(colour, vec3(0.299, 0.587, 0.114));
    colour += speck * (grain * (0.35 + 0.65 * (1.0 - luma)) + 0.004);
    gl_FragColor = vec4(colour, 1.0);
  }`;

const TRIANGLE = new THREE.BufferGeometry();
TRIANGLE.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
TRIANGLE.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const LENS = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const BLOOM_LEVELS = 5;

/** The look of a shot. Every part can be changed from one frame to the next. */
export const PLAIN_LOOK = {
  /** How bright the picture is developed. */
  exposure: 1,
  /** 1 = squeeze the light onto the screen like film; 0 = show the colours as drawn. */
  film: 1,
  /** How strongly bright things glow, and how bright a thing must be to glow at all. */
  bloom: 0.5, threshold: 1, knee: 0.5,
  /** Shade in corners: its strength, and how far (in scene units) a surface looks for what shades it. */
  shade: 0, shadeRadius: 0.3,
  /** Depth of field: the distance in focus, and how quickly things go soft away from it (0 = all sharp). */
  focus: 1, blur: 0,
  grain: 0.02,
  vignette: 0.2,
  /**
   * An aura: `subject` is the thing that has one (an Object3D in the scene), `aura` its strength,
   * `auraTint` its colour, `auraReach` how far it spreads (in the scene's units), `auraDepth` how
   * thick the subject is from front to back, `auraAway` how far it is from the camera and
   * `auraNear` the distance in front of which nothing is lit by it.
   */
  subject: null, aura: 0, auraTint: [1, 0.86, 0.6], auraReach: 0.2, auraDepth: 0.3, auraAway: 1, auraNear: 0,
};

const AURA_LEVELS = 5;

export class Film {
  /** Can this graphics card draw into half-float pictures? */
  static supported(renderer) {
    const { extensions, capabilities } = renderer;
    return capabilities.isWebGL2 !== false && (extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float'));
  }

  constructor(renderer) {
    this.renderer = renderer;
    /** What to leave out on a device that cannot keep up: see `setQuality`. */
    this.quality = { samples: 4, scale: 1, shade: true, soft: true, aura: true };
    this._size = new THREE.Vector2();
    this._width = 0;
    this._height = 0;
    this._quad = new THREE.Mesh(TRIANGLE, null);
    this._quad.frustumCulled = false;

    const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
    });
    const value = initial => ({ value: initial });
    this._shrink = pass(SHRINK, { tSource: value(null), texel: value(new THREE.Vector2()), threshold: value(0), knee: value(0.5) });
    this._grow = pass(GROW, { tSource: value(null), texel: value(new THREE.Vector2()), weight: value(1) },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this._soften = pass(SOFTEN, { tSource: value(null), texel: value(new THREE.Vector2()), radius: value(7) });
    this._shade = pass(SHADE, {
      tDepth: value(null), unproject: value(new THREE.Matrix4()), project: value(new THREE.Matrix4()),
      texel: value(new THREE.Vector2()), radius: value(0.3), strength: value(1),
    });
    this._smooth = pass(SMOOTH, { tSource: value(null), step_: value(new THREE.Vector2()) });
    this._develop = pass(DEVELOP, {
      tScene: value(null), tDepth: value(null), tBloom: value(null), tSoft: value(null), tShade: value(null),
      unproject: value(new THREE.Matrix4()), shadeSize: value(new THREE.Vector2()), bloomTexel: value(new THREE.Vector2()),
      bloom: value(0), shade: value(0), focus: value(1), blur: value(0), exposure: value(1), film: value(1),
      grain: value(0), vignette: value(0), aspect: value(1), time: value(0),
      tAura: value(null), tOutline: value(null), aura: value(0), auraGain: value(1), auraNear: value(0), auraTint: value(new THREE.Vector3(1, 1, 1)),
    }, { defines: { SHADE: '', SOFT: '' } });
    this._targets = null;

    // For the aura: the subject drawn alone, in plain white, wherever nothing is in front of it.
    this._outline = { tDepth: value(null), pixel: value(new THREE.Vector2()), nearFar: value(new THREE.Vector2(0.1, 100)), slack: value(0.3) };
    this._outlines = new Map();
    this._clear = new THREE.Color();
  }

  /** The plain white stand-in for one of the subject's materials. */
  _outlineOf(material) {
    let plain = this._outlines.get(material);
    if (plain) return plain;
    // Hair and the like are cut out of flat cards by their picture: the stand-in is cut the same way.
    const cut = material.alphaTest > 0 && material.map ? { map: material.map, alphaTest: material.alphaTest } : {};
    plain = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: material.side, ...cut });
    plain.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this._outline);
      // Whatever colour its picture has, it comes out white.
      shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor = vec4( 1.0 );');
      if (!shader.fragmentShader.includes('#include <clipping_planes_fragment>')) return;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tDepth;\nuniform vec2 pixel;\nuniform vec2 nearFar;\nuniform float slack;')
        .replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
          {
            // How far away the scene is at this point, and how far away this is: hidden things leave no outline.
            float stored = texture2D( tDepth, gl_FragCoord.xy * pixel ).x;
            float scene = nearFar.x * nearFar.y / ( nearFar.y - stored * ( nearFar.y - nearFar.x ) );
            float here = nearFar.x * nearFar.y / ( nearFar.y - gl_FragCoord.z * ( nearFar.y - nearFar.x ) );
            // (The scene's distance is measured at one point of each pixel and this at another, so in a
            // narrow gap, such as between the lips, they can be a mouth's depth apart: anything within
            // the subject's own thickness counts as seen. Otherwise the aura would shine in the gap.)
            if ( here > scene * 1.03 + slack ) discard;
          }`);
    };
    plain.customProgramCacheKey = () => 'film-outline';
    this._outlines.set(material, plain);
    return plain;
  }

  /** Draw the subject's outline, and spread it into `targets.aura[0]`. Returns what to divide the spread by. */
  _spreadAura(subject, camera, look, depth) {
    const { renderer } = this, targets = this._targets;
    const outline = this._outline;
    outline.tDepth.value = depth;
    outline.pixel.value.set(1 / targets.outline.width, 1 / targets.outline.height);
    outline.nearFar.value.set(camera.near, camera.far);
    outline.slack.value = look.auraDepth;

    // 1. The subject alone, white on black. See-through trimmings (lashes, wisps of hair) are left out.
    const changed = [], hidden = [];
    subject.traverse(part => {
      if (!part.isMesh || !part.visible) return;
      if (part.material.transparent && !part.material.depthWrite) {
        part.visible = false;
        hidden.push(part);
      } else {
        changed.push([part, part.material]);
        part.material = this._outlineOf(part.material);
      }
    });
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this._clear);
    renderer.setRenderTarget(targets.outline);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(subject, camera);
    renderer.setClearColor(this._clear, alpha);
    for (const [part, material] of changed) part.material = material;
    for (const part of hidden) part.visible = true;

    // 2. Smaller and smaller, then back up. Each size down spreads twice as far: only those that
    //    spread no further than the aura should reach are counted, so the aura keeps its width on
    //    the subject whether the camera is near or far.
    const levels = targets.aura, shrink = this._shrink.uniforms, grow = this._grow.uniforms;
    let source = targets.outline;
    for (const level of [targets.outlineHalf, ...levels]) {
      shrink.tSource.value = source.texture;
      shrink.texel.value.set(1 / source.width, 1 / source.height);
      shrink.threshold.value = 0;
      this._run(this._shrink, level);
      source = level;
    }
    const reach = look.auraReach * this._height / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(look.auraAway, camera.near));
    const weights = levels.map((level, index) => {
      const spreads = 3 * this._height / level.height;
      return index === 0 ? 1 : 1 - THREE.MathUtils.smoothstep(spreads, reach, 2 * reach);
    });
    let total = 0;
    for (let i = levels.length - 1; i > 0; i--) {
      grow.tSource.value = levels[i].texture;
      grow.texel.value.set(1 / levels[i].width, 1 / levels[i].height);
      grow.weight.value = weights[i - 1] > 0 ? weights[i] / weights[i - 1] : 0;
      this._run(this._grow, levels[i - 1]);
    }
    for (const weight of weights) total += weight;
    return total;
  }

  /** Leave parts out, or draw fewer pixels, on a device that cannot keep up. */
  setQuality(quality) {
    Object.assign(this.quality, quality);
    this._drop();
  }

  _drop() {
    if (!this._targets) return;
    const { scene, half, soft, shade, shadeSmooth, bloom, outline, outlineHalf, aura } = this._targets;
    scene.depthTexture?.dispose();
    for (const target of [scene, half, soft, shade, shadeSmooth, outline, outlineHalf, ...bloom, ...aura]) target.dispose();
    this._targets = null;
  }

  _build(width, height) {
    this._drop();
    this._width = width;
    this._height = height;
    const picture = (w, h, options = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {
      type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...options,
    });
    const scene = picture(width, height, {
      depthBuffer: true, depthTexture: new THREE.DepthTexture(width, height), samples: this.quality.samples, resolveDepthBuffer: true,
    });
    const bloom = [];
    for (let level = 0, w = width / 4, h = height / 4; level < BLOOM_LEVELS; level++, w /= 2, h /= 2) bloom.push(picture(w, h));
    const aura = [];
    for (let level = 0, w = width / 4, h = height / 4; level < AURA_LEVELS; level++, w /= 2, h /= 2) aura.push(picture(w, h));
    // The outline is kept at full size, so that the aura stops exactly at the subject's edge.
    const plainBytes = { type: THREE.UnsignedByteType };
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this._targets = {
      scene, bloom, aura,
      outline: picture(width, height, plainBytes),
      outlineHalf: picture(width / 2, height / 2, plainBytes),
      half: picture(width / 2, height / 2),
      soft: picture(width / 2, height / 2),
      shade: picture(width / 2, height / 2, near),
      shadeSmooth: picture(width / 2, height / 2, near),
    };
  }

  _run(material, target) {
    this._quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this._quad, LENS);
  }

  /**
   * Draw the scene as the camera would have recorded it.
   * @param {object} look  see PLAIN_LOOK
   * @param {number} time  seconds, to keep the grain moving
   */
  render(scene, camera, look, time) {
    const { renderer, quality } = this;
    renderer.getDrawingBufferSize(this._size);
    const width = Math.max(2, Math.round(this._size.x * quality.scale)), height = Math.max(2, Math.round(this._size.y * quality.scale));
    if (!this._targets || width !== this._width || height !== this._height) this._build(width, height);
    const targets = this._targets, kept = renderer.autoClear;

    // 1. The scene itself, in real light levels.
    renderer.autoClear = true;
    renderer.setRenderTarget(targets.scene);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    const depth = targets.scene.depthTexture;

    // 2. Half size: where the glow and the out-of-focus picture both start from.
    const shrink = this._shrink.uniforms;
    const shrinkInto = (source, target, threshold) => {
      shrink.tSource.value = source.texture;
      shrink.texel.value.set(1 / source.width, 1 / source.height);
      shrink.threshold.value = threshold;
      shrink.knee.value = look.knee;
      this._run(this._shrink, target);
    };
    const glows = look.bloom > 0, softens = quality.soft && look.blur > 0, shades = quality.shade && look.shade > 0;
    if (glows || softens) shrinkInto(targets.scene, targets.half, 0);

    if (softens) {
      this._soften.uniforms.tSource.value = targets.half.texture;
      this._soften.uniforms.texel.value.set(1 / targets.half.width, 1 / targets.half.height);
      this._soften.uniforms.radius.value = 9 * height / 1700;
      this._run(this._soften, targets.soft);
    }

    // 3. Glow: smaller and smaller pictures of the bright parts, then added back together on the way up.
    if (glows) {
      const levels = targets.bloom;
      shrinkInto(targets.half, levels[0], look.threshold);
      for (let i = 1; i < levels.length; i++) shrinkInto(levels[i - 1], levels[i], 0);
      const grow = this._grow.uniforms;
      for (let i = levels.length - 1; i > 0; i--) {
        grow.tSource.value = levels[i].texture;
        grow.texel.value.set(1 / levels[i].width, 1 / levels[i].height);
        grow.weight.value = 1;
        this._run(this._grow, levels[i - 1]);
      }
    }

    // 4. Shade in the corners.
    if (shades) {
      const shade = this._shade.uniforms;
      shade.tDepth.value = depth;
      shade.unproject.value.copy(camera.projectionMatrixInverse);
      shade.project.value.copy(camera.projectionMatrix);
      shade.texel.value.set(1 / targets.shade.width, 1 / targets.shade.height);
      shade.radius.value = look.shadeRadius;
      shade.strength.value = 1;
      this._run(this._shade, targets.shade);
      const smooth = this._smooth.uniforms;
      smooth.tSource.value = targets.shade.texture;
      smooth.step_.value.set(1 / targets.shade.width, 0);
      this._run(this._smooth, targets.shadeSmooth);
      smooth.tSource.value = targets.shadeSmooth.texture;
      smooth.step_.value.set(0, 1 / targets.shade.height);
      this._run(this._smooth, targets.shade);
    }

    // 5. The aura around the subject.
    const glowsRound = quality.aura && look.aura > 0 && look.subject;
    const auraTotal = glowsRound ? this._spreadAura(look.subject, camera, look, depth) : 1;

    // 6. Develop it onto the screen.
    const develop = this._develop.uniforms;
    develop.tScene.value = targets.scene.texture;
    develop.tDepth.value = depth;
    develop.tBloom.value = targets.bloom[0].texture;
    develop.tSoft.value = targets.soft.texture;
    develop.tShade.value = targets.shade.texture;
    develop.unproject.value.copy(camera.projectionMatrixInverse);
    develop.shadeSize.value.set(targets.shade.width, targets.shade.height);
    develop.bloomTexel.value.set(1 / targets.bloom[0].width, 1 / targets.bloom[0].height);
    develop.bloom.value = glows ? look.bloom : 0;
    develop.shade.value = shades ? look.shade : 0;
    develop.focus.value = Math.max(look.focus, 0.001);
    develop.blur.value = softens ? look.blur : 0;
    develop.exposure.value = look.exposure;
    develop.film.value = look.film;
    develop.grain.value = look.grain;
    develop.vignette.value = look.vignette;
    develop.aspect.value = width / height;
    develop.time.value = time;
    develop.tAura.value = targets.aura[0].texture;
    develop.tOutline.value = targets.outline.texture;
    develop.aura.value = glowsRound ? look.aura : 0;
    develop.auraGain.value = 1 / auraTotal;
    develop.auraNear.value = look.auraNear;
    develop.auraTint.value.fromArray(look.auraTint);
    this._run(this._develop, null);
    renderer.autoClear = kept;
  }

  dispose() {
    this._drop();
    for (const material of [this._shrink, this._grow, this._soften, this._shade, this._smooth, this._develop, ...this._outlines.values()]) material.dispose();
    this._outlines.clear();
  }
}
