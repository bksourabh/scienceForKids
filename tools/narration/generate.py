"""Records the narration: one sound clip for every text listed by collect.mjs.

    python tools/narration/generate.py              record the clips that are missing
    python tools/narration/generate.py --force      record everything again
    python tools/narration/generate.py --words      list how unusual words will be said, record nothing
    python tools/narration/generate.py --only "Earth is on a journey"    just the texts containing this
    python tools/narration/generate.py --timing     check each line of the meditation ends before the next begins

The voice is Kokoro (https://huggingface.co/hexgrad/Kokoro-82M, Apache 2.0), which runs on this
computer; nothing is sent anywhere. Set-up is in README.md beside this file.

Clips are written to docs/narration/<name>.m4a. The website plays them from there and the iPhone
app bundles the same folder. The meditation in Hindi, which only the website has, is written to
docs/narration-hi/ instead (collect.mjs names the folder).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
DOCS = ROOT / "docs"
#: Where a clip goes unless collect.mjs gives it a `folder` of its own.
FOLDER = "narration"
SETTINGS = HERE / "settings.json"
RATE = 24000
#: Kokoro's letter for the language being spoken: American English.
LANGUAGE = "a"

# How the recording is made. Changing any of these records every clip again.
VOICE = "am_michael"
SPEED = 0.9
BITRATE = 40000
#: The voice comes out quiet; this brings it up to the level of ordinary speech recordings.
GAIN = 1.8
#: Seconds of quiet before the first line, between lines and after the last one.
LEAD, GAP, TAIL = 0.1, 0.55, 0.15
#: The voice leaves about half a second of silence around everything it says; anything quieter than
#: this is cut away, except for a short margin (seconds) so that soft first and last sounds survive.
QUIET, MARGIN = 0.004, 0.06
#: Bump this after changing `spoken` or `SAY` so old clips are replaced.
WORDING = 2
#: Other ways of speaking, for the clips that collect.mjs marks with a `style`. Each lists what it
#: changes from the above. Changing a style records only its own clips again.
STYLES = {
    "calm": {"voice": "af_heart", "speed": 0.8},   # the guided meditation
    # The guided meditation in Hindi (website only). `language` is Kokoro's letter for Hindi; bump
    # `wording` after changing HINDI_REPLACE or HINDI_SAY so that these clips are recorded again.
    # `gain` is lower because this voice comes out louder than the English one.
    "calm-hi": {"voice": "hf_beta", "speed": 0.75, "gain": 1.0, "language": "h", "wording": 1},
}
#: A line of the meditation should end at least this long (seconds) before the next one starts.
BREATH = 1.0

#: Written form → what the voice should read. Applied in order, before anything else.
REPLACE = [
    (r"\bkm/h\b", "kilometers per hour"),
    (r"\bkm\b", "kilometers"),
    (r"°", " degrees"),
    (r"\s*—\s*", ", "),
    (r"CO₂", "C O two"),
    (r"H₂O", "H two O"),
    (r"Sagittarius A\*", "Sagittarius A-star"),
    (r"[\"“”]", ""),
]

#: Words the voice would otherwise get wrong, with the sounds to use (Kokoro's phoneme letters).
SAY = {
    "Marie": "məɹˈi",
    "François": "fɹɑnswˈɑ",
    "Galilei": "ɡˌæləlˈAi",
    "Brout": "bɹˈu",
    "Clauser": "klˈWzəɹ",
    "superposition": "sˌupəɹpəzˈɪʃən",  # the voice's dictionary drops the first p
    "Paramdham": "pˌʌɹəmdˈɑm",
    "Om": "ˈOm",
    "shanti": "ʃˈɑnti",
}


#: Hindi, written form → what the voice should read. The voice's reader knows Latin punctuation only:
#: without this it runs sentences together, because it drops the danda.
HINDI_REPLACE = [
    (r"\s*।", "."),
    (r"\s*…\s*", ", "),
    (r"[\"“”]", ""),
]

#: Hindi words the voice gets wrong, respelt in Devanagari so that it says them properly. Its reader
#: (espeak-ng) makes other slips that the voice has learnt to say correctly all the same, so respell
#: only what is heard wrong: listen, or transcribe the clip with a speech recogniser, before adding here.
HINDI_SAY = {
    "आत्माएँ": "आत्मायें",                    # was said "aatmaai"
    "आकाशगंगाओं": "आकाश गंगाओ",             # the long word lost its middle, or its ending
    "बिंदु": "बिन्दु",                        # was said with long vowels, "beendoo"
    "मैं शांत हूँ": "मैं शान्त हूँ",              # here alone the n was lost, "shaat"
    "शांत और स्थिर": "शांत और स्थीर",         # at the end of the line it was said "sther"
    # In this one line the long i of both words came out as a or e ("naache", "nele").
    "मेरे नीचे एक सुंदर नीले": "मेरे न्यीचे एक सुन्दर न्यीले",
    "ओम् शांति": "ओम, शान्ति",                # alone, the last word came out as "shaatri"
}


def spoken(line: str, language: str = LANGUAGE) -> str:
    """One line of text as it is given to the voice."""
    if language == "h":
        for pattern, replacement in HINDI_REPLACE:
            line = re.sub(pattern, replacement, line)
        for word, respelt in HINDI_SAY.items():
            line = line.replace(word, respelt)
        if line and line[-1] not in ".!?":
            line += "."
        return line
    for pattern, replacement in REPLACE:
        line = re.sub(pattern, replacement, line)
    for word, sounds in SAY.items():
        line = re.sub(rf"\b{re.escape(word)}\b", f"[{word}](/{sounds}/)", line)
    # Titles and quiz answers have no full stop; with one, the voice finishes them like a sentence.
    if line and line[-1] not in ".!?":
        line += "."
    return line


def load_clips():
    listing = subprocess.run(["node", str(HERE / "collect.mjs")], check=True, capture_output=True, text=True)
    return json.loads(listing.stdout)


def language_of(clip) -> str:
    return STYLES.get(clip.get("style"), {}).get("language", LANGUAGE)


def path_of(clip) -> Path:
    """Where a clip is kept."""
    return DOCS / clip.get("folder", FOLDER) / f"{clip['name']}.m4a"


def make_pipelines():
    """The voice for each language, loaded when it is first asked for: call the result with Kokoro's letter."""
    # espeak-ng, used for words outside the dictionary, cannot read its data from a long path.
    import misaki.espeak  # noqa: F401  (sets its own data path first)
    from phonemizer.backend.espeak.wrapper import EspeakWrapper
    data = os.environ.get("ESPEAK_DATA")
    if data:
        EspeakWrapper.set_data_path(data)
    from kokoro import KPipeline
    loaded = {}

    def pipeline(language=LANGUAGE):
        if language not in loaded:
            # The languages share one model; only the reading of the text differs.
            model = next(iter(loaded.values())).model if loaded else True
            loaded[language] = KPipeline(lang_code=language, repo_id="hexgrad/Kokoro-82M", model=model)
        return loaded[language]
    return pipeline


