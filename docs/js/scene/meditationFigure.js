// The meditator: a person in plain white clothes, sitting cross-legged with their hands on their knees.
// The mesh is built offline from MakeHuman's CC0 assets (see tools/figure) and kept in models/ as one
// binary file with a JSON header and a few textures. Lit by ordinary three.js lights.
//
// What makes it read as a person rather than a model is mostly here, in how it is shaded:
//   - every vertex carries four numbers measured when the figure was built (`tone`): how open it is
//     to the sky, how much it shines, how thin the flesh is, and how far under the hair it lies;
//   - skin scatters light: red travels furthest, so shade is soft and a little red at its edge;
//   - skin and cloth have a fine grain (pores, weave) from small repeating normal maps.
import * as THREE from 'three';

const BASE = new URL('../../models/', import.meta.url).href;
const NAME = 'meditator';

const TYPES = { uint16: Uint16Array, uint32: Uint32Array };

function loadTexture(file, { colour = true, repeat = 0 } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(BASE + file, texture => {
      texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = 8;
      if (repeat) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat, repeat);
      }
      resolve(texture);
    }, undefined, () => reject(new Error(`Could not load ${file}`)));
  });
}

/** One mesh of the file as a BufferGeometry, with its morph targets. */
function geometryOf(mesh, buffer) {
  const geometry = new THREE.BufferGeometry();
  const count = mesh.vertices;

  const packed = new Uint16Array(buffer, mesh.position.offset, count * 3);
  const { min, max } = mesh.position;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    const k = i % 3;
    positions[i] = min[k] + (max[k] - min[k]) * packed[i] / 65535;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(buffer, mesh.normal.offset, count * 3), 3, true));
  if (mesh.uv) {
    const source = new Uint16Array(buffer, mesh.uv.offset, count * 2);
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count * 2; i++) {
      const k = i % 2;
      uvs[i] = mesh.uv.min[k] + (mesh.uv.max[k] - mesh.uv.min[k]) * source[i] / 65535;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  if (mesh.tone) geometry.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(buffer, mesh.tone.offset, count * 4), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(new TYPES[mesh.index.type](buffer, mesh.index.offset, mesh.triangles * 3), 1));

  // Morph targets are stored only for the vertices that move.
  if (mesh.morphs.length) {
    geometry.morphAttributes.position = [];
    geometry.morphAttributes.normal = [];
    geometry.morphTargetsRelative = true;
    for (const morph of mesh.morphs) {
      const which = new TYPES[mesh.index.type](buffer, morph.index.offset, morph.count);
      const moves = new Int16Array(buffer, morph.position.offset, morph.count * 3);
      const turns = morph.normal ? new Int8Array(buffer, morph.normal.offset, morph.count * 3) : null;
      const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
      for (let i = 0; i < morph.count; i++) {
        for (let k = 0; k < 3; k++) {
          position[which[i] * 3 + k] = moves[i * 3 + k] * morph.scale;
          if (turns) normal[which[i] * 3 + k] = turns[i * 3 + k] / 64;
        }
      }
      const attribute = new THREE.BufferAttribute(position, 3);
      attribute.name = morph.name;
      geometry.morphAttributes.position.push(attribute);
      geometry.morphAttributes.normal.push(new THREE.BufferAttribute(normal, 3));
    }
  }
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= 1.05;          // room for the morphs
  // Kept between visits to the meditation: the stage must not dispose of it.
  geometry.userData.shared = true;
  return geometry;
}

let assets = null;

/** The file and its textures, loaded once. */
function loadAssets() {
  if (!assets) {
    assets = (async () => {
      const response = await fetch(`${BASE}${NAME}.json`);
      if (!response.ok) throw new Error(`Could not load ${NAME}.json`);
      const header = await response.json();
      const data = await fetch(BASE + header.buffer);
      if (!data.ok) throw new Error(`Could not load ${header.buffer}`);
      const buffer = await data.arrayBuffer();
      const files = header.materials;
      const [skin, skinDetail, cloth, clothNormal, clothWeave, hair, eyebrows, eyelashes, eyes] = await Promise.all([
        loadTexture(files.skin.map), loadTexture(files.skin.detailMap, { colour: false, repeat: 44 }),
        loadTexture(files.cloth.map), loadTexture(files.cloth.normalMap, { colour: false }), loadTexture(files.cloth.detailMap, { colour: false, repeat: 1 }),
        loadTexture(files.hair.map), loadTexture(files.eyebrows.map), loadTexture(files.eyelashes.map), loadTexture(files.eyes.map),
      ]);
      const geometries = Object.fromEntries(header.meshes.map(mesh => [mesh.name, geometryOf(mesh, buffer)]));
      return { header, geometries, textures: { skin, skinDetail, cloth, clothNormal, clothWeave, hair, eyebrows, eyelashes, eyes } };
    })();
    assets.catch(() => { assets = null; });
  }
  return assets;
}

