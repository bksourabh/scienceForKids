// The meditator: a person in plain white clothes, sitting cross-legged with their hands on their knees.
// The mesh is built offline from MakeHuman's CC0 assets (see tools/figure) and kept in models/ as one
// binary file with a JSON header and a few textures. Lit by ordinary three.js lights.
import * as THREE from 'three';

const BASE = new URL('../../models/', import.meta.url).href;
const NAME = 'meditator';

const TYPES = { uint16: Uint16Array, uint32: Uint32Array };

function loadTexture(file, { colour = true } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(BASE + file, texture => {
      texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = 8;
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
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, mesh.normal.offset, count * 3), 3, true));
  if (mesh.uv) {
    const source = new Uint16Array(buffer, mesh.uv.offset, count * 2);
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count * 2; i++) {
      const k = i % 2;
      uvs[i] = mesh.uv.min[k] + (mesh.uv.max[k] - mesh.uv.min[k]) * source[i] / 65535;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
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
      const [skin, cloth, clothNormal, hair, eyebrows, eyelashes, eyes] = await Promise.all([
        loadTexture(files.skin.map), loadTexture(files.cloth.map), loadTexture(files.cloth.normalMap, { colour: false }),
        loadTexture(files.hair.map), loadTexture(files.eyebrows.map), loadTexture(files.eyelashes.map), loadTexture(files.eyes.map),
      ]);
      const geometries = Object.fromEntries(header.meshes.map(mesh => [mesh.name, geometryOf(mesh, buffer)]));
      return { header, geometries, textures: { skin, cloth, clothNormal, hair, eyebrows, eyelashes, eyes } };
    })();
    assets.catch(() => { assets = null; });
  }
  return assets;
}

function materials(textures) {
  return {
    skin: new THREE.MeshStandardMaterial({ map: textures.skin, roughness: 0.58, metalness: 0 }),
    cloth: new THREE.MeshStandardMaterial({
      map: textures.cloth, normalMap: textures.clothNormal, normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
    }),
    // Hair is flat cards with strands painted on them. It is drawn twice: first the solid part,
    // which hides what is behind it, then the wispy ends, blended softly over the skin.
    hair: new THREE.MeshStandardMaterial({
      map: textures.hair, roughness: 0.72, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.55,
    }),
    hairEnds: new THREE.MeshStandardMaterial({
      map: textures.hair, roughness: 0.72, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.02,
      transparent: true, depthWrite: false,
    }),
    eyebrows: new THREE.MeshStandardMaterial({
      map: textures.eyebrows, roughness: 0.7, metalness: 0, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
    eyelashes: new THREE.MeshStandardMaterial({
      map: textures.eyelashes, roughness: 0.7, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
    eyes: new THREE.MeshStandardMaterial({ map: textures.eyes, roughness: 0.18, metalness: 0 }),
  };
}

/**
 * Loads the meditator. Resolves to:
 *   root      a THREE.Group in metres: the floor is y = 0, the figure faces +Z, and the origin is on
 *             the floor straight below the middle of the head;
 *   setEyes   0 = closed … 1 = open;
 *   setBreath -1 = breathed out … 1 = breathed in;
 *   forehead  [x, y, z] of the point between the eyebrows, on the skin;
 *   top       the height of the crown of the head;
 *   hips      [x, y, z] of the middle of the hips (the seat is under it; the legs reach forwards);
 *   size      { min: [x, y, z], max: [x, y, z] } of the whole figure.
 */
export async function loadFigure() {
  const { header, geometries, textures } = await loadAssets();
  const root = new THREE.Group();
  root.name = 'meditator';
  const made = materials(textures);
  const meshes = header.meshes.map(info => {
    const mesh = new THREE.Mesh(geometries[info.name], made[info.material]);
    mesh.name = info.name;
    const fine = info.material === 'eyebrows' || info.material === 'eyelashes';
    mesh.castShadow = !fine;
    mesh.receiveShadow = !fine;
    // Fine hairs are drawn after the skin they lie on.
    if (fine) mesh.renderOrder = 1;
    root.add(mesh);
    if (info.material === 'hair') {
      const ends = new THREE.Mesh(mesh.geometry, made.hairEnds);
      ends.name = 'hair-ends';
      ends.renderOrder = 2;
      mesh.add(ends);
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
  };
}
