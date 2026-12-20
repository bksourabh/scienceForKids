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

The second topic, **The Universe**, has seven lessons, each a 3D scene that also works in AR:
the Big Bang, galaxies, the Milky Way, Andromeda and our neighbours, nebulae, stars and their life cycles, and black holes.

The third topic, **Quantum Physics**, has nine lessons:
atoms, molecules, the particle zoo (protons, neutrons, electrons, quarks and the rest of the Standard Model),
the Higgs boson, dark matter, quantum entanglement, time dilation, particle accelerators,
and how quarks, atoms and the universe fit together.
Its scenes are models built to show the ideas: real atoms and particles are far too small to see, and nothing in them is to scale.

Each topic has a **quiz** that draws 8 multiple-choice questions from a bank covering its lessons.

In the app, every scene (the solar system and each lesson) can be switched between **3D** and **AR**.
The website has the same lessons, scenes and quizzes in 3D; AR is in the app only.

## Run the app

Requirements: Xcode 26 or later (with the Metal Toolchain component), [XcodeGen](https://github.com/yonaskolb/XcodeGen), iOS 18+.

```sh
xcodegen generate          # creates SolarExplorer.xcodeproj from project.yml
open SolarExplorer.xcodeproj
```

- **AR needs a real device.** Select the SolarExplorer target → Signing & Capabilities → choose your Team,
  then run on an iPhone. The Simulator shows the 3D mode and lessons only.
- `./run.sh <name> [-startRoute topic|universe|quantum|explorer|ar|quiz|universequiz|quantumquiz|<lesson id>] [-startStep n] [-startBody saturn]`
  builds, launches in the booted Simulator and saves a screenshot to `build/shots/`.

## How it is built

| Folder | What lives there |
| --- | --- |
| `SolarExplorer/Scene` | RealityKit scenes. `Stage` is a scene that works in both AR and 3D; `StageController` owns the `ARView`, the orbit camera, AR surface finding/placement and gestures. `Shaders.metal` lights every body from the Sun's direction (day/night line, city lights, clouds, atmosphere glow, animated Sun and corona, Saturn's rings). |
| `SolarExplorer/Lessons` | Step text for every lesson in `Lesson.swift`, shared layout in `LessonScaffold.swift`, and the lesson views. |
| `SolarExplorer/UI` | Landing page of science topics (`HomeView.swift`), the page for one topic (`TopicView.swift`), quiz, explorer, theme and shared controls. |
| `SolarExplorer/Model` | Planet facts, the quiz question bank (`Quiz.swift`) and the Sun-angle maths (`Astronomy.swift`) used for sunrise/sunset times. |

To add a science topic: add a case to `ScienceTopic` (`Model/ScienceTopic.swift`).
To add a lesson: add a case to `Lesson` with its topic, build a `Stage` subclass for its scene, add a view that wraps `LessonScaffold`, and route to it in `HomeView.destination(for:)`. Add its questions to `Quiz.swift`.

## Web version

`docs/` is a static site: plain ES modules and [three.js](https://threejs.org), with no build step and no server code.
GitHub Pages serves it straight from the `docs/` folder of `main`, so pushing to `main` publishes it.

```sh
cd docs && python3 -m http.server 8000     # then open http://localhost:8000
```

| Folder | What lives there |
| --- | --- |
| `docs/js/scene` | The three.js port of `SolarExplorer/Scene`: `stage.js` (`Stage`, `BodyNode`, labels), `view.js` (renderer and the orbit camera), `assets.js` (GLSL versions of the Metal shaders, shared meshes) and one file per scene. |
| `docs/js/lessons` | One module per lesson: builds its stage, its controls, and what each step shows. `index.js` lists them. |
| `docs/js/ui` | Pages (landing, topic, lesson frame, explorer, quiz) and the controls lessons use (`widgets.js`). |
| `docs/js/data` | Lesson text, quiz bank and planet facts. `lessons.js`, `quiz-bank.js` and `bodies.js` were generated from the Swift files of the same name, so edit both when the wording changes. |

Addresses are hash routes, e.g. `#/lesson/blackHole?step=2`, `#/explore?body=saturn`, `#/quiz/universe`.
To add a lesson on the web: add it to `data/lessons.js`, write `lessons/<id>.js` (see `lessons/orbit.js`) and register it in `lessons/index.js`.

## Notes

- Planet sizes and distances are stylised so everything is visible together; orbital periods keep their real ratios.
- Spacecraft are drawn enormously oversized, and Voyager 1 far too near. While you visit the Space Station the planets slow down so that it makes its real 16 laps per Earth day.
- Sunrise/sunset times are "sun-clock" times (noon = Sun highest), without time zones or daylight saving.
- Planet textures: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0.
- The website also uses three.js (MIT), Lucide icons (ISC) and the Nunito typeface (OFL); see `docs/THIRD-PARTY-NOTICES.txt`.
