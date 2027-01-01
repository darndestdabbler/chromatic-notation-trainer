# Chromatic Notation Trainer

An app for the phone and the web that takes a chromatic notation's
configuration and teaches a student to play from that notation on their
own instrument: short exercises heard first and then played, with the
fingering shown on a picture of the instrument, and then a song.

**Open the trainer: <https://notationtrainer.darndestdabbler.org/>**, in the
browser of a phone, a tablet or a computer. It is free and needs no account.
[The guide](https://notationtrainer.darndestdabbler.org/guide/) starts with
the first five minutes.

**To teach with it, or to make a notation of your own**, start with
[Make your own notation and lessons](docs/guide/make-your-own.md), by hand or
with an AI. [Using the four tools with an AI](docs/guide/ai.md) is the page to
give to the AI.

<img src="docs/images/trainer.jpg" width="360" alt="The trainer's practice screen on a phone: the song Frère Jacques in G, in the Oval-3-3579 notation, with the Touch instrument's hexagons under the staff, the first note's hexagon ringed in yellow, and the Play button at the foot">

*The practice screen on a phone: Frère Jacques in G, in the Oval-3-3579 notation, on Touch.*

## What it does

Version 1.0.0; the [change log](CHANGELOG.md) says what is in it and what it
does not do yet.

- **Listen, then Your turn.** The trainer plays a bar, each note lit as it
  sounds and its fingering shown; then the notes are lit again in silence,
  and the student plays them. Each pass is counted in, with a metronome for
  those who want it, from a quarter of full speed to twice it.
- **A training program**: nineteen short series, from one pitch to
  syncopation, first in C major and then on all twelve pitches, with four
  songs among them.
- **À la carte**: exercises of the student's own choosing, by sequence,
  rhythm and note count.
- **Four instruments**: mandolin, piano, soprano recorder and ukulele, each
  with its own sound, range and fingering.
- **Touch**: an instrument on the screen, thirty hexagons laid out as the
  notes climb the staff, to strike, pluck or strum. The music can wait for
  the student on every note.
- **Nine notations**: Kite 4-369, Oval-4-369, Oval-3-369, Oval-2-3579,
  Oval-3-3579, Oval-3-48, Oval-4-48, Heart-4-369 and Para-3-3579. Another can
  be opened from a file, as the
  [Configurator](https://configurator.darndestdabbler.org/) saves it, or
  loaded from its web address, and
  [the guide](docs/guide/packs.md#making-a-notation-of-your-own) says how to
  make one.
- **Teachers' programs**: a teacher writes exercises and songs as one text
  file in ABC notation, and a student opens it from the file or a link.
  [Writing a program](docs/program-files.md) has examples to copy.
- **Private**: no account, no advertising and no tracking. Settings and
  progress stay on the student's device, and the microphone is never used.

It runs in a web browser, and on Android as an app built from this source.
The builds for the App Store and Google Play are not yet submitted;
[`docs/store-release.md`](docs/store-release.md) has the steps.

## Where it fits

A **chromatic notation** gives each of the twelve pitches of the octave a
place of its own on the staff, so music is written with no sharps or flats.
The trainer is one of **four main projects** that together make it easier
to create a custom chromatic notation and to help people learn it:

| You want to | The tool | By hand | With an AI: have it read |
|---|---|---|---|
| **Draw** high-quality noteheads and clefs | [Music Glyph Toolkit for Inkscape](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit) | Yes, in Inkscape, with the toolkit's extension | [The toolkit's guide for an AI](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/using-with-ai.md) |
| **Design** a notation\*: its noteheads, staff, ledger lines, key signatures and clef | [Chromatic Notation Configurator](https://github.com/darndestdabbler/chromatic-notation-configurator) | Yes, in [a web browser](https://configurator.darndestdabbler.org/) | [The Configurator's guide for an AI](https://configurator.darndestdabbler.org/guide/ai-assisted-workflow.md) |
| **Engrave** sheet music in that notation\*\* | [ChromaticNotationBase](https://github.com/darndestdabbler/lilypond-chromatic-notation-base) | Yes, by adding one line to a LilyPond score | [The engine's guide for an AI](https://github.com/darndestdabbler/lilypond-chromatic-notation-base/blob/main/docs/using-with-ai.md) |
| **Learn** the notation, or **teach** it with a program of your own | Chromatic Notation Trainer: this repository | Yes, in [a web browser](https://notationtrainer.darndestdabbler.org/), on a phone, a tablet or a computer | [Using the four tools with an AI](docs/guide/ai.md) |

\* The tools are for the kinds of notation shown in the
[Music Notation Project's gallery](https://musicnotation.org/systems/), on a
horizontal staff whose lines repeat in every octave. They do not make
notations read from top to bottom, as Klavar is, or ones where a note's width
shows its length, as in Dodeka. The trainer opens fewer notations than the
Configurator can design: [the guide](docs/guide/make-your-own.md#2-design-the-notation)
says which.

\*\* If you only want a score you have turned into an alternative notation, an
online service is easier. [ScaleShift](https://scaleshift.app/notations) is
free and converts a PDF or a MusicXML file into Clairnote, TwinNote, MUTO or
Chromatic Lyre. It does not convert into a notation you have designed.

[Make your own notation and lessons](docs/guide/make-your-own.md) takes you
through the four in order.

The work flows from one to the next: the toolkit's annotated SVG goes into
the Configurator; the Configurator's configuration drives the engine,
which engraves music; and the configuration with its LilyPond export makes
the notation pack the trainer reads.

The Configurator and the trainer both run on GitHub Pages: the Configurator at
<https://configurator.darndestdabbler.org/>, the trainer at
<https://notationtrainer.darndestdabbler.org/>. The nine notation packs, built
from a Configurator release, are on the trainer's site too, at
`https://notationtrainer.darndestdabbler.org/packs/<id>/`.

## How it teaches

The training program is a run of short series, each adding one thing to
the one before: a longer note, another pitch, a new rhythm, then the whole
scale, first in C major and then chromatically. Each series is practised a
bar group at a time: the student hears the bars played first, each note
lit in time and its fingering shown on the instrument's own picture, then
plays them on their own instrument while the notes are lit again in
silence. After the early series comes a song.

## The work ahead

**Chords** come next. The exercises, the songs and the teachers' programs are
melodies, one note at a time, and a chromatic notation is judged partly by how
its chords look. Chords would bring several pitches to a note, their fingering
on each instrument that can play them, and chords in the teachers' programs.
No date is promised.

The plans are in the repository on GitHub: the
[session plan](https://github.com/darndestdabbler/chromatic-notation-trainer/blob/main/docs/sessions/session-plan.md)
and the
[solution plan](https://github.com/darndestdabbler/chromatic-notation-trainer/blob/main/docs/planning/solution-plan.md).

## Layout

One npm workspace (the root `package.json`):

| Path | What it is |
|---|---|
| `packages/core` (`@cnt/core`) | Every rule about music and notation. Pure TypeScript with no runtime dependencies, consumed as source (`exports` → `src/index.ts`); tested in Node with `node --test` through `tsx`. |
| `apps/trainer` | The Expo app (TypeScript, Expo Router, SDK 58). Draws and plays only; reaches the core through the workspace dependency `@cnt/core`. |
| `packages/packs` | The pack builder: the nine reference notation packs built from a Configurator release into `built/`, published with the site (see its [README](packages/packs/README.md)). |
| `docs/guide`, `docs/program-files.md` | The guide for students and teachers, made into pages by `tools/build-guide.mjs`. |
| `site/programs` | The example programs for teachers. |
| `site/examples/ai` | The worked example of the guide's page for an AI: every file, from a notehead to a program. |
| `site/llms.txt` | What is on the site, for an AI that visits it. |
| `site/schemas`, `packages/core/schemas` | What a program and a pack's manifest may hold, as data, and the page that lists them. |
| `tools` | The commands that check a program and make and check a pack ([below](#checking-a-program-and-making-a-pack)), and this repository's own. |

## Handoff artifacts

The trainer has no server of its own. What is handed over:

| Artifact | Built from | Standard command | Hosted by |
|---|---|---|---|
| Web build | `apps/trainer` | `npm run export -w apps/trainer` | the trainer's site, at its root |
| Notation packs | `packages/packs` | `npm run build -w packages/packs` | the trainer's site, under `packs/` |
| Guide | `docs/guide`, `docs/program-files.md` | `node tools/build-guide.mjs <folder>` | the trainer's site, under `guide/` |
| Example programs | `site/programs` | none: written by hand | the trainer's site, under `programs/` |
| Worked example for an AI | `site/examples/ai` | the commands on [its page](docs/guide/ai.md#one-example-from-end-to-end) | the trainer's site, under `examples/ai/` |
| Schemas | `site/schemas`, `packages/core/schemas` | `node --import tsx tools/build-program-format.mjs` (the program format's; the manifest's is written by hand) | the trainer's site, under `schemas/` |
| iOS and Android binaries | `apps/trainer` | `eas build` (EAS Build, cloud) | not yet submitted: TestFlight and Play internal testing first |
| Sound banks | `tools/build-bank.mjs` | `node tools/build-bank.mjs --instrument piano` (or another) | bundled with the app |

`.github/workflows/pages.yml` publishes the site on every push to `main` that
changes one of its parts.

## Checking a program and making a pack

Three commands check a file before it is opened in the trainer, by the
trainer's own rules. They run from a clone, after `npm install`, and each
exits 1 on an error:

    npm run check-program -- my-program.abc
    npm run make-pack -- config.json export.ly --out my-pack
    npm run check-pack -- my-pack

- **`check-program`** reads a teacher's program, from a file or a web address,
  and prints each fault with its line and what to write instead
  ([the format](docs/program-files.md)). With none it prints what the program
  holds: each series with its notes, bars, key and range. `--json` prints the
  same as JSON.
- **`make-pack`** makes a notation pack of the two files the Configurator
  gives, its saved config and its LilyPond export, and checks it. The name is
  the config's own, or `--name`; `--id`, `--description`, `--author`,
  `--licence` and `--homepage` fill in the rest of the manifest.
- **`check-pack`** checks a pack in a folder or at a web address, and prints
  each error with its file and field, of the config the first. With none it
  prints the pack's name, staff lines, heads and stem places. A property the
  manifest's schema does not name is an error, or a warning with `--lenient`.

What they check against is published at
<https://notationtrainer.darndestdabbler.org/schemas/>.

## Running it

Install once, at the root:

    npm install

Run the tests:

    npm test -w packages/core          # suite core-unit
    npm run check -w apps/trainer      # suite app-check: tsc --noEmit, then jest
    node --import tsx --test tools/*.test.mjs   # suite tools-unit: npm run phone's checks, the guide's pages, the commands above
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

The builds for the stores, and the first one for an iPhone, are made in the
cloud by EAS Build, with the profiles in `apps/trainer/eas.json`:
[`docs/store-release.md`](docs/store-release.md) has the steps.

The nine notations are bundled with the app. To load a pack by URL
instead, serve the fixture packs on this machine, with CORS, from the
root:

    node tools/serve-packs.mjs              # port 8080; --port <n> for another

and enter `http://localhost:8080/kite-4-369/` on the app's pack screen (on
a phone, this machine's network address in place of `localhost`).

Licence: CC0 1.0 (see [`LICENSE`](LICENSE)).
