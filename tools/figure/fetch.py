"""Fetches the MakeHuman files the figure is built from, and keeps them in .cache.

Two sources, both CC0 (see README.md):
  - the MakeHuman repository on GitHub: base mesh, skeleton, weights, targets;
  - the "system assets" pack (a 280 MB zip): skins, hair, eyebrows, eyelashes, eyes, clothes.
Only the files asked for are downloaded; the zip is read through HTTP range requests.
Pictures are only ever named by a material file (.mhmat) that has passed the licence check.
"""
import json
import os
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
REPO = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'
PACK = 'https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
AGENT = {'User-Agent': 'figure-build'}


def _get(url, headers=None):
    request = urllib.request.Request(url, headers={**AGENT, **(headers or {})})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


class _RangeFile:
    """A read-only file over HTTP, enough for zipfile: the directory at the end is read once."""

    def __init__(self, url):
        self.url = url
        self.pos = 0
        self.block = (0, b'')
        request = urllib.request.Request(url, method='HEAD', headers=AGENT)
        with urllib.request.urlopen(request, timeout=60) as response:
            self.size = int(response.headers['Content-Length'])
        self.tail_start = max(self.size - (2 << 20), 0)
        self.tail = _get(url, {'Range': 'bytes=%d-%d' % (self.tail_start, self.size - 1)})

    def seekable(self):
        return True

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def tell(self):
        return self.pos

    def read(self, count=-1):
        if count < 0:
            count = self.size - self.pos
        if count == 0:
            return b''
        if self.pos >= self.tail_start:
            data = self.tail[self.pos - self.tail_start:self.pos - self.tail_start + count]
        else:
            # Read ahead, so that a file's header and its data usually come in one request.
            start, block = self.block
            if not (start <= self.pos and self.pos + count <= start + len(block)):
                end = min(self.pos + max(count, 256 << 10), self.size) - 1
                start, block = self.pos, _get(self.url, {'Range': 'bytes=%d-%d' % (self.pos, end)})
                self.block = (start, block)
            data = block[self.pos - start:self.pos - start + count]
        self.pos += len(data)
        return data


_pack = None


TEXT = ('.obj', '.mhclo', '.mhmat', '.target', '.mhskel', '.mhw')


def _checked(path):
    """Every text file says that it is CC0: in its first lines, or in its `license` field. Stop if one does not."""
    if path.endswith(TEXT):
        with open(path, encoding='utf-8', errors='replace') as source:
            text = source.read()
        if path.endswith(('.mhskel', '.mhw')):
            fine = json.loads(text).get('license') == 'CC0'
        else:
            fine = 'CC0' in text[:4000]
        if not fine:
            raise SystemExit(f'{path} does not say it is CC0: not using it.')
    return path


def _save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.part', 'wb') as out:
        out.write(data)
    os.replace(path + '.part', path)


def repo(path):
    """A file of the MakeHuman repository, e.g. '3dobjs/base.obj'. Returns the local path."""
    local = os.path.join(CACHE, 'makehuman', path)
    if not os.path.exists(local):
        print('fetching', path)
        _save(local, _get(REPO + path))
    return _checked(local)


def pack(path):
    """A file of the system assets pack, e.g. 'hair/short02/short02.obj'. Returns the local path."""
    global _pack
    local = os.path.join(CACHE, 'assets', path)
    if not os.path.exists(local):
        if _pack is None:
            _pack = zipfile.ZipFile(_RangeFile(PACK))
        print('fetching', path)
        _save(local, _pack.read(path))
    return _checked(local)
