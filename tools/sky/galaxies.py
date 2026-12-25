"""The far universe: photographs of real galaxies, and a real deep field for the sky behind them.

    galaxies.webp   4096 x 2048: eight squares of 1024 with the galaxies the film flies past, seven
                    seen face on (to be laid flat and tilted in space) and one square shared by one
                    seen on edge and two ellipticals
    far.webp        2048 x 2048: sixty-four squares of 256 with galaxies of every kind for the
                    thousands in the distance, some of them cut from the Hubble Ultra Deep Field
    deepfield.webp  2048 x 2048: the Hubble Ultra Deep Field itself, for the sky behind everything

Every picture is drawn by adding its light to what is behind it, so each galaxy is cut out on black:
the sky's own glow is taken away and the picture fades out towards the edge of its square.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

from fetch import OUT, photograph

#: The galaxies of galaxies.webp, in the order of its squares. The page knows this order (see NEAR in
#: meditationSpace.js). Options: `centre` and `half` as parts of the picture's width when the galaxy
#: cannot be found by its light alone; `keep` to keep everything in the square, not just the galaxy.
NEAR = [
    ("heic0506a.jpg", {"centre": (0.5, 0.347), "half": 0.5}),   # Messier 51 and its companion: the whole pair
    ("heic0602a.jpg", {}),                      # Messier 101
    ("heic0719a.jpg", {}),                      # Messier 74
    ("eso9845d.jpg", {}),                       # NGC 1232
    ("opo0607a.jpg", {}),                       # NGC 1309
    ("opo0501a.jpg", {"floor": 0.075}),         # NGC 1300, barred
    ("eso0438d.jpg", {}),                       # NGC 1097, barred
]
EDGE_ON = [("eso0525a.jpg", {})]                                 # NGC 4565
ROUND = [("heic1213a.jpg", {}), ("eso0024a.jpg", {})]            # Messier 60 with NGC 4647 (Arp 116), NGC 1316

#: More galaxies for far.webp, after those above.
FAR = [
    "opo0328a.jpg", "heic0604a.jpg", "heic0615a.jpg", "heic1107a.jpg", "heic0711a.jpg", "heic1104a.jpg", "opo9925a.jpg",
    "heic0901a.jpg", "heic0905a.jpg", "opo0221a.jpg", "heic0206a.jpg", "heic0206b.jpg", "heic1208a.jpg",
    "heic1302a.jpg", "opo0324a.jpg", "opo9941a.jpg", "heic1006a.jpg", "heic0710a.jpg", "heic0706a.jpg",
    "opo0624a.jpg", "eso1221a.jpg", "heic0910i.jpg",
]
#: How many galaxies to cut from the Hubble Ultra Deep Field to fill the rest of far.webp.
DEEP = 64 - len(NEAR) - len(EDGE_ON) - len(ROUND) - len(FAR)


def blur(picture, sigma):
    return np.stack([ndimage.gaussian_filter(picture[..., k], sigma) for k in range(picture.shape[-1])], axis=-1)


def shrink(picture, most=1800):
    """A copy no more than `most` across: the photographs are far larger than anything here needs."""
    step = max(1, int(np.ceil(max(picture.shape[:2]) / most)))
    if step == 1:
        return picture
    height, width = picture.shape[0] // step * step, picture.shape[1] // step * step
    return picture[:height, :width].reshape(height // step, step, width // step, step, 3).mean(axis=(1, 3))


def find(picture):
    """Where the galaxy is: the sky's colour, a map of how much of each point is galaxy, its centre, its half-width and its tilt."""
    height, width, _ = picture.shape
    light = picture.mean(axis=2)
    # The sky is the commonest dark value.
    dark = picture[light < np.percentile(light, 30)]
    sky = np.median(dark, axis=0) if len(dark) else np.zeros(3)
    smooth = ndimage.gaussian_filter(np.clip(light - sky.mean(), 0, 1), width * 0.02)
    lit = smooth > 0.07 * smooth.max()
    labels, _ = ndimage.label(lit)
    peak = np.unravel_index(np.argmax(smooth), smooth.shape)
    body = labels == labels[peak]
    yy, xx = np.mgrid[0:height, 0:width]
    weight = smooth * body
    cx, cy = (weight * xx).sum() / weight.sum(), (weight * yy).sum() / weight.sum()
    half = np.hypot(xx[body] - cx, yy[body] - cy).max() * 1.06
    # Its long axis, from the spread of its light.
    dx, dy = xx - cx, yy - cy
    sxx, syy, sxy = (weight * dx * dx).sum(), (weight * dy * dy).sum(), (weight * dx * dy).sum()
    tilt = 0.5 * np.arctan2(2 * sxy, sxx - syy)
    return sky, smooth / smooth.max(), (cx, cy), half, tilt


