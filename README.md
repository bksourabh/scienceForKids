# Science for Kids

Interactive science lessons for kids, as an iPhone/iPad app and as a website.

**Web version: https://bksourabh.github.io/scienceForKids/** (any modern browser, phone or desktop; see [Web version](#web-version) below).

The landing page lists the topics; the first one,
**Our Solar System**, puts the Sun and planets in your room with augmented reality, lets you fly
around them in an interactive 3D view (along with the asteroid belt, the International Space Station,
the James Webb Space Telescope and Voyager 1), and teaches four lessons step by step:

1. **Earth's trip around the Sun** – the orbit, the year, speed and distance.
2. **Spin, sunrise and sunset** – rotation on the axis, day and night, why the Sun rises in the east.
3. **Seasons and daylight** – how the tilt changes sunrise and sunset times through the year, for different cities.
4. **Earth's magnetic field** – field lines, why a compass points north, the solar wind and auroras.

The second topic, **The Universe**, has eight lessons, each a 3D scene that also works in AR:
the Big Bang, galaxies, the Milky Way, Andromeda and our neighbours, nebulae, stars and their life cycles,
the life of a solar system (how long the Sun and its planets last, from their birth to the white dwarf at the end), and black holes.

The third topic, **Quantum Physics**, has nine lessons:
atoms, molecules, the particle zoo (protons, neutrons, electrons, quarks and the rest of the Standard Model),
the Higgs boson, dark matter, quantum entanglement, time dilation, particle accelerators,
and how quarks, atoms and the universe fit together.
Its scenes are models built to show the ideas: real atoms and particles are far too small to see, and nothing in them is to scale.

The fourth topic, **Spiritual Science**, is a ten-minute **guided meditation** inspired by Raja Yoga instead of lessons.
A figure in plain white sits down to meditate, finds the tiny point of light at the centre of the forehead ("I am a soul"),
and travels as that light out through the roof, past the Earth, the planets, the Milky Way and every galaxy,
through a world of white light where angels live, to Paramdham: a realm of golden red light where all souls rest
and the Supreme Soul shines. After a few minutes there the soul returns the same way and opens its eyes.
It is a film in thirteen chapters with a calm voice, the words on the screen, play/pause and a chapter bar;
the journey is a picture to hold in the mind, not a map of space, and the topic page says so.
On the website the commentary can be heard and read in **English or Hindi** (English unless you choose otherwise).

Each of the first three topics has a **quiz** that draws 8 multiple-choice questions from a bank covering its lessons.

Everything is **read aloud** in a friendly American voice: each lesson step, the explorer's cards, and the quiz questions, answers and explanations.
The speaker button beside the text stops the voice and switches narration off, or switches it on and reads the screen again; the choice is remembered.

In the app, every scene (the solar system and each lesson) can be switched between **3D** and **AR**.
The website has the same lessons, scenes and quizzes in 3D; AR is in the app only.

## Run the app

Requirements: Xcode 26 or later (with the Metal Toolchain component), [XcodeGen](https://github.com/yonaskolb/XcodeGen), iOS 18+.

```sh
xcodegen generate          # creates scienceForKids.xcodeproj from project.yml
open scienceForKids.xcodeproj
```

- **AR needs a real device.** Select the scienceForKids target → Signing & Capabilities → choose your Team,
  then run on an iPhone. The Simulator shows the 3D mode and lessons only.
- `./run.sh <name> [-startRoute topic|universe|quantum|spiritual|explorer|ar|quiz|universequiz|quantumquiz|meditation|<lesson id>] [-startStep n] [-startBody saturn]`
  builds, launches in the booted Simulator and saves a screenshot to `build/shots/`. Add `-narration NO` to start with the voice off.
  For the meditation, `-startStep 9` offers to begin from the ninth chapter and `-startTime 312` opens it paused at that second
  (`-startPlaying YES` sets it running).

## How it is built

| Folder | What lives there |
| --- | --- |
| `scienceForKids/Scene` | RealityKit scenes. `Stage` is a scene that works in both AR and 3D; `StageController` owns the `ARView`, the orbit camera, AR surface finding/placement and gestures. `Shaders.metal` lights every body from the Sun's direction (day/night line, city lights, clouds, atmosphere glow, animated Sun and corona, Saturn's rings). |
| `scienceForKids/Lessons` | Step text for every lesson in `Lesson.swift`, shared layout in `LessonScaffold.swift`, and the lesson views. |
| `scienceForKids/UI` | Landing page of science topics (`HomeView.swift`), the page for one topic (`TopicView.swift`), quiz, explorer, the guided meditation (`MeditationView.swift`), the narrator (`Narrator.swift`), theme and shared controls. |
| `scienceForKids/Model` | Planet facts, the quiz question bank (`Quiz.swift`), the meditation's words and timing (`Meditation.swift`) and the Sun-angle maths (`Astronomy.swift`) used for sunrise/sunset times. |

