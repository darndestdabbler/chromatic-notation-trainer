# Solution plan — `chromatic-notation-trainer`

> Imported 2026-11-19 (session 1) from `docs/planning/brief.md`, which was
> written from the operator-approved plan
> `D:\Projects\chromatic-notation-trainer-plan.md` (decisions D1–D12 there).
> The brief stays the source of the facts (its §3: config fields, pack
> format, song subset, instruments, audio, sibling pins); this file is the
> plan the sessions are cut from. Session 2 challenges the cuts below and
> writes the numbered sessions.

## Objective

Build one cross-platform app (iPhone, Android and the web, one Expo code
base) that loads a chromatic notation **pack** from a URL and teaches a
beginner to play from that notation on one of four instruments (the
piano, the mandolin, the ukulele and the soprano recorder; twenty-one
until *Four instruments*, 2026-12-14, below):

- an eleven-series **curriculum** of seeded, reproducible exercises (one
  pitch across whole to eighth notes, then two, three and four pitches
  fixed and varying, then dotted rhythms, sixteenths, rests, syncopation),
  with the key introduced after series 1;
- **learning paths and à la carte sequences**, a platform requirement
  built incrementally: one generator with one parameter set (notes per
  measure, pitch domain, sequence type, rhythm type), a learning-path
  step being a curated preset of it and à la carte letting the learner
  set it directly;
- every staff **drawn on the device from the pack's JSON** (the LilyPond
  engine's rendering is the test oracle, never what is shown);
- each phrase **played first** with the instrument's sampled sound and a
  metronome, then a count-in and play-along; audio at sounding pitch, the
  staff and fingerings at written pitch;
- a **fingering picture** for every note, drawn from data;
- after each series a **public domain song** in three keys suited to the
  instrument, the student first holding the root (then root and fifth,
  then I/IV/V roots), from three pitches on optionally the melody;
- progress kept **on the device**; no account, no server;
- **teacher program files** (added from Demo 3's feedback): a teacher's
  own series and pass settings, as a file a student opens from a file or
  a link; since 2026-12-18 an ABC file, each tune a series of written
  music (*The program file in ABC* below).

Out of scope for 1.0: listening to the student (microphone or MIDI) and
grading; accounts, sync or any server; chords and multi-voice exercises;
harmonica and oboe; packs that carry songs or lessons; authoring
notations (the Configurator does that).

Done when: from the trainer's site's Kite 4-369 pack, on a phone and in a
browser, a piano or mandolin beginner plays series 1–11 and every song with
fingerings and sound; the same build pointed at Oval-4-369 (formerly 45deg-369) shows the same
exercises with no code change; the oracle suite agrees with the engine on
notehead positions, colours and hollowness for a fixed phrase set in both
notations on LilyPond 2.24.2 and 2.26.0; the four instruments have
fingerings a teacher accepts and ranges and keys checked against a method
book; iOS and Android builds are in TestFlight and Play internal testing
and the web build is hosted on the trainer's site,
`notationtrainer.darndestdabbler.org`, beside the packs under `packs/`.

## Production split

Answered by the operator in the brief (§2): **nothing of this repository
runs on a server.** There is no API tier and no database. Three things are
handed over separately, all static:

1. the **app**, installed on phones or served as static files;
2. the **notation packs**, static directories served with CORS;
3. the **sound banks**, bundled with the app (or served beside it and
   cached).

The only state is the student's progress, stored on the device by the
app. The only network access is the app fetching a pack (and optionally a
bank) by URL.

## Handoff artifacts

| Artifact | Built from | Standard command | Hosted by |
|---|---|---|---|
| iOS and Android binaries | `apps/trainer` | `eas build` (EAS Build, cloud; the operator holds the Expo, Apple and Google accounts; no Mac needed) | TestFlight, Play internal testing |
| Static web build | `apps/trainer` | `npx expo export --platform web` | the trainer's site, `notationtrainer.darndestdabbler.org`, keeping `packs/` |
| Notation packs | `packages/packs` | `npm run build -w packages/packs` | the trainer's site under `packs/`, published by `.github/workflows/pages.yml` |
| Sound banks | `tools/build-bank.mjs` | `node tools/build-bank.mjs` (MIT soundfont → one sample every three semitones via `fluidsynth`, notice carried along) | bundled with the app |

**Handed to the Configurator and the engine (session 119):** the
notation's proportions as settings of the pack, so a notationist can adjust
them. These are the stem length (the rule's weights, 0.52 of a staff space
and 1.92 times the head's size past the head, and a length per pack that
overrides the rule) and the thickness of stems, staff lines, ledger lines
and beams. The Configurator holds them in the pack and the engine engraves
them. Until a Configurator release carries them, the trainer holds the
approved values itself; after that, it reads them from the pack. See
*Stems and line thickness* below.

The easiest form to test, used from the first slice on, is
`npx expo start`: the web build in a browser (`--web`) and the app in the
free Expo Go client by QR code, with no build and no store account. A
development build (`eas build --profile development`) is needed from V2,
when `react-native-audio-api` arrives. Since session 102 the phone's start
is one command from the root, `npm run phone`: it forwards port 8081 over
USB (`adb reverse`) and starts the dev server in `apps/trainer` on
`localhost`, and the development build opens `http://localhost:8081`; the
browser's is `npm run web`. `npx expo start` run at the root stops with a
sentence saying so (a root `app.config.js`). The repository's own packaging (a
`git archive` zip plus `version.json`, as the siblings do) is a session of
its own: session 4, straight after the skeleton.

## Modules

Three modules, each a package of **one npm workspace**: the root
`package.json` lists `packages/core`, `packages/packs` and `apps/trainer`
under `workspaces`, and a package reaches the core by a workspace
dependency on the core's package name at `"*"`, which npm resolves to the
sibling in the tree, never to a published copy. The skeleton session (3)
writes the root `package.json`, `packages/core` and `apps/trainer`;
`packages/packs` is created by V6, the first session with code for it, and
added to `workspaces` then (see *Challenge of the cuts* below). The core is
consumed as TypeScript source: its `exports` point at `src/index.ts`, Metro
compiles it for the app and `tsx` for Node, and it has no build step.

```
apps/trainer ──► packages/core ◄── packages/packs
tools/ (build-bank, oracle) ──► packages/core
```

Nothing depends on the app; the core depends on nothing (zero runtime
dependencies, no React, no Expo, no Node-only APIs in what the app
imports).

### `packages/core` — every rule about music and notation

Pure TypeScript, tested in Node with `node --test` through `tsx`; its suite
`core-unit` is the run of record.

Responsible for: the pack loader and validator (`pack/`); pitch, key,
rational duration, time signature, `Phrase` and the LilyPond-subset parser
and printer (`music/`); `curriculum.json`, the seeded generator and the
song gate (`curriculum/`); Phrase + config → scene → SVG string
(`notation/`); Phrase + instrument → timed sounding events, count-in and
metronome (`playback/`); instrument JSON and the seven fingering templates
(`instruments/`).

Contract:

- *In:* a Configurator config (schema `"version": "1.0"`) and a pack
  manifest (`packVersion` 1) as parsed JSON or a URL plus a `fetch`
  function; songs as text in the LilyPond subset; instrument JSON;
  `(series, round, seed, key, instrument)` for an exercise.
- *Out:* a typed `Notation`; a `Phrase` with `print(parse(s))` stable; for
  the same inputs and seed, the same exercise every time; a scene whose
  head positions (semitone units), colours and hollowness match the
  engine's for the oracle phrases; an SVG string the app draws as is; a
  timed event list at sounding pitch (written pitch plus the instrument's
  transposition); a fingering SVG keyed by written pitch for every pitch in
  the instrument's range.
- *Fails:* by throwing a typed error naming the field or token at fault —
  an invalid or unsupported config or manifest, a song outside the subset,
  a pitch outside an instrument's range — never by drawing something
  wrong silently.

### `packages/packs` — the pack builder

Node ESM script; needs LilyPond and the engine checkout. Created in V6,
when `build.mjs` is written; it does not exist before then.

Responsible for: validating a Configurator config and its `.ly` export
through the core, writing the pack directory and `manifest.json` with the
built versions, and, where LilyPond and the engine are present, the
printables per song and the oracle JSON. Until V6 the hand-written Kite
manifest (session 11) is a core test fixture under
`packages/core/fixtures/packs/kite-4-369/`, served locally for the demos;
V6 replaces it with a built pack.

Contract: *in* a config, its `.ly` export and an output directory; *out*
a directory the core's pack loader accepts (suite `packs-build`); *fails*
with a non-zero exit and the validation error when the config or export is
invalid, or when a printable is asked for without LilyPond.

### `apps/trainer` — the Expo app

Expo (TypeScript, Expo Router, SDK pinned). Only draws and plays.

Responsible for: pack URL entry and cache, instrument picker, curriculum
map, exercise screen (staff, cursor, play, count-in, play-along, tempo,
loop, new seed), song screen (part and key choice), key lesson, settings,
progress on the device; the `AudioPort` interface with an `expo-audio`
implementation (Expo Go, V0–V1) and a `react-native-audio-api`
implementation (development build, from V2).

Contract: *in* a pack URL, an instrument and the student's taps; *out*
the core's SVG and fingering drawn with `react-native-svg`, sound through
`AudioPort`, progress saved locally; *fails* by showing the core's error
for a bad pack or URL and keeping the last good pack. Checked by suite
`app-check` (`tsc --noEmit` plus jest-expo) and, at V9, `app-web-uat`
(Playwright over the web export).

### Why these cuts

- **Core apart from the app** so every notation rule is testable in Node
  without a device, and the run of record needs nothing but Node.
- **Packs apart from the core** because building a pack needs LilyPond and
  the engine; the core and the app must never need them.
- **The app as one module**: screens, audio and storage change together
  and have one consumer.

### Cuts deferred

- **Audio as its own package**: the `AudioPort` interface lives in the app
  until a second consumer exists.
- **`tools/` as a workspace package**: `build-bank.mjs` and `oracle.mjs`
  stay plain scripts importing the core.
- **Curriculum, songs or instruments as their own packages or in packs**
  (D4): they stay data in the core; a pack may later point at an extra
  curriculum file.
- **A server of any kind**: none for 1.0.

### Challenge of the cuts (session 2)

Each module was asked three questions: should it exist now, is its
contract a promise something can prove, and does the dependency direction
keep the decisions most likely to change behind a seam.

**`packages/core` — keep, as one package.**

- *Exists now:* yes. Every later session puts its rules here, and it is the
  only part the run of record can test without a device.
- *Proof:* suite `core-unit` (`node --test` through `tsx`) proves the
  parser round trip, seed determinism (property tests over many seeds),
  the typed errors and the scene for the twelve pitch classes; suite
  `core-oracle` (session 13, expensive, both LilyPond versions) proves
  "matches the engine" for the oracle phrases. "Zero runtime dependencies,
  no React, no Expo, no Node-only APIs" is proved by an architecture test
  the skeleton adds, `packages/core/test/architecture.test.ts`: the core's
  `package.json` has no `dependencies`, and every import under
  `packages/core/src/` is relative — no bare specifier, no `node:` module.
- *Seams:* the decision most likely to change is the Configurator's
  schema; the `pack/` loader is the only code that reads raw config and
  everything downstream takes the typed `Notation`, so a schema change is
  one loader change plus its tests. The glyphs drawn "by eye" (rests,
  flags, beams) are the next most likely to change; they stay inside
  `notation/` behind the scene, which the oracle checks.
- *Not split further:* `pack/`, `music/`, `curriculum/`, `notation/`,
  `playback/` and `instruments/` are folders, not packages. They have the
  same two consumers and change together; packages would add manifests and
  nothing that a folder does not already give.
- *How it is consumed:* as TypeScript source, with no build step (see
  *Modules*). A compiled `dist/` would be a second copy to keep current
  for no consumer that needs it.

**`packages/packs` — keep the cut, create it in V6.**

- *Exists now:* no. As planned it would be an empty package from the
  skeleton until V6, and an empty package proves nothing and costs a
  manifest, a workspace entry and a suite with no tests. It is created by
  V6, the slice that writes `build.mjs`, and only then joins `workspaces`.
  The hand-written Kite manifest of session 11 is a core fixture until
  then, because the core's pack loader is what reads it.
- *Proof:* suite `packs-build` (V6) builds a pack and loads the output
  through the core's loader; a bad config or export exits non-zero with
  the core's validation error.
- *Seams:* the cut itself is the seam: LilyPond and the engine are needed
  here and nowhere the app or the core runs.

**`apps/trainer` — keep, as one module.**

- *Exists now:* yes, from the skeleton, so every slice ends on a screen.
- *Proof:* suite `app-check` (`tsc --noEmit` plus jest-expo) — the
  control state machine of the exercise screen (session 9) and "show the
  core's error and keep the last good pack" (session 11) are jest tests;
  suite `app-web-uat` (V9) proves the flows end to end on the web export.
  "Draws and plays only" is kept by review, not by a test: the app may
  import only `react`, `react-native`, Expo packages, `react-native-svg`,
  the audio libraries and the core.
- *Seams:* the audio library is the decision most likely to change (it
  does, at V2); `AudioPort` keeps it to one implementation file per
  library. The storage of progress is behind one small module in the app.

**Deferred cuts, decided.**

- *Audio as its own package* — stays deferred: it has one consumer, and
  `AudioPort` is already the seam. Revisit only if a second app appears.
- *`tools/` as a workspace package* — stays deferred: `build-bank.mjs`,
  `oracle.mjs` and the fixture copy script are run by hand or by a suite,
  import the core through `tsx`, and nothing imports them.
- *Curriculum, songs or instruments as packages or in packs (D4)* — stays
  deferred: they are data the core's tests read, and out of scope for 1.0
  as pack content.
- *A server* — stays out: the production split has none.

**Open operator points, and the session each one blocks.**

- *D12, series 1 order in repeat-mode packs* — answered 2026-11-20 (session
  7): keep whole, half, quarter, eighth; the staff follows the pack.
- *Sound-bank licence* — answered 2026-12-05: the built samples ship
  under the soundfont's MIT notice. It blocked session 6, which committed
  the first hand-cut piano samples.
- *Baritone/euphonium as one or two instruments* — answered 2026-12-05:
  two instruments, as planned. It blocked V10's brass session (V7 until
  Demo 4 renumbered the slices, V8 until Demo 5, V9 until Demo 7).
- *Web build as a link rather than an iframe* — answered 2026-12-05: a
  link. It blocked V12's web export session (V9 until Demo 4, V10 until
  Demo 5, V11 until Demo 7). The address is
  `notationtrainer.darndestdabbler.org` (the operator, 2026-12-05).

## Phases

