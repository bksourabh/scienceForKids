"""Downloads what the sky is built from, into tools/sky/.cache/ (not kept in the repository).

Everything is either in the public domain (NASA) or under Creative Commons Attribution 4.0
(ESA/Hubble and ESO), which allows use and changes with the credit given. The credit for each
file is in SOURCES below and in docs/THIRD-PARTY-NOTICES.txt.
"""
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CACHE = HERE / ".cache"
OUT = ROOT / "docs" / "space"

#: A plain name for the servers' logs: no personal details are sent.
AGENT = "sky-build/1.0"

NASA_STAR_MAPS = "https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/"
HUBBLE = "https://cdn.esahubble.org/archives/images/"
ESO = "https://cdn.eso.org/images/"
CC_BY = "CC BY 4.0"

#: file name in the cache -> (address, what it is, credit, licence)
SOURCES = {
    # NASA's Deep Star Maps 2020, by Ernie Wright: https://svs.gsfc.nasa.gov/4851
    "milkyway_2020_8k_gal.exr": (NASA_STAR_MAPS + "milkyway_2020_8k_gal.exr", "the Milky Way without its brighter stars",
                                 "NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC", "public domain"),
    "hiptyc_2020_16k_gal.exr": (NASA_STAR_MAPS + "hiptyc_2020_16k_gal.exr", "the stars of the Hipparcos and Tycho catalogues",
                                "NASA/Goddard Space Flight Center Scientific Visualization Studio", "public domain"),
    # The European Southern Observatory: https://www.eso.org/public/images/<name>/
    "eso0825a.tif": (ESO + "original/eso0825a.tif", "Messier 83", "ESO", CC_BY),
    "eso9845d.jpg": (ESO + "large/eso9845d.jpg", "NGC 1232", "ESO", CC_BY),
    "eso0438d.jpg": (ESO + "publicationjpg/eso0438d.jpg", "NGC 1097", "ESO", CC_BY),
    "eso0525a.jpg": (ESO + "large/eso0525a.jpg", "NGC 4565", "ESO", CC_BY),
    "eso1221a.jpg": (ESO + "publicationjpg/eso1221a.jpg", "Centaurus A", "ESO", CC_BY),
    "eso0024a.jpg": (ESO + "large/eso0024a.jpg", "NGC 1316", "ESO", CC_BY),
    # ESA/Hubble: https://esahubble.org/images/<name>/
    "heic0406a.jpg": (HUBBLE + "publicationjpg/heic0406a.jpg", "the Hubble Ultra Deep Field",
                      "NASA, ESA, and S. Beckwith (STScI) and the HUDF Team", CC_BY),
    "heic0506a.jpg": (HUBBLE + "publicationjpg/heic0506a.jpg", "Messier 51, the Whirlpool",
                      "NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)", CC_BY),
    "heic0602a.jpg": (HUBBLE + "publicationjpg/heic0602a.jpg", "Messier 101", "European Space Agency & NASA. Acknowledgements: Project Investigators for the original Hubble data: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), and Y.-H. Chu (University of Illinois, Urbana). Image processing: Davide De Martin (ESA/Hubble). CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum. NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF", CC_BY),
    "heic0719a.jpg": (HUBBLE + "publicationjpg/heic0719a.jpg", "Messier 74",
                      "NASA, ESA, and The Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration", CC_BY),
    "opo0501a.jpg": (HUBBLE + "publicationjpg/opo0501a.jpg", "NGC 1300", "NASA, ESA, and The Hubble Heritage Team (STScI/AURA)", CC_BY),
    "heic0706a.jpg": (HUBBLE + "large/heic0706a.jpg", "NGC 1672", "NASA, ESA", CC_BY),
    "heic0710a.jpg": (HUBBLE + "publicationjpg/heic0710a.jpg", "Messier 81",
                      "NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)", CC_BY),
    "opo0328a.jpg": (HUBBLE + "publicationjpg/opo0328a.jpg", "Messier 104, the Sombrero", "NASA/ESA and The Hubble Heritage Team (STScI/AURA)", CC_BY),
    "opo0624a.jpg": (HUBBLE + "large/opo0624a.jpg", "NGC 5866", "NASA, ESA, and The Hubble Heritage Team (STScI/AURA)", CC_BY),
    "heic0604a.jpg": (HUBBLE + "publicationjpg/heic0604a.jpg", "Messier 82",
                      "NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF)", CC_BY),
    "heic0615a.jpg": (HUBBLE + "large/heic0615a.jpg", "the Antennae",
                      "NASA, ESA, and the Hubble Heritage Team (STScI/AURA)-ESA/Hubble Collaboration. Acknowledgement: B. Whitmore (Space Telescope Science Institute) and James Long (ESA/Hubble)", CC_BY),
    "heic1107a.jpg": (HUBBLE + "publicationjpg/heic1107a.jpg", "Arp 273", "NASA, ESA and the Hubble Heritage Team (STScI/AURA)", CC_BY),
    "heic0711a.jpg": (HUBBLE + "publicationjpg/heic0711a.jpg", "NGC 4449",
                      "NASA, ESA, A. Aloisi (STScI/ESA), and The Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration", CC_BY),
    "heic1104a.jpg": (HUBBLE + "large/heic1104a.jpg", "NGC 2841",
                      "NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration. Acknowledgment: M. Crockett and S. Kaviraj (Oxford University, UK), R. O'Connell (University of Virginia), B. Whitmore (STScI) and the WFC3 Scientific Oversight Committee", CC_BY),
    "opo9925a.jpg": (HUBBLE + "large/opo9925a.jpg", "NGC 4414", "Hubble Heritage Team (AURA/STScI/NASA/ESA)", CC_BY),
    "heic0901a.jpg": (HUBBLE + "large/heic0901a.jpg", "NGC 4921", "NASA, ESA and K. Cook (Lawrence Livermore National Laboratory, USA)", CC_BY),
    "heic0905a.jpg": (HUBBLE + "large/heic0905a.jpg", "NGC 7049", "NASA, ESA and W. Harris (McMaster University, Ontario, Canada)", CC_BY),
    "opo0221a.jpg": (HUBBLE + "large/opo0221a.jpg", "Hoag's Object", "NASA/ESA and The Hubble Heritage Team (STScI/AURA)", CC_BY),
    "heic1213a.jpg": (HUBBLE + "publicationjpg/heic1213a.jpg", "Arp 116", "NASA, ESA", CC_BY),
    "heic0206a.jpg": (HUBBLE + "large/heic0206a.jpg", "the Tadpole", "NASA, Holland Ford (JHU), the ACS Science Team and ESA", CC_BY),
    "heic0206b.jpg": (HUBBLE + "large/heic0206b.jpg", "the Mice", "NASA, Holland Ford (JHU), the ACS Science Team and ESA", CC_BY),
    "heic1208a.jpg": (HUBBLE + "large/heic1208a.jpg", "NGC 3314",
                      "NASA, ESA, the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration, and W. Keel (University of Alabama)", CC_BY),
    "heic1302a.jpg": (HUBBLE + "publicationjpg/heic1302a.jpg", "Messier 106",
                      "NASA, ESA, the Hubble Heritage Team (STScI/AURA), and R. Gendler (for the Hubble Heritage Team). Acknowledgment: J. GaBany", CC_BY),
    "opo0324a.jpg": (HUBBLE + "publicationjpg/opo0324a.jpg", "NGC 3370", "NASA/ESA, The Hubble Heritage Team and A. Riess (STScI)", CC_BY),
    "opo0607a.jpg": (HUBBLE + "large/opo0607a.jpg", "NGC 1309", "NASA, ESA, The Hubble Heritage Team (STScI/AURA) and A. Riess (STScI)", CC_BY),
    "opo9941a.jpg": (HUBBLE + "large/opo9941a.jpg", "NGC 2207 and IC 2163", "NASA/ESA and The Hubble Heritage Team (STScI)", CC_BY),
    "heic1006a.jpg": (HUBBLE + "large/heic1006a.jpg", "Messier 66",
                      "NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration. Acknowledgement: Davide De Martin and Robert Gendler", CC_BY),
    "heic0910i.jpg": (HUBBLE + "publicationjpg/heic0910i.jpg", "Stephan's Quintet", "NASA, ESA and the Hubble SM4 ERO Team", CC_BY),
}


def fetch(name):
    """The path of a source file, downloading it first if it is not in the cache."""
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists() or path.stat().st_size == 0:
        address = SOURCES[name][0]
        print(f"fetching {address}")
        part = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl", "-sSfL", "-A", AGENT, "-o", str(part), address], check=True)
        part.rename(path)
    return path


def exr(name):
    """An OpenEXR picture as an array of rows x columns x (red, green, blue), in linear light."""
    saved = CACHE / (name + ".npy")
    if saved.exists():
        return np.load(saved, mmap_mode="r")
    import OpenEXR
    with OpenEXR.File(str(fetch(name))) as file:
        channels = file.channels()
        pixels = np.asarray(channels["RGB"].pixels) if "RGB" in channels else np.stack([np.asarray(channels[k].pixels) for k in "RGB"], axis=-1)
    np.save(saved, pixels.astype(np.float16))
    return np.load(saved, mmap_mode="r")


def photograph(name):
    """A photograph as an array of rows x columns x (red, green, blue), 0...1, as stored (sRGB)."""
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    return np.asarray(Image.open(fetch(name)).convert("RGB"), dtype=np.float32) / 255


if __name__ == "__main__":
    for name in SOURCES:
        print(fetch(name))
