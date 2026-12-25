#!/usr/bin/env python3
"""Makes the Earth's pictures for the website's guided meditation: docs/earth.

The meditation flies away from the Earth with the whole globe filling the screen, so it uses
sharper maps than the rest of the site (docs/textures, which the iPhone app shares), and two more:
where the water is, so that the sea can shine, and the relief of the land.

They come from Solar System Scope's 8k set (CC BY 4.0), the same source as docs/textures:

    day     what the ground looks like in daylight
    clouds  the clouds, white on black
    night   the lights of cities, white on black
    water   white where there is sea
    relief  the lie of the land, as a normal map

Run it with any Python that has Pillow, for example the house's:

    tools/house/.venv/bin/python tools/earth/build.py

Downloads are kept in tools/earth/.cache (about 30 MB, not committed).
"""

from pathlib import Path
import sys
import urllib.request

from PIL import Image

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache"
OUT = HERE.parent.parent / "docs" / "earth"
SOURCE = "https://www.solarsystemscope.com/textures/download/"

# name: (file, width, grey?, quality)
MAPS = {
    "day": ("8k_earth_daymap.jpg", 4096, False, 86),
    "clouds": ("8k_earth_clouds.jpg", 4096, True, 80),
    "night": ("8k_earth_nightmap.jpg", 4096, True, 82),
    "water": ("8k_earth_specular_map.tif", 2048, True, 80),
    "relief": ("8k_earth_normal_map.tif", 2048, False, 88),
}

Image.MAX_IMAGE_PIXELS = None


def fetch(name: str) -> Path:
    CACHE.mkdir(exist_ok=True)
    path = CACHE / name
    if not path.exists() or path.stat().st_size < 100_000:
        print(f"  fetching {name}")
        request = urllib.request.Request(SOURCE + name, headers={"User-Agent": "texture-fetch/1.0"})
        with urllib.request.urlopen(request, timeout=600) as response:
            path.write_bytes(response.read())
    return path


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (file, width, grey, quality) in MAPS.items():
        picture = Image.open(fetch(file))
        if picture.mode not in ("RGB", "L"):
            # 16-bit and palette pictures: bring them to 8 bits a channel.
            picture = picture.point(lambda v: v / 256).convert("L") if picture.mode.startswith("I") else picture.convert("RGB")
        picture = picture.convert("L" if grey else "RGB")
        picture = picture.resize((width, width // 2), Image.LANCZOS)
        target = OUT / f"{name}.webp"
        picture.save(target, "WEBP", quality=quality, method=6)
        size = target.stat().st_size
        total += size
        print(f"{target.name:14} {width}x{width // 2}  {size / 1000:6.0f} kB   from {file}")
    print(f"{total / 1e6:.1f} MB in {OUT.relative_to(HERE.parent.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
