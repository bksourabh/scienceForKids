# Figure tools

Builds the person who meditates on the website: a realistic figure in plain white clothes, sitting
cross-legged with their hands on their knees. The result is kept in `docs/models/` and loaded by
`docs/js/scene/meditationFigure.js`. Run this again only to change how the figure looks or sits.

## Where the figure comes from

Everything is made from [MakeHuman](http://www.makehumancommunity.org)'s own assets, which its makers
released as **CC0** (public domain) in September 2020:

- the base mesh, skeleton, bone weights and shape targets, from the MakeHuman repository on GitHub
  (`makehumancommunity/makehuman`, under `makehuman/data/`; see section C of its `LICENSE.md`);
- skin, hair, eyebrows, eyelashes, eyes and clothes, from the "MakeHuman system assets" pack
  (`makehuman_system_assets_cc0.zip` on files2.makehumancommunity.org).

`fetch.py` downloads only the files that are used (about 25 MB) into `tools/figure/.cache/`, and stops
if one of them does not say it is CC0.

## Set-up (once)

Needs Python 3.10 or newer.

```sh
python3 -m venv tools/figure/.venv
tools/figure/.venv/bin/pip install -r tools/figure/requirements.txt
```

## Use

```sh
tools/figure/.venv/bin/python tools/figure/build.py           # everything (the first run downloads the assets)
tools/figure/.venv/bin/python tools/figure/build.py --quick   # the mesh only; the textures stay as they are
```

- `build.py` holds the choices at the top: the shape of the body and face, which skin, hair, eyebrows and
  clothes are used, and `POSE`, which says where the ankles, knees and hands go. It shapes the base mesh,
  poses it with the skeleton, fits the hair and clothes to it, and writes the files below.
  `FIGURE_HAIR=short04 … build.py` tries another hair style of the pack without editing the file.
- `mh.py` reads MakeHuman's files and does the geometry: targets, proxies, skinning.
- `textures.py` turns the pack's pictures into the site's: the skin is made a medium brown and the
  clothes plain white, keeping the folds of the cloth.

## What is written

| File in `docs/models/` | What |
| --- | --- |
| `meditator.json` | The list of meshes, where each one's numbers are in the binary file, and a few measurements (the point between the eyebrows, the height of the crown, the size). |
| `meditator.bin` | Positions, normals, texture coordinates and triangles of six meshes (body, clothes, hair, eyebrows, eyelashes, eyes), and two morphs: `open` (the eyes) and `breath`. |
| `meditator-*.webp` | Textures: skin, cloth and its normal map, hair, eyebrows, eyelashes, eyes. |

The figure is in metres, sits on y = 0, faces +Z, and its origin is on the floor straight below the
middle of the head. It is stored with the eyes closed; the `open` morph opens them.

## Looking at it

There is no viewer in the repository. To check a change, open the meditation on the website
(`#/meditation?t=40` is a close view of the face, `?t=16` the whole figure).
