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

Nothing else is added from outside. The fine grain of the skin and the weave of the cloth are small
repeating pictures that `textures.py` works out itself, and the shading in the creases is measured
from the figure's own shape.

## Set-up (once)

Needs Python 3.10 or newer.

```sh
python3 -m venv tools/figure/.venv
tools/figure/.venv/bin/pip install -r tools/figure/requirements.txt
```

Besides numpy and Pillow this installs scipy (for smoothing the mesh), and trimesh with embreex (for
casting the rays that measure the shading). They are used only here, never by the website.

## Use

```sh
tools/figure/.venv/bin/python tools/figure/build.py           # everything (the first run downloads the assets)
tools/figure/.venv/bin/python tools/figure/build.py --quick   # the mesh only; the textures stay as they are
```

- `build.py` holds the choices at the top: the shape of the body and face, which skin, hair, eyebrows and
  clothes are used, and `POSE`, which says where the ankles, knees and hands go. It shapes the base mesh,
  poses it with the skeleton, fits the hair and clothes to it, and writes the files below.
  `FIGURE_HAIR=short04 … build.py` tries another hair style of the pack without editing the file,
  `FIGURE_CLOTHES=…` other clothes, and `FIGURE_OUT=/some/folder` writes somewhere other than
  `docs/models/`, to look at a change before the website gets it.
- `mh.py` reads MakeHuman's files and does the geometry: targets, proxies, skinning, and the
  smoothing that divides every face of the mesh in four (Catmull-Clark).
- `bake.py` measures, for each vertex, how much of the sky it can see (creases, nostrils and the
  cloth under the arms are darker), how thin the flesh is there (ears and fingers let light through)
  and how far it lies under the hair.
- `textures.py` turns the pack's pictures into the site's: the skin is made a medium brown and the
  clothes plain white, keeping the folds of the cloth. It also makes the two repeating pictures.

The steps, in order: shape the base mesh; pose the skeleton (eyes closed and open, breathed in and
out); fit hair and clothes; take the turned-down collar off the shirt, so that it is worn as a short
kurta, and let the cloth out a little; smooth body, clothes and eyes; press the legs a little way
into the seat (`SINK`); measure the shading; write the files.

## What is written

| File in `docs/models/` | What |
| --- | --- |
| `meditator.json` | The list of meshes, where each one's numbers are in the binary file, and a few measurements (the point between the eyebrows, the tip of the nose, the height of the crown, the middle of the hips, the size, how far the legs sink into the seat). |
| `meditator.bin` | Positions, normals, texture coordinates and triangles of seven meshes (body, clothes, hair, eyebrows, eyelashes, eyes, and the clear surface of the eyes), the measured shading of body, clothes, hair and eyes (`tone`: four numbers a vertex), and two morphs: `open` (the eyes) and `breath`. |
| `meditator-*.webp` | Textures: skin and its fine grain, cloth with its normal map and its weave, hair, eyebrows, eyelashes, eyes. |

The figure is in metres, sits on y = 0, faces +Z, and its origin is on the seat straight below the
middle of the head. The seat is taken to be soft: where the legs rest on it they go a little below
y = 0 (at most `sink`, 12 mm). It is stored with the eyes closed; the `open` morph opens them.

The file's layout and the loader go together (`"version": 2`): after changing what `build.py` writes,
change `docs/js/scene/meditationFigure.js` to match, and put both on the website at the same time.

## Looking at it

There is no viewer in the repository. To check a change, open the meditation on the website
(`#/meditation?t=40` is a close view of the face, `?t=16` the whole figure).
