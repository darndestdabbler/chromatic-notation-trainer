# Brief — `chromatic-notation-trainer`

> Written 2026-11-04 from the operator-approved plan
> `D:\Projects\chromatic-notation-trainer-plan.md`; §4 rewritten 2026-11-05
> into vertical slices so the operator sees something running from the
> third session on. Session 1 turns this into
> `docs/planning/solution-plan.md`. Session 2 breaks §4 below into
> numbered sessions.

## 1. Objective

A cross-platform app (iPhone, Android and the web, one code base) that
fetches a chromatic notation's configuration from a URL and teaches a
student to play from that notation on their instrument. It is one of the
four main projects of the chromatic-notation work, beside
`inkscape-music-glyph-toolkit` (shape authoring),
`chromatic-notation-configurator` (notation design, JSON config and `.ly`
export) and `lilypond-chromatic-notation-base` (LilyPond engine). The
notation packs this app fetches are hosted on its own site,
`https://notationtrainer.darndestdabbler.org/packs/` (2026-12-06, session
71).

What it does:

- Loads a **notation pack** from a URL: the Configurator's JSON config,
  its `.ly` export and metadata (format in §3). The trainer's site's
  Kite 4-369 and 45deg-369 packs are the defaults.
- Lets the student pick an **instrument** from four (§3; twenty-one
  until the operator's word of 2026-12-14), each with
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
  soprano recorder hears what it will sound like, an octave above its
  written notes.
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

- From the trainer's site's Kite pack, on a phone and in a browser, a
  piano or mandolin beginner can play series 1 to 11 and every song, with
  fingerings and sound, without any step that needs a desktop.
- The same build, pointed at the 45deg-369 pack, shows the same
  exercises in that notation with no code change.
- The core's oracle suite agrees with the engine on notehead positions,
  colours and hollowness for a fixed set of phrases in both reference
  notations on LilyPond 2.24.2 and 2.26.0.
- Four instruments — the piano, the mandolin, the ukulele and the
  soprano recorder — with fingering pictures that a teacher of that
  instrument accepts; their ranges and keys checked against a beginner
  method book. Four, and not the twenty-one first planned, by the
  operator's word of 2026-12-14: the release does not set out to cover
  every instrument.
- iOS and Android builds in TestFlight and Play internal testing; the
  web build hosted on the trainer's site.

## 2. Production split and handoff

Three handoff artifacts and no API tier, no database:

1. **The app**, from `apps/trainer`: iOS and Android binaries built with
   `eas build` (EAS Build, Expo's cloud build service; the operator holds
   the Expo, Apple and Google accounts), and a static web build from
   `npx expo export --platform web`, hosted on the trainer's site.
2. **The notation packs**, static directories from `packages/packs`
   (`node packages/packs/build.mjs <config.json> <export.ly> --out dist/packs/<id>`),
   hosted on the trainer's site under `packs/`.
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

## 3. Facts the plan draws on (as of 2026-11-05)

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

**Instruments** (plan §3, §3.1): four, by the operator's word of
2026-12-14 — the piano, the mandolin, the ukulele (standard tuning,
G4 C4 E4 A4 with the G string high, at pitch) and the soprano recorder
(Baroque fingering, sounding an octave above its written notes). Three
SVG templates draw them: the keyboard, the fretboard (the mandolin and the
ukulele) and the recorder's holes. *Touch*, the NoteComb on the screen, is
beside them for a learner with no instrument at hand. Transposing
instruments read written pitch; fingerings are keyed by written pitch;
audio plays the sounding pitch. Each instrument's starting range, range
and beginner keys are verified against a method book.

**Instruments documented, not planned.** The plan first named twenty-one
instruments. The operator's word of 2026-12-14 keeps four, so that the
release says plainly that it is not a complete solution, and the seventeen
below are in no session. They are recorded here so that whoever takes one
up later starts from what was already known; plan §3.1 has each one's
starting range, range and beginner keys, none of them verified against a
method book.

| Instrument | Family | Picture template | Sounds, against its written notes |
|---|---|---|---|
| Bells / xylophone | percussion | keyboard (built) | two octaves above |
| Guitar | fretted strings | fretboard (built) | an octave below |
| Bass guitar | fretted strings | fretboard (built) | an octave below |
| Violin | bowed strings | fingerboard, fingers without frets (not built) | at pitch |
| Viola | bowed strings | fingerboard (not built) | at pitch |
| Cello | bowed strings | fingerboard (not built) | at pitch |
| Double bass | bowed strings | fingerboard (not built) | an octave below |
| Flute | woodwinds | woodwind keys (not built) | at pitch |
| Clarinet in B♭ | woodwinds | woodwind keys (not built) | a major second below |
| Alto sax in E♭ | woodwinds | woodwind keys (not built) | a major sixth below |
| Tenor sax in B♭ | woodwinds | woodwind keys (not built) | a major ninth below |
| Trumpet in B♭ | brass | three valves (not built) | a major second below |
| French horn in F | brass | horn (not built) | a perfect fifth below |
| Trombone | brass | slide (not built) | at pitch |
| Baritone / euphonium, bass clef | brass | three valves (not built) | at pitch |
| Baritone, treble clef, in B♭ | brass | three valves (not built) | a major ninth below |
| Tuba | brass | three valves (not built) | at pitch |

What is already there for them: the instrument JSON schema and loader take
a transposition, a tuning, a range and keys for any instrument; the
keyboard and fretboard templates draw from data; `tools/build-bank.mjs`
builds a bank from a soundfont preset by instrument id (the guitar's bank
is bundled, for *Touch*'s *Pluck/Strum*); and the song gate checks any
instrument's range against every song. What each family still needs: its
picture template, mocked up and approved first; a way to hold a note for
the bowed strings and the winds; the baritone as two instruments (the
operator, 2026-12-05); and a method-book check of every range and key.

**Audio**: samples cut from MuseScore General or FluidR3 GM (both MIT)
with `fluidsynth`, one every three semitones, pitch-shifted by playback
rate. The app talks to audio through one small `AudioPort` interface with
two implementations: `expo-audio`, which runs inside the Expo Go preview
app and is enough for the early slices, and `react-native-audio-api`
(Web Audio on iOS, Android and the web, sample-accurate scheduling),
which needs a development build and arrives in slice V2. No live
synthesiser.

**Seeing it early.** `npx expo start` serves the app to a browser
(`--web`) and, through a QR code, to the free Expo Go app on the
operator's phone, with no build and no store account. A development build
(`eas build --profile development`, cloud) is needed only once a native
module outside Expo Go is added. Every slice below ends with the operator
running exactly that and writing feedback.

**Sibling versions to pin**: Configurator `v1.0.2` (first version with
the 45deg-369 fixture), engine `v1.2.0` (score defaults, centre stems,
cautionary-accidental fix). Until they are tagged, pin the `main` commits.

**Tooling on the operator's machine**: Node 18+, LilyPond 2.24.2 on
`PATH` and 2.26.0 via `CNB_LILYPOND_2_26`, the engine checkout, Windows
11, no Mac. iOS builds therefore go through EAS Build.

## 4. Work (sessions 3 onward): vertical slices, a demo after each

The work is cut into slices. Each slice is a thin path through every
layer (core, screen, sound) that the operator can run on the web and in
Expo Go at its end, and each ends with a **demo and feedback step**: the
operator runs the slice, writes what to change in
`docs/planning/feedback.md` under a dated heading, and the next slice's
first session reads that file before it plans. Session 2 writes the
sessions of V0 and V1 in full and the later slices as a heading, a
one-line scope and the demo; after each demo, a short plan session
(or the operator by hand) rewrites the next slice's sessions in the
light of the feedback before any of them starts. Tests are written with
each slice, not after: the core suite is the run of record from S1.

### V0 — Walking skeleton: one note, seen and heard (3 sessions)

**S1 — Skeleton.** npm workspace with `packages/core` (TypeScript,
`node --test` through `tsx`, zero runtime dependencies), `packages/packs`
(Node ESM, empty but wired) and `apps/trainer` (`create-expo-app`,
TypeScript, Expo Router, current SDK pinned). `dabbler.yaml`: suite
`core-unit` (`npm test -w packages/core`, run of record, `command:`
form, `expensive: true`, `whole_at_close: true`, `runs_whole: true`,
covering `packages/core/`) and `app-check` (`npm run check -w
apps/trainer`: `tsc --noEmit` plus jest-expo). Packaging: a `git archive`
zip plus `version.json`, as the siblings do. README with §2's artifacts
and "how to run it" (`npx expo start`).

**S2 — One note on the Kite staff.** Core: load and validate the Kite
config (fixture copied from the pinned Configurator commit by a script
that records it) into a typed `Notation`; render one written pitch at one
duration (a quarter) to a scene and an SVG string: staff lines from
`semitonePattern`, the head by `noteheadRules` and `palette`, the stem
from the shape's anchor, ledgers when needed. Unit tests on the scene
(positions in semitone units, rule resolution for all twelve pitch
classes). App: one screen that draws that SVG with `react-native-svg`
and a pitch stepper. **Demo 1a:** a Kite quarter note on the web and in
Expo Go, stepping through the twelve pitch classes.

**S3 — It makes a sound.** Core `playback/`: pitch + instrument
transposition → sounding MIDI number and frequency; a timed event list
for one note. App: the `AudioPort` interface and its `expo-audio`
implementation playing a piano sample for the shown note (one sample
every three semitones from a provisional bank of a dozen notes, built by
hand this once; the generator comes in V1). **Demo 1b and feedback:**
tap the note, hear it, on phone and web. Feedback to
`docs/planning/feedback.md`.

### V1 — Series 1 on piano, from a URL (5 sessions)

**S4 — Phrases and durations.** Core `music/`: pitch, key, rational
duration, time signature, `Phrase`; the LilyPond-subset parser and
printer (`print(parse(s))` stable). Renderer extended to a four-bar
phrase: whole, half, quarter and eighth notes, stems up and down, beams
on eighth pairs, bar lines, the `repeat` duration mode (two and four
heads), line breaking at bar boundaries for a width. Tests from a table
of phrases.

**S5 — Series 1 generator and the exercise screen.** Core
`curriculum/`: `curriculum.json` with series 1 only (one pitch; rounds
whole, half, quarter, eighth) and the seeded generator (deterministic for
a seed; property tests over many seeds). App: the exercise screen: staff,
play (cursor follows C5's timeline), count-in then play-along with
metronome clicks, tempo, loop, new seed, next round. Component tests on
the control state machine.

**S6 — Keyboard fingering and the piano.** Core `instruments/`: the
instrument JSON schema and the keyboard template (SVG from a highlighted
key); `piano.json` over its range with a coverage test. App: the
fingering picture beside the staff follows the cursor.

**S7 — Pack from a URL and the bank builder.** Core `pack/`: fetch
`manifest.json` and the config from a URL (or a directory), validate,
cache; the first `manifest.json` for Kite written by hand into
`packages/packs/fixtures/` and served locally. App: pack URL screen with
the two site defaults, instrument picker (piano only for now),
settings (tempo, colourblind-safe palette, metronome).
`tools/build-bank.mjs`: soundfont preset → samples every three semitones
via `fluidsynth`, the MIT notice carried along; the piano bank rebuilt
with it.

**S8 — First oracle check and Demo 2.** `tools/oracle.mjs` wraps one
series-1 phrase in a LilyPond score with the pack's include, runs the
engine's harvest, and a test compares head staff positions, colours and
hollowness with the core's scene (suite `core-oracle`, expensive, both
LilyPond versions). **Demo 2 and feedback:** series 1 on piano, Kite
loaded from a URL, on phone and web.

### V2 — Mandolin, two pitches, real audio (4 sessions)

Scope: fretboard template and `mandolin.json`; series 2 and 3 (two
pitches, fixed and varying) with the key introduced in a first, plain
form (tonic and scale shown on the staff); the development build and the
`react-native-audio-api` implementation of `AudioPort` with
sample-accurate scheduling, latency and drift measured on the phone and
recorded. **Demo 3 and feedback:** mandolin, series 1–3, metronome tight.

### V3 — The first song (4 sessions)

Scope: songs of series 1–3 typed in `curriculum/songs/` (melody plus
harmony roots as a second voice) and the song gate test; the song
screen: two parts on one or two staves, cursor, part choice (hold the
root; root and fifth), the key chooser over the instrument's three
beginner keys, transposition applied on the device; the oracle suite
extended to every rhythm and to both parts. **Demo 4 and feedback:**
*Frère Jacques* with the student on the root, in three keys, on piano
and mandolin.

### V4 — The whole curriculum (5 sessions)

Scope: series 4–7 and their songs; rests, dots, sixteenths and ties in
the renderer and the generator, series 8–11 and their songs; the key
lesson screen in full (scale on this staff, the pack's key signature if
enabled, the same tune in two keys); the curriculum map with "got it"
progress stored on the device, and reset. **Demo 5 and feedback:**
everything the operator described, on two instruments and one notation.

### V5 — Packs and the second notation (3 sessions)

Scope: `packages/packs/build.mjs` (validate the config and `.ly` through
the core, write the directory and manifest with versions; with LilyPond
and the engine present, render printables per song in the pack's default
key and the oracle JSON; suite `packs-build`); both reference packs built
into `dist/packs/` from Configurator 1.0.2 and handed to the umbrella
(its brief §6, H1); the app verified against 45deg-369 with the oracle
suite covering it. **Demo 6 and feedback:** the same exercises in the
second notation, switched by URL.

### V6 — Instruments (5 sessions)

Scope: strings (guitar, bass guitar, ukulele, violin, viola, cello,
double bass); brass (trumpet, French horn, trombone, baritone both
variants, tuba); woodwinds (flute, clarinet, alto sax, tenor sax,
soprano recorder); bells; banks for all. Each instrument: the JSON, the
coverage test, range and keys checked against a method book with the
source noted. **Demo 7 and feedback:** the operator plays one exercise
on three instruments they can borrow. *(Narrowed 2026-12-14 to the
ukulele and the soprano recorder; the others are documented in §3 and
not planned.)*

### V7 — Release (3 sessions)

Scope: web export and suite `app-web-uat` (Playwright, Chromium: load a
pack, pick an instrument, run an exercise, open a song, change key;
results in `docs/uat-status.md`); `eas.json` profiles, icons, store
listing text, a TestFlight build and a Play internal-testing build (the
session prepares, the operator submits); README, a guide page per
screen, CHANGELOG, `version.json`, the packaging rehearsal, and the
release session for 1.0.0.

**Ordering.** V0 → V1 → V2 → V3 → V4 in sequence, each gated by its
demo. V5 waits for Configurator 1.0.2 and may run after V3 if that lands
early. V6 may interleave with V4 and V5. V7 last. Nothing in V0–V4 needs
anything from the sibling repositories beyond the Configurator's Kite
fixture and the engine checkout for the oracle suite.
