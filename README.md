# Solar Explorer

An iPhone/iPad app that puts the Sun and planets in your room with augmented reality, lets you fly
around them in an interactive 3D view, and teaches three topics step by step:

1. **Earth's trip around the Sun** – the orbit, the year, speed and distance.
2. **Spin, sunrise and sunset** – rotation on the axis, day and night, why the Sun rises in the east.
3. **Seasons and daylight** – how the tilt changes sunrise and sunset times through the year, for different cities.

Every scene (the solar system and each lesson) can be switched between **3D** and **AR**.

## Run it

Requirements: Xcode 26 or later (with the Metal Toolchain component), [XcodeGen](https://github.com/yonaskolb/XcodeGen), iOS 18+.

```sh
xcodegen generate          # creates SolarExplorer.xcodeproj from project.yml
open SolarExplorer.xcodeproj
```

- **AR needs a real device.** Select the SolarExplorer target → Signing & Capabilities → choose your Team,
  then run on an iPhone. The Simulator shows the 3D mode and lessons only.
- `./run.sh <name> [-startRoute explorer|ar|orbit|rotation|seasons] [-startStep n] [-startBody saturn]`
  builds, launches in the booted Simulator and saves a screenshot to `build/shots/`.

## How it is built

| Folder | What lives there |
| --- | --- |
| `SolarExplorer/Scene` | RealityKit scenes. `Stage` is a scene that works in both AR and 3D; `StageController` owns the `ARView`, the orbit camera, AR surface finding/placement and gestures. `Shaders.metal` lights every body from the Sun's direction (day/night line, city lights, clouds, atmosphere glow, animated Sun and corona, Saturn's rings). |
| `SolarExplorer/Lessons` | The three topics: step text in `Lesson.swift`, shared layout in `LessonScaffold.swift`, one view per topic. |
| `SolarExplorer/UI` | Home screen, solar system explorer, theme and shared controls. |
| `SolarExplorer/Model` | Planet facts and the Sun-angle maths (`Astronomy.swift`) used for sunrise/sunset times. |

To add a topic: add a case to `Lesson`, build a `Stage` subclass for its scene, and a view that wraps `LessonScaffold`.

## Notes

- Planet sizes and distances are stylised so everything is visible together; orbital periods keep their real ratios.
- Sunrise/sunset times are "sun-clock" times (noon = Sun highest), without time zones or daylight saving.
- Planet textures: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0.
