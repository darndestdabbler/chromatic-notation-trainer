# Brief — `chromatic-notation-trainer`

> Written 2026-11-04 from the operator-approved plan
> `D:\Projects\chromatic-notation-trainer-plan.md`. Session 1 turns this
> into `docs/planning/solution-plan.md`. Session 2 breaks §4 below into
> numbered sessions.

## 1. Objective

A cross-platform app (iPhone, Android and the web, one code base) that
fetches a chromatic notation's configuration from a URL and teaches a
student to play from that notation on their instrument. It is the fifth
repository of the chromatic-notation platform, beside
`inkscape-music-glyph-toolkit` (shape authoring),
`chromatic-notation-configurator` (notation design, JSON config and `.ly`
export), `lilypond-chromatic-notation-base` (LilyPond engine) and
`chromatic-music-notation-exploration-platform` (documentation home,
notation sites, and the host of the notation packs this app fetches).

What it does:

- Loads a **notation pack** from a URL: the Configurator's JSON config,
  its `.ly` export and metadata (format in §3). The platform site's
  Kite 4-369 and 45deg-369 packs are the defaults.
- Lets the student pick an **instrument** from twenty-one (§3), each with
  fingering pictures drawn from data, a transposition, a starting range
  and three beginner keys.
- Runs a **curriculum** of eleven series of progressive exercises (§3):
  one pitch across whole, half, quarter and eighth notes; two fixed
  pitches; two varying; three fixed; three varying; four fixed; four
  varying; then dotted rhythms, sixteenths, rests and syncopation. The
  concept of key (tonic, scale, the pack's key signature) is introduced
  after series 1. Every exercise is reproducible from its seed.
- Draws every exercise and song itself, on the device, from the pack's
  JSON: staff lines, ledgers, noteheads by the pack's rules (shape,
  hollow, colour, duration representation, pitch axis), stems at the
  pack's anchors, beams, flags, dots, rests, ties, the pack's key
  signature and register clef. The LilyPond engine's rendering of the
  same music is the test oracle, never the thing shown.
- **Plays each phrase first**, with the instrument's sampled sound and a
  metronome, then counts the student in to play along. Playback follows
  the written pitch with the instrument's transposition applied, so a
  trumpet hears what it will sound like.
- After each series offers a **public domain song** in three keys chosen
  for the instrument. Early on the student holds the root, then root and
  fifth, then the roots of I, IV and V, in the melody's own rhythm while
  the app plays the melody; from three pitches on they may take the
  melody. Every song can also be played as "hold the root" later.
- Keeps progress on the device. There is no account and no server.

Audience: a beginner on a school or hobby instrument who wants to read
one of these notations; the people who design such notations, who can
point the app at their own pack; and the operator's blog readers.

Out of scope for 1.0: listening to the student (microphone pitch
detection) or MIDI input and any grading; accounts, sync or a server;
chords and multi-voice music in exercises; harmonica and oboe; packs that
carry their own songs; authoring notations (that is the Configurator).

Success:

- From the platform site's Kite pack, on a phone and in a browser, a
  piano or mandolin beginner can play series 1 to 11 and every song, with
  fingerings and sound, without any step that needs a desktop.
- The same build, pointed at the 45deg-369 pack, shows the same
  exercises in that notation with no code change.
- The core's oracle suite agrees with the engine on notehead positions,
  colours and hollowness for a fixed set of phrases in both reference
  notations on LilyPond 2.24.2 and 2.26.0.
- Twenty-one instruments with fingering pictures that a teacher of that
  instrument accepts; the ranges and keys in §3 checked against a
  beginner method book.
- iOS and Android builds in TestFlight and Play internal testing; the
  web build linked from the platform site.

## 2. Production split and handoff

Three handoff artifacts and no API tier, no database:

1. **The app**, from `apps/trainer`: iOS and Android binaries built with
   `eas build` (EAS Build, Expo's cloud build service; the operator holds
   the Expo, Apple and Google accounts), and a static web build from
   `npx expo export --platform web`, hosted by the platform site.
2. **The notation packs**, static directories from `packages/packs`
   (`node packages/packs/build.mjs <config.json> <export.ly> --out dist/packs/<id>`),
   hosted by the platform site under `site/packs/`.