To add a science topic: add a case to `ScienceTopic` (`Model/ScienceTopic.swift`).
To add a lesson: add a case to `Lesson` with its topic, build a `Stage` subclass for its scene, add a view that wraps `LessonScaffold`, and route to it in `HomeView.destination(for:)`. Add its questions to `Quiz.swift`.

### The guided meditation

The meditation is one film, and everything in it is worked out from a single number: the second of the film.

- `Model/Meditation.swift` (web: `docs/js/data/meditation.js`) is the script: thirteen chapters, each with a length and
  the lines the voice speaks with the second each one starts. Edit both files together.
- `Scene/MeditationStage.swift` (web: `docs/js/scene/meditationStage.js`) builds six sets once (the house and the
  meditator, the solar system, the Milky Way, the far galaxies, the world of angels, Paramdham) and shows one at a time.
  The camera always circles the middle of the stage while the set is slid and shrunk under it, which is how one scene
  covers the distance from a forehead to the edge of the universe. Between sets the picture dips through a veil of colour.
  The camera is directed, so the scene cannot be dragged, and there is no AR mode.
- `UI/MeditationView.swift` (web: `docs/js/ui/meditation.js`) plays it: it starts each line's clip at its second, shows
  the words, keeps the screen awake, pauses when the app or tab goes to the background, and hides the buttons after a
  few seconds of playing (a tap brings them back; a second tap pauses).

On the web the film is drawn far more realistically than in the app, by files that have no Swift twin:

- `docs/js/scene/meditationFilm.js` is the camera's film. Instead of drawing straight to the screen, the meditation
  draws into a picture that can hold light brighter than white, then develops it: soft shade where surfaces meet
  (ambient occlusion), a glow around whatever is bright (bloom), a soft background in close-ups (depth of field),
  filmic tones, a little vignette and grain. It also gives the meditator an aura: their outline is drawn alone,
  spread out, and added back as warm light around the body (`AURA` in `meditationStage.js`). `LOOKS` in `meditationStage.js` sets these for each set; the worlds of
  light are shown as painted. A browser that cannot do this draws the old way, and a device that cannot keep up
  sheds shadows, shade and sharpness in steps (`_pace`).
- `docs/js/scene/meditationHome.js` is the house: a furnished room, a veranda, a garden and a small town at night.
  Unlike the rest of the site it is lit by real lights (the Moon, a table lamp, the soul itself) that cast shadows.
  Its wood, plaster, roof tiles, grass, stone and cloth are photographed surfaces from `docs/home/`
  (made by `tools/house/build.py`, see [tools/house/README.md](tools/house/README.md)); it paints simple ones itself
  to show until they arrive.
