#!/usr/bin/env python3
"""Builds the meditator for the website: a person in plain white clothes, sitting cross-legged.

The figure is put together from MakeHuman's CC0 assets (see README.md): the base mesh is shaped with
targets, posed with its own skeleton, dressed with proxies (hair, eyebrows, eyelashes, eyes, clothes)
and written to docs/models/ as one binary file, a JSON header and a few textures.

    python build.py            # everything
    python build.py --quick    # geometry only (keeps the textures already written)
"""
import json
import os
import sys

import numpy as np
from PIL import Image

import fetch
import mh
from mh import unit, degrees, rotation, frame, from_to

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'docs', 'models'))
NAME = 'meditator'

# ---------------------------------------------------------------- Who is sitting

# The shape is a blend of MakeHuman's three sets of targets, which carry these names.
BLEND = {'caucasian': 0.55, 'asian': 0.3, 'african': 0.15}
AGE_OLD = 0.1                      # 0 = 25 years, 1 = 90 years
SMILE = 0.3                        # a calm face: the corners of the mouth lifted a little

SKIN = 'skins/young_asian_male/young_asian_male.mhmat'
SKIN_TINT = (0.72, 0.56, 0.44)     # multiplied in linear light: a medium brown
LIPS = (0.9, (0.74, 0.72, 0.76))   # how far rosy skin (the lips) is toned down, and to what
HAIR = os.environ.get('FIGURE_HAIR', 'short01')          # the environment can name another, to try it
HAIR_TINT = (0.85, 0.8, 0.76)
EYEBROWS = os.environ.get('FIGURE_EYEBROWS', 'eyebrow012')
EYELASHES = 'eyelashes01'
EYES = 'high-poly'
EYE_MATERIAL = 'eyes/materials/brown.mhmat'
CLOTHES = 'male_casualsuit03'

# ---------------------------------------------------------------- How they sit (decimetres)
#
# Places are measured from the middle of the hips: x to the figure's left, y up, z forwards.
# The floor is `HIP_HEIGHT` below it.

HIP_HEIGHT = 0.8
POSE = {
    'pelvis_tilt': 7,              # degrees the pelvis rolls back, as it does on the floor
    'spine': {'spine05': 4, 'spine04': 3, 'spine03': 2, 'spine02': 0, 'spine01': 0},
    'neck': {'neck01': -4, 'neck02': -1, 'head': 5},
    'shoulders': 4,                # degrees the shoulders drop
    # Each leg: where the ankle goes, and the way the knee points.
    'legs': {
        'R': {'ankle': (1.5, 0.55, 2.9), 'knee': (-1, 0.14, 0.42), 'toes': (0.92, -0.25, 0.3), 'sole': (0.1, 0.45, -0.9)},
        'L': {'ankle': (-1.3, 0.62, 4.15), 'knee': (1, 0.16, 0.5), 'toes': (-0.92, -0.25, 0.3), 'sole': (-0.1, 0.5, -0.86)},
    },
    # Each hand rests on its own knee.
    'arms': {
        'R': {'elbow': (-0.75, -0.35, -0.55)},
        'L': {'elbow': (0.75, -0.35, -0.55)},
    },
    'hand': {'back': 1.7, 'up': 1.0, 'droop': 0.08},
    'fingers': {2: (20, 24, 14), 3: (23, 26, 15), 4: (26, 28, 16), 5: (29, 30, 17)},
    'thumb': (6, 8, 8),
    'fingers_together': 0.75,      # how far the spread fingers of the base mesh are closed up
}
BREATH = {'spine03': (0.008, 0.012), 'spine02': (0.014, 0.03), 'spine01': (0.008, 0.016)}   # (sideways, front to back)

FOLDS = ['root', 'pelvis.L', 'pelvis.R', 'upperleg01.L', 'upperleg01.R', 'upperleg02.L', 'upperleg02.R',
         'lowerleg01.L', 'lowerleg01.R', 'spine05']
BODY_COUNT = 13380                 # the first vertices of the base mesh are the body itself


