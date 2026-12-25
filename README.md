# Chromatic Notation Trainer

An app for the phone and the web that takes a chromatic notation's
configuration and teaches a student to play from that notation on their
own instrument: short exercises heard first and then played, with the
fingering shown on a picture of the instrument, and then a song.

![The trainer's practice screen on a phone-sized window: series 4, "Two halves, two pitches", on the mandolin in the Oval-4-369 notation, with the bar on the staff, the rhythm graph under it and the mandolin's fretboard below](docs/images/trainer.png)

*The practice screen: series 4, Two halves, two pitches, on the mandolin,
in the Oval-4-369 notation, with the rhythm graph under the bar and the
note's place on the fretboard.*

## A work in progress

As of 2026-12-03 the trainer is unfinished and has **no release yet**. The
first will be 1.0.0, at the end of slice V16 (see [The work ahead](#the-work-ahead)).

What runs today:

- **The training program**: fourteen series, each with its bars generated
  from a seed, the scale card shown before series 1 (C major) and series 8
  (chromatic), and *Frère Jacques* after series 3, in three keys of the
  instrument (C, G and F on the piano; G, D and A on the mandolin), with
  the root or the root and fifth as the student's part.
- **À la carte**: the notation, the sequence, the rhythm and the note
  count chosen by the student.
- **Two instruments**: the piano and the mandolin, each with its own
  sound bank and its keyboard or fretboard picture.
- **Nine bundled notations**: Kite 4-369, Oval-4-369, Oval-3-369,
  Oval-2-3579, Oval-3-3579, Oval-3-48, Oval-4-48, Heart-4-369 and
  Para-3-3579.
- **The practice loop**: *Listen*, then *Your turn*, each pass after a
  counted lead-in; the Metronome, which clicks the count-in and the beats
  while it is on; the rhythm graph under the bars; and Manual Touch, where
  a tap on any note plays it.
- **Where it runs**: in a web browser, and on Android as a development
  build installed from this machine (see [Running it](#running-it)).

What does not yet: the iPhone; store builds for either phone; instruments
other than the piano and the mandolin.

## Where it fits

A **chromatic notation** gives each of the twelve pitches of the octave a
place of its own on the staff, so music is written with no sharps or flats.
The trainer is one of **four main projects** that together make it easier
to create a custom chromatic notation and to help people learn it:

| Project | What it does | Repository |
|---|---|---|
| Music Glyph Toolkit for Inkscape | Draw the notehead and clef shapes, saved as annotated SVG. | [inkscape-music-glyph-toolkit](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit) |
| Chromatic Notation Configurator | Design the notation in a browser from those shapes, and export its configuration. | [chromatic-notation-configurator](https://github.com/darndestdabbler/chromatic-notation-configurator) |
| ChromaticNotationBase | The engine for LilyPond that engraves music in the notation the configuration describes. | [lilypond-chromatic-notation-base](https://github.com/darndestdabbler/lilypond-chromatic-notation-base) |
| Chromatic Notation Trainer | Learn to play from the notation: this repository. | [chromatic-notation-trainer](https://github.com/darndestdabbler/chromatic-notation-trainer) |

The work flows from one to the next: the toolkit's annotated SVG goes into
the Configurator; the Configurator's configuration drives the engine,
which engraves music; and the configuration with its LilyPond export makes
the notation pack the trainer reads.

The Configurator runs on GitHub Pages: try it at
<https://configurator.darndestdabbler.org/>. The trainer's source is public here;
its web build is not hosted yet, so for now it is run from source (see
[Running it](#running-it)). The trainer will be live on GitHub later, at
<https://notationtrainer.darndestdabbler.org/>, which shows a Coming Soon
page for now.

The nine reference notation packs, built from a Configurator release, are
hosted on the trainer's own site, at
`https://notationtrainer.darndestdabbler.org/packs/<id>/`, and the pack
screen suggests them.

## How it teaches

The training program is a run of short series, each adding one thing to
the one before: a longer note, another pitch, a new rhythm, then the whole
scale, first in C major and then chromatically. Each series is practised a
bar group at a time: the student hears the bars played first, each note
lit in time, then plays them on their own instrument while the notes are
lit again in silence, with the fingering shown on the instrument's own
picture. After the early series comes a song.

## The work ahead

The slices still to come, from the session plan. None is promised by a
date.

| Slice | What it brings |
|---|---|
| V15 | Demo 15's fixes: the Play Area (the score, a margin and the instrument as one block, centred), the About tab as two short lists and à la carte's first label, the recorder's sound, the piano in *Strike* as the Piano's note, and the web's Tape warning gone. *Pluck* and *Strum* apart again, three modes with *Strike*. Then program files a teacher writes in ABC, each tune a series of written music, with examples and a guide, which a student opens from a file or a link, its progress kept apart; ending with Demo 16. |
| V16 | The release: the web build hosted, the store builds, the guides, and version 1.0.0. |

The detail is in [`docs/sessions/session-plan.md`](docs/sessions/session-plan.md)
and [`docs/planning/solution-plan.md`](docs/planning/solution-plan.md).

## Layout

One npm workspace (the root `package.json`):

| Path | What it is |
|---|---|
| `packages/core` (`@cnt/core`) | Every rule about music and notation. Pure TypeScript with no runtime dependencies, consumed as source (`exports` → `src/index.ts`); tested in Node with `node --test` through `tsx`. |
| `apps/trainer` | The Expo app (TypeScript, Expo Router, SDK 58). Draws and plays only; reaches the core through the workspace dependency `@cnt/core`. |
| `packages/packs` | The pack builder: the nine reference notation packs built from a Configurator release into `built/`, published with the site (see its [README](packages/packs/README.md)). |

## Handoff artifacts

Nothing here runs on a server. What is handed over:

| Artifact | Built from | Standard command | Hosted by |
|---|---|---|---|
| iOS and Android binaries | `apps/trainer` | `eas build` (EAS Build, cloud) | TestFlight, Play internal testing (V16) |
| Static web build | `apps/trainer` | `npm run export -w apps/trainer` | GitHub (V16) |
| Notation packs | `packages/packs` | `npm run build -w packages/packs` | the trainer's site under `packs/`, published by `.github/workflows/pages.yml` |
| Sound banks | `tools/build-bank.mjs` | `node tools/build-bank.mjs --instrument piano` (or `mandolin`) | bundled with the app |

The app, the notation packs and the sound banks exist so far; the store
and web builds arrive with V16.

## Running it

Install once, at the root:

    npm install

Run the tests:

    npm test -w packages/core          # suite core-unit
    npm run check -w apps/trainer      # suite app-check: tsc --noEmit, then jest
    node --test tools/phone.test.mjs tools/build-guide.test.mjs   # suite tools-unit: npm run phone's checks, the guide's pages
    npm run uat -w apps/trainer        # suite app-web-uat: the web build, in a browser

The last exports the web build and then uses it as a student does, in
Chromium and a phone-sized window, with nothing asked of the network: the
trainer's packs and programs are answered from this repository. Its tests
are in `apps/trainer/web-uat/`. It needs its browser installed once, and
again when Playwright's version changes:

    npx playwright install chromium

The guide for students and teachers is written in `docs/guide/` and
`docs/program-files.md`, and published at
<https://notationtrainer.darndestdabbler.org/guide/>. To see its pages:

    node tools/build-guide.mjs .dabbler/scratch/guide

To make the web build alone, into `apps/trainer/dist/` (ignored by git):

    npm run export -w apps/trainer

Run the app, from the root or any folder under it:

    npm run phone   # the app on the Samsung, over the USB cable
    npm run web     # the app in a browser

`npm run phone` needs the phone plugged in by USB, with USB debugging on,
and the development build installed (below). It finds `adb`, checks that
one phone is attached and has allowed this computer, forwards the phone's
port 8081 to this machine's (`adb reverse tcp:8081 tcp:8081`), and starts
the dev server in `apps/trainer` on `localhost`. Then open the app on the
phone and choose **`http://localhost:8081`**; after the first time it is
listed under the development build's recent servers. If something is
missing (no `adb`, no phone, the phone not yet allowing this computer, or
two devices attached), it says so in a sentence and starts nothing.

The long way is `npx expo start` from `apps/trainer` (`--web` for the
browser). Never run it from the root: there is no app there, and the root
says so and stops.

Without the cable, the development build finds the server over Wi-Fi, on
this machine's network address or by scanning the QR code. That needs the
phone and this machine on the same network, and Windows' firewall letting
the phone in: the network set to **Private**, or Node allowed through on
port 8081. On a *Public* network the QR code just hangs.

The app plays through `react-native-audio-api`, a native module, so
**Expo Go does not run it**: a phone needs the app's own *development
build*. On Android it is built on this machine and installed over USB,
with no Expo account. The phone needs **Android 7.0 (API 24) or later**.

1. Install [Android Studio](https://developer.android.com/studio). It
   brings the Android SDK and the JDK the build uses. Open it once so it
   finishes installing the SDK.
2. On the phone, turn on **Developer options** (Settings → About phone →
   Software information → tap *Build number* seven times), then turn on
   **USB debugging** in Developer options. Connect the phone by USB and
   allow this computer when the phone asks.
3. From `apps/trainer`, build the development build and install it on the
   phone. Do this once, and again only when a native package changes:

       npx expo run:android --device

4. Then, with the phone still plugged in, start the dev server and open
   the app on the phone at `http://localhost:8081`, as above:

       npm run phone

The build writes the native project to `apps/trainer/android/`, which is
generated and ignored by git. The web needs no build.

The cloud build (EAS Build, whose `development` profile is kept in
`apps/trainer/eas.json`) and the iPhone wait for a rented Mac.

The nine notations are bundled with the app. To load a pack by URL
instead, serve the fixture packs on this machine, with CORS, from the
root:

    node tools/serve-packs.mjs              # port 8080; --port <n> for another

and enter `http://localhost:8080/kite-4-369/` on the app's pack screen (on
a phone, this machine's network address in place of `localhost`).

Licence: CC0 1.0 (see [`LICENSE`](LICENSE)).
