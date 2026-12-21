# Narration tools

The narrator's voice is recorded ahead of time into `docs/narration/`, one clip per text.
Run this again whenever lesson, quiz or explorer text changes; text without a clip is simply not read aloud.

## Set-up (once)

Needs macOS (for `afconvert`), Node, and Python 3.10 to 3.12.

```sh
python3.12 -m venv tools/narration/.venv
tools/narration/.venv/bin/pip install -r tools/narration/requirements.txt
tools/narration/.venv/bin/python -m spacy download en_core_web_sm
```

The first run downloads the voice model (about 330 MB) from Hugging Face. After that everything runs on this computer.

## Use

```sh
node tools/narration/collect.mjs --check             # is the website's text the same as the app's?
tools/narration/.venv/bin/python tools/narration/generate.py          # record what is missing, remove what is unused
tools/narration/.venv/bin/python tools/narration/generate.py --words  # how will unusual words be said?
```

- `collect.mjs` lists every text that is read aloud and the name of its clip.
  The name is a checksum of the text; `docs/js/ui/narrator.js` and `scienceForKids/UI/Narrator.swift` compute the same one.
- `generate.py` holds the settings at the top: the voice (`am_michael`), speed, pauses, how symbols are read
  (`REPLACE`, e.g. `km/h` → "kilometers per hour") and the pronunciation of names the voice gets wrong (`SAY`).
  Changing a setting records every clip again; `settings.json` remembers what the current clips were made with.
- To try another voice, change `VOICE` (other American male voices: `am_fenrir`, `am_puck`, `am_adam`, `am_eric`, `am_liam`, `am_echo`, `am_onyx`) and run `generate.py`.

If the voice stops with "Error processing file … phontab", the folder path is too long for espeak-ng:
copy `.venv/lib/python3.12/site-packages/espeakng_loader/espeak-ng-data` somewhere with a short path and set `ESPEAK_DATA` to it.