def cut(name, size, centre=None, half=None, keep=False, turn=None, squash=1.0, floor=0.035):
    """The galaxy of a photograph on black, in a square of `size` (or, with `squash`, a strip that much flatter)."""
    picture = shrink(photograph(name))
    height, width, _ = picture.shape
    sky, glow, found, reach, tilt = find(picture)
    cx, cy = (centre[0] * width, centre[1] * width) if centre else found
    # A galaxy that runs out of its photograph is cut to the round part of it that is there.
    reach = half * width if half else min(reach, 1.12 * min(cx, cy, width - cx, height - cy))
    picture = np.clip((picture - sky) / (1 - sky), 0, 1)
    # Nothing may end at the straight edge of the photograph: fade out towards it.
    yy, xx = np.mgrid[0:height, 0:width]
    edge = np.clip(np.minimum(np.minimum(xx, width - 1 - xx), np.minimum(yy, height - 1 - yy)) / (0.07 * width), 0, 1)
    picture = picture * (edge * edge * (3 - 2 * edge))[..., None]
    # Only the galaxy: fade out where its glow ends, so that neither the sky nor the stars round it are kept.
    if not keep:
        inside = np.clip((glow - floor) / (2.5 * floor), 0, 1)
        picture = picture * (inside * inside * (3 - 2 * inside))[..., None]
    # Cut the square (turned, for a galaxy seen on edge, so that it lies level).
    angle = tilt if turn is None else turn
    out_w, out_h = size, int(round(size * squash))
    u = (np.arange(out_w) + 0.5) / out_w * 2 - 1
    v = ((np.arange(out_h) + 0.5) / out_h * 2 - 1) * squash
    uu, vv = np.meshgrid(u, v)
    c, s = (np.cos(angle), np.sin(angle)) if (turn is not None or squash < 1) else (1.0, 0.0)
    sx, sy = cx + reach * (uu * c - vv * s), cy + reach * (uu * s + vv * c)
    stamp = np.stack([ndimage.map_coordinates(picture[..., k], [sy, sx], order=1, mode="constant", cval=0,
                                              prefilter=False) for k in range(3)], axis=-1)
    # Sampling a large picture into a small square: smooth it first by as much as it shrinks.
    shrinkage = 2 * reach / out_w
    if shrinkage > 1.5:
        soft = blur(picture, shrinkage / 2.4)
        stamp = np.stack([ndimage.map_coordinates(soft[..., k], [sy, sx], order=1, mode="constant", cval=0,
                                                  prefilter=False) for k in range(3)], axis=-1)
    # And fade to black at the rim of the square whatever is still there.
    far = np.hypot(uu, vv / squash) if squash == 1 else np.maximum(np.abs(uu), np.abs(vv / squash))
    rim = np.clip((1 - far) / (0.16 if squash == 1 else 0.3), 0, 1)
    return stamp * (rim * rim * (3 - 2 * rim))[..., None]


def save(picture, name, quality=82):
    Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, quality=quality, method=6)
    print(f"{name} {(OUT / name).stat().st_size / 1e6:.2f} MB")


