"""The night sky: the Milky Way as a picture, and the stars as a list of points.

Both come from NASA's Deep Star Maps 2020, which are in galactic coordinates here: the middle of
the map is the centre of our galaxy, galactic longitude grows to the left and the north galactic
pole is at the top.

    milkyway.webp       the soft light of the stars too faint to tell apart, 4096 x 2048
    milkyway-2k.webp    the same at half the size, for phones
    milkyway-band.webp  the band of the Milky Way alone at twice the detail, in two halves, 4096 x 2048
    stars.bin           the brightest stars, brightest first: a heading of 64 bytes, then 6 bytes each
                        (see `write_stars`)
"""
import numpy as np
from PIL import Image
from scipy import ndimage

from fetch import CACHE, OUT, exr

#: How many stars to keep. About 9,000 can be seen without a telescope; a camera sees many more.
STARS = 90000
#: How many stars in the whole sky are brighter than each magnitude (Allen's Astrophysical Quantities,
#: checked against the Yale Bright Star Catalogue). A star's place in the list gives its magnitude.
COUNTS = [(-1.46, 1), (-0.72, 2), (-0.1, 4), (0.5, 10), (1.0, 15), (1.5, 22), (2.0, 48), (2.5, 93), (3.0, 171), (3.5, 300),
          (4.0, 513), (4.5, 925), (5.0, 1602), (5.5, 2830), (6.0, 4800), (6.5, 8500), (7.0, 14300), (7.5, 25000),
          (8.0, 42000), (8.5, 72000), (9.0, 121000), (9.5, 200000)]
#: The very brightest stars flood NASA's map, so their order cannot be told from it. Their magnitudes
#: (Yale Bright Star Catalogue) by where they are: galactic longitude, latitude, magnitude.
BRIGHTEST = [
    (227.23, -8.89, -1.46), (261.21, -25.29, -0.74), (315.73, -0.68, -0.27), (15.05, 69.11, -0.05), (67.45, 19.24, 0.03),
    (162.59, 4.57, 0.08), (209.24, -25.25, 0.13), (213.70, 13.02, 0.34), (290.84, -58.79, 0.46), (199.79, -8.96, 0.50),
    (311.77, 1.25, 0.61), (47.74, -8.91, 0.76), (300.13, -0.36, 0.76), (180.97, -20.25, 0.86), (351.95, 15.06, 0.96),
    (316.11, 50.84, 0.97), (192.23, 23.41, 1.14), (20.49, -64.91, 1.16), (84.28, 1.99, 1.25), (226.43, 48.93, 1.40),
]
#: The picture of the Milky Way is stored this many times brighter than NASA's, to use all of its 256 levels.
GAIN = 5.0
#: How many rows of NASA's 8k map the picture of the band keeps: 1024 of 4096 are 45 degrees.
BAND_ROWS = 1024
#: Magnitudes are stored from MAG_LOW in steps of MAG_STEP.
MAG_LOW, MAG_STEP = -1.6, 0.045


def srgb(linear):
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.power(linear, 1 / 2.4) - 0.055)