Vertical slices, each a thin path through core, screen and sound that the
operator runs on the web and in Expo Go at its end, closed by a **demo and
feedback step**: the operator writes what to change in
`docs/planning/feedback.md` under a dated heading, and the next slice's
sessions are rewritten from it before they start. From Demo 9 on the
feedback is gathered through the Form App (see *Demo feedback through the
Form App* below): the demo session writes a form of a dozen to two dozen
targeted tests, the operator fills it in, and the plan session reads the
answers from it. Tests are written with
each slice; `core-unit` is the run of record from the skeleton on. Session
2 writes V0 and V1 as numbered sessions in full and the rest as a heading,
a scope line and the demo. Brief §4 has each session's detail. Numbering:
session 3 is S1, session 4 the packaging session, sessions 5–6 are S2–S3,
session 7 revises V1 from Demo 1's feedback, sessions 8–11 are S4–S7,
session 12 shows the exercise a measure at a time (added from session 11's
feedback), session 13 is S8, and session 14 writes V2's sessions from
Demo 2's feedback. V2 is sessions 15–22: session 15 fits the exercise
measure to the window (from Demo 2's feedback), session 16 bundles the
45deg-369 pack beside Kite (the operator's request), sessions 17–18 make
the app one screen with the à la carte rows, the two modes and the menu
(the operator's mockup), then the mandolin (19), series 2–3 with the key
(20), the new audio with Demo 3 (21) and the Android development build
built on this machine (22, inserted); session 23 writes V3's sessions
from Demo 3's feedback. Session 24 bundles the Configurator's notations
Oval-4-369, Oval-3-3579 and Oval-3-48 (the operator's request, after
Configurator session 85). V3, the practice loop from Demo 3's feedback, is
sessions 25–29: the repeated heads overlapped (25), the note sounding when
it is shown (26), series and bar groups and the phase recipe in the core
(27), the practice loop on the screen (28), and the key card with Demo 4
(29); session 30 writes V4's sessions from Demo 4's feedback. V4, the
quiet loop from Demo 4's feedback, is sessions 31–34: the progression of
series in C major and then the chromatic scale (31), listen and your turn
with the click off (32), the rhythm graph (33), and the notation larger,
Oval-4-369 by default, with Demo 5 (34); session 35 writes V5's sessions
from Demo 5's feedback. V5, the graph and the lead-in from Demo 5's
feedback, is sessions 36–41: the rhythm graph restyled after the
operator's reference, with a short demo of it (36), a counted lead-in
before every pass, a full bar by default (37), a larger graph on a more
compact screen with the Metronome beside the instrument (38, from the
feedback after session 37), the Metronome governing every click, the
count-in silent while it is off (39, from the feedback after session 38),
ledgers behind the heads with the hollows filled white, with Demo 6
(40), and Manual Touch mode, a tap on a note leaving Play for it (41,
the operator's request before Demo 6's feedback); session 42 writes V6's
sessions from Demo 6's feedback. V6, the first song, is sessions 43–47: a
tap choosing the note under it, so Manual Touch works as asked (43, from
Demo 6's feedback), the songs of the first series and the song gate (44),
the song's parts, keys and passes in the core (45), the song screen (46),
and the oracle over every rhythm and both parts with Demo 7 (47); session
48 writes V7's sessions from Demo 7's feedback. V7, Demo 7's fixes and the
later rhythms, is sessions 49–56: a two-bar group drawn in time and larger
(49), Next greyed at the program's end and à la carte's **Change** button
(51), a jump to any series from the strip (52), all three from Demo 7's
feedback; rests and dots drawn, heard and graphed (53), ties and
sixteenths the same (54), the later series that use them in the core (55),
and the later series on the screen with the oracle over the new rhythms
and Demo 8 (56); session 57 writes V8's sessions from Demo 8's feedback.
Session 50, inserted among them at the operator's request (2026-12-03),
rewrites the README: the screenshot, the trainer's place among the
platform's four projects, that it is a work in progress, and the work
ahead. V8, the rest of the whole curriculum, is sessions 58–65: the
sixteenths drawn at every other bar's size, with a guard over every
series (58, from Demo 8's feedback), the later songs in the core (59) and
on the screen (60), the pack's clef and key signature drawn (61), the key
lesson (62), the curriculum map with progress and reset (64), and the
oracle over the new drawing with Demo 9 (65); session 66 writes V9's
sessions from Demo 9's feedback. V9 is sessions 67–72: Demo 9's fixes —
every place at about the same, large size (67), the song's staves labelled
and the part change fixed (68), the first tap's sound on the web (69) —
then the packs (70), the packs on the trainer's own site (71, inserted at
the operator's choice on 2026-12-06) and Oval-4-369 under the oracle with
Demo 10 (72); session 73 places what Demo 10's form asks for ahead of
V10's sessions. V10 is sessions 74–81, written on 2026-12-06 from the
operator's consultation (*Landscape, the scrolling song and the touch
instrument*, below): the practice screen in landscape (74) and everything
else in it (75), the tape (76), a song played through (77), the touch
instrument in the core (78), on the screen (79) and played (80), and Demo
11 (81); session 82 writes V11's sessions from Demo 11's form.
Session 63, inserted among them at the operator's request (2026-12-05),
puts a Coming Soon page at the trainer's address,
`notationtrainer.darndestdabbler.org`, on GitHub Pages.
Each later slice ends the same way, with a plan session writing the next.

| Slice | Sessions | Key deliverables | Demo |
|---|---|---|---|
| V0 Walking skeleton | 3 | S1 the workspace, `packages/core` and `apps/trainer`, the architecture test, suites `core-unit` and `app-check`, README; S2 Kite config loaded into a typed `Notation`, one quarter note rendered to scene and SVG, one screen with a pitch stepper; S3 `playback/` (written pitch + transposition → sounding MIDI and frequency), `AudioPort` with `expo-audio`, a hand-built provisional piano bank | 1a: a Kite quarter note through twelve pitch classes; 1b: tap it and hear it, phone and web |
| V1 Series 1 on piano, from a URL | 6 | S4 `music/` and the LilyPond-subset parser and printer, four-bar phrases with whole to eighth notes, beams, bar lines, `repeat` mode, line breaks; S5 series 1 in `curriculum.json`, seeded generator, exercise screen; S6 keyboard template and `piano.json`; S7 pack from a URL, pack and instrument screens, settings, `tools/build-bank.mjs`; the exercise a measure at a time (session 12); S8 `tools/oracle.mjs` and suite `core-oracle` | 2: series 1 on piano, Kite loaded from a URL |
| V2 Mandolin, two pitches, real audio | 8 (15–22), then plan session 23 | the exercise measure fitted to the window (session 15, from Demo 2's feedback); the 45deg-369 pack bundled beside Kite (session 16, the operator's request); the one practice screen, the à la carte rows, the training-program and à la carte modes and the menu (sessions 17–18, the operator's mockup); fretboard template, `mandolin.json` and its bank; series 2–3 with the key in a first plain form; development build and `react-native-audio-api` with latency and drift measured | 3: mandolin, series 1–3, tight metronome |
| *(between V2 and V3)* | 1 (24) | Oval-4-369 (45deg-369 renamed), Oval-3-3579 and Oval-3-48 bundled beside Kite, the shape's reference point (the pitch point) in the core | asked in `feedback.md`: the notations compared on the phone and the web |
| V3 The practice loop | 5 (25–29), then plan session 30 | the repeated heads overlapped at the pack's setting with one stem, the oracle on their places, the keyboard's tag; the note sounding when it is shown (a primed audio clock, the highlight on it); series and bar groups with no rounds in view, the phase recipe as data in the core; the loop of listen and try passes with beat markers, the pass count and half speed first, on the screen; the key card fixed | 4: the practice loop, piano and mandolin, latency and drift measured again |
| V4 The quiet loop | 4 (31–34), then plan session 35 | a progression of seven series in 4/4 (whole notes up the scale, two halves and four quarters of one pitch, then two, three and four pitches, then the whole scale), in C major and then the chromatic scale, with a scale card opening each; each bar group looped as Listen then Your turn at full speed, the click off by default with a **Click** toggle by the transport; a rhythm graph under the measure in place of the beat markers; the notation larger and closer, Oval-4-369 by default | 5: the quiet loop, piano and mandolin, latency and drift measured again |
| V5 The graph and the lead-in | 6 (36–41), then plan session 42 | the rhythm graph restyled after the operator's reference (a waveform peaking at each note's start over a faint beat and half-beat grid, a moving window of three lit bars as the cursor, a hollow ball over unsounded time, a light blue or green flash at each note's start), shown in a short demo of its own; a lead-in before every pass, counted by a count-in digit over the graph, its clicks heard only with the Metronome on, which governs every click and carried on by the graph's beat numbers, a full bar by default or the bar's last two beats as the learner chooses; a compact screen (the staff at 70% of the width, the graph 2½ staff spaces with 14 dp numbers, shorter keys, larger string names on the fretboard) and the Metronome beside the instrument; ledgers behind the heads and the hollows filled white; Manual Touch mode, entered by a tap on a note and left by Play | 6: the restyled loop with its lead-in and the rest of Demo 5, piano and mandolin, latency and drift measured again |
| V6 The first song | 5 (43–47), then plan session 48 | a tap choosing the note under it, on the measure and the scale card, so Manual Touch works as asked (from Demo 6's feedback); songs of the first series and the song gate; the song's parts, keys and passes in the core; song screen with parts, cursor, key chooser, practised as Listen then Your turn with the count-in and the rhythm graph; oracle over every rhythm and both parts | 7: *Frère Jacques* with the student on the root, three keys, piano and mandolin |
| V7 Demo 7's fixes and the later rhythms | 8 (49–56, session 50 the README), then plan session 57 | a two-bar group drawn in time, each bar's notes within its own bar lines, and larger with less space between notes; Next greyed on the program's last group; a **Change** button opening à la carte's rows; the strip's place a dropdown jumping to any series or to *Frère Jacques* (all from Demo 7's feedback); rests, dots, ties and sixteenths drawn, heard and graphed; the later series that use them, after series 14; the oracle over the new rhythms | 8: Demo 7's fixes and the later series, piano and mandolin, latency and drift measured again |
| V8 The rest of the whole curriculum | 7 (58–62 and 64–65, session 63 the Coming Soon page), then plan session 66 | a bar with sixteenths drawn at every other bar's size, a note given its own room without widening the bar, the rhythm graph following the heads, and a guard over every series (from Demo 8's feedback); the later songs (*Mary Had a Little Lamb* after series 7, *Yankee Doodle* after 15, *Ode to Joy* after 17) with the roots of I, IV and V and the melody as parts, in the core and on the screen; the pack's clef and key signature drawn; the key lesson in full; the curriculum map with "got it" progress on the device, and reset; the oracle over the clef, the key signature and the new songs | 9: everything, two instruments, one notation |
| V9 Demo 9's fixes, packs and the second notation | 6 (67–72), then plan session 73 | every place drawn at about the same, large size, a song's two bars included, with a guard over every song; the song's staves labelled with who plays them; the part change that crashed fixed; the first tap's sound on the web looked into (all from Demo 9's feedback); `packages/packs/build.mjs`, suite `packs-build`, the reference packs built and published on the trainer's own site; Oval-4-369 under the oracle for every phrase | 10: the fixes, and the same exercises in Oval-4-369, switched by URL |
| V10 Landscape, the scrolling song and the touch instrument | 12 (74–85); its form is read by plan session 94 | the orientation unlocked and the practice screen laid out for a wide window, the rest of the app in a sheet from the right; a song drawn once as a tape and moved past a fixed playhead, played whole, the student's part alone drawn and the app's heard, its onsets ticked on the rhythm graph, a full bar ahead in portrait; the guiano in portrait, twelve pitch-class buttons in three faces (heads on a staff, letters, large heads) and three octave strings, struck or plucked, nothing graded; the hint shown in Listen and not in Your turn | 11: practice in landscape, a song scrolling, the guiano on the phone and the web, tap to sound measured on it |
| V11 The guiano for two thumbs (the PitchOct) | 8 (86–93), then plan session 94 | the two rows of six for two thumbs (the hollow loop built in session 86 and dropped), four octave strings, mirrored so each thumb has its own; piano mode by default, the strings setting the octave, guitar mode and guitar chords; a lockout of the touches a thumb cannot be making; the hint on the note, the pass's words a toggle; assistance as two settings, the buttons' and the octave's; adaptive rhythm, which waits for the right note | 12: the two rows on the phone, the modes, the assistance and adaptive rhythm |
| V12 The PitchOct's fixes and its real staff | 6 (95–100), then plan session 101 | room for the PitchOct (no rhythm graph while Touch is chosen, the transport smaller and closer, the rows taller with space between them); the banks levelled to one loudness, with a check; the automatic octave everywhere, relative to the last note played where no note is aimed at (all from the V11 build's feedback, read in session 94); the pack's own line settings drawn, and the Real Staff PitchOct, its hexagons on one staff of the pack (the operator's consultation of 2026-12-08) | 13: the fixes and the real staff, then Strike, Pluck, Strum, the lockout, the assistance and adaptive rhythm, each test saying how to set the app up |
| V13 The NoteComb | 10 (102–111), then plan session 112 | one command to start the app on the phone (102); thirty real-pitch hexagons in five rows, F♯3–B5, on the pack's staff, struck or pulled, the PitchOct removed; Touch's own range and the songs fitted to it; Kite 4-369 without its ledger; the lines beyond the staff, joined in the score; presentation mode while playing (the operator's consultations of 2026-12-10 to 2026-12-13) | 14: the NoteComb, its modes, the songs and the lines beyond the staff |
| V14 Demo 14's fixes and the instruments | 11 (113–123), then plan session 124 | the NoteComb's line groups whole, a song its melody alone placed for the most notes on the staff, Pluck while playing, a strum down and up, the buttons simpler, the Metronome heard, the web's decode error, the rhythm graph removed (from Demo 14's feedback); every pull plucking and the piano its sample alone (the operator's report of 2026-12-15); from mock-ups approved first, the top line, the chips line and presentation mode, the settings popup in tabs, stems by the pack and every line equally thick in semitones; then the ukulele and the soprano recorder with their banks, each with JSON, coverage test and a method-book check, each picture laid out for the landscape strip and the portrait screen, and the instrument list of four with Touch (the operator's consultation of 2026-12-14) | 15: the fixes and the screen, then one exercise on the ukulele and on the recorder |
| V15 Demo 15's fixes and teacher program files | 7 (125–131), then plan session 132 | from mock-ups approved first, the Play Area (the score or bars, a margin and the instrument as one block, centred), the About tab as bullet points and à la carte's first label; the recorder's sound, the piano in Strike and the web's Tape warning (from Demo 15's feedback); Pluck and Strum as modes of their own; an ABC subset read by the core, and a program file in ABC (each tune a series of written music, Bars or Score, with the pass settings) validated by the core, with examples and a guide, a student opening it from a file or a link, as mocked up and approved, progress kept per program on the device (the operator's consultation of 2026-12-18) | 16: the Play Area and the fixes, Pluck and Strum, then a teacher's program opened on the phone and the web |
| V16 Release | 5 (135–139, 139 the release) | the web export and its suite `app-web-uat`; the guide, a page per screen with the program files' guide, on the trainer's site; the phone's release build, `eas.json`'s store profiles and the store text (the operator builds and submits); README, CHANGELOG, `version.json`, the web build at the site's address, packaging rehearsal; release 1.0.0 | — |

**Ordering.** V0 → V1 → V2 → session 24 → V3 → V4 → V5 → V6 → V7 → V8,
each gated by its demo; session 24 starts only after Configurator session
85 closes. V9 waits for the Configurator release that carries the reference
notations (1.2.0, proposed there) and may follow V7 if that lands early.
V10 follows V9. V11, the guiano for two thumbs, follows V10. V12, the
PitchOct's fixes, follows V11. V13, the NoteComb, follows V12. V14,
Demo 14's fixes and the instruments, follows V13, and V10's landscape
strip is what its pictures are laid out for. V15, Demo 15's fixes and
the teacher program files, follows V14; the program files build on V8's
curriculum and progress. V16 is last. Until V9, nothing is needed from the sibling
repositories beyond the Configurator's fixtures (copied by a script that
records the pinned ref) and the engine checkout for `core-oracle`. Pins:
the Configurator ref that carries session 85, engine `v1.2.0`, or their
`main` commits until tagged.

**Releases.** Proposed: **1.0.0** at the end of V16 (the first public
release). No release before it; demos run from the working tree.

### Demo 1 feedback (2026-11-20, session 7)

From Demo 1a and 1b (`docs/planning/feedback.md`) and the operator's
answer on D12. The interface stands; what changed:

- **session 9** — the generator takes one parameter set (notes per
  measure, pitch domain, sequence type, rhythm type), and series 1's
  rounds in `curriculum.json` are learning-path presets of it, in the
  order D12 kept (whole, half, quarter, eighth). One generator serves
  both learning paths and à la carte, so the later menu needs no second
  one. The chromatic sequence is a sequence type from the start.
- **session 9** — the exercise control state machine becomes a media
  player against "too much manual clicking": play, pause, replay the
  measure or a given note, auto-advance, a cycle choice (the measure or
  the measure sequence) and a speed choice of 0.25x to 2x, default 1x.
  The speed scales the tempo of the core's event list, never the
  samples' playback rate, because the playback rate sets the pitch.
- **session 9** — the exercise screen creates the bank's players when it
  opens, removing the first-tap delay (each player was created and
  loaded on its first tap). What latency remains on the web is the HTML
  audio element's, which V2's `react-native-audio-api` replaces.
- **session 11** — settings keep the player's speed in place of a tempo.
- **session 13** — Demo 2 also checks the controls, that the speed
  changes the tempo and not the pitch, and the first tap.

Deferred, listed under *Later slices* in the session plan: the à la
carte menu (session 14 places it from Demo 2's feedback), a suggested
pace kept just below the learner's frustration level, and, for V6,
longer or looped samples for sustained instruments, so a slow pace does
not cut them short. Sessions 8 and 10 are unchanged, and no session was
added or renumbered. (Session 11's feedback later inserted session 12, so
the sessions this list calls 12 and 13 are now 13 and 14.)

### Session 11 feedback (2026-11-21)

From the operator after session 11 (`docs/planning/feedback.md`): the home
screen's one large notehead looks good; the exercise screen, which shows
the whole phrase, does not. What changed:

- **session 12 (inserted)** — the exercise screen shows one measure at a
  time, drawn large like the home screen's note; playback turns to the
  next measure as it reaches it, and previous- and next-measure buttons
  step by hand. Looping the measure stays. Sessions 12 and 13 became 13
  and 14.
- **V3** — the song screen shows more measures than an exercise, or
  scrolls them as they play.

### Demo 2 feedback (2026-11-21, session 14)

From Demo 2 (`docs/planning/feedback.md`), run on the web in a wide
browser window: the exercise screen needs UI work, and the fault the
operator chose is that the measure is drawn too big — scaled to the
window's full width, it dwarfs the controls and the fingering picture and
runs off the bottom. What changed:

- **session 15 (inserted, first in V2)** — the exercise screen sizes the
  measure to fit the window: no wider than the window and no taller than
  the height the controls and the fingering picture leave, capped so a
  wide window does not blow it up, and still filling the width on a phone.
  Tapping a note still finds the note under the finger at any size.
- **V2 as numbered sessions** — 15 the measure fit, 16 the mandolin
  (fretboard template, `mandolin.json`, its bank, the picker), 17 series
  2–3 with the key in a first plain form, 18 `react-native-audio-api` in a
  development build and Demo 3; session 19 writes V3's sessions from Demo
  3's feedback. (Renumbered 17–20 when session 16 was inserted; see
  below.) The scope is the one session 2 gave V2, plus session 15.
- **The *à la carte* menu stays deferred**, by the operator's choice; it
  stays under *Later slices* for a later plan session to place.

Nothing else changed: the player's controls, the speed, the first tap,
the fingering picture and the pack from a URL drew no comment.

**The operator's request after session 15 (2026-11-21).** The operator
asked to see the 45deg noteheads in the trainer as well as Kite, to judge
the sizing; both use 4-semitone heads on the 3-6-9 staff. Neither pack is
yet on the platform site, so the trainer bundles both. What changed:

- **session 16 (inserted, before the mandolin)** — the 45deg-369 fixture
  from Configurator v1.1.0 is bundled beside Kite and the pack screen
  switches between the two. Its durations name default shapes it does not
  define, which a rule always overrides; by the operator's choice the core
  checks the shape a head ends up with after the rules, and the fixture is
  taken unchanged. The mandolin, series 2–3, real audio and the V3 plan
  session move to 17–20. (They moved again, to 19–22, when sessions 17
  and 18 were inserted; see below.)
- **V5 keeps** the packs build, both packs handed to the platform site and
  45deg-369 under `core-oracle`; only the bundled 45deg-369 moves earlier.

### The one-screen redesign (2026-11-21, the operator's mockup)

The operator drew the screen they had in mind: one screen on which the
learner sets the exercise and practises it, in place of the home and
exercise screens. Sol and Argon reviewed it, a revised mockup was drawn
from their points, and the operator approved it:
`docs/planning/mockups/one-screen.svg`, recorded in
`docs/planning/feedback.md`. It reverses Demo 2's choice to keep the *à
la carte* menu deferred. What changed:

- **session 17 (inserted)** — the practice shell: one screen with the
  round's banner, a strip (instrument, bar n of m, next round), the
  measure (its notes centred while no clef or key signature is drawn,
  moving right and closing up when one is), a
  two-octave keyboard with the Cs named, and a transport of loop, back,
  play, next and the speed, each captioned. The cycle choice becomes the
  loop (off, this bar, the sequence); back goes to the bar's start, then
  the bar before; replay goes. The metronome is off by default. The
  quarter-note home screen and its pitch stepper go.
- **session 18 (inserted)** — the à la carte rows (notation, sequence,
  rhythm, note count), folded to two lines until tapped; the practice
  mode, the training program or à la carte, chosen in Settings; the menu
  of Settings, Progress and About. A bar's time signature now comes from
  its note count and rhythm (four eighths are one 2/4 bar), so the core's
  rule that a bar adds up holds for any count.
- **session 20 (was 18)** — the sequence row gains each beginner key's
  scale and random notes from it once the generator has keys.
- **Left out by the operator's choice**: the dozenal clef and the scale
  column on the practice staff, until V4's key lesson. Progress is the
  current series and round until V4's curriculum map.
- The mandolin, series 2–3, real audio and the V3 plan session move to
  19–22.

### The Android development build (2026-11-22, after session 21)

Session 21 wrote the phone's development build as a cloud build on EAS,
which needs an Expo account, and an iPhone's needs a paid Apple
Developer account or a Mac. The operator has neither a Mac nor a wish
for the accounts yet, and chose to develop on an old Samsung Android
phone, built on this Windows machine, renting a cloud Mac when the
iPhone is needed. What changed:

- **session 22 (inserted)** — the Android package name in `app.json`
  (`org.darndestdabbler.notationtrainer`, the operator's choice; the
  display name waits for V7's store listing), the README's phone instructions as a local build with
  `npx expo run:android --device`, and Demo 3's *Run it* for the Samsung.
- The V3 plan session moves to 23.

### Demo 3 feedback (2026-11-29, session 23)

From Demo 3 (`docs/planning/feedback.md`), run on the web. The mandolin
looks good and the one screen stands, but practice is to work differently,
and the operator chose that V3 build that before any song.

**Measured.** Neither figure was measured as a number. Tap to sound: on
the web a delay is still heard, and the highlight comes before the note
sounds. Metronome drift: not measured. The phone was not reported on.
Demo 4 asks for both again.

What changed:

- **V3 is the practice loop**, sessions 25–29, with plan session 30:
  - **25** — a repeat-mode note's heads (two for a half, four for a whole,
    eight for a breve, in Kite and Oval-4-369) drawn as one cluster
    overlapping at the pack's `engine.multinotePadding`, with one stem, as
    the engine draws them, and `core-oracle` comparing their horizontal
    places with the engine's; the keyboard's keys tagged so the web
    console no longer warns about `dataMidi`.
  - **26** — the note sounds when it is shown: the audio context started
    and primed with a silent lead-in when the screen opens (the operator's
    idea of a hidden lead-in note, in its cheapest form), each pass
    scheduled a short fixed lead ahead on the audio clock, and the
    highlight read from that clock, less the output latency, so a head
    lights when it is heard.
  - **27** — in the core, a series becomes one run of **bar groups** (one
    bar, or two bars for quarters, at the spacing eighths take now) with
    no rounds in the learner's view, Next going to the next group and the
    last group to the next series; series 2–3 eighth bars carry both
    pitches in every bar; and the **phase recipe as data** in
    `curriculum.json`: listen to the beats, listen to the notes, try the
    fingering twice, then play, all at half speed and then again at 1x
    except for whole notes. The instrument's JSON says whether fingering
    and playing are one pass (piano yes, mandolin no). Beats are quarter
    notes; every pass clicks them; only "Listen (to notes)" sounds the
    notes.
  - **28** — the loop on the screen: beat markers above and below the
    bar(s), the italic instruction and "½ speed", the loop button as the
    pass count (∞ by default, stopping on the same bars when a count runs
    out), **Next** at any moment, the strip as "Series n · bar k of m",
    the Settings switch for half speed first; the metronome switch goes,
    since every pass clicks the beat.
  - **29** — the key card: its scale drawn at least as large as the
    practice measure, the highlight following it as it plays, the strip's
    **Next** moving on while it is open; and Demo 4.
- **The first song moves to V4**, and the whole curriculum, packs,
  instruments and release become V5, V6, V7 and V9. Sections above written
  before this name them by their old numbers. The rests the operator first
  asked for between eighth pairs were withdrawn; they stay with V5's
  rests.
- **Teacher program files** become V8, after the curriculum and before the
  release. The operator asked whether a teacher could design a program or a
  series and assign it to a student; Sol and Argon both answered yes, as
  data with no teacher screens for 1.0. A program is a list of named
  series whose steps are the generator's parameter sets, plus the pass
  settings, in a file a student opens from a file or a link, with no
  account: assignment is delivery. V3 builds only the seam: the phase
  recipe and the series as data in the core, read by the screen, so a
  teacher's file later needs no rewrite.
- **Session 24 is rewritten**, still first and still waiting for
  Configurator session 85: Oval-4-369 (45deg-369 renamed), **Oval-3-3579**
  (3-semitone ovals at 45° on the 3-5-7-9 staff, the pitch point 2/3 of the
  way up the head, given by the shape's reference point, which the core
  does not yet read) and **Oval-3-48** (Clairnote's staff), bundled beside
  Kite. A head's width against the room it takes is recorded there.

### Four reference notations (2026-11-29, session 24)

From Configurator sessions 83–85 (its
`docs/planning/oval-4-3579-investigation.md`), taken at session 85's
commit on `main`, `28cb048`, since no 1.2.0 tag carries them yet
(`tools/copy-fixtures.mjs`). The app bundles four packs, all chosen with no
network:

| Pack | Heads | Staff lines | Pitch point |
|---|---|---|---|
| Kite 4-369 | 4-semitone kites, three colours | 3, 6, 9 | centre |
| Oval-4-369 | 4-semitone ovals at 45°, three colours | 3, 6, 9 | centre |
| Oval-3-3579 | 3-semitone ovals at 45°, black | 3, 5, 7, 9 | 2/3 up the head |
| Oval-3-48 | 3-semitone ovals at 45°, black | 4, 8 (Clairnote's) | 2/3 up the head |

- **45deg-369 is Oval-4-369.** Its bundled directory is `oval-4-369/`, its
  shape still `ellipse-45deg`; a choice the app kept under the old name
  restores as Oval-4-369.
- **The pitch point.** A head an odd number of semitones tall aligns to its
  semitone 2/3 of the way up the head, not at its centre. The config gives
  the point as the shape's reference point (`shapes[name].reference`, LY
  spec §4.1e; for these ovals half a semitone above the centre). The core
  reads it, and the scene puts each head's centre where that point sits on
  the pitch, as the Configurator's preview and the engine do: an
  Oval-3-3579 head's centre is half a semitone below its pitch. A shape
  with no reference point is centred, so Kite and Oval-4-369 are drawn as
  before. Stems leave the anchors measured from the head's centre; a
  stem's direction is still judged from the pitch. The point moves a head
  vertically only.
- **The oracle** compares an Oval-3-3579 phrase with the engine as it does
  Kite's. It now reads a head's height as the centre of its drawn outline,
  on the system that holds its measure: the harvest's own figure is the
  head's origin, which the engine puts at the pitch point, measured on
  whichever staff is nearest.
- **Repeat counts are the engine's.** The new configs carry no
  `durations.repeatCounts`, which the Configurator retired in its
  session 34, so the core no longer reads it. In repeat mode a minim is
  two heads and a semibreve four, as the engine draws them, and as Kite's
  config already said.
- **The dozenal clef** these notations take stays undrawn, as on every
  practice staff until the key lesson.

**Width against room.** A notehead's proportions are a trade. A wider head
is easier to see when the music is drawn small, as on a phone, and takes
more room along the staff, so fewer notes fit a line. A non-circular head
held to a fixed height and turned changes its width with the angle, so the
same oval is wider or narrower depending on how far it is turned. The
Configurator sets the angle and the proportions; the trainer is where the
operator judges them at the size music is really read. `feedback.md`'s
heading *The four notations side by side* asks for that comparison on the
phone and on the web.

### Demo 4 feedback (2026-11-30, session 30)

From Demo 4 (`docs/planning/feedback.md`), run on the web: the screen is
better, but the loop asks too much of a beginner at first. The metronome
and the exact rhythm make the first series anxious, half speed is not
needed, the beat markers should become a rhythm graph, and the heads are
too small. Sol and Argon reviewed the feedback at the operator's request,
and the operator settled the points they left open.

**Measured.** Nothing, for the second demo running: tap to sound, a head
lit before it is heard and the drift over a minute at 1x were not
measured, and the phone was not run. Demo 5 asks for all three again.

What changed:

- **V4 is the quiet loop**, sessions 31–34, with plan session 35:
  - **31** — the progression, in the core. A run of seven series in one
    scale, every bar 4/4 and every note at full speed:
    1. whole notes, one pitch a bar, up the scale tonic to tonic;
    2. two halves of one pitch a bar, up the scale;
    3. four quarters of one pitch a bar, up the scale;
    4. two halves of two different pitches, drawn by the seed;
    5. three different pitches as quarter, quarter, half (the generator's
       first rhythm type past `uniform`);
    6. four different pitches as four quarters;
    7. the whole scale in quarters, two bars a group: C major's eight
       notes, upper tonic included, as one group; the chromatic scale's
       thirteen as two (C to G, then G♯ to B and the upper C as a whole
       note).

    The run is played first in **C major** (series 1–7), then in the
    **chromatic scale** (series 8–14). A bar group is one bar, the whole
    scale's two; V3's quarters-as-two-bars and its eighths leave the
    training program, which no longer has eighths (V6 brings them back).
    The key card becomes the **scale card**, opening each run (C major
    before series 1, the chromatic scale before series 8). Next still
    moves by group and only when tapped. The old series 1–3 of
    `curriculum.json` go. The à la carte rows are unchanged.
  - **32** — **listen, then your turn.** The phase recipe in
    `curriculum.json` becomes two passes, **Listen** (the notes sound) and
    **Your turn** (the same length, silent), at full speed only: the
    half-speed passes, "Listen (to beats)" and the fingering-only pass go,
    and with them the instrument JSON's `fingeringIsPlaying`. The heads are
    lit in time in both. The **click is off by default**, everywhere: a
    **Click** on/off toggle by the transport, kept in the settings, clicks
    every beat in both passes when on, and the app never turns it on. The
    loop button counts listen-and-your-turn pairs, ∞ by default; the
    speed button stays; Settings loses "Half speed first".
  - **33** — **the rhythm graph**, under the measure only, in place of the
    beat markers above and below it. Drawn from the bar group's notes in
    beats, as a histogram symmetric about its axis with four heights: a
    short column at an attack on the bar's first beat (the tallest), at an
    attack on another beat (a little lower), the sustain of a sounding note
    (lower), and nothing for a rest. Every attack has a thin start line, so
    two halves of one pitch read as two notes and an off-beat attack, at
    sustain height, is still seen; a gap means a rest and nothing else.
    Beat ticks on the axis, the first beat's stronger, show the beats
    through a held note and through a silent turn. The graph is light grey
    ahead of a playhead and blue behind it, read from the audio clock, in
    both passes; the blue means time elapsed, since the app does not hear
    the learner, and is told from the grey by its lightness, not its hue
    alone.
  - **34** — **larger notation**, and Demo 5. **Oval-4-369** is the
    bundled default, Kite still chosen on the pack screen; the staff and
    its heads drawn larger in the room the top row of markers leaves, and
    the notes a little closer together along the staff, without heads,
    stems or ledgers colliding. Then Demo 5.
- **The first song moves to V5**, and the whole curriculum, packs,
  instruments, teacher program files and release become V6, V7, V8, V9 and
  V10, their demos 6 to 10. Sections above written before this name them
  by their old numbers. The whole curriculum (V6) is cut from V4's
  progression: its eighths, rests and later rhythms follow the seven
  series in the same quiet loop.
- **The metronome correction.** Demo 3's feedback asked for no click on
  eighth pairs; V3 then clicked the beat in every pass and dropped the
  metronome switch. V4 restores the operator's intent: silent unless the
  learner turns the click on.

### Demo 5 feedback (2026-11-30, session 35)

From Demo 5 (`docs/planning/feedback.md`), given in chat after session 34
closed. The operator wants to see the rhythm graph restyled before judging
anything else in Demo 5, and asked for a lead-in and two fixes to the
heads.

**Measured.** Nothing yet: the operator fills in Demo 5's table (tap to
sound, a head lit before it is heard, the drift over a minute at 1x with
the click on) later. Demo 6 asks for all three again.

What changed:

- **V5 is the graph and the lead-in**, sessions 36–41, with plan session
  42 (session 38 inserted after session 37, and session 39 after session
  38, each from the operator's feedback on the one before; session 41
  after session 40, from the operator's request before Demo 6's
  feedback):
  - **36** — **the rhythm graph restyled** after the operator's reference,
    `docs/planning/rhythm-cursor-v4-waveform.html`, as a pure function of
    the playhead in beats: a faint grid (a baseline, a tall tick on every
    beat and a short one on every half beat); where a note sounds, a
    waveform of thin bars of slightly uneven height, deterministic so it
    looks the same on every pass, peaking at each note's start and tapering
    back, with a smaller bump on each beat the note is held through, the
    peak at the bar's first beat still a little the tallest (Demo 4's
    order); a rest shows the grid alone. The cursor is the **moving window
    of three lit bars** under the playhead, in a brighter blue or green
    than the grey, and a **hollow ball** on the baseline over unsounded
    time; a **light blue or green flash** behind each note's start as the
    playhead reaches it, never yellow, which would clash with the heads'
    yellow band. The graph is **compressed vertically** against the
    reference's proportions. It replaces session 33's columns, start lines
    and played-so-far blue. Then a **short demo** of the graph alone, under
    its own heading in `feedback.md`, for the operator.
  - **37** — **the lead-in**: two beats before **every pass**, Listen and
    Your turn, with a **count-in click always heard**, even with the
    **Click** toggle off, which governs only the clicks during the bar. The
    bar's notes and clicks start after it; the graph shows the lead-in as
    grid alone with the ball crossing it; the heads are lit only once the
    bar begins. The scale card, which is not a pass, has none.
    **Amended 2026-11-30 (session 36), as the operator chose after session
    35** (mocked up at
    https://claude.ai/artifact/Fkk82PTVj7wuEMhKQz8goQ): the lead-in is not
    drawn as beats of graph, which would cost the bar width. A single
    large, narrow **count-in digit** just before the graph counts up with
    the count-in clicks, popping on each and fading as the bar starts,
    while the ball waits at the graph's start; the graph shows **beat
    numbers** at its beat ticks, the current beat's dark, so the count runs
    on (1 2 3 4 | 1 2 3 4). The lead-in's length is a **setting**: a full
    bar by default, or the bar's last two beats, superseding Demo 5's "two
    beats"; the count follows the meter (in 3/4, 1 2 3, or 2 3). The
    clicks are still always heard, before every pass.
  - **38** — **a larger graph on a compact screen** (inserted
    2026-12-01, from the feedback after session 37 and the mockup at
    https://claude.ai/artifact/BXMeBeMZbbvMgbEwNkvp9C): the staff shrunk
    whole to 70% of the column's width, its shapes true, leaving room for
    a clef and key and time signatures later; the graph's waveform 2½ staff
    spaces with its beat numbers at 14 dp in a row of their own; the
    piano's keys at 60% of their height; the fretboard barely lower, its
    strings a little closer and their names larger; the count-in digit a
    centred overlay on the graph, still pulsing on each count; and the
    **Click** toggle moved beside the instrument as the **Metronome**, in
    the operator's icon, light grey with a slash through it while off.
  - **39** — **the Metronome governs every click** (inserted 2026-12-01,
    from the feedback after session 38), superseding 37's count-in clicks
    always heard: with it off, as by default, nothing clicks, and the
    count-in is silent, its digit still counting over the graph and the
    bar starting as many beats later; with it on, the count-in and every
    beat of the bars click.
  - **40** — **ledgers behind the heads**: all of a line's ledgers drawn
    before all its heads, so no ledger crosses a head of the same cluster;
    and **false hollows**: a head's hollow filled white, so no staff line
    or ledger shows through it (in a future dark mode the background
    colour would fill it; the app has none). Then Demo 6, which carries
    Demo 5's list again with these changes.
  - **41** — **Manual Touch mode** (inserted 2026-12-01, the operator's
    request during session 40): a touch or click on a note leaves Play
    for Manual Touch, named on the instruction line, where any note may be
    touched in any order, each heard and lit; Play goes back to Play
    mode, starting the pass it left again from its count-in.
- **The first song moves to V6**, and the whole curriculum, packs,
  instruments, teacher program files and release become V7, V8, V9, V10
  and V11, their demos 7 to 11. Sections above written before this name
  them by their old numbers.

### Demo 6 feedback (2026-12-01, session 42)

From Demo 6 (`docs/planning/feedback.md`): the operator's request for
Manual Touch, given during session 40 and built by session 41, and, given
in chat during session 42, that **Manual Touch does not work as asked**:
the whole staff acts as a single button, and a tap enters Manual Touch but
only ever chooses and plays the first note, whichever note is tapped. A
reading of the code suggests the tap's x does not reach the measure's
`noteAt` as the distance from the measure's left, so the nearest head is
always the first; the scale card's taps take their x the same way. Nothing
else in Demo 6's list was remarked on.

**Measured.** Nothing yet: neither Demo 5's table nor Demo 6's (tap to
sound, a head lit before it is heard, the drift over a minute at 1x with
the Metronome on) is filled; the operator fills them in later, and Demo 7
asks for all three again.

What changed:

- **V6 opens with the fix**: session 43 makes a tap choose the note under
  it, on the measure and on the scale card, on the web and the phone alike,
  with tests that tap other notes than the first, so Manual Touch works as
  the operator asked.
- **The first song follows as outlined**, in four sessions: the songs of
  the first series and the song gate (44); the song's parts, keys and
  passes in the core (45); the song screen, practised as Listen then Your
  turn with the count-in and the rhythm graph (46); and `core-oracle` over
  every rhythm and both parts, with Demo 7 (47). Session 48 writes V7's
  sessions from Demo 7's feedback.
- **The later slices keep their numbers**: V7 the whole curriculum to V11
  the release, their demos 8 to 11.

### Demo 7 feedback (2026-12-01, session 48)

From Demo 7 (`docs/planning/feedback.md`), written by the operator after
session 47. *Frère Jacques*, its parts and keys, and the passes on it
looked good; the operator asked for five changes, all to the practice
screen:

1. **The program's end shown**: on its last group, series 14 bars 3–4,
   **Next** does nothing and looks as it always does; it is to be greyed
   out (disabled) there.
2. **À la carte's choices shown**: nothing says the banner must be tapped
   to open the rows (notation, sequence, rhythm, note count), so à la
   carte looks as if it only plays four eighths; a visible **Change**
   button beside the exercise's words is to open them.
3. **A jump to any series**: reaching a series means pressing Next through
   every one before it; the strip's place ("Series 14 · bars 3–4 of 4")
   is to become a dropdown listing every series, with *Frère Jacques*
   after series 3, to jump to any of them.
4. **The two-bar measures larger**: a whole-scale group (series 7, and 14's
   bars 1–2 and 3–4) is fitted to the width as two bars, so its heads are
   drawn at half a bar's size and are too small to read; it is to be drawn
   larger, with less space between the notes.
5. **A note in the wrong bar**: on series 14 bars 3–4, bar 3's last
   quarter is drawn past the bar line, beside bar 4's whole note. The
   screen centres every series group with `centreBar`
   (`apps/trainer/src/layout/centreBar.ts`), written for a one-bar line:
   it moves all the heads by one amount and leaves the bar lines where
   they are, so on a two-bar group whose notes are not balanced about its
   middle the heads cross a bar line. A two-bar group is to be drawn in
   time, as the song's staves are, or each bar's notes centred within its
   own bar lines; either way no note crosses its bar line.

**Measured.** Nothing yet: Demo 5's, Demo 6's and Demo 7's tables (tap to
sound, a head lit before it is heard, the drift over a minute at 1x with
the Metronome on) are empty, and no word was written under session 43's
taps. Demo 8 asks for all three again.

What changed:

- **V7 opens with Demo 7's fixes**, in three sessions: a two-bar group
  drawn in time and larger, so no note crosses its bar line and the heads
  are read at a bar's size or near it (session 49, items 4 and 5); **Next** greyed
  on the program's last group, and à la carte's **Change** button (51,
  items 1 and 2); and the strip's place a dropdown of the program's places
  — every series, with *Frère Jacques* after series 3 — jumping to the
  first group of the one chosen (52, item 3).
- **Session 50 is the README** (inserted 2026-12-03, the operator's
  request in a consultation after session 49, so the sessions after it
  each moved on by one): rewritten with the operator's screenshot of the
  practice screen, the trainer's place as one of the four main projects
  that make it easier to create custom chromatic notations and to help
  people learn them (the toolkit, the Configurator, the engine and the
  trainer; the exploration platform is their landing page and the packs'
  planned host, not a fifth), a plain statement that it is a work in progress, and an overview
  of the slices ahead. No code changes.
- **V7 then brings the later rhythms**, which V4's progression left out
  and the parser already reads: rests and dots drawn, heard and graphed,
  a rest the graph's grid alone with the ball crossing it (53); ties and
  sixteenths the same, a tied note heard and graphed as one held note
  (54); the later series that use them, five after series 14 in four
  pitches of C major, each bringing one new rhythm — eighths, rests,
  dotted notes, sixteenths, then ties and syncopation (55); and those
  series on the screen, `core-oracle` over the new rhythms, and Demo 8
  (56). Session 57 writes V8's sessions from Demo 8's feedback.
- **The whole curriculum is cut in two.** Its later series' songs, the key
  lesson in full and the curriculum map with progress and reset become
  **V8**, and packs, instruments, teacher program files and the release
  become V9, V10, V11 and V12, their demos 10 to 12. Sections above
  written before this name them by their old numbers. Session 52's
  dropdown is the first form of V8's map.

### Demo 8 feedback (2026-12-05, session 57)

From Demo 8 (`docs/planning/feedback.md`), given in chat during session
57. Demo 7's fixes and the later series looked **much better**; the
operator asked for one change, and for it to hold everywhere:

1. **Series 18 at the others' size**: on series 18, *Sixteenths*, the
   whole staff, noteheads included, is drawn smaller than on the other
   series, and the heads are harder to see; it is to be drawn at the size
   the others are. No other series is to shrink so, nor any series added
   later.

Session 57 measured it: series 18's groups are drawn at half the size of
series 4's (0.50) in every bundled notation on both instruments, and every
other series at 0.98–1.01. The cause is systematic: `phraseScene` sets
notes apart in proportion to their time, and where one note's time gives
it less room than its heads and an eighth's gap need — a sixteenth's does
— it widens the spacing of the whole bar, which the screen then fits to
the same width at half the size. Any phrase with a sixteenth shrinks so:
à la carte's *Sixteenths* rhythm, and any later series or song.

**Measured.** Nothing in the tables: Demo 5's, 6's, 7's and 8's (tap to
sound, a head lit before it is heard, the drift over a minute at 1x with
the Metronome on) are all empty. Demo 9 asks for all three again.

What changed:

- **V8 opens with the fix** (session 58): a note is given the room its
  time gives it or the room its own heads need, whichever is more, so a
  sixteenth widens only its own place and the bar keeps every other bar's
  size; the rhythm graph's beats follow the heads, so it still lines up
  under them; and a test over every series in `curriculum.json`, every
  bundled notation and both instruments holds each group's size to
  series 4's, so a series added later is held to it too.
- **The rest of V8 as outlined**, cut into sessions: the later songs in
  the core — the roots of I, IV and V and the melody as parts beside the
  root and root and fifth, and three public domain songs, *Mary Had a
  Little Lamb* after series 7, *Yankee Doodle* after series 15 and *Ode to
  Joy* after series 17, each offering the parts the song gate passes (59);
  those songs on the screen (60); the pack's dozenal clef and key
  signature drawn by the core where the pack enables them (61); the key
  lesson, grown from the scale card (62); the curriculum map, grown from
  the progress screen and session 52's dropdown, with "got it" progress on
  the device and reset (64); and `core-oracle` over the clef, the key
  signature and the new songs, with Demo 9 (65). Session 66 writes V9's
  sessions from Demo 9's feedback.
- **The later slices keep their numbers**: V9 packs and the second
  notation to V12 the release, their demos 10 to 12.

### A Coming Soon page at the trainer's address (2026-12-05, after session 62)

The operator settled the trainer's address,
`notationtrainer.darndestdabbler.org`, and wants it live before the web
build is: the blog post "The Notion of a New Notation", soon to be
pointed out on the Music Notation Project's forum, can then link it once
and keep the link when V12's web export takes the address over. What
changed:

- **session 63 (inserted)** — `site/index.html` with the practice-screen
  image, a Coming Soon page with no script, deployed to GitHub Pages by
  `.github/workflows/pages.yml`, and the README's hosting paragraph
  updated. The operator turns Pages on with the custom domain and adds
  the DNS record at DreamHost after it lands.
- The curriculum map, the oracle with Demo 9, and the V9 plan session move
  to 64, 65 and 66.

### Demo feedback through the Form App (2026-12-05, after session 65)

The operator asked that demo feedback be gathered through the Form App
(`https://formapp.darndestdabbler.org/`, source
`https://github.com/darndestdabbler/html-json-form-app`), a static page
that opens a `.form.json` file, takes structured answers and saves them
back into the same JSON. Demos 5–8 left their measurement tables empty;
a short form of targeted tests, each with a result to choose, asks for
less and is read back exactly. From Demo 9 on:

- **The demo session** writes, beside the dated heading in
  `docs/planning/feedback.md` (how to run the demo, what it shows),
  `docs/planning/feedback/demo-<n>.form.json`, valid against the Form
  App's `schemas/form-schema.json`: **a dozen to two dozen targeted test
  scenarios, never more**, each a required radio (*Works as described*,
  *Works, but something is off*, *Does not work*, *Did not test*) whose
  question says what to do and what to expect, with an optional notes
  field shown once a result is chosen; the slice's measurements (tap to
  sound, a head lit before it is heard, drift with the Metronome) as
  optional fields; a closing question on the change that matters most and
  one for anything else; and a `navigation` entry for each section. The
  heading in `feedback.md` points to the form instead of carrying a table.
- **The operator** opens the Form App, chooses the file, fills it in
  (saving and reopening as needed), presses **Mark Feedback as Complete**,
  and saves the completed copy over the form in the repository (or says
  where it was saved).
- **The plan session** reads the completed form (`status` `"submitted"`;
  each answer at `sections[].fields[].value`), writes a summary of its
  answers and measurements under the demo's heading in `feedback.md`,
  records what it changes here, and plans the next slice from it. Where an
  answer needs another look it may set a field's `followUp.note` and hand
  the form back before planning.
- **Running the demo on the phone** (session 102): from Demo 14 on, each
  demo's *Run it* and each form's *How to run* give `npm run phone` for the
  Samsung (plugged in by USB, then `http://localhost:8081` chosen in the
  development build) and `npm run web` for the browser.

Demo 9's form, `docs/planning/feedback/demo-9.form.json` (18 tests, the
three measurements and two open questions), was written after session 65
closed, from its Demo 9 heading.