// ---------------------------------------------------------------- Shading

/** Replaces `find` in a shader, and says so if three.js no longer has that line. */
function swap(source, find, put, what) {
  if (!source.includes(find)) {
    console.warn(`The meditator's shading could not be applied (${what}); it is drawn plainly.`);
    return source;
  }
  return source.replace(find, put);
}

const TONE_VERTEX = shader => {
  shader.vertexShader = swap(shader.vertexShader, '#include <common>', '#include <common>\nattribute vec4 tone;\nvarying vec4 vTone;', 'tone');
  shader.vertexShader = swap(shader.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone;', 'tone');
};

// With multisampling a value is sometimes worked out for a point just outside its triangle, where the
// tone can fall below nothing or rise above one: it is always read through TONE, which keeps it in range.
const TONE_FRAGMENT = 'varying vec4 vTone;\n#define TONE clamp( vTone, 0.0, 1.0 )';

/** Shade measured when the figure was built: creases and folds are darker, however the lamps stand. */
const occlusion = (tint, direct, lining = false) => /* glsl */`
  #include <aomap_fragment>
  {
    float open = TONE.r;${lining ? `
    // The inside of a garment is in its own shade, which a shadow map is too coarse to find.
    if ( ! gl_FrontFacing ) { reflectedLight.directDiffuse *= 0.1; reflectedLight.directSpecular *= 0.0; open *= 0.4; }` : ''}
    vec3 shade = pow( vec3( open ), ${tint} );
    reflectedLight.indirectDiffuse *= shade;
    reflectedLight.indirectSpecular *= open * open;
    reflectedLight.directDiffuse *= mix( vec3( 1.0 ), shade, ${direct} );
    reflectedLight.directSpecular *= mix( 1.0, open, 0.75 );
    #ifdef USE_SHEEN
      sheenSpecularIndirect *= open;
      sheenSpecularDirect *= mix( 1.0, open, 0.75 );
    #endif
  }`;

/**
 * Skin. Light goes a little way into skin before it comes back out, red furthest: so shade is soft,
 * its edge is warm, pores show in the gloss but hardly in the colour, and thin parts let light round.
 */
function skinShading(material, { scatter = 1 } = {}) {
  material.onBeforeCompile = shader => {
    TONE_VERTEX(shader);
    let lights = THREE.ShaderChunk.lights_physical_pars_fragment;
    lights = swap(lights, 'vec3 irradiance = dotNL * directLight.color;', /* glsl */`vec3 irradiance = dotNL * directLight.color;
      float bumped = dot( geometryNormal, directLight.direction );
      float smoothed = dot( skinSmooth, directLight.direction );
      vec3 facing = mix( vec3( bumped ), vec3( smoothed ), vec3( 0.85, 0.5, 0.3 ) );
      vec3 wrap = vec3( 0.27, 0.11, 0.05 ) * ( ${scatter.toFixed(2)} + 2.5 * TONE.b );
      vec3 skinIrradiance = directLight.color * saturate( ( facing + wrap ) / ( 1.0 + wrap ) ) / ( 1.0 + 0.5 * wrap );`, 'skin light');
    lights = swap(lights, 'irradiance *= sheenEnergyComp;', 'irradiance *= sheenEnergyComp;\n skinIrradiance *= sheenEnergyComp;', 'skin sheen');
    lights = swap(lights, 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      'reflectedLight.directDiffuse += skinIrradiance * diffuseBRDF * ( 1.0 - F );', 'skin diffuse');
    let fragment = shader.fragmentShader;
    fragment = swap(fragment, '#include <common>', '#include <common>\n' + TONE_FRAGMENT + '\nvec3 skinSmooth;', 'skin');
    fragment = swap(fragment, '#include <lights_physical_pars_fragment>', lights, 'skin lights');
    // Under the hair the skin is in the hair's shade, which also softens the hairline.
    fragment = swap(fragment, '#include <map_fragment>', /* glsl */`#include <map_fragment>
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.2, 0.17, 0.15 ), smoothstep( 0.0, 0.85, TONE.a ) );`, 'scalp');
    fragment = swap(fragment, '#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      roughnessFactor *= mix( 1.0, 0.6, TONE.g );`, 'skin shine');
    fragment = swap(fragment, '#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      skinSmooth = nonPerturbedNormal;`, 'skin normal');
    fragment = swap(fragment, '#include <aomap_fragment>', occlusion('vec3( 0.8, 1.2, 1.4 )', '0.5'), 'skin shade');
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `meditator-skin-${scatter}`;
  return material;
}

/** Cloth: the folds' shade, and the weave of the threads laid over the folds. */
function clothShading(material, { weave = null, threads = 0, depth = 0.35 } = {}) {
  const uniforms = { weaveMap: { value: weave }, weaveRepeat: { value: threads }, weaveDepth: { value: depth } };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    TONE_VERTEX(shader);
    let fragment = shader.fragmentShader;
    fragment = swap(fragment, '#include <common>', '#include <common>\n' + TONE_FRAGMENT + '\nuniform sampler2D weaveMap;\nuniform float weaveRepeat;\nuniform float weaveDepth;', 'cloth');
    if (weave) {
      fragment = swap(fragment, '#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 thread = texture2D( weaveMap, vNormalMapUv * weaveRepeat ).xyz * 2.0 - 1.0;
          normal = normalize( normal + tbn * vec3( thread.xy * weaveDepth, 0.0 ) );
        #endif`, 'weave');
    }
    fragment = swap(fragment, '#include <aomap_fragment>', occlusion('vec3( 1.0, 1.03, 1.08 )', '0.4', true), 'cloth shade');
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `meditator-cloth-${weave ? 1 : 0}`;
  return material;
}

/**
 * A highlight no brighter than `limit`. On the thin edge of a card of hair the stretched gleam can
 * come out thousands of times too bright in a single pixel, or not a number at all, and the film's
 * glow would turn each one into a spark.
 */
const tamed = limit => /* glsl */`
  {
    vec3 gleam = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    if ( any( isnan( gleam ) ) || any( isinf( gleam ) ) ) gleam = vec3( 0.0 );
    reflectedLight.directSpecular = clamp( gleam, 0.0, ${limit} );
    reflectedLight.indirectSpecular = vec3( 0.0 );
    vec3 matt = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    if ( any( isnan( matt ) ) || any( isinf( matt ) ) ) { reflectedLight.directDiffuse = vec3( 0.0 ); reflectedLight.indirectDiffuse = vec3( 0.0 ); }
  }`;

/** Hair and eyes only take the measured shade. `limit` caps how bright a highlight may be. */
function plainShading(material, direct = '0.6', limit = null) {
  material.onBeforeCompile = shader => {
    TONE_VERTEX(shader);
    let fragment = swap(shader.fragmentShader, '#include <common>', '#include <common>\n' + TONE_FRAGMENT, 'shade');
    shader.fragmentShader = swap(fragment, '#include <aomap_fragment>', occlusion('vec3( 1.0 )', direct) + (limit ? tamed(limit) : ''), 'shade');
  };
  material.customProgramCacheKey = () => `meditator-plain-${direct}-${limit}`;
  return material;
}

function materials(textures, fine) {
  // Light runs along a hair, not across it: the gleam is stretched across the strands.
  const hair = options => plainShading(new THREE.MeshPhysicalMaterial({
    map: textures.hair, roughness: 0.7, metalness: 0, specularIntensity: 0.3, envMapIntensity: 0.5, side: THREE.DoubleSide,
    ...(fine ? { anisotropy: 0.7, anisotropyRotation: Math.PI / 2 } : {}), ...options,
  }), '0.75', '0.35');
  return {
    skin: skinShading(new THREE.MeshPhysicalMaterial({
      map: textures.skin, roughness: 0.56, metalness: 0, ior: 1.42, specularIntensity: 0.9,
      ...(fine ? { normalMap: textures.skinDetail, normalScale: new THREE.Vector2(0.55, 0.55), sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(1, 0.86, 0.78) } : {}),
    })),
    cloth: clothShading(new THREE.MeshPhysicalMaterial({
      map: textures.cloth, normalMap: textures.clothNormal, normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.9, metalness: 0, side: THREE.DoubleSide,
      ...(fine ? { sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color(1, 1, 1) } : {}),
    }), fine ? { weave: textures.clothWeave, threads: 150 } : {}),
    // Hair is flat cards with strands painted on them. It is drawn twice: first the solid part,
    // which hides what is behind it, then the wispy ends, blended softly over the skin.
    hair: hair({ alphaTest: 0.55 }),
    hairEnds: hair({ alphaTest: 0.02, transparent: true, depthWrite: false }),
    eyebrows: new THREE.MeshStandardMaterial({
      map: textures.eyebrows, roughness: 0.7, metalness: 0, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
    eyelashes: new THREE.MeshStandardMaterial({
      map: textures.eyelashes, roughness: 0.7, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
    eyes: plainShading(new THREE.MeshStandardMaterial({ map: textures.eyes, roughness: 0.3, metalness: 0 }), '0.85'),
    // The wet surface of the eye: nothing of its own to see, only what it reflects.
    cornea: new THREE.MeshPhysicalMaterial({
      color: 0x000000, roughness: 0.04, metalness: 0, ior: 1.38, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

/**
 * Loads the meditator. Resolves to:
 *   root      a THREE.Group in metres: the seat is y = 0, the figure faces +Z, and the origin is on
 *             the seat straight below the middle of the head;
 *   setEyes   0 = closed … 1 = open;
 *   setBreath -1 = breathed out … 1 = breathed in;
 *   forehead  [x, y, z] of the point between the eyebrows, on the skin;
 *   top       the height of the crown of the head;
 *   hips      [x, y, z] of the middle of the hips;
 *   size      { min: [x, y, z], max: [x, y, z] } of the whole figure;
 *   nose      [x, y, z] of the tip of the nose;
 *   sink      how far, at most, the legs press down into the seat (they reach y = -sink);
 *   meshes    the figure's meshes by name: body, clothes, hair, hair-ends, eyebrows, eyelashes, eyes,
 *             cornea. Those in `overlays` (hair-ends, eyebrows, eyelashes, cornea) are see-through
 *             and write no depth: leave them out of any depth or normal pass.
 *
 * `detail: 'low'` leaves out the grain of skin and cloth, their soft sheen and the stretched gleam
 * of the hair, for a slow device: the same meshes, with less to work out for each pixel.
 */
export async function loadFigure({ detail = 'high' } = {}) {
  const { header, geometries, textures } = await loadAssets();
  const root = new THREE.Group();
  root.name = 'meditator';
  const made = materials(textures, detail !== 'low');
  const named = {}, overlays = [];
  const meshes = header.meshes.map(info => {
    const mesh = new THREE.Mesh(geometries[info.name], made[info.material]);
    mesh.name = info.name;
    const fine = info.material === 'eyebrows' || info.material === 'eyelashes' || info.material === 'cornea';
    mesh.castShadow = !fine;
    mesh.receiveShadow = !fine;
    // Fine hairs are drawn after the skin they lie on.
    if (fine) mesh.renderOrder = 1;
    if (fine) overlays.push(mesh);
    named[mesh.name] = mesh;
    root.add(mesh);
    if (info.material === 'hair') {
      const ends = new THREE.Mesh(mesh.geometry, made.hairEnds);
      ends.name = 'hair-ends';
      ends.renderOrder = 2;
      mesh.add(ends);
      named[ends.name] = ends;
      overlays.push(ends);
    }
    return mesh;
  });

  const set = (name, value) => {
    for (const mesh of meshes) {
      const index = mesh.morphTargetDictionary?.[name];
      if (index !== undefined) mesh.morphTargetInfluences[index] = value;
    }
  };
  return {
    root,
    setEyes: open => set('open', Math.min(Math.max(open, 0), 1)),
    setBreath: x => set('breath', Math.min(Math.max(x, -1), 1)),
    forehead: header.forehead.slice(),
    top: header.top,
    hips: header.hips.slice(),
    size: { min: header.size.min.slice(), max: header.size.max.slice() },
    nose: header.nose.slice(),
    sink: header.sink,
    meshes: named,
    overlays,
  };
}
