"""Reading MakeHuman files and the little geometry the figure needs: targets, the skeleton, skinning
and fitting of proxies (hair, clothes and so on). Everything here is in MakeHuman's own units
(decimetres; +Y up, +Z to the front, +X to the figure's left)."""
import json

import numpy as np


# ---------------------------------------------------------------- Files

def read_obj(path):
    """Returns (vertices n×3, uvs m×2, faces, groups): a face is a list of (vertex, uv) pairs, 0-based."""
    vertices, uvs, faces, groups, group = [], [], [], [], ''
    with open(path, encoding='utf-8', errors='replace') as lines:
        for line in lines:
            if line.startswith('v '):
                vertices.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                uvs.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                group = line.split()[1]
            elif line.startswith('f '):
                face = []
                for corner in line.split()[1:]:
                    parts = corner.split('/')
                    face.append((int(parts[0]) - 1, int(parts[1]) - 1 if len(parts) > 1 and parts[1] else -1))
                faces.append(face)
                groups.append(group)
    return np.array(vertices), np.array(uvs).reshape(-1, 2), faces, groups


def read_target(path):
    """A morph target: (vertex numbers, offsets)."""
    numbers, offsets = [], []
    with open(path) as lines:
        for line in lines:
            if line.startswith('#') or not line.strip():
                continue
            parts = line.split()
            numbers.append(int(parts[0]))
            offsets.append([float(x) for x in parts[1:4]])
    return np.array(numbers, dtype=int), np.array(offsets).reshape(-1, 3)


def read_mhclo(path):
    """A proxy: how each of its vertices hangs on three vertices of the base mesh."""
    info = {'scale': {}, 'refs': [], 'weights': [], 'offsets': [], 'delete': []}
    section = 'head'
    with open(path, encoding='utf-8', errors='replace') as lines:
        for line in lines:
            words = line.split()
            if not words or words[0].startswith('#'):
                continue
            key = words[0]
            if not key[0].isdigit():
                if key == 'verts':
                    section = 'verts'
                elif key == 'delete_verts':
                    section = 'delete'
                elif key in ('x_scale', 'y_scale', 'z_scale'):
                    info['scale'][key[0]] = (int(words[1]), int(words[2]), float(words[3]))
                else:
                    # Other settings may come anywhere, even between `verts 0` and the first vertex.
                    info[key] = ' '.join(words[1:])
            elif section == 'verts':
                if len(words) == 1:
                    v = int(words[0])
                    info['refs'].append([v, v, v])
                    info['weights'].append([1.0, 0.0, 0.0])
                    info['offsets'].append([0.0, 0.0, 0.0])
                else:
                    info['refs'].append([int(x) for x in words[0:3]])
                    info['weights'].append([float(x) for x in words[3:6]])
                    info['offsets'].append([float(x) for x in words[6:9]] if len(words) >= 9 else [0.0, 0.0, 0.0])
            elif section == 'delete':
                i = 0
                while i < len(words):
                    if i + 2 < len(words) and words[i + 1] == '-':
                        info['delete'].extend(range(int(words[i]), int(words[i + 2]) + 1))
                        i += 3
                    else:
                        info['delete'].append(int(words[i]))
                        i += 1
    info['refs'] = np.array(info['refs'], dtype=int)
    info['weights'] = np.array(info['weights'])
    info['offsets'] = np.array(info['offsets'])
    return info


def read_mhmat(path):
    values = {}
    with open(path, encoding='utf-8', errors='replace') as lines:
        for line in lines:
            words = line.split()
            if words and not words[0].startswith('#'):
                values[words[0]] = ' '.join(words[1:])
    return values


# ---------------------------------------------------------------- Proxies

def fit_proxy(info, base):
    """Where a proxy's vertices are on the (unposed) base mesh."""
    refs, weights = info['refs'], info['weights']
    scale = np.ones(3)
    for axis, key in enumerate('xyz'):
        if key in info['scale']:
            a, b, size = info['scale'][key]
            scale[axis] = abs(base[a, axis] - base[b, axis]) / size
    points = (base[refs] * weights[:, :, None]).sum(axis=1)
    return points + info['offsets'] * scale


def proxy_weights(info, weights):
    """Bone weights for a proxy's vertices, borrowed from the base vertices they hang on."""
    refs, w = info['refs'], info['weights']
    out = weights[refs[:, 0]] * w[:, 0:1] + weights[refs[:, 1]] * w[:, 1:2] + weights[refs[:, 2]] * w[:, 2:3]
    total = out.sum(axis=1, keepdims=True)
    return out / np.where(total > 1e-9, total, 1)


# ---------------------------------------------------------------- Skeleton