### Demo 9 feedback (2026-12-05, session 66)

From Demo 9's form (`docs/planning/feedback/demo-9.form.json`, submitted,
tested on the web only), summarised under Demo 9's heading in
`docs/planning/feedback.md`. Fourteen of its eighteen tests work: series
18 at the others' size with its graph under its heads, the songs on the
mandolin, the key lesson, the clef and key signature on the staff, and the
curriculum map. Three things are to change:

1. **Every staff at about the same, large size.** Every song test reports
   the song's staff too small, as series 18's was; the operator's most
   important change is every staff closer to the same size and relatively
   large, two bars drawn at a decent size (a longer score may be
   smaller). Session 57 measured the cause: a song's two-bar group is
   fitted to the width a one-bar group takes, at 0.50 of its size.
2. **Who plays which staff.** With **Melody** and **Roots** the screen
   does not say which staff is the student's and which the app's; the
   operator asks for labels.
3. **A part change that crashes.** On *Ode to Joy*, changing the Part away
   from **Melody** while stopped raised "Cannot read properties of
   undefined (reading 'pitch')": the player keeps the lit note's bar and
   note index across the change (`setSongPart`), and the screen reads that
   note of the new part, whose bar has fewer notes.

**Measured.** Tap to sound on the web: **250 ms or more** for the first
note, the first latency the operator has measured since Demo 4. The phone
was not tested; a head lit before it is heard and the drift went
unmeasured.