3. **The sound banks**, built by `tools/build-bank.mjs` from an
   MIT-licensed soundfont, bundled with the app (or served from the same
   static host and cached).

The app stores progress on the device only. Nothing of this repository
runs on a server.

Modules, as projects in one npm workspace: `packages/core` (pure
TypeScript, no React, tested in Node, the run of record), `packages/packs`
(the pack builder, Node, needs LilyPond and the engine checkout) and
`apps/trainer` (Expo). Dependency direction: app → core, packs → core;
nothing depends on the app.

## 3. Facts the plan draws on (as of 2026-11-04)

**The Configurator config** (schema `"version": "1.0"`, fixture
`cnb/fixtures/kite-4-369-config.json`) carries what the renderer needs:
`shapes` (SVG paths in semitone units, 100 per semitone, hollow cut-out
path, four stem anchors), `staff` (`semitonePattern`, `midpoint`,
`semitonesPerStaffSpace`, line styles), `ledgers`, `noteheadRules`
(priority-ordered shape, hollow and colour by pitch class, duration and
key), `palette` with `cbSafeColors`, `durations` (`representationMode`
`shape` or `repeat` with `repeatCounts`: in Kite a half note is two heads
and a whole note four), `keys` (notehead-chord key signatures),
`pitchAxis` (`pitch-class-map-v1`, linear when absent), the clef style
(dozenal register numeral, text, none, custom glyph) and
`engine.falseHollow`. Rests, flags, beams, dots, ties and time signatures
are not in the config: the core draws them with standard glyphs matched
by eye to LilyPond's.

**The pack format** (`packVersion` 1): a directory with `manifest.json`
(`id`, `name`, `description`, `author`, `licence`, `homepage`, `config`,
`configSchema`, `lilypondInclude`, `built` versions, optional
`printables`), the config JSON, the `.ly` export, optional printable PDFs
per song and key made with the engine, and optional oracle JSON that only
the tests read. Served as static files with CORS.

**Songs** are typed by hand in a LilyPond subset that both the core's
parser and LilyPond accept: pitch letters with `is`/`es`, `'` and `,`,
durations with dots, `~` ties, `r` rests, `|`, `\time`, `\key`. Melodies
are traditional or public domain, released CC0 with the repository.
MuseScore.com arrangements are never used. The series-to-song table and
the gate each song must pass (pitch count of the student part, rhythm
vocabulary, range inside every instrument's range in at least three of
its beginner keys) are plan §4.

**Instruments** (plan §3, §3.1): piano, bells/xylophone, guitar, bass
guitar, mandolin, ukulele, violin, viola, cello, double bass, flute,
soprano recorder, clarinet, alto sax, tenor sax, trumpet, French horn,
trombone, baritone/euphonium (bass clef and treble clef variants), tuba.
Seven SVG templates draw them: keyboard, fretboard, fingerboard, three
valves, horn, slide, woodwind keys. Transposing instruments read written
pitch; fingerings are keyed by written pitch; audio plays the sounding
pitch. Plan §3.1 has each instrument's transposition, starting range,
range and beginner keys, to be verified against a method book.

**Audio**: samples cut from MuseScore General or FluidR3 GM (both MIT)
with `fluidsynth`, one every three semitones, pitch-shifted by playback
rate and scheduled through `react-native-audio-api`, which runs the same
Web Audio code on iOS, Android and the web. No live synthesiser.

**Sibling versions to pin**: Configurator `v1.0.2` (first version with
the 45deg-369 fixture), engine `v1.2.0` (score defaults, centre stems,
cautionary-accidental fix). Until they are tagged, pin the `main` commits.

**Tooling on the operator's machine**: Node 18+, LilyPond 2.24.2 on
`PATH` and 2.26.0 via `CNB_LILYPOND_2_26`, the engine checkout, Windows
11, no Mac. iOS builds therefore go through EAS Build.

## 4. Work (sessions 3 onward)

Items are grouped by milestone. Each item is one or two sessions. The
core is written before any screen, and every rule about the notation is
proved in Node before it is drawn on a phone.

### M0 — Core