def near():
    sheet = np.zeros((2048, 4096, 3), dtype=np.float32)
    for index, (name, options) in enumerate(NEAR):
        x, y = index % 4 * 1024, index // 4 * 1024
        sheet[y:y + 1024, x:x + 1024] = cut(name, 1024, **options)
        print(f"  {name}")
    # The last square: a galaxy on edge as a strip of 1024 x 256, and two round ones of 512.
    x, y = 3 * 1024, 1024
    for index, (name, options) in enumerate(EDGE_ON):
        sheet[y + index * 256:y + index * 256 + 256, x:x + 1024] = cut(name, 1024, squash=0.25, **options)
    for index, (name, options) in enumerate(ROUND):
        sheet[y + 512:y + 1024, x + index * 512:x + index * 512 + 512] = cut(name, 512, **options)
    save(sheet, "galaxies.webp")


def deep_field():
    """The Hubble Ultra Deep Field: ten thousand galaxies in a patch of sky a tenth the width of the Moon."""
    field = photograph("heic0406a.jpg")
    # The mosaic is a tilted square on black: keep the largest upright square that is all sky.
    height, width, _ = field.shape
    side = int(min(height, width) * 0.69)
    top, left = (height - side) // 2, (width - side) // 2
    field = field[top:top + side, left:left + side]
    sky = np.median(field.reshape(-1, 3)[::17], axis=0)
    field = np.clip((field - sky * 0.9) / (1 - sky * 0.9), 0, 1)
    small = np.asarray(Image.fromarray((field * 255 + 0.5).astype(np.uint8)).resize((2048, 2048), Image.Resampling.LANCZOS), dtype=np.float32) / 255
    save(small, "deepfield.webp", quality=80)
    return field


def far(field):
    """Sixty-four small galaxies: those of the other sheet again, more of every kind, and real far ones from the deep field."""
    stamps = [cut(name, 256, **options) for name, options in NEAR]
    stamps += [cut(name, 256, squash=0.25, **options) for name, options in EDGE_ON]
    stamps += [cut(name, 256, **options) for name, options in ROUND]
    stamps += [cut(name, 256) for name in FAR]
    # The largest galaxies of the deep field, each in a square of its own.
    light = ndimage.gaussian_filter(field.mean(axis=2), 2.5)
    labels, count = ndimage.label(light > 0.11)
    sizes = ndimage.sum(np.ones_like(light), labels, index=np.arange(1, count + 1))
    places = ndimage.find_objects(labels)
    found = 0
    for index in np.argsort(-sizes):
        if found == DEEP:
            break
        place = places[index]
        tall, wide = place[0].stop - place[0].start, place[1].stop - place[1].start
        cy, cx = (place[0].start + place[0].stop) / 2, (place[1].start + place[1].stop) / 2
        reach = int(max(tall, wide) * 0.95 + 6)
        if cy - reach < 0 or cx - reach < 0 or cy + reach > field.shape[0] or cx + reach > field.shape[1]:
            continue
        patch = field[int(cy - reach):int(cy + reach), int(cx - reach):int(cx + reach)]
        # A star of our own galaxy is a hard white point with spikes: its middle is burnt out. Leave those.
        if (patch.min(axis=2) > 0.97).sum() > 12:
            continue
        stamp = np.asarray(Image.fromarray((patch * 255 + 0.5).astype(np.uint8)).resize((256, 256), Image.Resampling.LANCZOS), dtype=np.float32) / 255
        v, u = np.mgrid[0:256, 0:256]
        rim = np.clip((1 - np.hypot(u - 127.5, v - 127.5) / 128) / 0.3, 0, 1)
        stamps.append(stamp * (rim * rim * (3 - 2 * rim))[..., None])
        found += 1
    sheet = np.zeros((2048, 2048, 3), dtype=np.float32)
    for index, stamp in enumerate(stamps[:64]):
        x, y = index % 8 * 256, index // 8 * 256
        offset = (256 - stamp.shape[0]) // 2
        sheet[y + offset:y + offset + stamp.shape[0], x:x + 256] = stamp
    save(sheet, "far.webp")
    print(f"  {len(stamps)} galaxies, {found} of them from the deep field")


if __name__ == "__main__":
    near()
    far(deep_field())
