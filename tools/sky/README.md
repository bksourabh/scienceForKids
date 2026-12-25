# Sky tools

Builds the sky and deep space of the website's guided meditation from real astronomical data and
photographs. The results are kept in `docs/space/` and loaded by `docs/js/scene/meditationSpace.js`.
Run this again only to change how the sky, our galaxy or the far galaxies look.

## Where everything comes from

- **The night sky**: NASA's *Deep Star Maps 2020* (Ernie Wright, NASA/Goddard Space Flight Center
  Scientific Visualization Studio, <https://svs.gsfc.nasa.gov/4851>), made from the Hipparcos-2,
  Tycho-2 and Gaia DR2 catalogues. Public domain. `sky.py` turns the map of the Milky Way into the
  soft band, and finds the ninety thousand brightest stars in the map of stars: their places,
  brightnesses and colours.
- **Our galaxy from outside**: ESO's photograph of Messier 83 (eso0825a), a barred spiral much like
  our own. CC BY 4.0, credit "ESO". `galaxy.py` takes the stars of our own galaxy out of the picture
  and cuts the galaxy out on black.
- **The far galaxies**: photographs by the Hubble Space Telescope (ESA/Hubble, <https://esahubble.org>)
  and by ESO (<https://www.eso.org>), all CC BY 4.0, and the Hubble Ultra Deep Field for the sky behind
  them. `galaxies.py` cuts each galaxy out on black and gathers them into two sheets.

Every source, with its address and credit line, is listed in `SOURCES` at the top of `fetch.py`; the
same credits are in `docs/THIRD-PARTY-NOTICES.txt`. If you add or drop a picture, change both.

## Set-up (once)

Needs Python 3.10 or newer.

```sh
python3 -m venv tools/sky/.venv
tools/sky/.venv/bin/pip install -r tools/sky/requirements.txt
```

## Building

```sh
cd tools/sky
.venv/bin/python fetch.py      # downloads the sources (about 1.5 GB) into tools/sky/.cache/
.venv/bin/python sky.py        # milkyway.webp, milkyway-2k.webp, milkyway-band.webp, stars.bin
.venv/bin/python galaxy.py     # galaxy.webp, galaxy-2k.webp
.venv/bin/python galaxies.py   # galaxies.webp, far.webp, deepfield.webp
```

`fetch.py` sends nothing but a plain client name (`sky-build/1.0`) to the servers. The first run of
`sky.py` takes a few minutes, most of it finding the stars; what it finds is kept in the cache.

## What is in `docs/space/`

| File | What it is |
| --- | --- |
| `milkyway.webp` | The Milky Way over the whole sky, 4096 x 2048, in galactic coordinates (centre of the galaxy in the middle, longitude growing to the left) |
| `milkyway-2k.webp` | The same at half the size, for phones |
| `milkyway-band.webp` | The band within 22.5 degrees of the galactic equator at twice the detail, in two halves one above the other |
| `stars.bin` | 90,000 stars, brightest first: a heading of 64 bytes (`SKY1`, how many, the magnitude scale, sixteen colours), then six bytes a star (longitude, latitude, magnitude step, colour) |
| `galaxy.webp`, `galaxy-2k.webp` | Messier 83 on black, 4096 and 2048 across, standing in for our galaxy |
| `galaxies.webp` | 4096 x 2048: seven galaxies seen face on in squares of 1024, and in the last square one seen on edge and two ellipticals |
| `far.webp` | 2048 x 2048: sixty-four small galaxies in squares of 256, half of them cut from the Hubble Ultra Deep Field |
| `deepfield.webp` | The Hubble Ultra Deep Field, 2048 x 2048 |

The page knows the order of the squares in `galaxies.webp` and `far.webp` (see `starGalaxy` and
`deepField` in `meditationSpace.js`): if you change `NEAR`, `EDGE_ON`, `ROUND` or `FAR` in
`galaxies.py`, change those to match.