**S1 — Skeleton.**
1. npm workspace with `packages/core` (TypeScript, `node --test` through
   `tsx`, zero runtime dependencies), `packages/packs` (Node ESM) and
   `apps/trainer` (created with `create-expo-app`, TypeScript template,
   current Expo SDK pinned in `package.json`). A root `README.md` with the
   purpose and the three artifacts of §2.
2. `dabbler.yaml`: suite `core-unit` (`npm test -w packages/core`, run of
   record, `command:` form, `expensive: true`, `whole_at_close: true`,
   `runs_whole: true`, covering `packages/core/`), and `app-check`
   (`npm run check -w apps/trainer`: `tsc --noEmit` plus jest-expo). The
   other suites are declared when their items land. Packaging: a
   `git archive` zip of the trunk plus `version.json`, as the siblings do.

**C1 — Pack loader.**
1. `pack/`: load a manifest and config from a URL or a directory,
   validate both (manifest fields; config schema version `1.0`; the
   sections of §3 present and well-formed; unknown sections ignored and
   listed), and expose a typed `Notation` the renderer consumes. Failures
   name the field.
2. Contract test: the Configurator's `kite-4-369-config.json` and, once it
   exists, `45deg-369-config.json`, copied from the pinned checkout by a
   script that records the commit, load without error; a mutated copy of
   each fails with the named field.

**C2 — Music model and parser.**
1. `music/`: pitch as written MIDI number plus spelling, key (tonic and
   mode), duration as a rational, time signature; `Phrase` (bars of
   events: note, rest, tie, beam group, lyric slot). Transposition and key
   change as pure functions.
2. The LilyPond-subset parser (D5 in the plan) to `Phrase`, and the
   inverse printer, so that `print(parse(s))` is stable and LilyPond
   accepts the printed form (checked in the oracle suite later).
3. Unit tests from a table of phrases, including every rhythm the
   curriculum uses.

**C3 — Curriculum and generator.**
1. `curriculum/curriculum.json` as plan §4: eleven series, each with pitch
   policy, rounds, rhythm vocabulary and song id; the key lesson slot
   after series 1.
2. The seeded generator: (series, round, seed, key, instrument range) →
   `Phrase` of four bars, pitches from the key's scale nearest the tonic
   within the start range, the rhythm from the round's vocabulary;
   deterministic for a seed; property tests over many seeds (pitch count,
   vocabulary, range, bar lengths).
3. The song gate as a test: every song in `curriculum/songs/` parses,
   and its student part fits its series.

### M1 — First playable

**C4 — Notation renderer and oracle suite.**
1. `notation/`: `Notation` + `Phrase` + layout options → a scene (typed
   primitives with ids: staff lines, ledgers, heads, stems, beams, flags,
   dots, rests, ties, key signature, register clef, bar lines, time
   signature, cursor anchors per event) → an SVG string. Honours shape,
   hollow and colour rules, `repeat` duration mode, stem anchors and
   direction, `pitchAxis`, ledger templates and the false-hollow overlay.
   Line breaking at bar boundaries for a given width.
2. Unit tests on the scene (positions in semitone units, rule
   resolution, repeat heads, stem direction).