- `docs/js/scene/meditationFigure.js` loads the meditator from `docs/models/`: a realistic seated figure built from
  [MakeHuman](http://www.makehumancommunity.org)'s public-domain assets by `tools/figure/build.py`
  (see [tools/figure/README.md](tools/figure/README.md)). Its eyes close and open and its chest moves with the breath.
- `docs/js/scene/meditationEarth.js` is the Earth the soul leaves behind: sharper maps than the rest of the site
  (`docs/earth/`, made by `tools/earth/build.py`), the Sun's glint on the sea, clouds that shade the ground, mountains
  that catch the light, city lights at night and a thin line of air around the edge.
- `docs/js/scene/meditationSpace.js` draws the skies from real observations (`docs/space/`, made by the scripts in
  `tools/sky/`, see [tools/sky/README.md](tools/sky/README.md)): the night sky is NASA's map of the Milky Way with
  the ninety thousand brightest stars in their true places and colours, the galaxy the soul leaves is ESO's
  photograph of Messier 83, and the far galaxies are Hubble and ESO photographs strung along the threads of the
  cosmic web in front of the Hubble Ultra Deep Field.

## Narration

The voice is recorded ahead of time, so it sounds the same on every phone and browser and works offline in the app.
`docs/narration/` holds one small sound clip per text (about 750 clips, an hour of speech); the website plays them from there and the app bundles the same folder.
The guided meditation is recorded in a second, calmer voice at a slower pace (the `calm` style in `generate.py`).

The website also offers the meditation in Hindi. Its words are in `docs/js/data/meditation.hi.js`, line for line
with the English, and its clips are in `docs/narration-hi/` (the `calm-hi` style), a folder the app does not bundle.
The choice of language is on the meditation's opening card and in its top bar, and is remembered;
`#/meditation?lang=hi` opens it in Hindi.

A clip is named after the text it speaks (a checksum of the words), so the app and the website find it without any list,
and a text that has been reworded can never play its old words: it is silent until it is recorded again.
After changing any lesson, quiz, explorer or meditation text, record the missing clips with `tools/narration/generate.py`
(see [tools/narration/README.md](tools/narration/README.md)). The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open model that runs on your own computer.

## Web version

`docs/` is a static site: plain ES modules and [three.js](https://threejs.org), with no build step and no server code.
GitHub Pages serves it straight from the `docs/` folder of `main`, so pushing to `main` publishes it.

```sh
cd docs && python3 -m http.server 8000     # then open http://localhost:8000
```

| Folder | What lives there |
| --- | --- |
| `docs/js/scene` | The three.js port of `scienceForKids/Scene`: `stage.js` (`Stage`, `BodyNode`, labels), `view.js` (renderer and the orbit camera), `assets.js` (GLSL versions of the Metal shaders, shared meshes) and one file per scene. |
| `docs/js/lessons` | One module per lesson: builds its stage, its controls, and what each step shows. `index.js` lists them. |
| `docs/js/ui` | Pages (landing, topic, lesson frame, explorer, quiz, the guided meditation), the narrator (`narrator.js`) and the controls lessons use (`widgets.js`). |
| `docs/narration`, `docs/narration-hi` | The narrator's recorded clips, and the meditation's in Hindi (see [Narration](#narration)). |
| `docs/models`, `docs/home`, `docs/earth`, `docs/space` | What the meditation's film is made from: the meditating figure, the house's photographed surfaces, the Earth's maps and the sky (see [The guided meditation](#the-guided-meditation)). |
| `docs/js/data` | Lesson text, quiz bank, planet facts and the meditation script. `lessons.js`, `quiz-bank.js` and `bodies.js` were generated from the Swift files of the same name, and `meditation.js` matches `Meditation.swift`, so edit both when the wording changes. |

Addresses are hash routes, e.g. `#/lesson/blackHole?step=2`, `#/explore?body=saturn`, `#/quiz/universe`,
`#/meditation?from=angels` (begin from a chapter), `#/meditation?t=312` (open paused at a second of the film)
and `#/meditation?lang=hi` (in Hindi).
To add a lesson on the web: add it to `data/lessons.js`, write `lessons/<id>.js` (see `lessons/orbit.js`) and register it in `lessons/index.js`.

## Releasing

`release/app-store.md` has the App Store listing text, the upload steps and the few things to settle before the
first upload. The privacy policy the listing links to is `docs/privacy.html`. The app carries a privacy manifest
(`scienceForKids/Resources/PrivacyInfo.xcprivacy`): it collects nothing and only reads its own saved settings.

## Notes

- Planet sizes and distances are stylised so everything is visible together; orbital periods keep their real ratios.
- Spacecraft are drawn enormously oversized, and Voyager 1 far too near. While you visit the Space Station the planets slow down so that it makes its real 16 laps per Earth day.
- Sunrise/sunset times are "sun-clock" times (noon = Sun highest), without time zones or daylight saving.
- Planet textures: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0.
- The meditation's journey past the galaxies to a world of light is a traditional picture for the mind, shown as such; it is not astronomy.
- The website also uses three.js (MIT), Lucide icons (ISC) and the Nunito typeface (OFL); see `docs/THIRD-PARTY-NOTICES.txt`.