What changed:

- **V9 opens with Demo 9's fixes** (sessions 67–69): a song's group, and
  every place of the program, drawn at about the same, large size — a
  two-bar group at a one-bar group's size or within a tenth of it — with a
  guard in the tests over every song, part and key on both instruments, as
  session 58's guard holds every series (67); the song's two staves
  labelled with who plays them, and the part change clearing a lit note
  the new part lacks, with a test that reproduces the crash (68); and the
  first tap's sound on the web looked into, its delay measured in the
  test and brought under a stated bound where the cause allows (69).
- **Then V9 as it was listed**: `packages/packs` with `build.mjs` and
  suite `packs-build`, the reference packs built from the Configurator
  release that carries them (70; it still waits for that release, 1.2.0,
  the Configurator being at 1.1.0 today); and Oval-4-369 under
  `core-oracle` for every phrase, widening session 65's key-signature
  phrases, with Demo 10 and its form (71). Session 72 writes V10's
  sessions from Demo 10's completed form.
- **The later slices keep their numbers**: V10 instruments to V12 the
  release, their demos 11 and 12.

### Landscape, the scrolling song and the touch instrument (2026-12-06, the operator's consultation)

The operator's ideas, after session 69, worked out in a consultation: drawn
in rounds of mockups with the core's own renderer, and reviewed three
times by Sol and Argon from written descriptions of them. What was settled
is drawn in `docs/planning/mockups/landscape.svg` (ten frames of a 640 by
360 phone) and becomes V10, sessions 74–81.

