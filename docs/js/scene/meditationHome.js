// The meditator's house at night, for the guided meditation (web only).
//
// Unlike the rest of the site, which paints every surface itself, this set is built to be lit:
// plaster, wood, cloth and roof tiles, a lamp and the Moon that cast shadows, and a little of the
// night sky's light from all sides. The stage switches the renderer over to this kind of lighting
// while the meditation is open (see `MeditationStage.attach`).
//
// Every surface is first painted here, so the house can be shown at once; photographed surfaces
// from docs/home (see tools/house) take their place as they arrive (see `dress` in `buildHome`).
//
// One unit is about 1.25 metres: the figure was drawn at that size before the house was rebuilt.
import * as THREE from 'three';
import * as assets from './assets.js';
import { SeededGenerator } from './util.js';

/** The height of the garden; the floors of the house are at 0. */
export const GROUND = -0.24;
/** The top of the cushion the meditator sits on. */
export const CUSHION_TOP = 0.06;
/** The bulb of the lamp. */
export const LAMP = [-0.98, 0.64, 0.92];
/** Where moonlight comes from: up and behind the house, a little to the right. */
const MOONLIGHT = [0.4, 0.62, -0.68];
/** Where the Moon is seen: low over the roof from the garden, and through the window from the room. */
const MOON_SEEN = [0.085, 0.165, -0.98];

const srgb = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

// ---------------------------------------------------------------- Painted textures

function painted(width, height, draw, colour = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Many small marks scattered over a canvas. */
function speckle(g, w, h, random, count, size, shade) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = shade(random());
    g.fillRect(random() * w, random() * h, size * (0.5 + random()), size * (0.5 + random()));
  }
}

/** Floorboards running up the picture: a colour picture and one of its height. */
function boards(random, { planks = 8, hue = 27, saturation = 46, light = 31, size = 1024 } = {}) {
  const wide = size / planks;
  const plan = [];
  for (let i = 0; i < planks; i++) {
    const grain = [];
    for (let k = 0; k < 52; k++) {
      grain.push({ x: random() * wide, wobble: 1 + 5 * random(), phase: random() * 6.28, turns: 1 + Math.floor(random() * 3),
        dark: random() < 0.62, strength: random(), width: 0.6 + 1.8 * random() });
    }
    plan.push({ hue: hue + (random() - 0.5) * 7, light: light + (random() - 0.5) * 9, grain, joints: [random() * size, random() * size] });
  }
  const draw = height => (g, w, h) => {
    g.fillStyle = height ? '#8a8a8a' : '#000';
    g.fillRect(0, 0, w, h);
    plan.forEach((plank, i) => {
      const x = i * wide;
      g.save();
      g.beginPath();
      g.rect(x, 0, wide, h);
      g.clip();
      if (!height) {
        g.fillStyle = `hsl(${plank.hue} ${saturation}% ${plank.light}%)`;
        g.fillRect(x, 0, wide, h);
      }
      for (const line of plank.grain) {
        g.strokeStyle = height
          ? `rgba(${line.dark ? '40,40,40' : '200,200,200'},${0.05 + 0.1 * line.strength})`
          : line.dark ? `rgba(46,24,10,${0.05 + 0.13 * line.strength})` : `rgba(255,214,160,${0.03 + 0.06 * line.strength})`;
        g.lineWidth = line.width;
        g.beginPath();
        for (let y = 0; y <= h; y += 24) {
          const px = x + line.x + line.wobble * Math.sin(line.phase + line.turns * 6.2832 * y / h);
          if (y) g.lineTo(px, y); else g.moveTo(px, y);
        }
        g.stroke();
      }
      g.fillStyle = height ? '#2c2c2c' : 'rgba(18,9,4,0.85)';
      for (const y of plank.joints.slice(0, 1 + (i % 2))) g.fillRect(x, y, wide, 3);
      g.fillRect(x, 0, 2.5, h);
      g.restore();
    });
  };
  return { map: painted(size, size, draw(false)), bumpMap: painted(size, size, draw(true), false) };
}