def texture_of(material, kind='diffuseTexture'):
    """The picture a material file of the assets pack names."""
    return fetch.pack(os.path.dirname(material) + '/' + mh.read_mhmat(fetch.pack(material))[kind])


# ---------------------------------------------------------------- The base mesh

def shaped_base(base, eyes_closed):
    out = base.copy()
    for race, share in BLEND.items():
        for age, part in (('young', 1 - AGE_OLD), ('old', AGE_OLD)):
            numbers, offsets = mh.read_target(fetch.repo(f'targets/macrodetails/{race}-male-{age}.target'))
            out[numbers] += share * part * offsets
        for unit_name, amount in (('eye-left-closure', eyes_closed), ('eye-right-closure', eyes_closed),
                                  ('mouth-corner-puller', SMILE)):
            if amount:
                numbers, offsets = mh.read_target(fetch.repo(f'targets/expression/units/{race}/{unit_name}.target'))
                out[numbers] += share * amount * offsets
    return out


# ---------------------------------------------------------------- The pose

def solve_pose(skeleton, heads, tails, breath=0.0):
    """Returns (linear B×3×3, posed heads B×3): bone b carries x to linear[b]·(x − head[b]) + posed[b]."""
    names, index = skeleton.names, skeleton.index
    count = len(names)
    X = np.array([1.0, 0, 0])
    local, world, scale = {}, {}, {}
    local['root'] = degrees(X, -POSE['pelvis_tilt'])
    for name, angle in {**POSE['spine'], **POSE['neck']}.items():
        local[name] = degrees(X, angle)
    local['clavicle.L'] = degrees([0, 0, 1], -POSE['shoulders'])
    local['clavicle.R'] = degrees([0, 0, 1], POSE['shoulders'])
    for name, (wide, deep) in BREATH.items():
        scale[name] = np.diag([1 + wide * breath, 1 + 0.004 * breath, 1 + deep * breath])

    head = lambda name: heads[index[name]]
    state = {}

    def forward():
        """Where every bone is, given the turns decided so far."""
        R = np.zeros((count, 3, 3))
        A = np.zeros((count, 3, 3))
        posed = np.zeros((count, 3))
        for i, name in enumerate(names):
            parent = skeleton.parent[i]
            if parent < 0:
                posed[i] = heads[i]
                parent_turn = np.eye(3)
            else:
                posed[i] = A[parent] @ (heads[i] - heads[parent]) + posed[parent]
                parent_turn = R[parent]
            R[i] = world[name] if name in world else parent_turn @ local.get(name, np.eye(3))
            A[i] = R[i] @ scale.get(name, np.eye(3))
        return A, posed

    def leg(side, hip):
        spec = POSE['legs'][side]
        centre = state['centre']
        hip0, knee0, ankle0 = head(f'upperleg01.{side}'), head(f'lowerleg01.{side}'), head(f'foot.{side}')
        knee, ankle = mh.two_bone(hip, centre + np.array(spec['ankle']) - [0, HIP_HEIGHT, 0],
                                  np.linalg.norm(knee0 - hip0), np.linalg.norm(ankle0 - knee0), spec['knee'])
        du0, dl0 = unit(knee0 - hip0), unit(ankle0 - knee0)
        du1, dl1 = unit(knee - hip), unit(ankle - knee)
        n0 = unit(np.cross(du0, [0, 0, -1]))          # the knee folds backwards
        n1 = unit(np.cross(du1, dl1))
        upper = from_to(frame(du0, n0), frame(du1, n1))
        lower = from_to(frame(dl0, n0), frame(dl1, n1))
        swing, twist = mh.twist_about(upper, du0, du1)
        world[f'upperleg01.{side}'] = rotation(du1, twist * 0.55) @ swing
        world[f'upperleg02.{side}'] = upper
        world[f'lowerleg01.{side}'] = lower
        world[f'lowerleg02.{side}'] = lower
        # The foot lies on its outer edge.
        toes0 = unit(head(f'toe3-1.{side}') - ankle0)
        world[f'foot.{side}'] = from_to(frame(toes0, [0, -1, 0]), frame(spec['toes'], spec['sole']))
        state[f'knee.{side}'], state[f'hip.{side}'] = knee, hip

    def arm(side, shoulder):
        spec = POSE['arms'][side]
        sign = 1 if side == 'L' else -1
        shoulder0, elbow0, wrist0 = head(f'upperarm01.{side}'), head(f'lowerarm01.{side}'), head(f'wrist.{side}')
        # The hand lies on the thigh just behind the knee.
        knee, hip = state[f'knee.{side}'], state[f'hip.{side}']
        thigh = unit(knee - hip)
        target = knee - thigh * POSE['hand']['back'] + np.array([0, POSE['hand']['up'], 0])
        elbow, wrist = mh.two_bone(shoulder, target, np.linalg.norm(elbow0 - shoulder0), np.linalg.norm(wrist0 - elbow0), spec['elbow'])
        du0, dl0 = unit(elbow0 - shoulder0), unit(wrist0 - elbow0)
        du1, dl1 = unit(elbow - shoulder), unit(wrist - elbow)
        n0, n1 = unit(np.cross(du0, dl0)), unit(np.cross(du1, dl1))
        upper = from_to(frame(du0, n0), frame(du1, n1))
        lower = from_to(frame(dl0, n0), frame(dl1, n1))
        swing, twist = mh.twist_about(upper, du0, du1)
        world[f'upperarm01.{side}'] = rotation(du1, twist * 0.5) @ swing
        world[f'upperarm02.{side}'] = upper
        world[f'lowerarm01.{side}'] = lower
        # The palm faces down onto the leg, the fingers point over the knee.
        fingers0 = unit(head(f'finger3-1.{side}') - wrist0)
        palm0 = unit(np.cross(fingers0, head(f'finger2-1.{side}') - head(f'finger5-1.{side}')))
        if palm0[1] > 0:
            palm0 = -palm0
        fingers1 = unit(thigh + np.array([0, -POSE['hand']['droop'], 0]))
        hand = from_to(frame(fingers0, palm0), frame(fingers1, [0.12 * sign, -1, 0]))
        world[f'wrist.{side}'] = hand
        # The forearm takes up most of the turn of the wrist.
        _, turn = mh.twist_about(hand @ lower.T, dl1, hand @ lower.T @ dl1)
        world[f'lowerarm02.{side}'] = rotation(dl1, turn * 0.7) @ lower
        state[f'palm.{side}'] = palm0
        # Relaxed fingers, curling a little towards the palm.
        middle = index[f'finger3-1.{side}']
        middle = unit(tails[middle] - heads[middle])
        for finger, angles in list(POSE['fingers'].items()) + [(1, POSE['thumb'])]:
            for joint, angle in enumerate(angles, start=1):
                name = f'finger{finger}-{joint}.{side}'
                b = index[name]
                along = unit(tails[b] - heads[b])
                local[name] = degrees(np.cross(along, palm0), angle)
                if joint == 1 and finger not in (1, 3):
                    # Bring the finger in beside the middle finger.
                    axis = np.cross(along, middle)
                    spread = np.arcsin(min(np.linalg.norm(axis), 1))
                    local[name] = local[name] @ rotation(axis, spread * POSE['fingers_together'])

    _, posed = forward()
    state['centre'] = (posed[index['upperleg01.L']] + posed[index['upperleg01.R']]) / 2
    for side in 'RL':
        leg(side, posed[index[f'upperleg01.{side}']])
    _, posed = forward()
    for side in 'RL':
        arm(side, posed[index[f'upperarm01.{side}']])
    A, posed = forward()
    floor = state['centre'][1] - HIP_HEIGHT
    return A, posed, floor