class Skeleton:
    def __init__(self, skel_path, weights_path):
        with open(skel_path) as source:
            self.data = json.load(source)
        with open(weights_path) as source:
            self.weight_data = json.load(source)['weights']
        bones = self.data['bones']
        # Parents before children.
        self.names, done = [], set()
        while len(self.names) < len(bones):
            for name, bone in bones.items():
                if name not in done and (bone['parent'] is None or bone['parent'] in done):
                    self.names.append(name)
                    done.add(name)
        self.index = {name: i for i, name in enumerate(self.names)}
        self.parent = [self.index[bones[name]['parent']] if bones[name]['parent'] else -1 for name in self.names]

    def children(self, name):
        return [n for n in self.names if self.data['bones'][n]['parent'] == name]

    def descendants(self, name):
        out = []
        for child in self.children(name):
            out.append(child)
            out.extend(self.descendants(child))
        return out

    def joints(self, base):
        """Heads and tails of all bones (B×3 each) for a shape of the base mesh."""
        place = lambda key: base[self.data['joints'][key]].mean(axis=0)
        heads = np.array([place(self.data['bones'][n]['head']) for n in self.names])
        tails = np.array([place(self.data['bones'][n]['tail']) for n in self.names])
        return heads, tails

    def weights(self, count):
        """Dense vertex weights, count×B, each row summing to one (or to zero where nothing pulls)."""
        out = np.zeros((count, len(self.names)))
        for name, pairs in self.weight_data.items():
            if name not in self.index or not pairs:
                continue
            pairs = np.array(pairs)
            out[pairs[:, 0].astype(int), self.index[name]] = pairs[:, 1]
        total = out.sum(axis=1, keepdims=True)
        return out / np.where(total > 1e-9, total, 1)


# ---------------------------------------------------------------- Rotations

def unit(v):
    v = np.asarray(v, dtype=float)
    return v / max(np.linalg.norm(v), 1e-12)


