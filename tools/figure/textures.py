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


def write_all(out, name, cfg):
    path = lambda kind: os.path.join(out, f'{name}-{kind}.webp')

    # Skin: the light skin of the pack, made a medium brown.
    skin = load(cfg.texture_of(cfg.SKIN))
    # Lips and other rosy parts are toned down first, or they turn bright salmon on brown skin.
    red, green = skin[..., 0], skin[..., 1]
    rosy = np.clip((red / np.maximum(green, 1e-3) - 1.28) / 0.3, 0, 1)[..., None] * cfg.LIPS[0]
    skin[..., :3] = skin[..., :3] * (1 - rosy) + skin[..., :3] * np.array(cfg.LIPS[1]) * rosy
    # A touch of smoothing: the stubble of the original reads as speckles from a few steps away.
    soft = np.asarray(Image.fromarray(np.round(skin * 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float64) / 255
    skin = skin * 0.55 + soft * 0.45
    save(tinted(skin, cfg.SKIN_TINT), path('skin'), 2048, quality=90)

    # Clothes: plain white, with the folds of the cloth kept as shading and as a normal map.
    clothes = f'clothes/{cfg.CLOTHES}/{cfg.CLOTHES}.mhmat'
    shade = load(cfg.texture_of(clothes, 'aomapTexture'))[..., :3].mean(axis=-1, keepdims=True)
    cloth = np.concatenate([np.repeat(0.62 + 0.36 * shade, 3, axis=-1) * np.array([1.0, 0.995, 0.98]), np.ones_like(shade)], axis=-1)
    save(cloth, path('cloth'), 1024, quality=88)
    # The weave of the cloth is too fine for this size and would sparkle: only the folds are kept.
    normal = Image.open(cfg.texture_of(clothes, 'normalmapTexture')).convert('RGBA').resize((1024, 1024), Image.LANCZOS)
    save(np.asarray(normal.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float64) / 255, path('cloth-normal'), 1024, quality=92)

    # Hair, eyebrows and eyelashes keep their transparency.
    save(tinted(load(cfg.texture_of(f'hair/{cfg.HAIR}/{cfg.HAIR}.mhmat')), cfg.HAIR_TINT), path('hair'), 1024, alpha=True)
    save(tinted(load(cfg.texture_of(f'eyebrows/{cfg.EYEBROWS}/{cfg.EYEBROWS}.mhmat')), (0.5, 0.45, 0.42)), path('eyebrows'), 512, alpha=True, quality=90)
    save(load(cfg.texture_of(f'eyelashes/{cfg.EYELASHES}/{cfg.EYELASHES}.mhmat')), path('eyelashes'), 512, alpha=True, quality=90)
    save(load(cfg.texture_of(cfg.EYE_MATERIAL)), path('eyes'), 512, quality=90)