# ---------------------------------------------------------------- Meshes

def triangles_of(faces):
    """Triangles as rows of (vertex, uv) pairs → (T×3 vertices, T×3 uvs)."""
    v, t = [], []
    for face in faces:
        for k in range(1, len(face) - 1):
            v.append([face[0][0], face[k][0], face[k + 1][0]])
            t.append([face[0][1], face[k][1], face[k + 1][1]])
    return np.array(v, dtype=int), np.array(t, dtype=int)


class Part:
    """One mesh of the figure: its unposed points for each shape, bone weights and triangles."""

    def __init__(self, name, material, weights, faces, uvs):
        self.name, self.material, self.weights = name, material, weights
        self.tri_v, self.tri_t = triangles_of(faces)
        self.uvs = uvs
        self.shapes = {}


def build_parts():
    base, base_uv, base_faces, base_groups = mh.read_obj(fetch.repo('3dobjs/base.obj'))
    skeleton = mh.Skeleton(fetch.repo('rigs/default.mhskel'), fetch.repo('rigs/default_weights.mhw'))
    weights = skeleton.weights(len(base))

    proxies = {}
    def proxy(name, folder, material, sort=0):
        info = mh.read_mhclo(fetch.pack(f'{folder}/{os.path.basename(folder)}.mhclo'))
        points, uvs, faces, _ = mh.read_obj(fetch.pack(f"{folder}/{info['obj_file']}"))
        assert len(points) == len(info['refs']), (name, len(points), len(info['refs']))
        proxies[name] = (info, Part(name, material, mh.proxy_weights(info, weights), faces, uvs))
        return info

    clothes = proxy('clothes', f'clothes/{CLOTHES}', 'cloth')
    proxy('hair', f'hair/{HAIR}', 'hair')
    proxy('eyebrows', f'eyebrows/{EYEBROWS}', 'eyebrows')
    proxy('eyelashes', f'eyelashes/{EYELASHES}', 'eyelashes')
    proxy('eyes', f'eyes/{EYES}', 'eyes')
    # The eyes come with a clear shell over each one, mapped to a transparent patch of the texture.
    # Without it the eyeball itself shows, which is all that is needed here.
    eyes = proxies['eyes'][1]
    alpha = np.asarray(Image.open(texture_of(EYE_MATERIAL)).convert('RGBA'))[..., 3]
    centre = eyes.uvs[eyes.tri_t].mean(axis=1)
    column = np.clip((centre[:, 0] * alpha.shape[1]).astype(int), 0, alpha.shape[1] - 1)
    row = np.clip(((1 - centre[:, 1]) * alpha.shape[0]).astype(int), 0, alpha.shape[0] - 1)
    solid = alpha[row, column] > 128
    eyes.tri_v, eyes.tri_t = eyes.tri_v[solid], eyes.tri_t[solid]

    # The body, without the parts the clothes cover.
    hidden = np.zeros(len(base), dtype=bool)
    hidden[clothes['delete']] = True
    faces = [face for face, group in zip(base_faces, base_groups)
             if group == 'body' and not all(hidden[v] for v, _ in face)]
    body = Part('body', 'skin', weights, faces, base_uv)

    shapes = {'closed': shaped_base(base, 1.0), 'open': shaped_base(base, 0.0)}
    for key, shape in shapes.items():
        body.shapes[key] = shape
        for info, part in proxies.values():
            part.shapes[key] = mh.fit_proxy(info, shape)
    parts = [body] + [part for _, part in proxies.values()]
    return skeleton, shapes, parts