def milky_way():
    """The band of the Milky Way with its dust lanes and the two Magellanic Clouds."""
    sky = exr("milkyway_2020_8k_gal.exr").astype(np.float32)
    height, width, _ = sky.shape
    # Half the size. The map is speckled with single faint stars; smoothed, they become the glow
    # they are to the eye, and the page draws sharp stars of its own over it.
    half = sky.reshape(height // 2, 2, width // 2, 2, 3).mean(axis=(1, 3))
    soft = np.stack([ndimage.gaussian_filter(half[..., k], sigma=1.1, mode=("nearest", "wrap")) for k in range(3)], axis=-1)
    # Keep single specks from standing out: nothing may be much brighter than its surroundings.
    around = np.stack([ndimage.gaussian_filter(half[..., k], sigma=6, mode=("nearest", "wrap")) for k in range(3)], axis=-1)
    soft = np.minimum(soft, around * 2.2 + 0.004)
    picture = (srgb(soft * GAIN) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(picture).save(OUT / "milkyway.webp", quality=84, method=6)
    Image.fromarray(picture).resize((2048, 1024), Image.Resampling.LANCZOS).save(OUT / "milkyway-2k.webp", quality=84, method=6)

    # The band itself at NASA's full size: the 45 degrees about the galactic equator, in two halves
    # one above the other (longitude 180 to 0 on top, 0 to -180 below), to fit in 4096 x 2048.
    top = height // 2 - BAND_ROWS // 2
    band = sky[top:top + BAND_ROWS]
    band = np.stack([ndimage.gaussian_filter(band[..., k], sigma=0.8, mode=("nearest", "wrap")) for k in range(3)], axis=-1)
    around = np.stack([ndimage.gaussian_filter(band[..., k], sigma=10, mode=("nearest", "wrap")) for k in range(3)], axis=-1)
    band = np.minimum(band, around * 2.6 + 0.006)
    band = (srgb(band * GAIN) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(np.concatenate([band[:, :width // 2], band[:, width // 2:]], axis=0)).save(OUT / "milkyway-band.webp", quality=76, method=6)
    for name in ("milkyway.webp", "milkyway-2k.webp", "milkyway-band.webp"):
        print(f"{name} {(OUT / name).stat().st_size / 1e6:.2f} MB")


def find_stars():
    """Every star that stands out in NASA's map of the Hipparcos and Tycho stars: where, how bright, what colour."""
    saved = CACHE / "stars-found.npy"
    if saved.exists():
        return np.load(saved)
    sky = exr("hiptyc_2020_16k_gal.exr")
    height, width, _ = sky.shape
    found = []
    strip, margin = 128, 24
    for top in range(0, height, strip):
        low, high = max(top - margin, 0), min(top + strip + margin, height)
        rows = sky[low:high].astype(np.float32)
        latitude = (0.5 - (top + strip / 2) / height) * np.pi
        # Towards the poles the map stretches every star sideways: squeeze the strip so they are round again.
        squeeze = max(np.cos(latitude), 0.01)
        narrow = max(int(round(width * squeeze)), 64)
        if narrow < width:
            rows = np.stack([np.asarray(Image.fromarray(rows[..., k]).resize((narrow, rows.shape[0]), Image.Resampling.BOX)) for k in range(3)], axis=-1)
        # Wrap round the ends, so a star on the seam is found once and whole.
        pad = 24
        rows = np.concatenate([rows[:, -pad:], rows, rows[:, :pad]], axis=1)
        light = rows.sum(axis=2)
        smooth = ndimage.gaussian_filter(light, 1.0)
        peaks = (smooth == ndimage.maximum_filter(smooth, size=5)) & (smooth > 0.011)
        ys, xs = np.nonzero(peaks)
        for y, x in zip(ys, xs):
            if not (pad <= x < pad + narrow) or not (top - low <= y < top - low + strip):
                continue
            # A star bright enough to flood its middle is drawn larger: measure it over a wider patch.
            reach = 5
            if smooth[y, x] > 2.2:
                # The very brightest flood a wide disc: the more of it is white, the wider to look.
                flooded = (light[max(y - 16, 0):y + 17, max(x - 16, 0):x + 17] > 2.9).sum()
                reach = 40 if flooded > 60 else 16
            y0, y1, x0, x1 = max(y - reach, 0), min(y + reach + 1, light.shape[0]), max(x - reach, 0), min(x + reach + 1, light.shape[1])
            patch = light[y0:y1, x0:x1]
            edge = np.concatenate([patch[0], patch[-1], patch[:, 0], patch[:, -1]])
            lit = np.maximum(patch - np.median(edge), 0)
            total = lit.sum()
            if total <= 0:
                continue
            gy, gx = np.mgrid[y0:y1, x0:x1]
            cy, cx = (lit * gy).sum() / total, (lit * gx).sum() / total
            # Its colour, from the part that is not flooded to white.
            colours = rows[y0:y1, x0:x1].reshape(-1, 3)
            clear = (patch.reshape(-1) < 2.4) & (lit.reshape(-1) > 0.15 * lit.max())
            colour = colours[clear].sum(axis=0) if clear.sum() >= 3 else colours.sum(axis=0)
            colour = colour / max(colour.max(), 1e-6)
            longitude = (0.5 - ((cx - pad + 0.5) / narrow)) * 2 * np.pi
            lat = (0.5 - (low + cy + 0.5) / height) * np.pi
            found.append((longitude, lat, total, colour[0], colour[1], colour[2]))
        print(f"\r  rows {top + strip}/{height}: {len(found)} stars", end="", flush=True)
    print()
    found = np.array(found, dtype=np.float32)
    np.save(saved, found)
    return found


def write_stars():
    found = find_stars()
    order = np.argsort(-found[:, 2])
    found = found[order][:STARS]
    # Magnitude from the star's place in the list.
    marks = np.array(COUNTS, dtype=np.float64)
    rank = np.arange(1, len(found) + 1)
    magnitude = np.interp(np.log10(rank), np.log10(marks[:, 1]), marks[:, 0])
    longitude, latitude = np.degrees(found[:, 0]) % 360, np.degrees(found[:, 1])
    for l, b, known in BRIGHTEST:
        apart = np.hypot(((longitude[:200] - l + 180) % 360 - 180) * np.cos(np.radians(b)), latitude[:200] - b)
        if apart.min() < 0.1:
            magnitude[np.argmin(apart)] = known
    order = np.argsort(magnitude, kind="stable")
    found, magnitude = found[order], magnitude[order]
    # Colour as one number, cool (red) to hot (blue), and a table to turn it back into a colour.
    red, blue = found[:, 3], found[:, 5]
    warmth = np.clip((np.log(np.maximum(red, 1e-3) / np.maximum(blue, 1e-3)) + 1.0) / 2.6, 0, 1)
    table = []
    for step in range(16):
        inside = (warmth >= step / 16) & (warmth < (step + 1) / 16 + (step == 15))
        colour = found[inside, 3:6].mean(axis=0) if inside.sum() > 3 else np.array([1, 1, 1])
        table.append([round(float(v), 3) for v in colour / colour.max()])
    data = np.zeros(len(found), dtype=[("lon", "<u2"), ("lat", "<u2"), ("mag", "u1"), ("warmth", "u1")])
    data["lon"] = np.round((found[:, 0] % (2 * np.pi)) / (2 * np.pi) * 65535).astype(np.uint16)
    data["lat"] = np.round((found[:, 1] / np.pi + 0.5) * 65535).astype(np.uint16)
    data["mag"] = np.clip(np.round((magnitude - MAG_LOW) / MAG_STEP), 0, 255).astype(np.uint8)
    data["warmth"] = np.round(warmth * 255).astype(np.uint8)
    # A heading of 64 bytes: "SKY1", how many stars, the lowest magnitude and the step, then the sixteen colours.
    heading = b"SKY1" + np.array([len(found)], dtype="<u4").tobytes() + np.array([MAG_LOW, MAG_STEP], dtype="<f4").tobytes()
    heading += bytes(int(round(v * 255)) for colour in table for v in colour)
    assert len(heading) == 64
    (OUT / "stars.bin").write_bytes(heading + data.tobytes())
    print(f"stars.bin {len(found)} stars, {(OUT / 'stars.bin').stat().st_size / 1e3:.0f} kB; faintest magnitude {magnitude[-1]:.2f}")
    return found, magnitude


if __name__ == "__main__":
    milky_way()
    write_stars()