**Why.** Two standing complaints, that two-bar groups and songs are drawn
too small because the width limits them, and that there is too much
pressing of **Next**; and a learner with no instrument at hand has nothing
to play on. Music scrolling in landscape and an instrument on the screen
are what a well-known language app's music course does; the trainer takes
the first for songs and makes the second its own, not a piano keyboard.

**Decided by the operator.**

- **Landscape as well as portrait.** The orientation is unlocked. In a
  wide window the transport is a column down the right, the top strip one
  line, the instrument a strip along the bottom, and everything else (the
  à la carte rows, the places, the instrument list, the menu) a sheet from
  the right.
- **One- and two-bar practice stands still, with Next.** The Listen and
  Your turn loop is kept as it is. An exercise longer than two bars would
  need a change of screen with no look ahead, so exercises stay at two
  bars or fewer.
- **A song scrolls, whole.** It runs in sequence past a fixed playhead,
  with the rhythm graph on the same tape; cut into groups a song loses its
  value. Since session 150 the playhead stands where the first note is when
  the staff starts at the window's left edge, in every window: 64 to 100
  pixels from the left, by the pack, on a phone 360 wide. The
  clef is whole as the song starts, with no margin before it. Until then the
  playhead stood 22% from the left, or further right where the clef needed it.
- **The app's part of a song is heard, not drawn.** Two drawn parts cost
  too much height on a phone. Tried and dropped: both parts on one staff
  with the app's at 30% opacity (the parts lie an octave apart, so the
  one staff must span two and every head shrinks, and a faded head loses
  the colour and the hollow that carry its pitch). The two staves of
  sessions 67 and 68 go. An entry after a long note or a rest is cued by
  ticks of the app's onsets on the rhythm graph (Sol's and Argon's point).