def posed_parts(skeleton, shapes, parts):
    """Every part in every state: closed eyes (the base), open eyes, and breathed in."""
    heads, tails = skeleton.joints(shapes['closed'])
    out = {}
    floor = None
    for state, shape, breath in (('closed', 'closed', 0.0), ('open', 'open', 0.0), ('breath', 'closed', 1.0)):
        linear, posed, floor = solve_pose(skeleton, heads, tails, breath)
        for part in parts:
            points = mh.skin(part.shapes[shape], part.weights, linear, heads, posed)
            if part.name == 'clothes':
                # Where the hips and knees fold, skinning leaves the cloth pinched: let it settle.
                folding = part.weights[:, [skeleton.index[name] for name in FOLDS]].sum(axis=1)
                points = relax(points, part.tri_v, np.clip(folding * 1.5, 0, 1))
            out[(part.name, state)] = points
    joints = {'heads': heads, 'tails': tails}
    linear, posed, floor = solve_pose(skeleton, heads, tails, 0.0)
    joints['linear'], joints['posed'] = linear, posed
    return out, floor, joints


def relax(points, triangles, strength, rounds=4):
    """Smooths a mesh where `strength` (per vertex, 0...1) says so: first any spikes, then the creases."""
    count = len(points)
    edges = np.concatenate([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]])
    edges, uses = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
    a, b = edges[:, 0], edges[:, 1]
    # Hems (edges with cloth on one side only) keep their shape.
    strength = strength.copy()
    strength[np.unique(edges[uses == 1])] = 0
    degree = np.zeros(count)
    np.add.at(degree, a, 1)
    np.add.at(degree, b, 1)
    degree = np.maximum(degree, 1)[:, None]

    def neighbours(p):
        total = np.zeros_like(p)
        np.add.at(total, a, p[b])
        np.add.at(total, b, p[a])
        return total / degree

    out = points.copy()
    span = np.zeros(count)
    np.add.at(span, a, np.linalg.norm(points[a] - points[b], axis=1))
    np.add.at(span, b, np.linalg.norm(points[a] - points[b], axis=1))
    span = span / degree[:, 0]
    for _ in range(3):
        mean = neighbours(out)
        spike = (np.linalg.norm(out - mean, axis=1) > 0.8 * np.maximum(span, 1e-6)) & (strength > 0)
        out[spike] = mean[spike]
    for _ in range(rounds):
        out += (neighbours(out) - out) * 0.5 * strength[:, None]
    return out


