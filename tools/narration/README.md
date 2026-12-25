# Narration tools

The narrator's voice is recorded ahead of time into `docs/narration/`, one clip per text.
Run this again whenever lesson, quiz, explorer or meditation text changes; text without a clip is simply not read aloud.

The website can also speak the guided meditation in Hindi (`docs/js/data/meditation.hi.js`). Those clips go to
`docs/narration-hi/`, a folder of their own, because the iPhone app bundles `docs/narration/` and has no Hindi.

## Set-up (once)

Needs macOS (for `afconvert`), Node, and Python 3.10 to 3.12.

```sh
python3.12 -m venv tools/narration/.venv
tools/narration/.venv/bin/pip install -r tools/narration/requirements.txt
tools/narration/.venv/bin/python -m spacy download en_core_web_sm
```

The first run downloads the voice model (about 330 MB) from Hugging Face, and each voice (a small file) the first time
it is used. After that everything runs on this computer.

## Use

```sh
node tools/narration/collect.mjs --check             # is the website's text the same as the app's?
tools/narration/.venv/bin/python tools/narration/generate.py          # record what is missing, remove what is unused
tools/narration/.venv/bin/python tools/narration/generate.py --words  # how will unusual words be said?
tools/narration/.venv/bin/python tools/narration/generate.py --timing # does each line of the meditation end before the next begins?
```

- `collect.mjs` lists every text that is read aloud and the name of its clip.
  The name is a checksum of the text; `docs/js/ui/narrator.js` and `scienceForKids/UI/Narrator.swift` compute the same one.
  A text may also carry a `style` (how it is spoken), a `folder` (where its clip is kept, when that is not
  `docs/narration`) and `web` (only the website has it: `--check` does not look for it in the app).
- `generate.py` holds the settings at the top: the voice (`am_michael`), speed, pauses, how symbols are read
  (`REPLACE`, e.g. `km/h` → "kilometers per hour") and the pronunciation of names the voice gets wrong (`SAY`).
  Changing a setting records every clip again; `settings.json` remembers what the current clips were made with.
- `STYLES` holds other ways of speaking, for the texts that `collect.mjs` marks with a `style`. The guided meditation uses
  `calm`: a softer voice (`af_heart`) at a slower speed. Changing a style records only that style's clips again.
  The meditation's lines are spoken at set seconds of a film, so after recording run `--timing`: it lists how long each
  clip is and how much quiet is left before the next line, and fails if any line would run into the next.
- The meditation in Hindi is the style `calm-hi`: Kokoro's Hindi voice `hf_beta` (`language` `h`), a little slower
  than the English one and with a lower `gain`, because that voice comes out louder. `HINDI_REPLACE` turns the danda
  (`।`) into a full stop, which is the only sentence ending the voice's reader knows, and `HINDI_SAY` respells in
  Devanagari the few words the voice says wrong (the words shown on screen stay as they are). Changing either means
  bumping the style's `wording`, so that the Hindi clips are recorded again. `generate.py` tidies each folder by
  itself, so recording one language never removes the other's clips. `--words` covers the English text only.
- Nobody has to speak Hindi to check a recording: transcribe the clips back to text with a speech recogniser that
  runs on this computer and compare with the script. Two that worked well together were Whisper large-v3
  (`mlx-whisper`, model `mlx-community/whisper-large-v3-mlx`), which follows whole sentences, and a wav2vec2 model
  (`Harveenchadha/vakyansh-wav2vec2-hindi-him-4200` with `transformers`), which writes down the sounds letter by
  letter and so is not talked into hearing the right word. A word that both hear wrong needs a respelling.
  Other Hindi voices: `hf_alpha` (female), `hm_omega` and `hm_psi` (male).
- To try another voice, change `VOICE` (other American male voices: `am_fenrir`, `am_puck`, `am_adam`, `am_eric`, `am_liam`, `am_echo`, `am_onyx`) and run `generate.py`.

If the voice stops with "Error processing file … phontab", the folder path is too long for espeak-ng:
copy `.venv/lib/python3.12/site-packages/espeakng_loader/espeak-ng-data` somewhere with a short path and set `ESPEAK_DATA` to it.