- **The touch instrument is two rows of buttons in whole tones**: the
  octave's even semitones below, its odd ones above and half a button
  along (the operator's sketch). Seventeen notes, C4 to E5, take nine
  button widths, 58 by 60 points each on a 640 by 360 phone, against 33
  points a column in one row. It is the same in every key and every
  notation, and every major scale is the same shape on it. The octaves are
  set apart by a space four times the usual and by nothing else: no
  label, no line.
- **Three faces of the one layout**, chosen in the settings:
  (a) *letters*, the pitch class's letter on a button of the head's
  colour, filled for a solid head and outlined for a hollow one; a pack
  whose heads have one colour takes Kite's sequence of colour and fill;
  (b) *heads on a staff*, the default: the pack's head at its own height
  on one of two slices of its staff that stand still, the octave's lower
  six semitones and its upper six, so the heads step up along a row;
  (c) *large heads*, the pack's head alone, with the letter in a corner
  where the pack's twelve heads are not all different.
- **The hint** (the button, or the fingering, of the note that sounds) is
  shown in Listen and not in Your turn, so the staff is what is read
  (Argon's point; the operator takes it for now).
- **No grading for now**: a pressed button and its sound are all there is.
  The brief's scope for 1.0 is unchanged.

**Tried and dropped.** A second staff as the instrument, the scale
climbing across it, in one row (17 columns of 33 points), and folded into
rows a tritone or an octave apart; a bar line between its notes; the head
centred on its button with the staff moved behind it, at the least window
that tells the twelve apart and at a fixed 6 semitones (too subtle to
read, and it teaches that the staff moves); dozenal digits on the buttons
(thrown out for now); the three colours with no label (a button and the
one a tritone from it are alike); Kite's heads as the buttons of another
notation (a blue F on the staff against a black F on its button); a
register number on each C and a line between the octaves.

**Carried into the sessions from Sol and Argon.** Heads on a staff as
every pack's default; the letters' spelling set once for an exercise or
song and never changed while it plays; the instrument's range set before
the count-in and never moved; a part that does not fit not offered with
Touch, never transposed in silence; several fingers at once, each note
ended by its own lift; and tap to sound gated: both asked for under 30 to
35 ms on the phone before the instrument is built, against the 250 ms or
more Demo 9 measured for the first note on the web. Demo 10 measures it on
the phone, and session 73 holds sessions 79 and 80 to the figure the
operator accepts.

**Still the operator's to settle**, at Demo 10 and Demo 11: the tap to
sound that is acceptable for a played instrument; whether Kite's sequence
or the pack's own fill suits a pack with one colour that alternates solid
and hollow; whether the scroll is smooth on the Samsung, which only the
phone can show.

What changed:

- **V10 is this slice** (sessions 74–81, session 82 the plan session
  after Demo 11), placed before the instruments so that each instrument's
  picture is laid out once, for the landscape strip and the portrait
  screen. (Session 73 moved V10 back to sessions 75–83, with a session
  inserted before it and one at 80: *Demo 10 feedback* below. This section
  names V10's sessions by their old numbers.)
- **The later slices move back by one**: the instruments V11, the teacher
  program files V12 and the release V13, their demos 12 and 13. Sections
  above written before this name them by their old numbers.
- **No release in V10**; the first is still 1.0.0, at the end of V13.

### The packs on the trainer's own site (2026-12-06, after session 70)

Session 70 built the packs for the exploration platform's site, which does
not exist: that repository is private and has no site, so the pack
screen's suggested URLs loaded nothing. The operator would rather retire
that repository. The trainer's own site,
`https://notationtrainer.darndestdabbler.org/`, is live and GitHub Pages
serves it with `Access-Control-Allow-Origin: *`, which the web build's
fetch needs. What changed:

- **session 71 (inserted)** — `.github/workflows/pages.yml` publishes
  `packages/packs/built/` as `packs/` beside `site/`; the packs' homepage,
  the bundled manifests and the pack screen's suggestions move to
  `https://notationtrainer.darndestdabbler.org/packs/<id>/`; the About
  screen links the Configurator as where to make a notation; the README,
  the packs README, the brief and this plan follow.
- **The trainer no longer needs the exploration platform**: nothing it
  builds, hosts or links depends on it. Sections above written before this
  name it as the packs' host or the web build's; the trainer's site is
  both. The release's web export keeps `packs/` when it takes the address
  over.

### Demo 10 feedback (2026-12-06, session 73)

From Demo 10's form (`docs/planning/feedback/demo-10.form.json`,
submitted, tested on the web only), summarised under Demo 10's heading in
`docs/planning/feedback.md`. Eleven of its fifteen tests work: a one- and
a two-bar group at one size, a series' staff unlabelled, the part change
stopped and playing, the first tap's sound on the web, both packs loaded
from the trainer's site with their exercises, the loaded pack kept, and
the songs on the mandolin. What it says:

1. **One part on this trainer.** A song's two staves are reported broken,
   "a little small", and the operator asks again for one part only. That is
   already V10's *A song played through*: the student's part drawn alone,
   the app's part heard, the two staves and their App and You labels gone.
   Nothing new is planned for it; App and You went untested.
2. **Every staff of one configuration at one height.** Every 3-6-9 staff
   exactly one height, every 3-5-7-9 staff one height, every 4-8 staff one
   height; the semitone's and the octave's height about the same across
   configurations, the octave allowed a little taller from 4-8 to 3-6-9 to
   3-5-7-9. Today a place's staff is scaled with the width its bars are
   fitted to, so its height moves from place to place within the tenth
   session 67 allows.
3. **The `dataFret` warning.** React's warning that it does not recognise
   the `dataFret` prop, seen occasionally on the web: the mandolin
   fretboard's marks carry `data-string` and `data-fret`, which the SVG
   library renames, as the keyboard's `data-midi` was before Demo 3's fix.

**Measured.** Nothing: tap to sound, a head lit before it is heard and
drift, on the phone and on the web, all not measured. The phone's tap to
sound has still never been measured, so the gate the consultation set on
the touch instrument (under 30 ms by Sol, under 35 ms by Argon) is still
open.

What changed:

- **Session 74 is inserted ahead of V10** for Demo 10's fixes: every
  staff of a configuration drawn at one height in every place, a bar's
  width met by its spacing rather than by shrinking the staff, with a
  guard over every place and the four bundled notations; and the
  fretboard's marks carrying their string and fret in their id, with a
  guard that no picture the core draws for the screen carries a `data-`
  attribute.
- **V10 moves back by one**, to sessions 75–83, its text unchanged but for
  the session numbers it names.
- **The gate on the touch instrument becomes a session**: session 80,
  between *The touch instrument in the core* (79) and *Touch as an
  instrument on the screen* (81), has the app show the phone's tap to
  sound (a touch's down to its note's start on the audio clock, with the
  audio output's reported latency) and brings it under 30 ms where the
  path allows. Sessions 81 and *The touch instrument plays* (82) wait for
  the operator to accept the figure.
- **V11's plan session is 84**, after Demo 11 (83). The later slices keep
  their numbers.

### The guiano in place of the two-row strip (2026-12-06, after session 81)

Session 81 put session 79's two rows on the screen, the range fitted from
the C at or below a part's lowest note. A part wider than the window does
not fit in any key: Yankee Doodle's melody in G, B3 to C5, needs C3 to C5,
which the strip holds in neither orientation (C4–E5 in landscape, C4–C5 in
portrait). The operator weighed transposing (it fits in landscape only,
in A♭, A, B♭ or B major), landscape only, and three accordion-like rows
(24 notes in landscape, 19 in portrait, but 41-point buttons in landscape,
and still a note short for Yankee Doodle). All were drawn at the strips'
real sizes on the operator's design canvas.

**Decided by the operator.**

- **The guiano**, the operator's name, an idea of theirs from before the
  consultation: twelve buttons of the pitch classes for the left hand,
  octave strings for the right thumb. The left hand picks the note's name
  and the thumb its octave, as a head gives the pitch class and the staff
  the octave. Its range does not depend on the window's width.
- **Portrait, with the buttons in a grid three wide and four high.** Of the
  arrangements drawn (the grid, and the staff's two slices of six side by
  side), the grid's buttons are the largest, about 66 by 60 points on a
  360-wide phone. In landscape the screen asks for portrait.
- **It replaces the two rows.** A learner learns one layout. Session 81's
  fitting, its Part chip's filter and its messages go.
- **Struck or plucked.** A note sounds on the touch that completes a button
  and a string, in either order. If that touch is a button, the note is
  struck, like a piano key; if it is a string, plucked, like a guitar.
  Lifting the button stops the note; lifting the string lets it ring on.
- **One full bar ahead.** In portrait, a song's tape is set close enough
  that the song's widest bar always fits between the playhead and the
  window's right edge. The staff keeps its height: scores scroll and never
  shrink. Measured in session 150, every song fits so in all nine bundled
  packs on phones 360, 390 and 412 wide. A notation of the learner's own
  whose notes cannot stand that close would run wider.

- **Three strings, configurable.** By default, and throughout V10, three
  strings, C3 to B5: every part of every song in every key lies within C3
  to D5, and the piano's range in the app starts at C3. The layout takes
  the strings' octaves, so V11's instruments (a bass-clef part below C3, a
  violin's above B5) can add or shift strings for an instrument, while the
  buttons and the hands stay where they are.

The plucked sound is a guitar bank, built as the piano's was, since the
mandolin's starts at A♭3; a classical guitar sounds E2 to B5. What
changed: *The touch instrument plays* (82) became sessions 82–84, the
guiano in the core, on the screen and played; Demo 11 moved to 85 and
V11's plan session to 86.

### The guiano for two thumbs (2026-12-07, the operator's consultation)

After Demo 11 on the phone, the operator reworked the guiano around how a
phone's keyboard is used in portrait: two thumbs, as in texting, "but a
little more forgiving". Their mockups are
`docs/planning/mockups/guiano-two-thumbs-portrait.svg` and
`guiano-two-thumbs-landscape.svg`. They show relative sizes, not real ones,
and their letters stand in for the pack's heads: the buttons keep their
three faces. Sol and Argon were asked for a review, and the operator chose
after reading both.

**Decided by the operator.**

- **Two thumbs, in portrait.** The guiano takes about the room a phone's
  keyboard takes, the score above it. The left thumb plays the buttons on
  the left and the right thumb those on the right. When one thumb plays a
  button, the other works the strings, as one hand holds Shift while the
  other types the letter.
- **The buttons in a loop.** A semitone is always the next button, and B is
  beside C: no row ends between them. Nothing divides B from C; a small
  triangle marks where the next octave begins.
- **Six buttons to a thumb.** The loop is split in two by a small gap, in
  both orientations, so no button is shared between the thumbs.
- **Two prototypes, compared on the phone**, in place of session 82's
  grid, before one of them is kept:
  - *The hollow loop*, the operator's mockup. Five buttons along the bottom
    (A♯ B, the gap, C C♯ D), D♯ up the right side, five along the top
    (E F, the gap, F♯ G G♯, read from the right), A down the left side, the
    middle empty. Pitch rises anticlockwise. The left thumb has F♯ to B and
    the right C to F. Octave strings stand in a column on each outer edge,
    the same strings on both.
  - *The two rows of six*, Sol's: C C♯ D, the gap, D♯ E F along the top,
    and B A♯ A, the gap, G♯ G F♯ beneath them. It is the same loop with the
    middle closed. The top row rises from the left, and the left thumb has
    C, C♯, D, A, A♯ and B.
- **A circle was set aside.** The operator drew the twelve as a ring first.
  Its wedges are small and each lies at its own angle, and a half ring
  bends against the thumb's sweep.
- **Assistance is two settings, not levels**, each chosen by itself:
  - the buttons: all lit; the buttons outside the song's key dimmed; or
    only the next note's button enabled;
  - the octave: chosen by hand, or chosen for the learner from the next
    note. Demo 11's ringed string, the hint, lies between the two.
- **Landscape waits** until portrait shows a need for it. The operator's
  sketch is kept: three strings on each edge, A and D♯ moved outwards, the
  two rows almost touching, and a wide gap in the middle, as a split
  keyboard has.

**Advised by Sol and Argon, for session 86 to weigh.** Where they agree:

- The empty middle spends the thumbs' reach. Both would close it.
- Strings at the very edge meet the phone's back gesture, a case and the
  palm. Sol would set them in from the edge; Argon would put them in a row
  above or below the buttons.
- The octave is a setting that stays, not a Shift held for one note. In a
  run across B and C the octave changes between two taps. Sol's rule: a
  note takes the octave that is set when its button goes down, and a note
  that is held is never retuned.
- Add a setting that marks the next note's button and leaves every button
  playable. With only the next button enabled and the octave chosen for
  the learner, what is practised is rhythm, and the setting should say so.
- A touch never moves to another button because of the score. A touch in
  an empty space may go to the nearest button, by a fixed amount.
- What to try on the phone: playing with the eyes on the score; B4 C5 D5
  C5 B4 at 90 to 120 beats a minute with the octave chosen by hand; the
  edge strings with a case and without, in one hand and in two; a short
  unfamiliar phrase with every aid off.

They differ on one thing. Argon holds that low notes belong on the left
and should rise to the right, and offered two rows of whole tones (C D E
F♯ G♯ A♯ under C♯ D♯ F G A B). Sol holds that C to F under the right thumb
is no fault in itself. The two rows of six answer Argon's point, and the
whole-tone rows put B a full width from C, which the loop was drawn to
avoid.

**Decided by the operator the same day: built before the next demo.**

- **A slice of its own, before the instruments.** V11 is the guiano for
  two thumbs, sessions 86–91, its demo Demo 12, and plan session 92. The
  sessions were written in the consultation, not by a plan session. The
  instruments are V12, the teacher program files V13 and the release V14,
  their demos 13 and 14.
- **In the slice**, with the two layouts and piano mode as the default:
  the two assistance settings, with Sol's and Argon's marked next note as
  a fourth choice for the buttons; the hint on its note and the pass's
  words a toggle; adaptive rhythm; guitar mode.
- **Adaptive rhythm changes *nothing is graded*.** The guiano may wait
  for the right note. Nothing is scored and nothing is kept. Scoring, and
  moving a learner from adaptive to fixed and faster, wait for a later
  slice.
- **Demo 11's form is read with Demo 12's**, by session 92. Its answers
  about the grid and about struck and plucked notes are answered by V11.

**Set in writing the sessions, for the operator to strike or keep.**

- The sizes. On a 360-wide phone the hollow loop is seven columns and the
  gap, about 47 points a column across the whole width, so its floor is 44
  points wide and 48 high; a keyboard's key is about 36. The two rows of
  six keep 48 each way.
- The strings stand on both edges in the hollow loop, as drawn, and in a
  row beneath the buttons in the two rows of six, where columns on the
  edges would leave the buttons 45 points. Demo 12 so compares the two
  places as well as the two layouts.
- Four strings, C3 to B6, as the portrait mockup shows and because the
  exercises reach C6. The piano's and the guitar's banks are built up to
  B6.
- The guiano takes the window's whole width, as a keyboard does. Sol's
  and Argon's warning about the edge is one of Demo 12's tests.
- The grid goes in session 86. The layout is a setting in the instrument
  list, the hollow loop by default, until Demo 12 chooses.
- A touch in a space goes to the nearest button or string within a
  quarter of a button's width, whatever is lit. The middle of the hollow
  gives nothing.
- In a fixed pass the next note is the one whose start is nearest, so the
  octave is ready before the tap.
- Today's rule, a note on the touch that completes a pair in either
  order, goes. It may come back as an expert mode.

**Still open, for Demo 12.** Which layout stays; the strings on the edges
or in a row; three strings or four; whether landscape is wanted.

### The thumbs' reach, the lockout and chords (2026-12-08, the operator's consultation)

After session 86 the operator asked how, in the two rows of six, the right
thumb reaches the 3 string while the left thumb holds a left-most button:
the row of strings ran 3 4 5 6 from the left, so the left thumb's buttons
stood over strings 3 and 4 and the thumbs would cross, on every note in
guitar mode and in fast runs across octaves in piano mode. The hollow loop
does not have the fault, each edge carrying every string.

**Decided by the operator.**

- **The two rows' strings mirrored**: 3 4 5 6 5 4 3, the lowest at both
  outer edges, the highest once in the middle, where either thumb reaches
  it; about 47 points a string on a 360-wide phone. Each thumb has its own
  strings, as in the loop. The operator's other sketches were set aside:
  3 4 5 4 3 loses C6, which the exercises reach; strings relabelled by the
  side of the button held would move under the thumb and teach no place.
- **A lockout**, the operator's idea: while a thumb holds a button or a
  string, a touch it cannot be making is ignored. A second button on the
  held one's side is ignored; strings alike. In piano mode a string held
  on one side locks that side's buttons; in *Guitar* a button held on one
  side locks that side's strings. The middle string locks nothing. A
  button on the other side is not ignored: it ends the held note and
  sounds its own, so a run passing from one thumb to the other (B held, C
  touched before B lifts) drops no note. It is a rule checked as each
  touch lands, nothing dimmed or redrawn, so it adds nothing to the time
  from a touch to its sound (the operator asked for under 60 ms).
- **Two guitar modes.** *Guitar*, one note at a time under the lockout,
  as session 88 had it. *Guitar chords*: a button's touch toggles its
  fret on or off, as many times as wanted before the strum, so a fret set
  by mistake is taken off; any number at once; a pluck sounds every fretted note in its
  string's octave and clears the fretboard, so each chord is built afresh
  before the strum, which the operator sees as a lesson in itself and as
  the more advanced mode. Its notes ring until their samples end or the
  next pluck (set in writing the session, for the operator to strike or
  keep).
- **Adaptive rhythm with chords: strict or loose** (the operator,
  2026-12-08). Strict: the pluck must sound exactly the notes waited for,
  the player fixing the frets before going on. Loose: most of the frets
  right is enough, and never one of three. Every part in the curriculum
  is a line of single notes, so the two differ only once parts with
  chords exist: session 91 builds strict, and loose waits for those
  parts, with the rule to be settled then (as written: more than half of
  the chord's notes fretted, and more than half of the frets the chord's).
- **The sessions.** Session 87 adds the mirrored strings, each cell's
  side and the lockout to piano mode; session 88 is the two guitar modes
  and the banks to B6; the crisper hint and the pass's toggle move to a
  session of their own, 89; assistance, adaptive rhythm, Demo 12 and the
  plan session move on by one, to 90–93.

**The hollow loop dropped** (the operator, the same day). The two rows
of six are the guiano: they keep every button 48 points or more each way
where the loop's were 44 wide, and close the middle that Sol and Argon
would close. Session 87 removes the loop and its tests, and the layout
setting is not built; Demo 12 tries the two rows alone, and V12 opens
with whatever it asks of them. Landscape still waits, as decided on
2026-12-07; when it comes, the two rows split in two, each half with its
own row of strings 3 to 6, so neither thumb shares a string.

**For a later slice.** Piano mode sounding as a guitar's chimes (natural
harmonics), when configured so; not built now.

### The octave's aids on by default (2026-12-08, the operator, after session 87)

The guiano is not an instrument for the concert hall: it is for learning
the notation, and for playing a little music without an instrument. The
operator expects beginners to like piano mode with the octave chosen for
them, and the guitar chords' mix of single notes and chords. Choosing the
octave by hand is the hard step: two buttons to find instead of one, and
nothing in a head to show the octave the way its shape shows the pitch
class. The idea of an automatic octave came from LilyPond's relative
pitches, where a note's octave is read from the note before it, by
context.

**Decided by the operator.**

- **The hint by default.** The octave's setting, session 90's, starts on
  *Hinted*: the next note's string ringed when its octave is not the one
  set, so a new player sees the octave without opening a setting. The
  setting lists its three choices in the order a learner moves through
  them: *Automatic*, *Hinted*, *By hand*.
- **Piano mode, Automatic: the strings stay.** They are still drawn, the
  octave set drawn set and the next note's string ringed, but a touch on
  a string does not change the octave: a string of the wrong octave is
  outlined in red, and a toast says that the octave is automatic, so the
  strings are off.
- **The guitar modes, Automatic: one strum line.** The row of strings is
  drawn as one line across the bottom, and a touch anywhere on it plucks
  in the next note's octave. Each string's octave number is drawn in grey
  behind the line, about where its string stands, so the player sees that
  another octave is played and moving to *By hand* is easier. The line
  has no side, as the middle string has none, and locks nothing.
- **Demo 12 asks** whether the hint or the automatic octave is the better
  start for a beginner.

### The modes' names and the PitchOct (2026-12-08, the operator, after session 88)

Session 88 built the two guitar modes. The operator saw that its *Guitar*,
one fretted note plucked at a time, plays like a one-string instrument (a
unitar or a diddley bow), and that the piano mode, one note at a time, is
like a monophonic synthesizer.

**Decided by the operator.**

- **The modes are named by what the thumbs do** (session 90's step 4):
  *Strike* (like a piano, one note at a time), *Pluck* (like a unitar:
  fret a note, pluck a string) and *Strum* (like a guitar: fret a chord,
  strum it). No product's name is used. The stored values stay
  `'piano'`, `'guitar'` and `'guitar-chords'`, so a kept setting reads
  back the same.
- **The instrument is the PitchOct in code**, *Touch* still on the screen
  (session 89). The candidates were the guiano (catchy, but it calls to
  mind a guitar with piano keys, plays like neither and is a surname),
  the PitchOct (one thumb the pitch class, the other the octave, true of
  every mode; unlikely to be a trademark or a surname), the
  Strike-Pluck-Strum and the PluStr (whose *Str* is both Strike and
  Strum). Sol recommended the PitchOct in code and Touch on the screen;
  Argon, Touch on the screen and the guiano kept in code, for its
  shortness and to spare a rename. Both said a code name is needed apart
  from *touch*, which already means the finger's events, and neither
  checked any name against a trademark register. Their own suggestions:
  ThumbTone, NoteShift, Octave Rail (Sol); Thumbharp, Octachord,
  ChromaPad, Notegrid (Argon). Nothing is released, so the rename is
  made now, in a session of its own before the next behaviour; the
  crisper hint and the pass's toggle move to session 90, and the
  sessions after it on by one, to 91–94. The records and decisions
  written before it keep the old word, as history.

### The V11 build's feedback (2026-12-08, session 94)

One form came back: Demo 11's (`docs/planning/feedback/demo-11.form.json`,
submitted, tested on the phone), filled in against the V11 build that
Demo 12 shows, and summarised under Demo 11's heading in
`docs/planning/feedback.md`. Demo 12's form was left blank. Practice in
both orientations, one staff height, the sheet, a song played through on
the Samsung, the hint in Listen and the faces in Oval-4-369 work. The
tests of Demo 11's struck and plucked notes were not tested, the operator
saying that they did not say how to set the app up; V11's Strike, Pluck
and Strum answer them. What it says:

1. **Room for the PitchOct.** The rhythm bar removed, the media buttons
   tightened vertically, the PitchOct's buttons taller with vertical
   space between them, to make them easier to play. Today the PitchOct is
   three rows of 48 points with no space between them, under the bars,
   the rhythm graph, the pass's words and a transport of 48- and
   64-point buttons.
2. **The notes from B4 to C5 sound off**, C and D♯ above all, "almost
   like the pitches are off and perhaps a different instrument sound",
   which the operator put down to the automatic octave. Read in this
   session: every sample of the three banks is within 12 cents of its
   pitch; the piano's C5 (72) and D♯5 (75) are about 3 dB louder than
   their neighbours and its A5 (81) about 7 dB quieter, and the guitar's
   fall about 18 dB over its range, so a run across B4 and C5 changes
   loudness, and with it, to the ear, its instrument. And outside Your
   turn the automatic octave reads the octave only from a lit note: with
   nothing lit, B4 then C sounds C4.

**Decided by the operator.**

- **One form per demo, testing less.** Demo 11's form was still open
  when Demo 12's was written over the same build, and the operator found
  two forms and too many tests. From Demo 13 on, there is one form per demo, it
  tests the slice it ends, and each test says how to set the app up (the
  chip, the list entry, by name) before what to do.
- **V12 is the PitchOct's fixes, then a demo.** The instruments wait.

What changed:

- **Session 95, room for the PitchOct.** While Touch is chosen the
  rhythm graph is not drawn (nor a song's tape's graph and its ticks),
  the count-in's digit drawn over the staff instead; the operator's ask
  was for room for the PitchOct, so with the piano and the mandolin the
  graph stays. The transport's buttons are smaller and its padding
  halved. The PitchOct's rows are taller, with space between them, the
  height taken from the room freed.
- **Session 96, the notes even and the octave automatic.** Every sample
  of a bank is levelled to one loudness by the bank builder, and its check
  fails a sample far from the bank's median; the three banks are rebuilt.
  The change of timbre between the soundfont's zones is not touched. The
  automatic octave works everywhere: in Your turn from the next note, as
  now; where a note is lit, from it; and otherwise relative to the last
  note played, the pitch class placed within a tritone of it, as
  LilyPond's relative pitches are, so B4 then C gives C5.
- **Session 97 is Demo 13**, and **session 98 writes V13's sessions**
  from its form.
- **The later slices move back by one**: the instruments V13, the teacher
  program files V14 and the release V15, their demos 14 and 15. Sections
  above written before this name them by their old numbers.

**Measured.** Nothing: tap to sound, a head lit before it is heard and
drift, on the phone and on the web, all left blank, so latency and drift
stand at nothing measured. The phone's tap to sound, which sessions 81
and 82 waited on (under 30 ms by Sol, under
35 ms by Argon), is still unread, and Demo 13 asks for it again, read
from the About screen after ten notes.

**Still open, for Demo 13.** Demo 12's closing questions were not
answered: whether *Hinted* or *Automatic* is the better start for a
beginner, the two rows kept as they are or changed, three strings or
four, and whether landscape is wanted.

### The Real Staff PitchOct (2026-12-08, the operator's consultation)

After session 95 the operator saw that a 3-6-9 button showed only two of
its group's three lines: every button showed the same 11-semitone slice
of staff, so the C–F buttons lost A and the F♯–B buttons D♯, and on 4-8
the C–F buttons showed only E. The operator asked for every line of the
group to be readable, and sketched an answer: hexagons on one staff, in two drawings, one compact
and one with a gap between the thumbs. Mockups at 360 points wide, drawn with the core's
own heads, lines and ledgers, compared the loop, two rising rows a
tritone apart, and the hexagons, compact, with half a hexagon's gap, and
at three tilts.

**The design.** The twelve buttons are hexagons, pointed at top and
bottom, in two rows of six: G♯ A A♯ B C C♯ along the bottom, D D♯ E F F♯ G
along the top, half a hexagon to the left. The honeycomb is tilted so each
step right climbs one semitone, and one staff of the pack runs across the
whole face behind them, every line of the score's staff at its true
height, so the heads climb it as a chromatic scale does in the score: a
real staff for the pitches, over the octave strings as before. With the
top row a tritone over the bottom, the tilt and the hexagons' shape fix
each other (6.5·tan θ = √3/2): about 7.6° with regular hexagons, whatever
the pack. Along a row every neighbour is a semitone, B beside C; across
the rows a hexagon touches the notes a tritone (up and left) and a fifth
(up and right) above it; C♯ to D and G to G♯ cross the face.

**Measured at 360 points wide**, with the slight seam: hexagons about 53
by 61 points, 7.0 points a semitone against 5.6 (heads of four semitones
28 points against 22, of three 21 against 17), the band of hexagons about
157 points against 136, about 230 with the strings against 211. A steeper
tilt for the three-semitone packs, for heads the 4-packs' size or a staff
space 3-6-9's, costs 40 to 60 points more; 4-8 lying flatter shrinks its
heads below today's.

**Sol and Argon** (consulted 2026-12-08) both advised building it, over
the loop and over rising rows, with one 7.6° tilt for every pack (notes
and thumb movements unchanged between packs), the G♯–G window, the octave
mark between B and C, and the letters face upright without staff lines.
Sol: compact by default and a real gap only where height is short and the
touch areas still meet 44 points; measure the area that catches a touch,
not the hexagon's outline; keep the empty corners from becoming invisible
keys; test the jumps at tempo; cap the width in landscape. Argon: no real
gap, which kinks the climb across the centre, but a seam a few points
wider; the empty corners to the nearest note; the thumbs' halves by the
note touched.

**Decided by the operator.** The hexagons, at one tilt for every pack,
with the slight seam between the thumbs (about 4 points wider than the
others), after a mockup of all four packs. The ledgers and lines drawn as
the imported configuration says, so the PitchOct shows each head
faithfully. Session 97's planning found that this already holds: the
Configurator retired `lineDefaults` and `lineOverrides` in 1.1.0 (its
session 34), and at the tags the packs are built with its preview and
export, like the engine, draw every pack's lines at LilyPond's defaults,
as the core does; Kite-4-369 and Oval-4-369 carry the fields only as
leftovers. The operator chose (2026-12-09) to confirm and record that
rather than draw the leftover fields. The rest is taken on the orchestrator's suggestions for now: a touch in
a seam or near the face goes to the nearest hexagon and one deep in an
empty corner to none, and a touch's thumb half is its hexagon's.

**A consideration to keep (the operator).** Where the octave strings are
shown as a single string — the strum line of Pluck and Strum with the
octave automatic, and any chord mode drawn that way — it must not be
mistaken for a line of the staff. It stays a wide grey band almost as
tall as a string's button, as the strum line is today, never a thin line.

What changed:

- **Session 97, the pack's lines as the pack draws them.** The pack's
  line settings, retired in the Configurator's 1.1.0, are confirmed not
  read: the loader and `svg.ts` say so, and tests pin Kite-4-369's lines
  and ledgers at the engine's defaults despite its leftover fields.
- **Session 98, the Real Staff PitchOct.** The hexagon layout and its
  touches, the staff face on one staff with the pack's ledgers, the
  letters and heads faces without staff lines, and the app's room for it.
- **Session 98 found** that the portrait screen at 360×640 already
  scrolls (about 740 points by its styles' sizes), the hexagon PitchOct
  only about 3 points taller than session 95's. The operator chose
  (2026-12-09) not to take the room from the staff but to make the screen
  compact: **session 99** puts the title and the banner into one line,
  the series' description, with a gear popup for the series' settings
  (and a link to the app's), the *Got it*, *Part* and *Key* chips on one
  line, and the transport's buttons drawn as SVG icons in place of the
  system's emoji.
- **Demo 13 is session 100**, testing the real staff in all four packs
  and the compact screen, and **session 101 writes V13's sessions**.

### The NoteComb (2026-12-10, the operator's consultation)

Playing Yankee Doodle in G on the phone, the operator saw that the bottom
row of the PitchOct's pitches is higher than the top row. The face shows
the window G♯ to G, and an octave string runs C to B: with string 4 held,
G♯4 to B4, drawn lowest, sound above everything else on the face. Making
the window C to B would mend that under one string, but any one-octave
face still wraps mid-phrase, most beginner tunes spanning a ninth or
more. The operator proposed staffs stacked on the face instead, each
button a real pitch drawn as the score draws it, and through the
consultation shaped it on a mockup that plays, tried with their own
thumbs on the Samsung, drawn with the core's heads, lines and ledgers
(https://claude.ai/artifact/CXTrxS1RfGE2d1z9ixmpmg).

**Decided by the operator.**

- **Thirty hexagons, each one real pitch, in five fixed rows:** F♯3–B3,
  C4–F4, F♯4–B4, C5–F5, F♯5–B5 from the bottom. Higher on the face is
  always higher in sound. A first mockup had four rows, C4–B5, with
  arrows moving the face by an octave and a strum band; the operator
  dropped the arrows for a fifth row, so that nothing scrolls. With
  thirty semitones a tune spanning up to eighteen fits in every key; with
  twenty-four the promise was twelve. Two full octaves from tonic to
  tonic fit for the six keys whose tonic is in the bottom row.
- **Octaves one over the other.** The operator's correction of the
  orchestrator, who had every row stepping half a hexagon further left:
  the rows zigzag, and the honeycomb is tilted by atan(√3/12), about
  8.2° against the PitchOct's 7.6°, so that two rows up is exactly an
  octave. Rows between sit half a semitone off true height, shared out
  so that each head, drawn at its true height on the staff, is a quarter
  of a semitone (under 2 points) off its hexagon's centre. Being a
  rotation, it leans an octave about 13 points to the left; the operator
  finds the lean fine, and Argon's shear, which would straighten it at
  the cost of regular hexagons, is not taken.
- **One staff behind all five rows, its lines in every octave.** The
  score's own staff covers C4 to B5, the top four rows; the bottom row
  carries the pattern an octave lower, which the score does not draw, so
  that no part of the face is bare.
- **No octave strings, no octave settings, no lockout.** The seam
  between the thumbs' halves stays as a guide.
- **Two modes, *Strike* and *Pluck/Strum*** (the operator's names),
  with no strum band. Strike: a tap sounds the note. Pluck/Strum: a note
  sounds when its hexagon is touched and pulled a little; for a chord,
  one to three notes are tapped and the last is pulled, which strums
  them all. The operator, of the mockup: it works great, for both.
  *Strum* is no longer a mode of its own.
- **4-369 needs no ledger lines, kites or ovals.** The bundled Kite
  4-369 draws one at C for C, C♯ and D because the Configurator's fixture
  carries it (`cnb/fixtures/kite-4-369-config.json` at the commit the
  fixtures are pinned to, whose header says it reproduces the engine's
  `Kite-4-369-Notation-Procedure.ly`); the operator thinks the
  Configurator's may be wrong. The trainer goes on drawing what the pack
  says, so the correction is made there and the pack taken again here.
- **The name NoteComb in code**, in place of PitchOct, whose two thumbs
  no longer give pitch and octave; *Touch* stays on the screen (taken on
  the orchestrator's suggestion). Two web searches found no app or
  instrument of the name; that is not a trademark search.

**Measured at 360 points wide:** hexagons 51.7 points across and 59.7
tall, against the PitchOct's 53.6; a semitone 7.4 points of height
against about 7.1; the five rows 273 points tall, against 214 for the
PitchOct with its strings, so 59 points come from the score's room.

**Sol and Argon** (consulted twice, 2026-12-10, on a written account of
the mockup, which neither could see) both said to build it with changes.
On the face: real pitch over an aligned window; five fixed rows over
four with arrows, if the smallest phone passes for reach and for how
much score is left; F♯3–B5; a tune that does not fit moved by an octave
before it starts, score and sound together, never wrapped (Sol: checked
against the repertoire, and an arrangement that still cannot fit marked
unavailable); the lockout dropped; the geometry kept. On pulling, asked
of two thumbs holding two notes, which was the orchestrator's misreading
of the operator's gesture: pulling over a separate band; 10 points (Sol)
or 12–14 (Argon), in any direction; the touch bound to the hexagon it
began on; Strike and Pluck kept separate modes, a tap having sounded
before a pull can be told from it; Strum dropped as a mode; the pull's
lag, 40 to 100 ms, measured on the phone, and adaptive rhythm waiting on
the note sounded. Argon would also sound a pull back without lifting,
and roll two notes low to high.

**Taken on the orchestrator's suggestions for now**, each a question on
Demo 14's form: the pull's distance 12 points; a strum's notes lowest
first, 30 ms apart; a set strummed again by pulling any of its notes and
replaced by a tap on another; a tap on a chosen note taking it out; no
sound on a pull back; a short line stretching with the pull and a haptic
tick as it sounds; a song fitted by its student's part alone, the app's
voice free to lie outside the range, since by the old rule, every voice
in range, three of the four bundled songs do not fit F♯3–B5 in F.

**To keep in mind.** The mockup's two sounds are small synthesised
tones, which the operator liked; the app plays its piano and guitar
banks.

What changed: V13 is the NoteComb, sessions 103–109 — the face laid out
and drawn (103), Touch's range and the tunes fitted to it (104), the
NoteComb in the app, struck, and the PitchOct removed (105), Pluck/Strum
by pulling (106), the Kite pack without its ledger, waiting on the
Configurator (107), Demo 14 (108) and V14's plan session (109). The
instruments are V14, the program files V15 and the release V16. Session
101 reads Demo 13's form into those sessions and appends none.

### Demo 13's feedback (2026-12-10, session 101)

Demo 13's form (`docs/planning/feedback/demo-13.form.json`) came back
blank: no test, measurement or closing question was answered. The
operator, having overhauled the app since, deferred any further feedback
until the instrument is fixed, so the form changes nothing.

- **Lapsed with the PitchOct.** Its tests and closing questions on the
  strings (three or four), the octave's settings (*Hinted* or
  *Automatic* for a beginner), the lockout and *Strum* as a mode are not
  asked again: the NoteComb has none of them.
- **Asked again on Demo 14's form, or not at all.** The compact screen,
  the transport, the hexagons, the packs and the measurements are tested
  on the NoteComb as session 108 already lists them; nothing is added to
  it.
- **Measured.** Nothing: tap to sound and drift, on the phone and on the
  web, still stand unmeasured, and Demo 14 asks for them with touch to
  sound in *Pluck/Strum*.

What changed: no session of 103–109 is changed, none is appended, and
nothing is left for session 109 to place in V14.

### The lines beyond the staff (2026-12-13, the operator's consultation)

The operator wanted a note beyond the staff to show where it would fall on
a continuous staff: the staff's own lines continued, in their groups,
drawn like the staff lines and joined across neighbouring notes, as
Dodeka and Muto draw them, so a 4-369 learner meets staff lines only. The
trainer's mock-up and two consults with Sol and Argon fed the
Configurator's design (`docs/planning/lines-beyond-the-staff-design.md`
there), released as Configurator 1.3.0 with engine 1.11.0. Its §7 asks the
trainer to read the new `ledgers` settings, draw the lines itself and pin
them to the Configurator's `cnb/fixtures/lines-beyond-the-staff.json`.

What changed: two sessions are inserted before Demo 14 — the release and
the rule, each single note's lines drawn (108), and the lines joined in
the score, with room made for them (109). Demo 14 becomes session 110,
with a test of the lines beyond the staff, and V14's plan session 111,
numbering V14 from 112.

Session 108's run of record found the portrait screen with Touch 15
pixels over a 360 by 640 phone, the staff taller by its lines beyond the
staff. The operator chose (2026-12-13) a stop-gap in session 108, Touch's
staff drawn smaller where it would not fit (`touchSemitonePixels`), and a
presentation mode while playing as a session of its own: one line with an
abbreviated series title and play/pause while playing, the staff shrinking
to show more controls when stopped, with a popup for the rest, "like
PowerPoint in presentation mode". It is proposed as session 110, before
Demo 14 (now 111), V14's plan session becoming 112 and V14 numbered from
113.

### Demo 14's feedback (2026-12-14, session 112)

Demo 14's form (`docs/planning/feedback/demo-14.form.json`) came back
submitted, tested on the phone; its summary is under Demo 14's heading in
`feedback.md`. The NoteComb itself holds: the octave two rows up, the
thumbs' reach, the seam, the hint, Strike's runs and every Pluck/Strum
test but the Metronome's work as described, and the lines beyond the
staff read well. What the form asks is in the NoteComb's details, in the
sound, and above all in the screen around it, where the operator listed
fifteen further items.

**Decided by the operator in this session (2026-12-14).**

- **The rhythm graph removed everywhere**, not only with Touch, on the
  practice screen and on a song's tape.
- ***Pluck/Strum* plucks only while a passage plays.** Every passage the
  trainer gives is single notes, and a wrong tap left chosen spoiled the
  next note in Adaptive rhythm: while a passage plays a tap chooses
  nothing and a pull sounds its own note alone; stopped, notes are tapped
  for chords as now.
- **Every layout change mocked up and approved before it is built**, as
  session 110's presentation mode was: each session that changes the
  screen's layout or draws a new picture opens with its mock-ups and a
  form for the operator's approval, and builds only what was approved.

**Kept, as the form answered:** the pull's 12 points; F♯3–B5; Touch
portrait-only, the NoteComb not wanted in landscape.

**What changes, each with the session that does it.**

- The NoteComb's line groups drawn whole, the lowest group's lowest line
  included; a song is its melody alone, the parts and the app's voice
  under it removed; and a song is moved by the whole octaves that, of
  those putting it in the instrument's range, put the most notes on the
  pack's staff, between its outer lines (113).
- *Pluck/Strum* plucking only while a passage plays; a pull moving down
  the screen strumming lowest first and one moving up highest first, the
  operator's answer to the strum's order; *Buttons: Next note only*
  removed and *In the key* dimming in every pass and when stopped; the
  Metronome heard in Fixed rhythm (114).
- A held piano note sustained: the sample's attack kept and, under it, a
  softer organ-like tone at the note's pitch held while the note is held
  or for its written length; the web's *Cannot decode audio data* found
  and mended; the rhythm graph removed everywhere (115).
- From mock-ups approved first: the top line (the operator's icon opening
  an About popup, the series' dropdown, Listen/Your turn beside it without
  pausing), the chips line (gear, instrument, Key, Got it as a check,
  Metronome, its scroll made plain), presentation mode's media icons and
  its own exit, and the score centred between the chips line and the
  instrument (116); the settings popup in tabs, *Series | General |
  Progress | About*, staying open after a choice, its groups rows of
  option buttons between rules (117); stems by the pack, the four packs
  and conventional notation side by side, built by the approved rule in
  the trainer's engraving, the setting the operator wants configurable
  handed to the Configurator and the engine, whose repositories own the
  pack's settings (118).
- The instruments: the new pictures mocked up first, and the fretted
  strings (119); the bowed strings (120); the brass (121); the woodwinds
  (122); the bells and the instrument list by family (123). Then Demo 15
  (124) and V15's plan session (125).

The instruments are still V14, now sessions 113–125 with Demo 14's fixes
before them; the teacher program files stay V15 and the release V16.

**Latency and drift:** nothing measured. Tap to sound in Strike, touch to
sound in Pluck/Strum, and drift on the phone and on the web were all left
unmeasured, as they have been since Demo 10; Demo 15's form asks for them
again.

### Four instruments (2026-12-14, the operator's consultation)

After session 114 the operator limited the instruments to four: the
piano, the mandolin, the ukulele and the soprano recorder. The reason is
the operator's: four instruments make a statement that the trainer is not
trying to be a complete solution now. The brief's twenty-one, and the
objective's and the done-when's above, are four from this date.

**Decided by the operator in this consultation.**

- **The seventeen others documented, and out of the plan.** They are
  listed in the brief's §3, *Instruments documented, not planned*, each
  with its family, its picture template and its transposition, and what
  the code already has for them. No session builds them and no later
  slice holds them; one taken up later is a new plan the operator
  approves.
- **The soprano recorder in Baroque (English) fingering.** The operator
  first said German, "whichever is more popular for young students", and
  chose Baroque on being told that the school recorders and beginner
  methods of the United States and Britain are Baroque, German being the
  school standard of Germany and Austria. That was said from memory in the
  consultation and no source was opened: session 120's method-book check
  is where it is confirmed.
- **The ukulele in standard tuning**, G4 C4 E4 A4 with the G string high,
  "to align with guitar": its strings are the guitar's top four a fourth
  up, so a guitar's chord shapes are its own.

**What changes, each with the session that does it.**

- The ukulele, on the mandolin's fretboard, which must draw a tuning whose
  first string is not its lowest; and the mock-ups of the recorder's holes
  and of the instrument list of four with Touch (119).
- The soprano recorder, its holes template built as approved, sounding an
  octave above its written notes; and the instrument list (120). It is the
  first instrument whose sound does not die away, so a held note must
  sound for its written length, by session 115's held tone or a looped
  sample: the *longer or looped samples for sustained instruments* that
  *Later slices* deferred comes forward for this one instrument.
- Demo 15 (121, was 124), its test of three borrowed instruments now the
  ukulele and the recorder; and V15's plan session (122, was 125),
  numbering from 123.

Sessions 119–123 as session 112 wrote them — the fretted strings, the
bowed strings, the brass, the woodwinds, the bells — are replaced by
those two. V14 is sessions 113–122; the teacher program files stay V15 and
the release V16.

**Not checked in the consultation, for the sessions to find:** what MS
Basic has for a ukulele (General MIDI has no ukulele; the nearest is a
nylon guitar) and for a recorder; whether every song lies in the
recorder's beginner range in three keys, or the range must be the wider
one a method book reaches later.

### Stems and line thickness: the notation's proportions (2026-12-16, session 119)

Session 119's first form (`docs/planning/feedback/session-119-mockups.form.json`)
came back with a length per pack, counted past the head (from the head's
far edge to the stem's tip): 3-48 8, 3-3579 6, Oval 4-369 8, Kite 8. The
operator's notes asked for a second round before anything is built: a rule
weighing the head's area as well as its height, since a larger head seems
to need a longer stem, and every line drawn equally thick in semitones, so
thickness no longer muddies the comparison. The operator measured
Clairnote's engraving for comparison: a head 2.72 semitones tall, its
stems 8.65–8.84 semitones long, attached about 0.50 short of the head's
centre, 0.27 thick against staff lines of 0.21 and ledger lines of 0.41.
Kite's own engraving has stems 0.4 thick and staff lines 0.3.

**Decided by the operator (2026-12-16).**

- **A second round of mock-ups, mock-ups only.** Rules 3 and 3a (the
  staff space and the head's size, the square root of its area; 3a with a
  constant), the first form's choices and rule 2 redrawn, every line
  equally thick in semitones, at the top of `docs/planning/mockups/stems.svg`
  with a second form, `docs/planning/feedback/session-119-mockups-2.form.json`.
- **The trainer follows what the mock-ups decide.** Today the trainer draws
  every stem 3.5 staff spaces and every line's thickness in staff spaces,
  as LilyPond does, so a 3-48 stem is 0.52 semitones thick and a 3-3579
  stem 0.26. The thickness is changed in the mock-ups only for now. Once
  the operator has chosen, the trainer's engraving (`scene.ts` for the
  stems, `svg.ts` for the thicknesses) is adjusted to match: the stems in
  session 119, and the thicknesses in a session of their own if they are
  chosen.
- **All of it configurable.** Notationists will want to adjust the
  proportions: the stem length (the rule's weights, and a length per
  pack overriding it) and the thicknesses of stems, staff lines, ledger
  lines and beams. These are settings of the notation, so they are a
  **handoff to the Configurator**, whose packs hold the notation's settings,
  **and to the engine**, which engraves them. The trainer holds the chosen
  values itself until a Configurator release carries them in the pack, and
  then reads them from the pack.

**Decided in the second form (2026-12-16).**

- **Rule 3, not rounded.** A stem reaches past its head by 0.52 of a staff
  space and 1.92 times the head's size, the square root of its area: 3-48
  7.03, 3-3579 5.99, Oval 4-369 7.95, Kite 6.99 semitones. The operator
  chose not to round the lengths because heads vary a good deal in area.
  For example, the operator once considered wider Kite heads so they show
  better, and those would take longer stems. Session 119 builds it in
  `scene.ts`, measuring each head's area from its outline.
- **Equal thickness approved as drawn**: stems 0.39, staff lines 0.3,
  ledger lines 0.6, beams 1.44 and bar lines 0.57 semitones in every pack,
  where the trainer now draws them in staff spaces. Session 120, inserted
  on the operator's word after session 119 (2026-12-16), changes `svg.ts`
  and Touch's staff to match. The ukulele, the soprano recorder, Demo 15
  and V15's plan session move on by one, to sessions 121–124.
- **The Configurator to look at it systematically, with mock-ups.** Where
  a pack's stems still look wrong under the rule, the Configurator should
  study the proportions across shapes with mock-ups of its own, as part of
  making them configurable.

**Later, not in session 119:** Elaine Gould's stem rules in *Behind Bars*,
which the operator summarised: shorter stems for two voices whose heads
are close, a stem reaching the middle of the nearest ledger line beyond
three staff spaces for a note with more than one ledger line, chords'
stems held to 2.5 staff spaces beyond the staff, inward stems reaching the
middle line, and the beam's rules. Beamed stems already vary in length
because a beam follows the notes' slope; those rules would make that
variation deliberate. LilyPond applies many of them in the engine. The
trainer's aim for now is notation that never looks bad or unclear to a
musician, not a complete engraving system.

### Demo 15's feedback (2026-12-17, session 124)

Demo 15's form (`docs/planning/feedback/demo-15.form.json`) came back
submitted, tested on the phone and the web; its summary is under Demo
15's heading in `feedback.md`. V14 holds: the NoteComb's line groups
whole, the songs on the staff as their melody alone, Pluck/Strum and the
strum down and up, the buttons' three settings, every pull plucking, the
Metronome in Fixed rhythm, the screen's redesign (the chips line, *Got
it*, presentation mode, the score centred), the settings popup in tabs,
the stems and the lines' thickness, the ukulele and the instrument list.
What the form asks is in the sound, in one warning on the web, and in
where the instrument sits in presentation mode.

**Decided by the operator in this session (2026-12-17).**

- **The Play Area.** The app measures the vertical space the score or
  bars need and the space the instrument needs, with a margin between
  them; the three together are the Play Area, one block. The margin is at
  most a maximum, 100 or 200 px, which the mock-ups decide, and at least
  about 20 px (the operator's note on test 19). In presentation mode,
  where the screen holds the whole Play Area it is centred vertically;
  where it does not, the margin shrinks until it fits. Whether the
  stopped screen takes the same Play Area under its chips line is the
  mock-ups' question. Like every layout change, it is mocked up and
  approved before it is built.

**Kept, as the form answered:** the Listen/Your turn toggle starting the
music again (test 10, "I think that it's OK"); the stems and the lines'
thickness; the instrument list.

**Noted, with no change asked:** the operator relies on the NoteComb's
colours, hollowness and Kite's shapes more than on the staff position,
"good and bad in a way".

**What changes, each with the session that does it.**

- From mock-ups approved first: the Play Area; the About tab as a few
  bullet points from the operator's draft, with a link to the trainer's
  site, `notationtrainer.darndestdabbler.org`, whose guide pages V16
  writes, and *Tap to sound* kept; and à la carte's dropdown showing its
  exercise, the chromatic scale by default, in place of the pack's name
  (125).
- The recorder's sound, played far too slowly and garbled; the piano in
  *Strike* made the Piano's own note; and the web's warning, *Cannot
  update a component while rendering a different component (`Tape`)*, an
  Animated value set while the tape renders (126).
- The teacher program file in the core, validated, with how a teacher
  writes one, and the mock-ups of opening one (127); a program opened from
  a file or a link, fetched and cached as a pack is, its series in the
  dropdown and the Series tab, and progress kept per program, as approved
  (128).
- Demo 16 (129) and V16's plan session (130).

V15 is sessions 125–130, Demo 15's fixes before the program files; the
release stays V16.

**Latency and drift:** nothing measured, again. Tap to sound in Strike,
touch to sound in Pluck/Strum, and drift on the phone and on the web were
left blank, as they have been since Demo 10; Demo 16's form asks for them
once more.

### The program file in ABC, Pluck and Strum apart, and chords later (2026-12-18, the operator's consultation)

After session 126, before the program files were built, the operator
brought a workbook (`csv-notation.xlsx`: a tab of series with a type and
a label, a tab of music with a row a note, a tab of lookups) and the
alternative of teachers writing ABC.

**Decided by the operator.**

- **A series in a program file is written music**, not the generator's
  parameter sets (which Sol and Argon advised after Demo 3, above). The
  built-in program keeps its generated series; a program file offers
  none in 1.0.
- **The file is ABC.** One file is a program, each tune a series in the
  file's order: `X:` its number, `T:` its name. A series is *Bars*
  (single bars, practised a bar at a time) or *Score* (one piece,
  practised as a song is), the operator's two types. The program's
  title, a series' type and the passes are `%%` directives, which other
  ABC programs ignore, so a teacher sees and hears the file in a free
  online ABC editor and the trainer needs no editor of its own. The core
  reads a subset — one voice, notes, rests, ties, accidentals, lengths,
  bar lines, the key and the metre — into the `Phrase` it already has,
  and refuses the rest in words. The workbook is set aside: an `.xlsx`
  needs a spreadsheet library to open, it had no rests, ties, key or
  metre, and a row a note is slow to type; a converter from a
  spreadsheet is not planned.
- **Plenty of examples**, for a teacher to copy and change, above all
  where notes cross an octave's boundary and where the lengths change;
  published on the site so each has a link, and read by the core's
  tests so they cannot drift from what the trainer accepts.
- **Pluck and Strum are modes of their own again**, three with Strike
  (the two were made one in session 106). The operator, having practised
  on the NoteComb: a tap that chooses a note for a chord trips a student
  playing single notes. Pluck never chooses; Strum is as Pluck/Strum is.
- **Strum stays, and the documentation says what it is for**: nothing
  written, the built-in program or a teacher's, holds a chord yet, so
  Strum is for playing freely. The guide, the site's guide pages and the
  mode's own line say so, each to change when chords come.
- **Chords will come, after 1.0.** Alternative notations are judged
  partly by how chords look — the same interval and different ones at
  various pitches, with some consistency wanted. They stay out of scope
  for 1.0 as above; ABC writes them (`[CEG]`), so the file's form does
  not change when the core reads them. The slice is listed, unsized,
  under *Later slices* in the session plan.

**Set in writing the sessions, for the operator to strike or keep.** A
tune with no `%%series` line is a Score. A series is played in its
written key, moved by whole octaves into the instrument's range, and is
not moved into the instrument's other keys as the built-in songs are; a
series that fits no octave of an instrument is not offered on it. A
pickup bar and ABC's broken rhythm (`>`) are refused in 1.0. No mock-up
for the third mode, a value added to a list.

**The sessions.** Pluck and Strum apart (127); the ABC subset in the
core (128); the program file, its examples and guide, and the mock-ups
of opening one (129); a program opened from a file or a link (130);
Demo 16 (131) and V16's plan session (132). V15 is sessions 125–132;
the release stays V16.

### Demo 16's feedback (2026-12-23, session 132)

Demo 16's form (`docs/planning/feedback/demo-16.form.json`) was still
blank when session 132 read it: no test, measurement or closing question
answered. By the session plan's rule it is recorded as blank and changes
nothing, so V16 is the release's work alone. It approves nothing either:
V15 goes towards the release untried by the operator, as far as the
record goes. If the form is filled in later, what it asks is an inserted
session before the release session.

**Latency and drift:** nothing measured, again, as since Demo 10. Tap to
sound in *Strike*, touch to sound in *Pluck*, and drift on the phone and
on the web are still open, and the release does not claim figures for
them.

**V16's sessions**, after 133 and 134, whose packs and *Stem* switch the
guide describes:

- the web export and its suite `app-web-uat` (135);
- the guide, a page per screen with the program files' guide and a
  privacy page, on the trainer's site (136);
- the phone's release build and the stores' profiles and text (137);
- the README, the CHANGELOG, the version, and the web build put at the
  site's address (138);
- Release 1.0.0 (139). **Proposed version: 1.0.0, major**, the first
  public release.

**Set in writing the sessions, for the operator to strike or keep.**

- The app takes the site's own address, as the Coming Soon page promises,
  and the guide sits beside it at `guide/`, where the About tab's link
  goes. `packs/` and `programs/` keep their addresses.
- The guide is written in Markdown and made into pages when the site is
  published, so `docs/program-files.md` stays the one copy of itself.
- The web build goes live in session 138, one session before the release,
  because a release session has no steps; the operator looks at it there
  before starting 139.
- The suite's results are its run of record, in place of the brief's
  `docs/uat-status.md`.
- The store builds do not hold up 1.0.0. Session 137 prepares them; the
  operator builds and submits when the accounts exist (*Open points*).

## Open points for the operator

From the operator's plan, §9 (D12 answered):

- D12: answered 2026-11-20 — keep whole, half, quarter, eighth in every
  pack; the staff follows the pack, so Kite opens on four-head whole notes.
- Baritone/euphonium: answered 2026-12-05 — two instruments (bass clef at
  pitch, treble clef in Bb), as planned, not one with a switch.
- Web build on the platform site: answered 2026-12-05 — a link (the
  umbrella amendment), not an iframe. Its address is
  `notationtrainer.darndestdabbler.org` (the operator, 2026-12-05).
- Sound-bank licence: answered 2026-12-05 — the built samples ship under
  the soundfont's MIT notice.
- Store accounts: open, asked by session 132. TestFlight needs a paid
  Apple Developer account, Play internal testing a Google Play developer
  account, and EAS Build, which builds for the iPhone without a Mac, an
  Expo account. The table of artifacts says the operator holds all three;
  the choice of 2026-11-22 was to have none yet. Session 137 needs none
  of them to prepare the builds.