# ---------------------------------------------------------------- Writing

class Buffer:
    def __init__(self):
        self.data = bytearray()

    def add(self, array):
        while len(self.data) % 4:
            self.data.append(0)
        offset = len(self.data)
        self.data.extend(np.ascontiguousarray(array).tobytes())
        return offset


def write_part(buffer, part, states, to_metres):
    """Splits vertices where the texture has a seam and writes the part. Returns its header."""
    closed = to_metres(states[(part.name, 'closed')])
    # Shaded as if nothing had been flattened, or the edge of the flat part shows as a dark crease.
    normals = mh.vertex_normals(to_metres(states[(part.name, 'closed')], flatten=False), part.tri_v)
    pairs = np.stack([part.tri_v.reshape(-1), part.tri_t.reshape(-1)], axis=1)
    unique, inverse = np.unique(pairs, axis=0, return_inverse=True)
    used_v, used_t = unique[:, 0], unique[:, 1]
    count = len(unique)
    index = inverse.reshape(-1, 3)
    points = closed[used_v]
    low, high = points.min(axis=0), points.max(axis=0)
    span = np.where(high - low > 1e-9, high - low, 1)
    header = {
        'name': part.name, 'material': part.material, 'vertices': int(count), 'triangles': int(len(index)),
        'position': {'offset': buffer.add(np.round((points - low) / span * 65535).astype('<u2')),
                     'min': [round(float(x), 6) for x in low], 'max': [round(float(x), 6) for x in high]},
        'normal': {'offset': buffer.add(np.round(normals[used_v] * 127).astype('i1'))},
        'index': {'offset': buffer.add(index.astype('<u2' if count < 65536 else '<u4')), 'type': 'uint16' if count < 65536 else 'uint32'},
        'morphs': [],
    }
    if len(part.uvs):
        uv = part.uvs[np.maximum(used_t, 0)]
        uv_low, uv_high = uv.min(axis=0), uv.max(axis=0)
        uv_span = np.where(uv_high - uv_low > 1e-9, uv_high - uv_low, 1)
        header['uv'] = {'offset': buffer.add(np.round((uv - uv_low) / uv_span * 65535).astype('<u2')),
                        'min': [float(x) for x in uv_low], 'max': [float(x) for x in uv_high]}
    for morph in ('open', 'breath'):
        other = to_metres(states[(part.name, morph)])
        delta = (other - closed)[used_v]
        size = np.abs(delta).max()
        if size < 2e-5:
            continue
        moved = np.nonzero(np.abs(delta).max(axis=1) > 1e-5)[0]
        step = size / 32767
        entry = {'name': morph, 'count': int(len(moved)), 'scale': float(step),
                 'index': {'offset': buffer.add(moved.astype('<u2' if count < 65536 else '<u4'))},
                 'position': {'offset': buffer.add(np.round(delta[moved] / step).astype('<i2'))}}
        if morph == 'open':
            turn = (mh.vertex_normals(other, part.tri_v) - mh.vertex_normals(closed, part.tri_v))[used_v][moved]
            entry['normal'] = {'offset': buffer.add(np.round(np.clip(turn, -1.98, 1.98) * 64).astype('i1'))}
        header['morphs'].append(entry)
    return header