def list_words(pipeline, clips):
    """Print each word that is not in the voice's dictionary, with the sounds it will get."""
    seen = {}
    for clip in clips:
        for line in clip["text"].split("\n"):
            _, tokens = pipeline.g2p(spoken(line))
            for token in tokens:
                word = token.text.strip()
                if not word or not any(ch.isalpha() for ch in word):
                    continue
                rating = getattr(token, "rating", None)
                if (rating is None or rating < 3 or word[0].isupper()) and word.lower() not in seen:
                    seen[word.lower()] = (word, token.phonemes, rating)
    for word, sounds, rating in sorted(seen.values(), key=lambda item: (item[2] or 0, item[0].lower())):
        print(f"{rating}\t{word}\t{sounds}")


def speak(pipelines, text, style=None):
    how = STYLES.get(style, {})
    voice, speed, language = how.get("voice", VOICE), how.get("speed", SPEED), how.get("language", LANGUAGE)
    gain = how.get("gain", GAIN)
    pipeline = pipelines(language)
    import numpy as np
    quiet = lambda seconds: np.zeros(int(RATE * seconds), dtype=np.float32)
    parts = [quiet(LEAD)]
    lines = text.split("\n")
    for index, line in enumerate(lines):
        said = np.concatenate([np.asarray(result.audio, dtype=np.float32)
                               for result in pipeline(spoken(line, language), voice=voice, speed=speed, split_pattern=None)])
        heard = np.nonzero(np.abs(said) > QUIET)[0]
        if len(heard):
            margin = int(RATE * MARGIN)
            said = said[max(heard[0] - margin, 0):heard[-1] + margin]
        parts.append(said)
        parts.append(quiet(TAIL if index == len(lines) - 1 else GAP))
    audio = np.concatenate(parts) * gain
    # Round off the few loudest peaks instead of cutting them flat.
    knee, top = 0.75, 0.98
    loud = np.abs(audio) > knee
    audio[loud] = np.sign(audio[loud]) * (knee + (top - knee) * np.tanh((np.abs(audio[loud]) - knee) / (top - knee)))
    return audio


