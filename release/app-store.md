# App Store release notes for Science for Kids 1.0

Everything needed to fill in App Store Connect and upload the first build. Text below is ready to paste.

## Before the first upload

1. **Bundle identifier.** It is `com.scienceforkids.solarexplorer` and cannot be changed after the first upload.
   To change it, edit `PRODUCT_BUNDLE_IDENTIFIER` (two places in the Xcode project, one in `project.yml`) and the
   two mentions in `run.sh`.
2. **App name.** App Store names must be unique. If "Science for Kids" is taken, alternatives that fit the 30-character
   limit: "Science for Kids: Space & Atoms", "Science for Kids 3D".
3. **Apple Developer Program.** Uploading needs a paid membership; a free personal team can only install on your own
   devices.
4. **Try it on a real iPhone and iPad.** AR Mode and the narrator's sound cannot be checked in the simulator.
   On iPad, also turn the device to landscape: that orientation has not been tested.

## Upload

1. Open `scienceForKids.xcodeproj`, select the scienceForKids target → Signing & Capabilities → choose your team.
2. Choose the destination "Any iOS Device (arm64)", then Product → Archive.
3. In the Organizer: Distribute App → App Store Connect → Upload.

Version is 1.0, build 1. Raise `CURRENT_PROJECT_VERSION` for every later upload.

## Listing

| Field | Text |
| --- | --- |
| Name (30) | Science for Kids |
| Subtitle (30) | Space, atoms and 3D lessons |
| Primary category | Education |
| Secondary category | Reference |
| Age rating | 4+ (answer "None" to every content question) |
| Price | Free |
| Copyright | 2026 followed by your name |
| Support URL | https://github.com/bksourabh/scienceForKids/issues |
| Marketing URL | https://bksourabh.github.io/scienceForKids/ |
| Privacy policy URL | https://bksourabh.github.io/scienceForKids/privacy.html |

**Promotional text (170)**

Fly around the planets, watch a star being born and peek inside an atom. Twenty-one 3D lessons, three quizzes and a friendly narrator who reads every page aloud.

**Description**

Science for Kids turns big ideas into things you can see, spin and play with.

Hold the solar system in your hands. Fly from the Sun to Neptune in 3D, visit the International Space Station, the Webb telescope and Voyager 1, or use AR Mode to put the planets in your own room.

Then find out how it all works, one short step at a time:

OUR SOLAR SYSTEM
• Why a year is a year, and how fast Earth is really moving
• How Earth's spin makes day, night, sunrise and sunset
• Why summer days are long and winter days are short, with sunrise times for cities around the world
• How Earth's magnetic field shields us from the Sun

THE UNIVERSE
• The Big Bang, galaxies, the Milky Way and Andromeda
• Nebulae, the lives of stars and the life of a solar system
• Black holes

QUANTUM PHYSICS
• Atoms, molecules and the particle zoo
• The Higgs boson, dark matter and particle accelerators
• Entanglement, time dilation and how tiny particles built the universe

MADE FOR CURIOUS KIDS
• Every lesson is a live 3D scene you can turn and zoom
• A friendly narrator reads each page aloud, and can be switched off with one tap
• A quiz for every topic, with a star rating to beat
• Works without an internet connection

SAFE AND SIMPLE
• No adverts, no purchases, no accounts
• Collects no data of any kind

**Keywords (100)**

space,planets,solar system,astronomy,kids,learn,3D,AR,atoms,physics,universe,black hole,quiz,stars

**What's New**

The first version of Science for Kids.

## App Privacy

Answer "No, we do not collect data from this app". The app makes no network connections.

## Notes for App Review

No sign-in is needed. AR Mode (Our Solar System → AR Mode) asks for the camera to place the planets on a flat
surface; camera frames are processed on the device and never stored. Every other screen works without the camera.

## Screenshots

`release/screenshots/iphone-6.9` (1320 × 2868) and `release/screenshots/ipad-13` (2064 × 2752) hold seven screens
each, in display order. They are not kept in git. To retake them, boot the matching simulator and run for example:

```
SIM=<simulator id> OUT=release/screenshots/iphone-6.9 ./run.sh 3-explore-saturn -startRoute explorer -startBody saturn
```

## Kids Category (optional)

Listing in the Kids Category has extra rules. The app already has no adverts, analytics or purchases. One thing
would need changing first: the "Open Settings" button shown when camera access is denied leaves the app, and links
out of a Kids Category app must sit behind a parental gate.