def rotation(axis, angle):
    """Rotation matrix about an axis, angle in radians."""
    x, y, z = unit(axis)
    c, s = np.cos(angle), np.sin(angle)
    k = 1 - c
    return np.array([
        [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
        [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
        [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
    ])


def degrees(axis, angle):
    return rotation(axis, np.radians(angle))


def frame(forward, side):
    """An orthonormal frame (as columns) whose first axis is `forward` and whose second is near `side`."""
    x = unit(forward)
    y = unit(np.asarray(side, dtype=float) - x * np.dot(side, x))
    return np.stack([x, y, np.cross(x, y)], axis=1)


def from_to(frame_a, frame_b):
    """The rotation that carries frame a onto frame b."""
    return frame_b @ frame_a.T


def shortest_arc(a, b):
    a, b = unit(a), unit(b)
    axis = np.cross(a, b)
    s, c = np.linalg.norm(axis), np.dot(a, b)
    if s < 1e-9:
        return np.eye(3)
    return rotation(axis / s, np.arctan2(s, c))


def twist_about(matrix, start, end):
    """Splits `matrix` (which turns `start` into `end`) into a swing and the angle of twist about `end`."""
    swing = shortest_arc(start, end)
    twist = matrix @ swing.T
    # The angle of a rotation about `end`.
    side = unit(np.cross(end, [0.3, 0.5, 0.8]))
    turned = twist @ side
    angle = np.arctan2(np.dot(np.cross(side, turned), unit(end)), np.dot(side, turned))
    return swing, angle


def two_bone(root, target, upper, lower, pole):
    """The middle joint of a two-bone limb reaching from `root` to `target`, bent towards `pole`.
    Returns (middle, end): `end` is the target, pulled in if it was out of reach."""
    line = target - root
    reach = min(np.linalg.norm(line), (upper + lower) * 0.999)
    along = unit(line)
    a = (upper * upper - lower * lower + reach * reach) / (2 * reach)
    h = np.sqrt(max(upper * upper - a * a, 0))
    out = unit(np.asarray(pole, dtype=float) - along * np.dot(pole, along))
    return root + along * a + out * h, root + along * reach


# ---------------------------------------------------------------- Skinning

def skin(points, weights, linear, heads_rest, heads_posed):
    """Linear blend skinning. `linear` is B×3×3; a bone carries x to linear·(x − head) + posed head."""
    used = np.nonzero(weights.sum(axis=0) > 0)[0]
    out = np.zeros_like(points)
    for b in used:
        w = weights[:, b]
        rows = np.nonzero(w > 0)[0]
        out[rows] += w[rows, None] * ((points[rows] - heads_rest[b]) @ linear[b].T + heads_posed[b])
    return out


def vertex_normals(points, triangles):
    """Smooth normals, weighted by the area of each triangle."""
    a, b, c = points[triangles[:, 0]], points[triangles[:, 1]], points[triangles[:, 2]]
    face = np.cross(b - a, c - a)
    normals = np.zeros_like(points)
    for k in range(3):
        np.add.at(normals, triangles[:, k], face)
    length = np.linalg.norm(normals, axis=1, keepdims=True)
    return normals / np.where(length > 1e-12, length, 1)


# ---------------------------------------------------------------- Subdivision

def catmull_clark(faces, count, uv_count):
    """One round of Catmull-Clark subdivision of faces given as lists of (vertex, uv) pairs.

    Returns (P, T, quads): `P` (sparse, new points × old points) and `T` (the same for the texture
    coordinates) turn the old arrays into the new ones, so every pose of a mesh is subdivided alike;
    `quads` is an n×4×2 array of (vertex, uv) pairs. Points move as the rules say (open edges keep
    their line); texture coordinates are simply split, so seams stay where they are.
    """
    from scipy import sparse
    F = len(faces)
    sizes = np.array([len(face) for face in faces])
    face_of = np.repeat(np.arange(F), sizes)                      # per corner
    v = np.array([c[0] for face in faces for c in face])
    t = np.array([max(c[1], 0) for face in faces for c in face])
    first = np.concatenate([[0], np.cumsum(sizes)[:-1]])
    position = np.arange(len(v)) - first[face_of]
    following = first[face_of] + (position + 1) % sizes[face_of]   # the next corner round the face
    previous = first[face_of] + (position - 1) % sizes[face_of]

    # Edges of the mesh, and of the texture map.
    pairs = np.sort(np.stack([v, v[following]], axis=1), axis=1)
    edges, edge_of, uses = np.unique(pairs, axis=0, return_inverse=True, return_counts=True)
    edge_of = edge_of.reshape(-1)
    E = len(edges)
    uv_pairs = np.sort(np.stack([t, t[following]], axis=1), axis=1)
    uv_edges, uv_edge_of = np.unique(uv_pairs, axis=0, return_inverse=True)
    uv_edge_of = uv_edge_of.reshape(-1)

    ones = np.ones(len(v))
    face_points = sparse.csr_matrix((1.0 / sizes[face_of], (face_of, v)), shape=(F, count))
    edge_ends = sparse.csr_matrix((np.full(2 * E, 0.5), (np.repeat(np.arange(E), 2), edges.reshape(-1))), shape=(E, count))
    edge_faces = sparse.csr_matrix((ones, (edge_of, face_of)), shape=(E, F))
    inner = uses == 2
    keep = sparse.diags(inner.astype(float))
    edge_points = sparse.diags(np.where(inner, 0.5, 1.0)) @ edge_ends + keep @ (0.25 * edge_faces @ face_points)

    # Old points: inside the mesh by the usual rule, along an open edge by the rule for curves.
    open_ends = np.zeros(count)
    np.add.at(open_ends, edges[~inner].reshape(-1), 1)
    valence = np.zeros(count)
    np.add.at(valence, edges.reshape(-1), 1)
    used = valence > 0
    inside = used & (open_ends == 0)
    along = used & (open_ends == 2)
    n = np.maximum(valence, 1)
    vertex_faces = sparse.csr_matrix((ones, (v, face_of)), shape=(count, F))
    neighbours = sparse.csr_matrix((np.ones(2 * E), (np.concatenate([edges[:, 0], edges[:, 1]]), np.concatenate([edges[:, 1], edges[:, 0]]))), shape=(count, count))
    q = sparse.diags(1.0 / n) @ vertex_faces @ face_points
    r = 0.5 * sparse.identity(count) + 0.5 * sparse.diags(1.0 / n) @ neighbours
    moved = sparse.diags(inside / n) @ (q + 2 * r + sparse.diags(n - 3.0))
    open_edges = edges[~inner]
    line = sparse.csr_matrix((np.ones(2 * len(open_edges)), (np.concatenate([open_edges[:, 0], open_edges[:, 1]]), np.concatenate([open_edges[:, 1], open_edges[:, 0]]))), shape=(count, count))
    curved = sparse.diags(along.astype(float)) @ (0.75 * sparse.identity(count) + 0.125 * line)
    still = sparse.diags((~inside & ~along).astype(float))
    P = sparse.vstack([moved + curved + still, face_points, edge_points]).tocsr()

    uv_face = sparse.csr_matrix((1.0 / sizes[face_of], (face_of, t)), shape=(F, uv_count))
    uv_edge = sparse.csr_matrix((np.full(2 * len(uv_edges), 0.5), (np.repeat(np.arange(len(uv_edges)), 2), uv_edges.reshape(-1))), shape=(len(uv_edges), uv_count))
    T = sparse.vstack([sparse.identity(uv_count), uv_face, uv_edge]).tocsr()

    quads = np.zeros((len(v), 4, 2), dtype=int)
    quads[:, 0] = np.stack([v, t], axis=1)
    quads[:, 1] = np.stack([count + F + edge_of, uv_count + F + uv_edge_of], axis=1)
    quads[:, 2] = np.stack([count + face_of, uv_count + face_of], axis=1)
    quads[:, 3] = np.stack([count + F + edge_of[previous], uv_count + F + uv_edge_of[previous]], axis=1)
    return P, T, quads
