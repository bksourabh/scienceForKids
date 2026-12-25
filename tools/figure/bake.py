"""Light that cannot be worked out while the film plays is measured here once, for every vertex:
how much of the sky each point of the figure can see (creases, nostrils, the folds of cloth, where
cloth meets skin), how thin the flesh is there (ears, the wings of the nose, fingers) and where the
hair covers the skin. Rays are cast with Embree; everything is in metres."""
import numpy as np
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector


def _caster(points, triangles):
    return RayMeshIntersector(trimesh.Trimesh(points, triangles, process=False))


def _directions(count, seed=7):
    """Directions over the upper half of a sphere, more of them near the top (cosine weighted)."""
    random = np.random.default_rng(seed)
    u, v = random.random(count), random.random(count)
    # Stratified in both: a jittered grid gives a smoother result than plain random numbers.
    side = int(np.ceil(np.sqrt(count)))
    cells = np.stack(np.meshgrid(np.arange(side), np.arange(side)), axis=-1).reshape(-1, 2)[:count]
    u, v = (cells[:, 0] + u) / side, (cells[:, 1] + v) / side
    r, angle = np.sqrt(u), 2 * np.pi * v
    return np.stack([r * np.cos(angle), r * np.sin(angle), np.sqrt(np.maximum(1 - u, 0))], axis=1)


def _frames(normals):
    """Two directions square to each normal: (n×3, n×3)."""
    helper = np.where(np.abs(normals[:, 0:1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])
    a = np.cross(normals, helper)
    # (A vertex that no triangle uses has no normal; what is measured there is never read.)
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12)
    return a, np.cross(normals, a)


def _distances(caster, origins, directions, chunk=2_000_000):
    """How far each ray goes before it hits something (inf if it never does)."""
    out = np.full(len(origins), np.inf)
    for start in range(0, len(origins), chunk):
        o, d = origins[start:start + chunk], directions[start:start + chunk]
        where, ray, _ = caster.intersects_location(o, d, multiple_hits=False)
        out[start + ray] = np.linalg.norm(where - o[ray], axis=1)
    return out


def _cast(caster, points, normals, rays, lift, inward=False, turn_seed=3):
    """Casts `rays` rays from every point about its normal. Returns distances, n×rays."""
    count = len(points)
    base = _directions(rays)
    a, b = _frames(normals)
    # Each point turns the set of directions by its own angle, so that neighbours do not share a pattern.
    angle = np.random.default_rng(turn_seed).random(count) * 2 * np.pi
    c, s = np.cos(angle)[:, None], np.sin(angle)[:, None]
    x = base[None, :, 0] * c - base[None, :, 1] * s
    y = base[None, :, 0] * s + base[None, :, 1] * c
    z = base[None, :, 2] * np.ones((count, 1))
    sign = -1.0 if inward else 1.0
    directions = x[..., None] * a[:, None] + y[..., None] * b[:, None] + sign * z[..., None] * normals[:, None]
    origins = np.repeat(points + sign * normals * lift, rays, axis=0)
    return _distances(caster, origins, directions.reshape(-1, 3)).reshape(count, rays)


def occlusion(caster, points, normals, reach=0.09, rays=144, lift=0.0006):
    """The share of the sky a point sees, 0...1. What is further than `reach` does not count, and
    what is nearer counts for less the further it is: wide shadows are left to the film's own lights."""
    far = _cast(caster, points, normals, rays, lift)
    seen = np.clip(far / reach, 0, 1) ** 0.7
    return seen.mean(axis=1)


def thinness(caster, points, normals, thin=0.002, thick=0.014, rays=24):
    """1 where the flesh behind a point is thin enough for light to come through, 0 where it is thick."""
    through = _cast(caster, points, normals, rays, 0.0004, inward=True, turn_seed=5)
    depth = np.median(np.where(np.isfinite(through), through, thick * 4), axis=1)
    x = np.clip((thick - depth) / (thick - thin), 0, 1)
    return x * x * (3 - 2 * x)


def covered(caster, points, normals, reach=0.02, rays=32):
    """The share of rays from a point that soon meet the hair: 1 under the hair, fading at its edge."""
    far = _cast(caster, points, normals, rays, 0.0002, turn_seed=11)
    return (far < reach).mean(axis=1)


def smooth(values, triangles, rounds=1, amount=0.5):
    """Evens a measured value out over neighbouring vertices: the rays leave a little grain."""
    count = len(values)
    edges = np.unique(np.sort(np.concatenate([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]]), axis=1), axis=0)
    degree = np.zeros(count)
    np.add.at(degree, edges.reshape(-1), 1)
    degree = np.maximum(degree, 1)
    out = values.astype(float).copy()
    for _ in range(rounds):
        total = np.zeros(count)
        np.add.at(total, edges[:, 0], out[edges[:, 1]])
        np.add.at(total, edges[:, 1], out[edges[:, 0]])
        out += (total / degree - out) * amount
    return out


def scene(parts, floor=True, size=3.0):
    """One caster for several (points, triangles) meshes, and optionally the floor (y = 0)."""
    points, triangles, offset = [], [], 0
    for p, t in parts:
        points.append(p)
        triangles.append(t + offset)
        offset += len(p)
    if floor:
        points.append(np.array([[-size, 0, -size], [size, 0, -size], [size, 0, size], [-size, 0, size]], dtype=float))
        triangles.append(np.array([[0, 2, 1], [0, 3, 2]]) + offset)
    return _caster(np.concatenate(points), np.concatenate(triangles))
