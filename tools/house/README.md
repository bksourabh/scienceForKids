# The house's surfaces

`build.py` makes the pictures in `docs/home/` that the website's guided meditation lays over the house:
floorboards, plaster, roof tiles, grass, stone and the weave of the rug, cushion and curtains.

They are photographed surfaces from [Poly Haven](https://polyhaven.com), all released as CC0 (public domain).
Each surface has up to three pictures:

| File | What it holds |
| --- | --- |
| `<name>-colour.webp` | what the surface looks like |
| `<name>-normal.webp` | its fine relief, as a normal map |
| `<name>-arm.webp` | how shaded (red), rough (green) and metallic (blue) each point is |

`docs/js/scene/meditationHome.js` first paints every surface itself, so the house can be shown at once, and
swaps in each photographed surface as it arrives (`dress`).

## Running it

```sh
python3 -m venv tools/house/.venv
tools/house/.venv/bin/pip install -r tools/house/requirements.txt
tools/house/.venv/bin/python tools/house/build.py
```

The downloads (about 100 MB) are kept in `tools/house/.cache`, which is not committed.
To change a surface, edit `SURFACES` at the top of `build.py`: the name the house uses, Poly Haven's name for
the surface, the size in pixels and which of the three pictures are wanted.