3. Suite `core-oracle` (expensive): a fixed set of phrases in both
   reference notations, rendered by the core and by the engine
   (`tools/oracle.mjs` wraps the phrase in a LilyPond score with the pack's
   include, runs the engine's harvest), comparing head staff positions,
   colours and hollowness; per-version baselines for 2.24.2 and 2.26.0
   as the engine's tests do.

**C5 — Playback schedule.**
1. `playback/`: `Phrase` + instrument + tempo → timed sounding events
   (MIDI number after transposition, start, duration), metronome clicks,
   a count-in bar, and the cursor timeline that the screens follow. Pure
   and unit-tested; nothing here touches audio hardware.

**C6 — Instrument model, templates, piano and mandolin.**
1. `instruments/`: the instrument JSON schema (plan §3.1 fields) and the
   seven template renderers, each a function from fingering data to an
   SVG string; snapshot tests.
2. `piano.json` and `mandolin.json` complete over their ranges, with the
   first-position policy for mandolin. A test proves every written pitch
   in each instrument's range has a fingering.

**A1 — App shell and pack fetch.**
1. Screens: pack URL entry with the two platform-site defaults, pack
   cache in the device file system, instrument picker, settings (tempo,
   colourblind-safe palette switch from the pack's `cbSafeColors`,
   metronome on or off). Navigation with Expo Router.
2. `app-check` covers the shell; a web smoke that loads the Kite pack
   from a local static server.

**A2 — Exercise screen.**
1. The staff from C4 drawn with `react-native-svg`, the fingering picture
   from C6 for the note under the cursor, controls: play (app plays with
   cursor), count-in then play-along (metronome and cursor only), tempo,
   loop, new seed, next round. Rounds and series as in C3.
2. Component tests for the controls' state machine.

**A3 — Audio engine and two banks.**
1. `tools/build-bank.mjs`: soundfont preset → samples every three
   semitones via `fluidsynth`, encoded for the app, with the MIT notice
   carried into the bank's `LICENSE`. Piano and mandolin banks.
2. The player over `react-native-audio-api`: load a bank, schedule C5's
   events sample-accurately with playback-rate pitch shift, the metronome
   from a click sample; on the web the same code over Web Audio. Latency
   and drift noted in the session notes from a device run.

### M2 — Songs and packs

**A4 — Song screen.**
1. Two parts (melody and the student's part) on one or two staves as the
   pack's layout allows, with the cursor; the key chooser over the
   instrument's three beginner keys; part choice (hold the root, root and
   fifth, roots of I–IV–V, melody) limited by the current series; a link to
   the pack's printable where one exists.

**K1 — Series 1 to 7 songs and the gate.**
1. Type the songs of plan §4 for series 1–7 in `curriculum/songs/`
   (melody plus the harmony roots as a second voice), CC0; run the gate.
   Any song that fails the gate is replaced, not forced.

**P1 — Pack builder.**
1. `packages/packs/build.mjs`: validate the config and `.ly` through the
   core, write the pack directory and manifest with the versions, and,
   when LilyPond and the engine are present, render the printables for
   each song in the pack's default key and the oracle JSON. Suite
   `packs-build` (expensive).

**P2 — The two reference packs.**
1. Build `kite-4-369` and `45deg-369` into `dist/packs/`, verify both
   load in the app, and hand the directories to the umbrella (its brief
   §6 commits them under `site/packs/`). Record the sibling commits used.

### M3 — Whole curriculum

**K2 — Series 8 to 11 songs.** Dotted rhythms, sixteenths, rests,
syncopation, as plan §4; gate run.

**K3 — The key lesson.** The screen after series 1: tonic, scale, the
scale drawn on the pack's staff, the pack's key signature if enabled, the
same tune in two keys with playback.

**A5 — Curriculum map and progress.** The map of series and rounds,
completion marked by the student ("got it"), stored on the device;
reset.

**A6 — Web build and UAT.** `npx expo export --platform web`; suite
`app-web-uat` (Playwright, Chromium: load pack, pick instrument, run an
exercise, open a song, change key). Results in `docs/uat-status.md`.

### M4 — Instruments

**I1 — Strings**: guitar, bass guitar, ukulele, violin, viola, cello,
double bass. **I2 — Brass**: trumpet, French horn, trombone, baritone
(both variants), tuba. **I3 — Woodwinds**: flute, clarinet, alto sax,
tenor sax, soprano recorder. **I4 — Bells.** Each: the JSON, the
coverage test, the range and keys checked against a method book and the
source noted. **I5 — Banks** for all of them.

### M5 — Release

**P3 — Builds and stores.** `eas.json` profiles, app icons and store
listing text, a TestFlight build and a Play internal-testing build
(operator's accounts; the session prepares, the operator submits).

**P4 — Document and release 1.0.0.** README, a user guide page per
screen, CHANGELOG, `version.json`; the packaging rehearsal; the release
session as the siblings do.

**Ordering.** M0 then M1 in sequence. M2's P2 waits for Configurator
1.0.2 (the 45deg-369 fixture); everything else in M2 and M3 needs only
this repository and the engine checkout. M4 can interleave with M3. M5
last.
