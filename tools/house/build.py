"""Fetches the photographed surfaces of the meditation's house and packs them for the website.

    tools/house/.venv/bin/python tools/house/build.py

The surfaces are photo scans from Poly Haven (https://polyhaven.com), which gives all its assets
to the public domain (CC0). Each is downloaded once into tools/house/.cache, resized, and written
as WebP into docs/home/:

    <name>-colour.webp   what the surface looks like, in sRGB
    <name>-normal.webp   the fine relief of the surface (OpenGL convention: green points up)
    <name>-arm.webp      red: how shaded its crevices are, green: how rough it is, blue: how metallic

docs/js/scene/meditationHome.js loads them by these names.
"""
import io
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache"
OUT = HERE.parent.parent / "docs" / "home"
API = "https://api.polyhaven.com/files/"
AGENT = {"User-Agent": "house-textures/1.0"}

#: name used by the website → (Poly Haven asset, size in pixels, which maps are wanted)
SURFACES = {
    "floor": ("wood_floor_worn", 1024, ("colour", "normal", "arm")),
    "deck": ("wood_floor_deck", 1024, ("colour", "normal", "arm")),
    "wall": ("plastered_wall", 1024, ("colour", "normal", "arm")),
    "outside": ("white_plaster_02", 1024, ("colour", "normal", "arm")),
    "roof": ("clay_roof_tiles_02", 1024, ("colour", "normal", "arm")),
    "grass": ("leafy_grass", 512, ("colour", "normal", "arm")),
    "wood": ("wood_table_worn", 512, ("colour", "normal", "arm")),
    "stone": ("slate_floor_02", 512, ("colour", "normal", "arm")),
    # Cloth: only the weave is taken; each cloth keeps its own colour.
    "carpet": ("dirty_carpet", 512, ("normal", "arm")),
    "velvet": ("velour_velvet", 512, ("normal",)),
    "linen": ("rough_linen", 512, ("normal",)),
}
#: Poly Haven's name for each map, and how well it is kept when squeezed.
MAPS = {"colour": ("Diffuse", 84), "normal": ("nor_gl", 90), "arm": ("arm", 82)}


def fetch(url, target):
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT)) as reply:
            target.write_bytes(reply.read())
    return target


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (asset, size, maps) in SURFACES.items():
        listing = json.loads(fetch(API + asset, CACHE / f"{asset}.json").read_text())
        for kind in maps:
            source, quality = MAPS[kind]
            # The 2k scan, so that the smaller picture is made from more than it needs.
            entry = listing[source]["2k"]
            kept = entry.get("jpg") or entry["png"]
            original = fetch(kept["url"], CACHE / Path(kept["url"]).name)
            picture = Image.open(io.BytesIO(original.read_bytes())).convert("RGB").resize((size, size), Image.LANCZOS)
            target = OUT / f"{name}-{kind}.webp"
            picture.save(target, "WEBP", quality=quality, method=6)
            total += target.stat().st_size
            print(f"{target.name:22s} {target.stat().st_size / 1000:6.0f} kB   from {asset}")
    print(f"{total / 1e6:.1f} MB in {OUT.relative_to(HERE.parent.parent)}")


if __name__ == "__main__":
    sys.exit(main())
