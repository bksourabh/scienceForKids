"""Our galaxy seen from outside: a real photograph of a barred spiral very like it.

Nobody can photograph the Milky Way from outside. Messier 83 is one of the nearest galaxies of its
kind, a barred spiral seen almost face on, and ESO's own caption calls it "quite similar to our
own galaxy". ESO's photograph of it (Wide Field Imager, La Silla) is cleaned here: the stars of
our own galaxy that lie in front of it are taken out, the sky around it is made black, and it is
centred in a square.

    galaxy.webp     4096 x 4096
    galaxy-2k.webp  2048 x 2048, for phones
"""
import numpy as np
from PIL import Image
from scipy import ndimage

from fetch import OUT, photograph

#: Half the side of the square cut from the photograph, in its pixels, and how far from the middle
#: the bright disc reaches. The page draws the picture REACH times as wide as the galaxy's radius.
HALF, DISC = 1650, 1300
REACH = HALF / DISC
#: The sky behind the galaxy in the photograph.
SKY = np.array([0.026, 0.029, 0.016], dtype=np.float32)


def blur(picture, sigma):
    return np.stack([ndimage.gaussian_filter(picture[..., k], sigma) for k in range(picture.shape[-1])], axis=-1)


def without_stars(picture, centre):
    """The photograph with the foreground stars filled in from what is round them.

    In this photograph a star of our own galaxy is a round disc burnt out to white. So are the
    hearts of a few of M83's own glowing clouds: those lose only their burnt-out middle.
    """
    burnt = picture.min(axis=2) > 0.86
    labels, count = ndimage.label(burnt)
    places = ndimage.find_objects(labels)
    hole = np.zeros(picture.shape[:2], dtype=bool)
    yy, xx = np.mgrid[0:picture.shape[0], 0:picture.shape[1]]
    stars = 0
    for index, place in enumerate(places, start=1):
        blob = labels[place] == index
        area = blob.sum()
        height, width = blob.shape
        cy, cx = place[0].start + height / 2, place[1].start + width / 2
        if area < 6 or np.hypot(cx - centre[0], cy - centre[1]) < 120:
            continue   # a speck, or the heart of the galaxy itself
        radius = max(height, width) / 2
        great = area > 150 and np.hypot(cx - centre[0], cy - centre[1]) > 250
        if not great and (area < 0.62 * np.pi * radius * radius or min(height, width) < 0.7 * max(height, width)):
            continue   # not round
        # Its glow reaches well beyond the burnt-out disc (and a very bright star has spikes as well).
        reach = radius * (2.6 if great else 2.1) + (14 if great else 5)
        y0, y1 = max(int(cy - 1.5 * reach - 1), 0), min(int(cy + 1.5 * reach + 2), picture.shape[0])
        x0, x1 = max(int(cx - 1.5 * reach - 1), 0), min(int(cx + 1.5 * reach + 2), picture.shape[1])
        away = np.hypot(xx[y0:y1, x0:x1] - cx, yy[y0:y1, x0:x1] - cy)
        # One of M83's own glowing clouds has more pink cloud all round it: leave those alone.
        ring = picture[y0:y1, x0:x1][(away > 1.1 * reach) & (away < 1.5 * reach)]
        if not great and len(ring) and ring[:, 0].mean() > 0.42 and ring[:, 0].mean() > 1.16 * ring[:, 1].mean():
            continue
        hole[y0:y1, x0:x1] |= away < reach
        stars += 1
    print(f"  {stars} stars taken out")
    # Fill each hole from its surroundings: a blur that counts only what is not in a hole.
    kept = (~hole).astype(np.float32)
    filled = picture.copy()
    todo = hole.copy()
    for sigma in (6, 14, 34, 80, 180):
        weight = ndimage.gaussian_filter(kept, sigma)
        around = blur(picture * kept[..., None], sigma) / np.maximum(weight, 1e-4)[..., None]
        ready = todo & (weight > (0.08 if sigma < 180 else 0))
        filled[ready] = around[ready]
        todo &= ~ready
    # A filled patch is smooth; give it the grain of the picture beside it.
    grain = picture - blur(picture, 3)
    filled = np.where(hole[..., None], np.clip(filled + np.roll(grain, (41, 57), axis=(0, 1)), 0, 1), filled)
    # Soften the rim of each patch into the picture.
    edge = ndimage.gaussian_filter(hole.astype(np.float32), 2.5)[..., None]
    return picture * (1 - edge) + filled * edge


def build():
    picture = photograph("eso0825a.tif")
    light = ndimage.gaussian_filter(picture.mean(axis=2), 12)
    cy, cx = np.unravel_index(np.argmax(light), light.shape)
    print(f"  the heart of the galaxy is at {cx}, {cy}")
    picture = without_stars(picture, (cx, cy))
    picture = picture[cy - HALF:cy + HALF, cx - HALF:cx + HALF]
    # Black sky: take the sky's own glow away, and let the galaxy fade out where its light ends.
    picture = np.clip((picture - SKY) / (1 - SKY), 0, 1)
    yy, xx = np.mgrid[-HALF:HALF, -HALF:HALF]
    far = np.hypot(xx, yy) / HALF
    glow = ndimage.gaussian_filter(picture.mean(axis=2), 30)
    inside = np.clip((glow - 0.012) / 0.03, 0, 1) * np.clip((1 - far) / 0.26, 0, 1)
    inside = inside * inside * (3 - 2 * inside)
    picture = picture * inside[..., None]
    # The bar and the bulge are old stars, and warm; this photograph shows them rather pale.
    warm = np.exp(-(far * REACH / 0.42) ** 2)[..., None]
    picture = np.clip(picture * (1 + warm * np.array([0.05, -0.02, -0.16], dtype=np.float32)), 0, 1)

    large = Image.fromarray((picture * 255 + 0.5).astype(np.uint8)).resize((4096, 4096), Image.Resampling.LANCZOS)
    large.save(OUT / "galaxy.webp", quality=82, method=6)
    large.resize((2048, 2048), Image.Resampling.LANCZOS).save(OUT / "galaxy-2k.webp", quality=82, method=6)
    for name in ("galaxy.webp", "galaxy-2k.webp"):
        print(f"{name} {(OUT / name).stat().st_size / 1e6:.2f} MB")
    print(f"  the page draws it {REACH:.3f} times as wide as the galaxy's radius")


if __name__ == "__main__":
    build()
