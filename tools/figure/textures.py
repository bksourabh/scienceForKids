"""The figure's textures: MakeHuman's own, graded, resized and saved as WebP."""
import os

import numpy as np
from PIL import Image, ImageFilter



def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def load(path):
    return np.asarray(Image.open(path).convert('RGBA'), dtype=np.float64) / 255


def save(pixels, path, size, alpha=False, quality=86):
    image = Image.fromarray(np.round(np.clip(pixels, 0, 1) * 255).astype(np.uint8), 'RGBA')
    if not alpha:
        image = image.convert('RGB')
    if image.size[0] != size:
        image = image.resize((size, size), Image.LANCZOS)
    image.save(path, 'WEBP', quality=quality, method=6, exact=True)
    print(os.path.basename(path), f'{os.path.getsize(path) / 1e3:.0f} kB')


def tinted(pixels, tint, gain=1.0):
    out = pixels.copy()
    out[..., :3] = to_srgb(to_linear(pixels[..., :3]) * np.array(tint) * gain)
    return out


def tiling_noise(size, falloff, seed):
    """Noise that repeats without a seam: random numbers with their fine detail turned down by `falloff`."""
    random = np.random.default_rng(seed)
    spectrum = np.fft.fft2(random.standard_normal((size, size)))
    fx, fy = np.meshgrid(np.fft.fftfreq(size) * size, np.fft.fftfreq(size) * size)
    spectrum *= 1 / np.maximum(np.hypot(fx, fy), 1) ** falloff
    noise = np.fft.ifft2(spectrum).real
    return (noise - noise.mean()) / noise.std()


def normals_of(height, strength):
    """A height field that repeats, as a normal map (RGBA, 0...1)."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    n = np.stack([-dx, dy, np.ones_like(dx)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.concatenate([n * 0.5 + 0.5, np.ones_like(dx)[..., None]], axis=-1)


def skin_detail(size=512, cells=44, seed=5):
    """The fine grain of skin: pores, each a small pit, and the faint lines that run between them."""
    random = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size].astype(np.float64)
    step = size / cells
    height = np.zeros((size, size))
    nearest = np.full((size, size), 1e9)
    second = np.full((size, size), 1e9)
    for i in range(cells):
        for j in range(cells):
            cx, cy = (i + 0.15 + 0.7 * random.random()) * step, (j + 0.15 + 0.7 * random.random()) * step
            # Distances wrap round the edges, so the picture repeats.
            dx = np.abs(x - cx); dx = np.minimum(dx, size - dx)
            dy = np.abs(y - cy); dy = np.minimum(dy, size - dy)
            near = (dx < step * 2) & (dy < step * 2)
            d = np.hypot(dx[near], dy[near])
            pit = 0.5 + random.random()
            height[near] -= pit * np.exp(-(d / (step * 0.2)) ** 2)
            closer = d < nearest[near]
            second[near] = np.where(closer, nearest[near], np.minimum(second[near], d))
            nearest[near] = np.where(closer, d, nearest[near])
    # The skin stands up a little in the middle of each cell and dips along the lines between cells.
    lines = np.clip((second - nearest) / step, 0, 0.5)
    height += 0.9 * lines + 0.22 * tiling_noise(size, 1.2, seed + 1)
    return normals_of(height, 1.5)


def cloth_weave(size=256, threads=32):
    """Plain woven cotton: threads going over and under one another."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float64)
    u, v = x / size * threads, y / size * threads
    over = (np.floor(u) + np.floor(v)) % 2
    warp = np.abs(np.sin(np.pi * u)) * (0.55 + 0.45 * np.abs(np.sin(np.pi * v * 0.5 + np.pi / 4)))
    weft = np.abs(np.sin(np.pi * v)) * (0.55 + 0.45 * np.abs(np.sin(np.pi * u * 0.5 + np.pi / 4)))
    height = np.where(over > 0, np.maximum(warp, weft * 0.7), np.maximum(weft, warp * 0.7))
    height = height + 0.12 * tiling_noise(size, 0.6, 9)
    return normals_of(height, 1.6)


def write_all(out, name, cfg):
    path = lambda kind: os.path.join(out, f'{name}-{kind}.webp')

    # Skin: the light skin of the pack, made a medium brown.
    skin = load(cfg.texture_of(cfg.SKIN))
    # Lips and other rosy parts are toned down first, or they turn bright salmon on brown skin.
    red, green = skin[..., 0], skin[..., 1]
    rosy = np.clip((red / np.maximum(green, 1e-3) - 1.28) / 0.3, 0, 1)[..., None] * cfg.LIPS[0]
    skin[..., :3] = skin[..., :3] * (1 - rosy) + skin[..., :3] * np.array(cfg.LIPS[1]) * rosy
    save(tinted(skin, cfg.SKIN_TINT), path('skin'), 2048, quality=92)
    save(skin_detail(), path('skin-detail'), 512, quality=92)
    save(cloth_weave(), path('cloth-weave'), 256, quality=92)

    # Clothes: plain white, with the folds of the cloth kept as shading and as a normal map.
    clothes = f'clothes/{cfg.CLOTHES}/{cfg.CLOTHES}.mhmat'
    # The garment's own shading map was made standing up; a little of it is kept for the small
    # creases, and the shade of the sitting figure is measured afresh (see bake.py).
    shade = load(cfg.texture_of(clothes, 'aomapTexture'))[..., :3].mean(axis=-1, keepdims=True)
    cloth = np.concatenate([np.repeat(0.8 + 0.18 * shade, 3, axis=-1) * np.array([1.0, 0.995, 0.98]), np.ones_like(shade)], axis=-1)
    save(cloth, path('cloth'), 1024, quality=88)
    # The weave painted into the garment's normal map is too fine to survive being made smaller and
    # would sparkle: it is smoothed away here, leaving the folds, and the threads are put back by a
    # small repeating map (see cloth_weave).
    normal = Image.open(cfg.texture_of(clothes, 'normalmapTexture')).convert('RGBA')
    normal = normal.filter(ImageFilter.GaussianBlur(3.0 * normal.size[0] / 4096))
    save(np.asarray(normal, dtype=np.float64) / 255, path('cloth-normal'), 2048, quality=88)

    # Hair, eyebrows and eyelashes keep their transparency.
    save(tinted(load(cfg.texture_of(f'hair/{cfg.HAIR}/{cfg.HAIR}.mhmat')), cfg.HAIR_TINT), path('hair'), 1024, alpha=True)
    save(tinted(load(cfg.texture_of(f'eyebrows/{cfg.EYEBROWS}/{cfg.EYEBROWS}.mhmat')), (0.5, 0.45, 0.42)), path('eyebrows'), 512, alpha=True, quality=90)
    save(load(cfg.texture_of(f'eyelashes/{cfg.EYELASHES}/{cfg.EYELASHES}.mhmat')), path('eyelashes'), 512, alpha=True, quality=90)
    save(load(cfg.texture_of(cfg.EYE_MATERIAL)), path('eyes'), 512, quality=90)