def length(path):
    """Seconds of sound in a clip."""
    report = subprocess.run(["afinfo", str(path)], check=True, capture_output=True, text=True).stdout
    return float(re.search(r"estimated duration: ([\d.]+)", report).group(1))


def check_timing(clips):
    """Print when each line of the meditation starts and ends, and flag any that runs into the next."""
    late = 0
    for clip in clips:
        if "room" not in clip:
            continue
        target = path_of(clip)
        if not target.exists():
            print(f"  not recorded yet: {clip['text']}")
            late += 1
            continue
        seconds = length(target)
        spare = clip["room"] - seconds
        late += spare < BREATH
        print(f"{'!!' if spare < BREATH else '  '} {clip['at']:6.1f}  {seconds:5.1f} s  {spare:5.1f} spare  {clip['where']}")
    print(f"{late} lines need more room." if late else "Every line ends in good time.")
    return 1 if late else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--force", action="store_true", help="record every clip again")
    parser.add_argument("--words", action="store_true", help="list how unusual words will be said")
    parser.add_argument("--only", help="record only the texts that contain this")
    parser.add_argument("--timing", action="store_true", help="check the lines of the meditation do not overlap")
    args = parser.parse_args()

    clips = load_clips()
    if args.timing:
        return check_timing(clips)
    if args.only:
        clips = [clip for clip in clips if args.only.lower() in clip["text"].lower()]
    pipelines = make_pipelines()
    if args.words:
        # Only the English reader has a dictionary to check against.
        list_words(pipelines(), [clip for clip in clips if language_of(clip) == LANGUAGE])
        return

    import soundfile
    folders = sorted({FOLDER} | {clip.get("folder", FOLDER) for clip in clips})
    for folder in folders:
        (DOCS / folder).mkdir(parents=True, exist_ok=True)
    settings = {"voice": VOICE, "speed": SPEED, "bitrate": BITRATE, "gain": GAIN, "pauses": [LEAD, GAP, TAIL],
                "trim": [QUIET, MARGIN], "wording": WORDING}
    previous = json.loads(SETTINGS.read_text()) if SETTINGS.exists() else {}
    # Styles are kept apart, so that adding or changing one does not record the other clips again.
    styles_before = previous.pop("styles", {})
    everything = args.force or (previous != settings and not args.only)
    restyled = {name for name, how in STYLES.items() if styles_before.get(name) != how}

    made = 0
    for index, clip in enumerate(clips):
        target = path_of(clip)
        if target.exists() and not everything and not args.only and clip.get("style") not in restyled:
            continue
        audio = speak(pipelines, clip["text"], clip.get("style"))
        with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
            soundfile.write(wav.name, audio, RATE, subtype="PCM_16")
            subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", str(BITRATE), "-q", "127", wav.name, str(target)],
                           check=True)
        made += 1
        print(f"[{index + 1}/{len(clips)}] {clip['name']}  {len(audio) / RATE:5.1f} s  {clip['where']}", flush=True)

    if not args.only:
        # Each folder is tidied by itself: a clip is only ever removed from the folder it was made for.
        wanted = {path_of(clip) for clip in clips}
        for folder in folders:
            for stale in sorted(path for path in (DOCS / folder).glob("*.m4a") if path not in wanted):
                stale.unlink()
                print(f"removed {stale.relative_to(DOCS)}: its text is no longer used")
        SETTINGS.write_text(json.dumps({**settings, "styles": STYLES}, indent=2, ensure_ascii=False) + "\n")
    print(f"{made} recorded")
    for folder in folders:
        kept = list((DOCS / folder).glob("*.m4a"))
        print(f"{len(kept)} clips in docs/{folder}, {sum(path.stat().st_size for path in kept) / 1e6:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