/** Painted plaster: a little uneven, with a fine grain. */
function plaster(random, tone) {
  const map = painted(512, 512, (g, w, h) => {
    g.fillStyle = `rgb(${tone.join(',')})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const x = random() * w, y = random() * h, r = 60 + 120 * random();
      const shade = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = random() < 0.5;
      shade.addColorStop(0, dark ? 'rgba(60,40,20,0.05)' : 'rgba(255,255,255,0.05)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = shade;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    speckle(g, w, h, random, 7000, 2, u => u < 0.5 ? 'rgba(70,50,30,0.035)' : 'rgba(255,255,255,0.04)');
  });
  const bumpMap = painted(512, 512, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, random, 9000, 3, u => `rgba(${u < 0.5 ? '20,20,20' : '235,235,235'},0.1)`);
  }, false);
  return { map, bumpMap };
}

/** Clay roof tiles in rows, each row half a tile along from the last. */
function rooftiles(random) {
  const size = 512, rows = 6, columns = 6, tall = size / rows, wide = size / columns;
  const tiles = [];
  for (let r = 0; r < rows; r++) for (let c = -1; c < columns; c++) tiles.push({ r, c, hue: 12 + 12 * random(), light: 27 + 13 * random(), saturation: 42 + 18 * random() });
  const draw = height => (g, w, h) => {
    for (const tile of tiles) {
      const x = (tile.c + (tile.r % 2) * 0.5) * wide, y = tile.r * tall;
      // Rounded across its width: bright along the middle, dark in the gutters between.
      const across = g.createLinearGradient(x, 0, x + wide, 0);
      const stops = height
        ? ['#3a3a3a', '#b8b8b8', '#f0f0f0', '#b8b8b8', '#3a3a3a']
        : [0.5, 0.92, 1.08, 0.92, 0.5].map(k => `hsl(${tile.hue} ${tile.saturation}% ${Math.min(tile.light * k, 70)}%)`);
      stops.forEach((stop, index) => across.addColorStop(index / 4, stop));
      g.fillStyle = across;
      g.fillRect(x, y, wide + 1, tall + 1);
      // The lower edge of each tile sits on the row below and shades it.
      const down = g.createLinearGradient(0, y, 0, y + tall);
      down.addColorStop(0, height ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.5)');
      down.addColorStop(0.16, 'rgba(0,0,0,0)');
      down.addColorStop(0.9, 'rgba(0,0,0,0)');
      down.addColorStop(1, height ? 'rgba(255,255,255,0.3)' : 'rgba(255,220,190,0.14)');
      g.fillStyle = down;
      g.fillRect(x, y, wide + 1, tall + 1);
    }
    if (!height) speckle(g, w, h, random, 2500, 3, u => u < 0.6 ? 'rgba(20,10,5,0.08)' : 'rgba(255,230,200,0.05)');
  };
  return { map: painted(size, size, draw(false)), bumpMap: painted(size, size, draw(true), false) };
}

/** Grass, or bare earth and stone, as a field of short strokes. */
function turf(random, { base, strokes, count = 5200, length = 9 }) {
  return painted(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      const x = random() * w, y = random() * h, lean = (random() - 0.5) * 5;
      g.strokeStyle = strokes[Math.floor(random() * strokes.length * 0.999)];
      g.lineWidth = 0.8 + 1.4 * random();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + lean, y - length * (0.4 + random()));
      g.stroke();
    }
  });
}

/** A round woven rug: a medallion of petals inside borders of red, gold and indigo. */
function rug(random) {
  return painted(1024, 1024, (g, w) => {
    const c = w / 2;
    const ring = (radius, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(c, c, radius * c, 0, 6.2832);
      g.fill();
    };
    const petals = (count, reach, long, broad, fill, turn = 0) => {
      g.fillStyle = fill;
      for (let i = 0; i < count; i++) {
        g.save();
        g.translate(c, c);
        g.rotate(turn + i * 6.2832 / count);
        g.beginPath();
        g.ellipse(0, -reach * c, broad * c, long * c, 0, 0, 6.2832);
        g.fill();
        g.restore();
      }
    };
    g.clearRect(0, 0, w, w);
    ring(1, '#5d1420');
    ring(0.955, '#c8a15a');
    ring(0.93, '#7a1b26');
    petals(48, 0.865, 0.045, 0.026, '#d9b46c');
    ring(0.8, '#c8a15a');
    ring(0.78, '#1f2a55');
    petals(24, 0.66, 0.1, 0.05, '#c9a560');
    petals(24, 0.66, 0.07, 0.03, '#7a1b26');
    ring(0.52, '#c8a15a');
    ring(0.5, '#6e1722');
    petals(16, 0.34, 0.14, 0.062, '#d9b46c', 0.196);
    petals(16, 0.33, 0.1, 0.04, '#1f2a55', 0.196);
    ring(0.16, '#c8a15a');
    ring(0.13, '#5d1420');
    // The weave: fine light and dark threads over everything.
    g.globalCompositeOperation = 'source-atop';
    for (let y = 0; y < w; y += 3) {
      g.fillStyle = y % 6 ? 'rgba(0,0,0,0.09)' : 'rgba(255,240,210,0.05)';
      g.fillRect(0, y, w, 1.5);
    }
    speckle(g, w, w, random, 16000, 2.5, u => u < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,235,200,0.06)');
    g.globalCompositeOperation = 'source-over';
  });
}

/** The weave of cloth, as a picture of its height. */
function weave() {
  return painted(64, 64, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      g.fillStyle = (x + y) % 8 ? '#9c9c9c' : '#646464';
      g.fillRect(x, y, 3, 3);
    }
  }, false);
}

/** A lit window seen from the street: warm panes behind a dark frame. */
function litWindow(random) {
  return painted(64, 96, (g, w, h) => {
    const glow = g.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#ffd08a');
    glow.addColorStop(1, '#f09a3c');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    g.fillStyle = `rgba(120,50,20,${0.2 + 0.3 * random()})`;
    g.fillRect(0, h * (0.45 + 0.3 * random()), w, h);
    g.fillStyle = '#1c130d';
    g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillRect(0, h / 2 - 2, w, 4);
    g.lineWidth = 7;
    g.strokeStyle = '#1c130d';
    g.strokeRect(0, 0, w, h);
  });
}

/** A soft, uneven puff of cloud, white on clear. */
function puff(random) {
  return painted(256, 256, (g, w) => {
    for (let i = 0; i < 46; i++) {
      const reach = 70 * Math.sqrt(random()), angle = random() * 6.2832;
      const x = w / 2 + Math.cos(angle) * reach * 1.25, y = w / 2 + Math.sin(angle) * reach * 0.8, r = 22 + 34 * random();
      const shade = g.createRadialGradient(x, y, 0, x, y, r);
      shade.addColorStop(0, 'rgba(255,255,255,0.17)');
      shade.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = shade;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
}

// ---------------------------------------------------------------- Shapes

const solid = options => new THREE.MeshStandardMaterial(options);

function lit(mesh, casts = true) {
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  return mesh;
}

/** A block whose texture is the same size on every side: `tile` units of surface to one repeat. */
function slab(w, h, d, material, tile = 1, casts = true) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const { position, normal, uv } = geometry.attributes;
  // Start each block's pattern somewhere different, so neighbours do not line up.
  const shift = (w * 3.7 + h * 1.3 + d * 2.9) % 1;
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, z / tile + shift, y / tile);
    else if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, x / tile + shift, z / tile);
    else uv.setXY(i, x / tile + shift, y / tile);
  }
  return lit(new THREE.Mesh(geometry, material), casts);
}

/** A flat sheet lying on the floor, `w` across and `d` deep. Boards run front to back, or from side to side. */
function sheet(w, d, material, tile, sideways) {
  const geometry = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i) / tile, z = position.getZ(i) / tile;
    if (sideways) uv.setXY(i, z, x); else uv.setXY(i, x, z);
  }
  return lit(new THREE.Mesh(geometry, material), false);
}

const at = (object, x, y, z) => {
  object.position.set(x, y, z);
  return object;
};

/** Something turned on a lathe, from [radius, height] pairs going up. */
function turned(profile, material, segments = 40) {
  return lit(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material));
}

const lump = (x, y, z, seed) =>
  Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) * Math.sin(z * 3.3 + seed * 3)
  + 0.5 * Math.sin(x * 6.7 + seed * 4) * Math.sin(y * 7.3 + seed * 5) * Math.sin(z * 5.9 + seed * 6);

/** A lumpy ball: the crown of a tree or a bush. */
function crown(seed, rough = 0.22) {
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const k = 1 + rough * lump(x, y, z, seed);
    position.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.userData.shared = true;
  return geometry;
}

/** A leaf growing along +Y from the origin, curling over towards +Z. */
function leaf(length, broad, curl) {
  const rows = 9, positions = [], indices = [], uvs = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, half = broad * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - 0.25 * t) + 0.002;
    const angle = curl * t, y = length * Math.sin(angle) / Math.max(curl, 1e-3), z = length * (1 - Math.cos(angle)) / Math.max(curl, 1e-3);
    for (const [side, fold] of [[-1, 0.3], [0, 0], [1, 0.3]]) {
      positions.push(side * half, y + fold * half * 0.4, z + fold * half);
      uvs.push(side * 0.5 + 0.5, t);
    }
    if (i < rows) {
      const a = i * 3;
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A hanging curtain: a sheet with folds. */
function curtain(wide, tall, folds) {
  const geometry = new THREE.PlaneGeometry(wide, tall, folds * 6, 8);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    const drop = 0.5 - y / tall;
    position.setZ(i, 0.022 * Math.sin(x / wide * folds * 6.2832) * (0.6 + 0.6 * drop));
    position.setX(i, x * (1 - 0.1 * drop));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Two sides of a pitched roof and its ridge, seen from the end as an upside-down V. `run` is from ridge to eaves. */
function pitchedRoof(length, run, rise, tiles, timber, thick = 0.06) {
  const roof = new THREE.Group();
  const slope = Math.hypot(run, rise), angle = Math.atan2(rise, run);
  for (const side of [-1, 1]) {
    const half = slab(length, thick, slope, [timber, timber, tiles, timber, timber, timber], 1);
    half.position.set(0, -rise / 2, side * run / 2);
    half.rotation.x = side * angle;
    roof.add(half);
  }
  const ridge = lit(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, length + 0.04, 12), tiles));
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = 0.03;
  roof.add(ridge);
  return roof;
}

// ---------------------------------------------------------------- Photographed surfaces

const SCANS = new URL('../../home/', import.meta.url).href;

/** Phones and tablets are given the pictures at half size: they have less memory to spare. */
const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * The pictures of one photographed surface from docs/home (made by tools/house): what it looks like
 * ('colour'), its fine relief ('normal'), and how shaded, rough and metallic it is ('arm').
 */
function scanned(name, kinds) {
  const loader = new THREE.ImageLoader();
  return Promise.all(kinds.map(kind => new Promise((resolve, reject) => {
    loader.load(`${SCANS}${name}-${kind}.webp`, image => {
      let source = image;
      if (SMALL && image.width > 256) {
        source = document.createElement('canvas');
        source.width = image.width / 2;
        source.height = image.height / 2;
        source.getContext('2d').drawImage(image, 0, 0, source.width, source.height);
      }
      const texture = new THREE.Texture(source);
      texture.needsUpdate = true;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      if (kind === 'colour') texture.colorSpace = THREE.SRGBColorSpace;
      resolve(texture);
    }, undefined, reject);
  })));
}

// ---------------------------------------------------------------- The set

/**
 * Build the house, its garden and the town into `home`.
 * @param {object} stage  the stage, for its list of things that face the camera
 * @param {THREE.Group} home  the set: it is moved and resized as the film goes
 * @returns the lamps and the sky, for the stage to work: see the end of this function.
 */
export function buildHome(stage, home) {
  const generator = new SeededGenerator(31);
  const random = () => generator.next();
  const textures = [];
  const keep = pair => {
    textures.push(...Object.values(pair));
    return pair;
  };
  const one = texture => {
    textures.push(texture);
    return texture;
  };

  // ---- Materials
  const floorWood = solid({ ...keep(boards(random)), bumpScale: 1.2, roughness: 0.46, metalness: 0 });
  const deckWood = solid({ ...keep(boards(random, { planks: 10, hue: 24, saturation: 30, light: 24 })), bumpScale: 2, roughness: 0.8 });
  const darkWood = solid({ ...keep(boards(random, { planks: 4, hue: 22, saturation: 44, light: 19 })), bumpScale: 1, roughness: 0.55 });
  const wallPaint = solid({ ...keep(plaster(random, [226, 210, 184])), bumpScale: 0.6, roughness: 0.92 });
  const outsidePaint = solid({ ...keep(plaster(random, [214, 204, 186])), bumpScale: 1.2, roughness: 0.95 });
  const ceilingPaint = solid({ color: srgb(0.9, 0.87, 0.8), roughness: 0.95 });
  const tiles = solid({ ...keep(rooftiles(random)), bumpScale: 5, roughness: 0.82 });
  const stone = solid({ map: one(turf(random, { base: '#6d675f', strokes: ['#5a554e', '#7d776e', '#4d4944', '#8a8378'], count: 2600, length: 5 })), roughness: 0.95 });
  const grass = solid({ map: one(turf(random, { base: '#27401f', strokes: ['#2f5226', '#203818', '#3a6030', '#1b2f15', '#456b33'] })), roughness: 1 });
  const cloth = one(weave());
  cloth.repeat.set(40, 40);
  const brass = solid({ color: srgb(0.83, 0.62, 0.28), roughness: 0.32, metalness: 1 });
  const clay = solid({ color: srgb(0.6, 0.33, 0.22), roughness: 0.8 });
  const glaze = solid({ color: srgb(0.86, 0.84, 0.78), roughness: 0.25 });
  const foliage = solid({ color: srgb(0.1, 0.28, 0.12), roughness: 0.6, side: THREE.DoubleSide });
  const leaves = solid({ color: srgb(0.07, 0.17, 0.075), roughness: 1 });
  const bark = solid({ color: srgb(0.17, 0.12, 0.085), roughness: 1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: srgb(0.7, 0.8, 0.9), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false });

  // The painted textures above are what is seen first. As each photographed surface arrives it takes
  // the place of the painted one, on every material that wears it.
  const held = { gone: false, scans: new Map() };
  /**
   * Dress materials in a photographed surface. `repeat` is how many times its picture is laid across
   * one tile of a block (see `slab`), `tint` colours it, `relief` is the strength of its fine bumps
   * and `rough` scales how matt it is.
   */
  const dress = (materials, name, { kinds = ['colour', 'normal', 'arm'], repeat = 1, tint = null, relief = 1, rough = 1 } = {}) => {
    const key = `${name} ${kinds}`;
    if (!held.scans.has(key)) held.scans.set(key, scanned(name, kinds));
    held.scans.get(key).then(loaded => {
      if (held.gone) {
        loaded.forEach(picture => picture.dispose());
        return;
      }
      // Each wearer lays the same pictures at its own size.
      const pictures = loaded.map(picture => {
        const copy = picture.clone();
        copy.repeat.set(repeat, repeat);
        return copy;
      });
      for (const picture of [...loaded, ...pictures]) if (!textures.includes(picture)) textures.push(picture);
      for (const material of [materials].flat()) {
        kinds.forEach((kind, index) => {
          const picture = pictures[index];
          if (kind === 'colour') {
            material.map = picture;
            if (tint) material.color.copy(tint);
          } else if (kind === 'normal') {
            material.bumpMap = null;
            material.normalMap = picture;
            material.normalScale.set(relief, relief);
          } else {
            material.roughnessMap = picture;
            material.roughness = rough;
            material.aoMap = picture;
          }
        });
        material.needsUpdate = true;
      }
    }).catch(error => console.warn(`The house's ${name} surface could not be loaded`, error));
  };
  dress(floorWood, 'floor', { rough: 0.8 });
  dress(deckWood, 'deck');
  dress(darkWood, 'wood', { tint: srgb(0.72, 0.6, 0.5), rough: 0.9 });
  dress([wallPaint, ceilingPaint], 'wall', { tint: srgb(1, 0.95, 0.86), relief: 0.8 });
  dress(outsidePaint, 'outside', { tint: srgb(1, 0.97, 0.92) });
  dress(tiles, 'roof', { repeat: 0.62 });
  dress(stone, 'stone', { tint: srgb(0.75, 0.74, 0.72) });
  dress(grass, 'grass', { tint: srgb(0.62, 0.78, 0.5) });
  // Bushes and the crowns of trees are leafy all over.
  dress(leaves, 'grass', { repeat: 3, tint: srgb(0.34, 0.6, 0.3), relief: 2.2 });

  const add = (mesh, x, y, z) => {
    home.add(at(mesh, x, y, z));
    return mesh;
  };

  // ---- The ground, the plinth and the floors
  const land = lit(new THREE.Mesh(new THREE.CircleGeometry(75, 64), grass), false);
  land.geometry.attributes.uv.array.forEach((value, index, array) => { array[index] = value * 60; });
  land.rotation.x = -Math.PI / 2;
  add(land, 0, GROUND, 0);
  add(slab(3.56, -GROUND, 4.24, stone, 1.4), 0, GROUND / 2 - 0.002, 0.49);
  add(sheet(3.2, 2.9, floorWood, 1.6, false), 0, 0.001, 0);
  add(sheet(3.4, 1.12, deckWood, 1.5, true), 0, 0.001, 2.03);
  for (const [step, z] of [[1, 2.74], [2, 3.0]]) add(slab(1.4, 0.08, 0.27, stone, 1.4), 0, -0.08 * step - 0.04, z);

  // ---- Walls. The room is 3.2 wide, 2.9 deep and 2.15 high inside; its front is open to the veranda.
  const HIGH = 2.15, win = { left: 0.2, right: 1.0, sill: 0.8, head: 1.75 };
  const wall = (w, h, d, x, y, z) => {
    const block = slab(w, h, d, [outsidePaint, outsidePaint, wallPaint, wallPaint, wallPaint, outsidePaint], 1.5);
    return add(block, x, y, z);
  };
  // The back wall, around the window.
  wall(1.6 + win.left, HIGH, 0.1, (win.left - 1.6) / 2, HIGH / 2, -1.5);
  wall(1.6 - win.right, HIGH, 0.1, (win.right + 1.6) / 2, HIGH / 2, -1.5);
  wall(win.right - win.left, win.sill, 0.1, (win.left + win.right) / 2, win.sill / 2, -1.5);
  wall(win.right - win.left, HIGH - win.head, 0.1, (win.left + win.right) / 2, (HIGH + win.head) / 2, -1.5);
  // The side walls: their inner faces look in.
  for (const side of [-1, 1]) {
    const block = slab(0.1, HIGH, 3.0, side < 0 ? [wallPaint, outsidePaint, wallPaint, wallPaint, outsidePaint, outsidePaint] : [outsidePaint, wallPaint, wallPaint, wallPaint, outsidePaint, outsidePaint], 1.5);
    add(block, side * 1.65, HIGH / 2, -0.05);
    add(slab(0.3, HIGH, 0.1, [wallPaint, wallPaint, wallPaint, wallPaint, outsidePaint, wallPaint], 1.5), side * 1.55, HIGH / 2, 1.5);
  }
  // Over the opening, up to the roof.
  add(slab(2.8, 0.2, 0.1, [outsidePaint, outsidePaint, wallPaint, wallPaint, outsidePaint, wallPaint], 1.5), 0, 2.05, 1.5);
  add(slab(3.2, 0.52, 0.1, outsidePaint, 1.5), 0, 2.41, 1.5);
  add(slab(3.2, 0.05, 2.9, ceilingPaint, 1), 0, HIGH + 0.025, 0);
  for (const z of [-0.75, 0, 0.75]) add(slab(3.2, 0.1, 0.08, darkWood, 0.8), 0, HIGH - 0.05, z);
  // Skirting boards.
  add(slab(3.2, 0.07, 0.014, darkWood, 0.8), 0, 0.035, -1.443);
  for (const side of [-1, 1]) add(slab(0.014, 0.07, 2.9, darkWood, 0.8), side * 1.593, 0.035, 0);

  // ---- The roof: its ridge runs from side to side, and the front comes down over the veranda.
  const RIDGE = { y: 3.3, z: 0.42, run: 2.43, rise: 1.42 };
  add(pitchedRoof(4.1, RIDGE.run, RIDGE.rise, tiles, darkWood), 0, RIDGE.y, RIDGE.z);
  const under = z => RIDGE.y - 0.05 - Math.abs(z - RIDGE.z) * RIDGE.rise / RIDGE.run;
  for (const side of [-1, 1]) {
    const gable = new THREE.Shape();
    gable.moveTo(-1.55, HIGH);
    gable.lineTo(1.55, HIGH);
    gable.lineTo(1.55, under(1.55));
    gable.lineTo(RIDGE.z, under(RIDGE.z));
    gable.lineTo(-1.55, Math.max(under(-1.55), HIGH));
    const end = lit(new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false }), outsidePaint));
    end.geometry.attributes.uv.array.forEach((value, index, array) => { array[index] = value / 1.5; });
    end.rotation.y = -Math.PI / 2;
    add(end, side * 1.65 + 0.05, 0, 0);
  }
  // Boards along the eaves.
  add(slab(4.1, 0.1, 0.03, darkWood, 0.8), 0, under(RIDGE.z + RIDGE.run) + 0.02, RIDGE.z + RIDGE.run);
  add(slab(4.1, 0.1, 0.03, darkWood, 0.8), 0, under(RIDGE.z - RIDGE.run) + 0.02, RIDGE.z - RIDGE.run);

  // ---- The veranda: posts, a beam, low rails at the sides, and the doors folded back.
  for (const x of [-1.62, 1.62]) add(slab(0.1, under(2.5) - 0.1, 0.1, darkWood, 0.6), x, (under(2.5) - 0.1) / 2, 2.5);
  add(slab(3.42, 0.1, 0.1, darkWood, 0.8), 0, under(2.5) - 0.05, 2.5);
  for (let i = 0; i < 5; i++) add(slab(0.05, 0.07, 1.3, darkWood, 0.8), -1.4 + i * 0.7, under(2.0) - 0.02, 2.0).rotation.x = Math.atan2(RIDGE.rise, RIDGE.run);
  for (const side of [-1, 1]) {
    add(slab(0.05, 0.05, 0.92, darkWood, 0.6), side * 1.62, 0.52, 2.0);
    const balusters = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.5, 0.025), darkWood, 7);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 7; i++) balusters.setMatrixAt(i, matrix.makeTranslation(side * 1.62, 0.25, 1.66 + i * 0.118));
    home.add(lit(balusters));
    // Two glazed door leaves, folded back against the wall.
    for (const [x, turn] of [[1.36, 1.42], [1.3, 1.5]]) {
      const door = new THREE.Group();
      door.add(at(slab(0.42, 0.06, 0.035, darkWood, 0.5), 0, 1.86, 0), at(slab(0.42, 0.14, 0.035, darkWood, 0.5), 0, 0.07, 0), at(slab(0.42, 0.05, 0.03, darkWood, 0.5), 0, 0.95, 0));
      for (const edge of [-1, 1]) door.add(at(slab(0.05, 1.89, 0.035, darkWood, 0.5), edge * 0.185, 0.945, 0));
      door.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.7), glass), 0, 1.0, 0));
      door.position.set(side * x, 0, 1.78);
      door.rotation.y = side * turn;
      home.add(door);
    }
  }

  // ---- The window: frame, bars, glass and curtains
  const middle = (win.left + win.right) / 2, tall = win.head - win.sill, broad = win.right - win.left;
  for (const y of [win.sill, win.head]) add(slab(broad + 0.1, 0.05, 0.14, darkWood, 0.6), middle, y, -1.5);
  for (const x of [win.left, win.right]) add(slab(0.05, tall, 0.14, darkWood, 0.6), x, win.sill + tall / 2, -1.5);
  add(slab(0.025, tall, 0.03, darkWood, 0.6), middle, win.sill + tall / 2, -1.5);
  add(slab(broad, 0.025, 0.03, darkWood, 0.6), middle, win.sill + tall * 0.55, -1.5);
  add(slab(broad + 0.2, 0.03, 0.09, darkWood, 0.6), middle, win.sill - 0.03, -1.42);
  add(new THREE.Mesh(new THREE.PlaneGeometry(broad, tall), glass), middle, win.sill + tall / 2, -1.5);
  const sheer = solid({ color: srgb(0.95, 0.93, 0.88), roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.93, bumpMap: cloth, bumpScale: 0.4 });
  dress(sheer, 'linen', { kinds: ['normal'], repeat: 3, relief: 0.8 });
  const rod = lit(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, broad + 0.6, 10), brass));
  rod.rotation.z = Math.PI / 2;
  add(rod, middle, win.head + 0.13, -1.4);
  for (const side of [-1, 1]) add(lit(new THREE.Mesh(curtain(0.3, tall + 0.32, 3), sheer)), middle + side * (broad / 2 + 0.1), win.sill + tall / 2 - 0.03, -1.4);

  // ---- In the room: a rug and a cushion, a lamp, a shelf and a bench, and a plant
  const pile = solid({ map: one(rug(random)), roughness: 1, bumpMap: cloth, bumpScale: 0.5 });
  dress(pile, 'carpet', { kinds: ['normal', 'arm'], repeat: 5, relief: 1.4 });
  const carpet = lit(new THREE.Mesh(new THREE.CircleGeometry(0.78, 72), pile), false);
  carpet.rotation.x = -Math.PI / 2;
  add(carpet, 0, 0.005, 0.05);
  // Velvet: it catches the light at its edges.
  const indigo = new THREE.MeshPhysicalMaterial({
    color: srgb(0.17, 0.17, 0.42), roughness: 0.95, bumpMap: cloth, bumpScale: 0.6,
    sheen: 0.7, sheenRoughness: 0.5, sheenColor: srgb(0.36, 0.4, 0.8),
  });
  dress(indigo, 'velvet', { kinds: ['normal'], repeat: 6, relief: 0.6 });
  add(turned([[0, 0], [0.4, 0], [0.445, 0.012], [0.46, 0.032], [0.445, 0.052], [0.4, CUSHION_TOP], [0.2, CUSHION_TOP + 0.004], [0, CUSHION_TOP + 0.005]], indigo, 56), 0, 0.006, 0);
  const piping = lit(new THREE.Mesh(new THREE.TorusGeometry(0.459, 0.006, 8, 72), solid({ color: srgb(0.78, 0.6, 0.3), roughness: 0.7 })));
  piping.rotation.x = Math.PI / 2;
  add(piping, 0, 0.038, 0);

  // The lamp on its low table: this is the light the room is seen by.
  const table = [LAMP[0], LAMP[2]];
  add(slab(0.36, 0.03, 0.36, darkWood, 0.5), table[0], 0.3, table[1]);
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add(slab(0.03, 0.29, 0.03, darkWood, 0.5), table[0] + x * 0.15, 0.145, table[1] + z * 0.15);
  add(turned([[0, 0], [0.07, 0], [0.075, 0.01], [0.03, 0.03], [0.05, 0.09], [0.06, 0.14], [0.035, 0.2], [0.012, 0.22], [0.012, 0.3]], glaze), table[0], 0.315, table[1]).castShadow = false;
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.19, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: srgb(0.95, 0.85, 0.7), emissive: srgb(1, 0.62, 0.3), emissiveIntensity: 2.2, roughness: 1, side: THREE.DoubleSide }));
  add(shade, table[0], LAMP[1] + 0.03, table[1]);

  // A bench and a shelf along the back wall, with books, a bowl and a vase.
  add(slab(0.95, 0.04, 0.32, darkWood, 0.5), -0.92, 0.36, -1.27);
  for (const x of [-1.36, -0.48]) add(slab(0.04, 0.36, 0.3, darkWood, 0.5), x, 0.18, -1.27);
  add(slab(0.9, 0.03, 0.17, darkWood, 0.5), -0.92, 1.22, -1.36);
  const covers = [[0.45, 0.12, 0.1], [0.14, 0.22, 0.38], [0.72, 0.62, 0.42], [0.16, 0.34, 0.24], [0.52, 0.3, 0.14], [0.8, 0.74, 0.62], [0.3, 0.13, 0.18]];
  let along = -1.3;
  for (let i = 0; i < 9; i++) {
    const thick = 0.022 + 0.022 * random(), high = 0.17 + 0.07 * random();
    const book = slab(thick, high, 0.12, solid({ color: srgb(...covers[i % covers.length]), roughness: 0.8 }), 1);
    book.rotation.z = i === 8 ? -0.28 : 0;
    add(book, along + thick / 2 + (i === 8 ? 0.03 : 0), 1.235 + high / 2, -1.37);
    along += thick + 0.003;
  }
  add(turned([[0, 0], [0.03, 0], [0.055, 0.03], [0.062, 0.07], [0.04, 0.12], [0.022, 0.15], [0.027, 0.17]], clay), -0.62, 1.235, -1.36);
  add(turned([[0, 0], [0.035, 0], [0.04, 0.008], [0.1, 0.045], [0.105, 0.05], [0.095, 0.05], [0.03, 0.012], [0, 0.01]], brass), -1.12, 0.38, -1.27);
  for (const [i, colour] of [[0, [0.5, 0.16, 0.13]], [1, [0.86, 0.8, 0.66]], [2, [0.15, 0.24, 0.36]]]) {
    add(slab(0.26 - i * 0.02, 0.03, 0.19, solid({ color: srgb(...colour), roughness: 0.8 }), 1), -0.7, 0.395 + i * 0.031, -1.27).rotation.y = 0.12 * i - 0.1;
  }

  // A plant in the corner.
  add(turned([[0, 0], [0.1, 0], [0.105, 0.01], [0.13, 0.2], [0.14, 0.22], [0.125, 0.22], [0.118, 0.2], [0, 0.19]], clay), 1.2, 0, -1.08);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), solid({ color: srgb(0.1, 0.07, 0.05), roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  add(soil, 1.2, 0.195, -1.08);
  const blade = leaf(1, 0.16, 1.1);
  for (let i = 0; i < 17; i++) {
    const frond = lit(new THREE.Mesh(blade, foliage));
    const long = 0.45 + 0.6 * random();
    frond.scale.set(long * 0.75, long, long);
    const holder = new THREE.Group();
    holder.rotation.y = i * 2.4 + 0.4 * random();
    frond.rotation.x = 0.1 + 0.55 * random();
    holder.add(frond);
    add(holder, 1.2 + 0.04 * (random() - 0.5), 0.2, -1.08 + 0.04 * (random() - 0.5));
  }

  // ---- The garden: a path, bushes, pots and trees
  for (let i = 0; i < 9; i++) {
    const stepping = lit(new THREE.Mesh(new THREE.CylinderGeometry(0.2 + 0.07 * random(), 0.22 + 0.07 * random(), 0.03, 9), stone), false);
    stepping.rotation.y = random() * 3;
    stepping.scale.z = 0.75;
    add(stepping, 0.14 * Math.sin(i * 1.3) + 0.02 * i * i, GROUND + 0.012, 3.45 + i * 0.56);
  }
  const crowns = [crown(1), crown(2.3), crown(4.1)];
  const bush = (x, z, size, material = leaves) => {
    for (let k = 0; k < 3; k++) {
      const part = lit(new THREE.Mesh(crowns[(k + Math.floor(x * 7 + 50)) % 3], material), false);
      part.scale.set(size * (0.8 + 0.4 * random()), size * (0.55 + 0.3 * random()), size * (0.8 + 0.4 * random()));
      add(part, x + size * 0.7 * (random() - 0.5), GROUND + size * 0.42, z + size * 0.5 * (random() - 0.5));
    }
  };
  for (const [x, z, size] of [[-1.25, 2.86, 0.3], [-0.95, 2.95, 0.22], [1.2, 2.9, 0.32], [1.6, 2.98, 0.24], [-2.05, 1.3, 0.34], [-2.1, 0.2, 0.28], [2.05, 0.9, 0.33], [2.1, -0.4, 0.3], [-2.0, -1.0, 0.36], [2.0, -1.6, 0.34]]) bush(x, z, size);
  for (const x of [-1.38, 1.38]) {
    add(turned([[0, 0], [0.07, 0], [0.075, 0.01], [0.1, 0.15], [0.108, 0.165], [0.095, 0.165], [0, 0.15]], clay), x, 0.002, 2.36);
    const fern = leaf(1, 0.2, 1.5);
    for (let i = 0; i < 9; i++) {
      const frond = lit(new THREE.Mesh(fern, foliage), false);
      const long = 0.2 + 0.13 * random();
      frond.scale.setScalar(long);
      const holder = new THREE.Group();
      holder.rotation.y = i * 0.7 + random();
      frond.rotation.x = 0.2 + 0.7 * random();
      holder.add(frond);
      add(holder, x, 0.16, 2.36);
    }
  }
  const tree = (x, z, high, casts) => {
    const trunk = lit(new THREE.Mesh(new THREE.CylinderGeometry(high * 0.035, high * 0.06, high * 0.6, 9), bark), casts);
    add(trunk, x, GROUND + high * 0.3, z);
    for (let k = 0; k < 6; k++) {
      const part = lit(new THREE.Mesh(crowns[k % 3], leaves), casts);
      const size = high * (0.2 + 0.13 * random());
      part.scale.set(size * 1.15, size, size * 1.15);
      part.rotation.y = random() * 6;
      add(part, x + high * 0.3 * (random() - 0.5), GROUND + high * (0.58 + 0.34 * random()), z + high * 0.3 * (random() - 0.5));
    }
  };
  for (const [x, z, high] of [[-3.3, -1.4, 3.4], [3.6, -2.4, 4.2], [-2.4, -4.2, 3.6], [4.4, -5.6, 3.1], [-4.6, 2.2, 2.6], [5.2, 0.6, 3.0]]) tree(x, z, high, true);
  for (let i = 0; i < 44; i++) {
    const angle = random() * 6.2832, reach = 7 + 30 * Math.sqrt(random());
    const x = Math.cos(angle) * reach, z = Math.sin(angle) * reach;
    // Keep the way to the front of the house clear.
    if (z > 2 && Math.abs(x - 2.5) < 5 && z < 13) continue;
    tree(x, z, 2 + 2.6 * random(), false);
  }

  // ---- The neighbours, the road and its lamps
  const panes = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ map: one(litWindow(random)) }));
  const unlit = new THREE.MeshBasicMaterial({ color: srgb(0.03, 0.035, 0.05) });
  // The same tiles and plaster as this house, in each family's own colours.
  const roofs = [[1, 0.92, 0.88], [0.62, 0.66, 0.78], [0.9, 0.78, 0.6]].map(tint =>
    solid({ map: tiles.map, bumpMap: tiles.bumpMap, bumpScale: 5, roughness: 0.85, color: srgb(...tint) }));
  const paints = [[1, 0.97, 0.9], [0.84, 0.88, 0.94], [0.98, 0.84, 0.72]].map(tint =>
    solid({ map: outsidePaint.map, bumpMap: outsidePaint.bumpMap, bumpScale: 1.2, roughness: 0.95, color: srgb(...tint) }));
  dress(roofs, 'roof', { repeat: 0.62 });
  dress(paints, 'outside');
  const frame = solid({ color: srgb(0.2, 0.13, 0.09), roughness: 0.7 });
  const brick = solid({ color: srgb(0.36, 0.2, 0.15), roughness: 0.95 });
  const neighbour = (x, z, turn) => {
    const wide = 2.6 + 1.4 * random(), deep = 2.4 + 1.1 * random(), high = 1.9 + 0.5 * random();
    const house = new THREE.Group();
    const paint = paints[Math.floor(random() * 2.99)];
    house.add(at(slab(wide, high, deep, paint, 1.6, false), 0, high / 2, 0));
    const run = deep / 2 + 0.25, rise = run * 0.55;
    const roof = pitchedRoof(wide + 0.4, run, rise, roofs[Math.floor(random() * 2.99)], bark, 0.05);
    roof.traverse(part => { part.castShadow = false; });
    house.add(at(roof, 0, high + rise - 0.02, 0));
    // A chimney and a front door.
    const hand = random() < 0.5 ? -1 : 1;
    house.add(at(slab(0.34, rise + 0.5, 0.34, brick, 1, false), hand * wide * 0.28, high + rise * 0.55, -deep * 0.16));
    house.add(at(slab(0.52, 1.1, 0.05, frame, 1, false), -hand * wide * 0.2, 0.55, deep / 2 + 0.02));
    for (const side of [-1, 1]) {
      const gable = new THREE.Shape();
      gable.moveTo(-deep / 2, 0);
      gable.lineTo(deep / 2, 0);
      gable.lineTo(0, deep / 2 * 0.55);
      const end = new THREE.Mesh(new THREE.ShapeGeometry(gable), paint);
      end.rotation.y = side * Math.PI / 2;
      house.add(at(end, side * wide / 2, high, 0));
    }
    // Windows on every side: most are lit.
    for (const [face, span] of [[0, wide], [1, deep], [2, wide], [3, deep]]) {
      const count = span > 3 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.75), random() < 0.62 ? panes[Math.floor(random() * 2.99)] : unlit);
        const along = (k - (count - 1) / 2) * span * 0.45 + 0.2 * (random() - 0.5);
        const out = (face % 2 ? wide : deep) / 2 + 0.006;
        // Each pane sits in a wooden frame, turned to lie flat on its wall.
        const opening = new THREE.Group();
        opening.add(at(slab(0.62, 0.87, 0.04, frame, 1, false), 0, 0, -0.008), pane);
        pane.position.z = 0.024;
        opening.rotation.y = face * Math.PI / 2;
        opening.position.set(face === 0 ? along : face === 2 ? -along : (face === 1 ? out : -out), high * 0.55, face === 0 ? out : face === 2 ? -out : (face === 1 ? -along : along));
        house.add(opening);
      }
    }
    house.position.set(x, GROUND, z);
    house.rotation.y = turn;
    home.add(house);
  };
  for (const [x, z, turn] of [[-8.2, -0.8, 0.1], [8.6, -1.4, -0.12], [-8.8, -8.6, 0.25], [-2.6, -10, 0], [4.2, -9.4, -0.1], [10.4, -8.6, 0.2], [-15, -4.6, 0.3], [15.6, -5.4, -0.2],
    [-9, 13.6, 0.05], [-2.4, 14.2, -0.06], [4.6, 13.8, 0.08], [11.4, 13.4, -0.1], [-16, 12.8, 0.15], [18, 13, 0], [-15.5, 4.2, 1.5], [16.8, 4.4, 1.62],
    [-5, -17, 0.1], [3, -18, -0.05], [11, -17, 0.12], [-13, -16, -0.1], [-21, -10, 0.3], [22, -11, -0.25], [-7, 21, 0], [1.5, 22, 0.1], [9.5, 21.5, -0.08]]) neighbour(x, z, turn);

  const road = solid({ color: srgb(0.09, 0.09, 0.1), roughness: 0.85 });
  add(lit(new THREE.Mesh(new THREE.BoxGeometry(150, 0.02, 1.5), road), false), 0, GROUND + 0.006, 9.6);
  add(lit(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 60), road), false), -12, GROUND + 0.005, -20.4);
  add(lit(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 60), road), false), 13.4, GROUND + 0.005, 40.3);
  const iron = solid({ color: srgb(0.06, 0.06, 0.07), roughness: 0.6, metalness: 0.6 });
  const bulb = new THREE.MeshBasicMaterial({ color: srgb(1, 0.86, 0.6) });
  for (let i = 0; i < 9; i++) {
    const x = -28 + i * 7, z = 10.7;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 2.6, 8), iron), x, GROUND + 1.3, z);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), bulb), x, GROUND + 2.62, z);
    const halo = assets.glowSprite(1.5, srgb(1, 0.72, 0.36), { strength: 0.5, falloff: 2 });
    add(halo, x, GROUND + 2.62, z);
    stage.billboards.push(halo);
    const pool = assets.glowDisc(6, srgb(1, 0.66, 0.3), { strength: 0.2, falloff: 1.6 });
    add(pool, x, GROUND + 0.03, z - 0.5);
  }
  // The lights of the town, further off.
  const lights = [];
  for (let i = 0; i < 620; i++) {
    const reach = 24 + 44 * Math.sqrt(random()), angle = random() * 2 * Math.PI;
    lights.push({ position: new THREE.Vector3(Math.cos(angle) * reach, GROUND + 0.3 + 1.2 * random(), Math.sin(angle) * reach), size: 0.05 + 0.08 * random() });
  }
  home.add(assets.starCloud(lights, [1, 0.78, 0.48]));

  // Hills against the sky.
  const ridge = new THREE.CylinderGeometry(72, 72, 1, 180, 1, true);
  const edge = ridge.attributes.position;
  for (let i = 0; i < edge.count; i++) {
    if (edge.getY(i) < 0) continue;
    const angle = Math.atan2(edge.getZ(i), edge.getX(i));
    edge.setY(i, 3.2 + 1.5 * Math.sin(angle * 3 + 1) + 0.9 * Math.sin(angle * 7 + 2) + 0.5 * Math.sin(angle * 17) + 0.25 * Math.sin(angle * 31 + 4));
  }
  add(new THREE.Mesh(ridge, new THREE.MeshBasicMaterial({ color: srgb(0.012, 0.018, 0.035), side: THREE.BackSide, fog: false })), 0, GROUND - 0.3, 0);

  // Thin clouds high above the roof, lit by the Moon.
  const vapour = one(puff(random));
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: vapour, color: srgb(0.62, 0.68, 0.82), transparent: true, opacity: 0.55 + 0.3 * random(), depthWrite: false, side: THREE.DoubleSide }));
    cloud.rotation.x = -Math.PI / 2;
    cloud.rotation.z = random() * 6;
    cloud.scale.set(6 + 7 * random(), 5 + 5 * random(), 1);
    cloud.renderOrder = 3;
    add(cloud, 9 * random() - 4.5, 8 + 5.5 * random(), 9 * random() - 4.5);
  }

  // ---- Light
  // The Moon and the night sky.
  const moonlight = new THREE.DirectionalLight(srgb(0.6, 0.72, 1), 1.5);
  moonlight.position.set(...MOONLIGHT).multiplyScalar(16);
  moonlight.target.position.set(0, 0.6, 0.6);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonlight.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  moonlight.shadow.bias = -0.0006;
  moonlight.shadow.normalBias = 0.02;
  const night = new THREE.HemisphereLight(srgb(0.3, 0.42, 0.75), srgb(0.07, 0.06, 0.05), 0.5);
  // The lamp, and the light it throws back off the ceiling and walls.
  const lamp = new THREE.PointLight(srgb(1, 0.7, 0.42), 1, 0, 2);
  lamp.position.set(...LAMP);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.05;
  lamp.shadow.camera.far = 16;
  lamp.shadow.bias = -0.003;
  lamp.shadow.normalBias = 0.012;
  const bounce = new THREE.PointLight(srgb(1, 0.76, 0.52), 1, 0, 2);
  bounce.position.set(0.25, 1.75, 0.35);
  home.add(moonlight, moonlight.target, night, lamp, bounce);
  const glow = assets.glowSprite(0.9, srgb(1, 0.7, 0.36), { strength: 0.5, falloff: 2 });
  add(glow, LAMP[0], LAMP[1] + 0.03, LAMP[2]);
  stage.billboards.push(glow);

  // ---- The sky over the town: a haze along the horizon, and the Moon. These stay put while the set moves.
  const haze = new THREE.Mesh(new THREE.SphereGeometry(250, 48, 24), new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform float strength;
      void main() {
        float up = normalize(vDir).y;
        float low = exp(-max(up, 0.0) * 7.0);
        vec3 colour = mix(vec3(0.02, 0.035, 0.1), vec3(0.16, 0.13, 0.14), low * low);
        float alpha = clamp(0.38 * exp(-max(up, 0.0) * 2.2) + 0.5 * low, 0.0, 1.0) * strength;
        if (up < 0.0) alpha = strength;
        gl_FragColor = vec4(colour, alpha);
        #include <colorspace_fragment>
      }`,
    uniforms: { strength: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false,
  }));
  haze.renderOrder = -9;
  haze.frustumCulled = false;
  const moon = new THREE.Group();
  const face = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ map: assets.texture('2k_moon'), color: new THREE.Color(2.7, 2.6, 2.4), toneMapped: false }));
  face.rotation.y = -1.6;
  const shine = assets.glowSprite(9, srgb(0.75, 0.82, 1), { strength: 0.42, falloff: 2.4 });
  const wide = assets.glowSprite(26, srgb(0.5, 0.6, 0.95), { strength: 0.16, falloff: 1.6 });
  stage.billboards.push(shine, wide);
  moon.add(wide, shine, face);
  moon.position.set(...MOON_SEEN).normalize().multiplyScalar(200);
  moon.scale.setScalar(2.4);
  moon.traverse(part => { part.renderOrder = -8; });

  const lamps = [[lamp, 4.2], [bounce, 0.55]];
  let lampLevel = 1, setSize = 1;
  const relight = () => {
    // A lamp's light falls off with distance, so when the set is shrunk the lamps are turned down to match.
    for (const [light, power] of lamps) light.intensity = power * lampLevel * setSize * setSize;
    shade.material.emissiveIntensity = 2.2 * (0.25 + 0.75 * lampLevel);
    glow.material.uniforms.strength.value = 0.5 * lampLevel;
  };
  relight();

  return {
    /** Objects that belong to the set but are not moved or resized with it. */
    extras: [haze, moon],
    /** Draw less on a device that cannot keep up: at 1 the lamp casts no shadows, at 2 nothing does. */
    ease(level) {
      lamp.castShadow = level < 1;
      moonlight.castShadow = level < 2;
    },
    /** Turn the lamp up or down, 0...1. */
    setLamp(level) {
      if (level === lampLevel) return;
      lampLevel = level;
      relight();
    },
    /** Tell the lights how large the set is being drawn. */
    setSize(size) {
      if (size === setSize) return;
      setSize = size;
      relight();
    },
    /** Add a light that the stage moves about (the soul's own). Returns a way to set its strength. */
    carry(light) {
      home.add(light);
      return power => { light.intensity = power * setSize * setSize; };
    },
    /** How strongly the haze of the lower air shows (0 once the soul is above it). */
    setHaze(strength) { haze.material.uniforms.strength.value = strength; },
    dispose() {
      held.gone = true;
      textures.forEach(texture => texture.dispose());
    },
  };
}

/** The night's own light from every side, for shiny things to reflect. */
export function nightEnvironment(renderer) {
  const scene = new THREE.Scene();
  const dome = new THREE.SphereGeometry(10, 32, 16);
  const colours = [];
  const position = dome.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const up = position.getY(i) / 10;
    const colour = up > 0 ? [0.05 + 0.05 * up, 0.07 + 0.07 * up, 0.13 + 0.16 * up] : [0.11 + 0.05 * up, 0.085 + 0.045 * up, 0.065 + 0.04 * up];
    colours.push(...colour);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (colour, size, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel([7, 4.2, 2], 3, -6, 0.5, 6);      // the lamp
  panel([1.2, 1.6, 2.6], 3, 3, 4, -7);    // the Moon through the window
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  scene.traverse(object => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  return target;
}