def main():
    quick = '--quick' in sys.argv
    os.makedirs(OUT, exist_ok=True)
    skeleton, shapes, parts = build_parts()
    states, floor, joints = posed_parts(skeleton, shapes, parts)

    # To metres, with the floor at y = 0 and the origin straight below the middle of the head.
    body = states[('body', 'closed')]
    h = skeleton.index['head']
    crown = joints['linear'][h] @ (joints['tails'][h] - joints['heads'][h]) + joints['posed'][h]
    middle = np.array([0.0, floor, (joints['posed'][h][2] + crown[2]) / 2])
    def to_metres(points, flatten=True):
        out = (points - middle) * 0.1
        if flatten:
            out[:, 1] = np.maximum(out[:, 1], 0.002)    # what is pressed into the floor lies flat on it
        return out

    buffer = Buffer()
    headers = [write_part(buffer, part, states, to_metres) for part in parts]
    seen = to_metres(body[:BODY_COUNT])
    # The point between the eyebrows: the base vertex nearest the middle of the brow line.
    eye = (joints['posed'][skeleton.index['eye.L']] + joints['posed'][skeleton.index['eye.R']]) / 2
    head_turn = joints['linear'][skeleton.index['head']]
    aim = (eye + head_turn @ np.array([0, 0.22, 0.9]) - middle) * 0.1
    front = np.nonzero((np.abs(seen[:, 0]) < 0.004))[0]
    brow = front[np.argmin(np.linalg.norm(seen[front] - aim, axis=1))]
    hips = (joints['posed'][skeleton.index['upperleg01.L']] + joints['posed'][skeleton.index['upperleg01.R']]) / 2
    everything = np.concatenate([to_metres(states[(part.name, 'closed')])[np.unique(part.tri_v)] for part in parts])
    info = {
        'version': 1,
        'buffer': f'{NAME}.bin',
        'forehead': [round(float(x), 5) + 0.0 for x in seen[brow]],
        'top': round(float(everything[:, 1].max()), 5),
        'hips': [round(float(x), 4) for x in (hips - middle) * 0.1],
        'size': {'min': [round(float(x), 4) for x in everything.min(axis=0)], 'max': [round(float(x), 4) for x in everything.max(axis=0)]},
        'triangles': int(sum(h['triangles'] for h in headers)),
        'materials': {
            'skin': {'map': f'{NAME}-skin.webp'},
            'cloth': {'map': f'{NAME}-cloth.webp', 'normalMap': f'{NAME}-cloth-normal.webp'},
            'hair': {'map': f'{NAME}-hair.webp'},
            'eyebrows': {'map': f'{NAME}-eyebrows.webp'},
            'eyelashes': {'map': f'{NAME}-eyelashes.webp'},
            'eyes': {'map': f'{NAME}-eyes.webp'},
        },
        'meshes': headers,
    }
    with open(os.path.join(OUT, f'{NAME}.bin'), 'wb') as out:
        out.write(buffer.data)
    with open(os.path.join(OUT, f'{NAME}.json'), 'w') as out:
        json.dump(info, out, separators=(',', ':'))
    print(f"{NAME}.bin {len(buffer.data) / 1e6:.2f} MB, {info['triangles']} triangles, forehead {info['forehead']}, top {info['top']}")
    print('size', info['size'])
    if not quick:
        import textures
        textures.write_all(OUT, NAME, sys.modules[__name__])


if __name__ == '__main__':
    main()
