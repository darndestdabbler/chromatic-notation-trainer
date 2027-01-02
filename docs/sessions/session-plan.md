# Session plan

> **Purpose:** the numbered sessions this repository runs, in order. The
> first two set the project up; everything after them is the work.
> **Workflow:** Full

---

## Sessions

### Session 1: Author or import the solution plan

1. Register.
2. The brief is the prompt this session was started with, or
   `docs/planning/brief.md`: what the solution is — its purpose, who uses
   it, what it must do and what is out of scope, what success looks like,
   and whether a plan or notes already exist. With neither, ask the person
   who started the session for it and write their answer to that path
   before any work. The plan's substance is theirs: do not search
   neighbouring directories for one, and do not draft one from the folder
   name. Before any module is proposed, ask them how production is split:
   what runs separately in production, and which part may talk to the
   database? Offer the default -- an application tier that calls an API
   tier, and only the API tier talks to the database. Then create — or
   import — `docs/planning/solution-plan.md`: the
   objective a reader can act on; the *Production split* they answered;
   the *Handoff artifacts*, what each separately running part is handed
   over as, with the standard command for its form -- for .NET an IIS site
   package (`dotnet publish`) or a Windows Service (a Worker Service
   published for a service host), for Java a runnable jar or a war (`mvn
   package` writing into `{output}`, which `packaging.pack` requires --
   say through a property the POM's jar or war plugin takes as its
   output directory, `-Dhandoff.dir={output}`) or an image (Spring
   Boot's `build-image`), for the database a
   SQL migration script (`dotnet ef migrations script --idempotent`); the
   real form is produced later, and a tutorial produces the easiest one to
   test; the modules, with what each is
   responsible for, the contract each exposes (what must be true going
   in, what is guaranteed coming out, how it fails), the dependency
   direction, the reason for each cut and the cuts deferred — one module
   is a fine answer, and most small solutions are one; and the phases or
   feature areas with their key deliverables, each scoped to a handful of
   focused AI sessions. A repository that already has
   `docs/planning/project-plan.md` amends that file instead.
3. Where the plan has several modules, say in it how each is a project:
   a `.csproj` listed in the root solution file for .NET, or a Maven module
   listed in the parent `pom.xml`, each reaching a sibling by project
   reference -- a `<ProjectReference>`, or a dependency at
   `${project.version}`. The first numbered session, the skeleton, writes
   the projects.

The framework then verifies the work cross-provider, runs the suites as
the run of record and closes the session. These are the framework's,
not steps to plan.

This session writes the plan and nothing else: it creates, edits or
deletes no code, project, build file, test, `dabbler.yaml` suite or
packaging.

**Creates:** `docs/planning/solution-plan.md`. A later revision is just
another plan session that amends the same file.

### Session 2: Challenge the plan, then break it into numbered sessions

1. Register.
2. Read `docs/planning/solution-plan.md` (or `docs/planning/project-plan.md`
   where that is the file this repository keeps its plan in) and challenge
   its cuts: for each
   module, whether it should exist, whether its contract is a promise
   something can prove, and whether the dependency direction hides the
   decisions most likely to change; decide each deferred cut or say why it
   stays deferred. Record the answers in the plan's rationale.
3. Break the plan into numbered sessions appended to this file. Each
   session is a focused unit of
   work one AI coding session can complete: one
   `### Session <N>: <title>` heading, and its steps as a top-level
   ordered list. Step 1 registers the session and the rest are the
   work: cross-provider verification, the run of record and the close
   are the framework's, never steps to plan. Never
   write a step that says "run the tests" without saying which run it
   means. Order sessions so earlier ones unblock later ones — a module
   before the modules that depend on it — and keep at most ~3 work steps
   per session.

   The first numbered session is the skeleton. For .NET it writes the
   solution file and every project the plan names, with their
   references; for Maven or Gradle, the parent build and every module.
   Either way it declares the test suite in `dabbler.yaml` under
   `testing.suites`, even before any tests exist, with `expensive: true`
   where its run is the run of record and a hang limit in its command --
   `dotnet test --blame-hang-timeout 5m`, or Surefire's
   `forkedProcessTimeoutInSeconds` -- so every later run inherits it,
   and adds the architecture test the plan requires -- where only the
   API tier may reach the database, that rule. Later sessions fill the
   modules in and never re-create what the skeleton made.

   Packaging and releases are sessions of their own. Where the plan
   names *Handoff artifacts*, plan one packaging session -- early, with
   project files only, or later -- that writes the `packaging:` block in
   `dabbler.yaml` and does nothing else; its check is `dabbler packaging
   --rehearse`, which runs the pack and pushes nothing. A release is a
   session with no steps, headed `### Session <N>: Release <version> (release:
   <version>)`; propose its version -- patch, minor or major by what the
   sessions it releases change -- for the person to approve with the plan.

The framework then verifies the work cross-provider, runs the suites as
the run of record and closes the session. These are the framework's,
not steps to plan.

This session writes the plan and nothing else: it creates, edits or
deletes no code, project, build file, test, `dabbler.yaml` suite or
packaging.

**Creates:** the numbered session list the rest of this repository runs,
starting with the skeleton session.

> Do NOT hand-author `sessions.json`. The first `session start`
> bootstraps it from this plan — state files are the writers' job.

### Session 3: Skeleton — the workspace, the core and the app

1. Register.
2. Write the root `package.json` (private, `workspaces: ["packages/core",
   "apps/trainer"]`; `packages/packs` joins in V5) and `packages/core`:
   `package.json` with no `dependencies`, `exports` pointing at
   `src/index.ts`, `tsx` as its one devDependency and a `test` script
   `node --import tsx --test --test-timeout=300000 "test/**/*.test.ts"`;
   `tsconfig.json`; `src/index.ts`; and the architecture test
   `test/architecture.test.ts` — the core's `package.json` has no
   `dependencies`, and every import under `src/` is relative (no bare
   specifier, no `node:` module).
3. Create `apps/trainer` with `create-expo-app` (TypeScript, Expo Router,
   the current SDK pinned exactly), depending on the core's package name
   at `"*"`; add `react-native-svg`, `jest-expo` and a `check` script
   (`tsc --noEmit` then `jest --ci --testTimeout=60000`); one jest test
   that renders the index screen showing a string exported by the core.
4. Declare the suites in `dabbler.yaml` under `testing.suites`, `command:`
   form: `core-unit` (`npm test -w packages/core`, `expensive: true`,
   `whole_at_close: true`, `runs_whole: true`, covering `packages/core/`,
   test roots `packages/core/test`, glob `*.test.ts`) and `app-check`
   (`npm run check -w apps/trainer`, `expensive: true`, covering
   `apps/trainer/` and `packages/core/src/`); write `README.md` with the
   handoff artifacts and how to run it (`npx expo start`, `--web` and
   Expo Go).

### Session 4: Packaging — the source archive

1. Register.
2. Add the `packaging:` block to `dabbler.yaml`, as the siblings do: a
   `pack` of `git archive --format=zip --worktree-attributes
   --output={output}/chromatic-notation-trainer-{version}.zip HEAD` and no
   `push` (it publishes to no feed); `.gitattributes` with `export-ignore`
   for `.vscode`, `AGENTS.md`, `CLAUDE.md`, `docs/sessions`,
   `docs/transcripts` and `docs/planning`; and `version.json` at
   `{ "version": "0.0.0" }` until V7 sets 1.0.0. Its check is `dabbler
   packaging --rehearse`, which packs and pushes nothing. Nothing else
   changes in this session.

### Session 5: One note on the Kite staff (V0 S2, Demo 1a)

1. Register.
2. Core `pack/`: `tools/copy-fixtures.mjs` copies
   `cnb/fixtures/kite-4-369-config.json` from the pinned Configurator
   checkout into `packages/core/fixtures/` and records the commit in
   `packages/core/fixtures/SOURCES.json`; load and validate a config into
   a typed `Notation`, throwing a typed error that names the field at
   fault. Tests in `packages/core/test/pack/` (suite `core-unit`): the
   Kite fixture loads; each missing or unsupported field is named.
3. Core `notation/`: one written pitch at a quarter → a scene (staff lines
   from `semitonePattern`, the head by `noteheadRules` and `palette`, the
   stem from the shape's anchor, ledgers when needed) → an SVG string.
   Tests in `packages/core/test/notation/` (suite `core-unit`): head
   positions in semitone units and rule resolution for all twelve pitch
   classes.
4. App: one screen drawing that SVG with `react-native-svg` (`SvgXml`) and
   a pitch stepper, with a jest test of the stepper (suite `app-check`).
   Add to `docs/planning/feedback.md` a dated *Demo 1a* heading saying
   how to run it (`npx expo start --web`, Expo Go by QR) and what to look
   at: a Kite quarter note through the twelve pitch classes.

### Session 6: It makes a sound (V0 S3, Demo 1b and feedback)

1. Register.
2. Core `playback/`: written pitch plus the instrument's transposition →
   sounding MIDI number and frequency, and a timed event list for one
   note. Tests in `packages/core/test/playback/` (suite `core-unit`):
   concert, B♭ and E♭ transpositions, and the event list's timing.
3. App: the `AudioPort` interface and its `expo-audio` implementation
   playing a piano sample for the shown note, from a provisional bank of
   about a dozen samples (one every three semitones) cut by hand this once
   and committed with the soundfont's MIT notice; a jest test of the
   sample choice and playback rate with `AudioPort` faked (suite
   `app-check`). Needs the operator's answer on the sound-bank licence.
4. Add a dated *Demo 1b* heading to `docs/planning/feedback.md`: tap the
   note and hear it, on the phone and on the web. The operator writes
   Demo 1's feedback under it before session 7.

### Session 7: Revise V1 from Demo 1's feedback

1. Register.
2. Read Demo 1a and 1b in `docs/planning/feedback.md` and the operator's
   answer on D12, and amend sessions 8–12 of this file to match; record
   in `docs/planning/solution-plan.md` a *Demo 1 feedback* note saying
   what changed, or that nothing did. This session writes the plan and
   nothing else.

### Session 8: Phrases and durations (V1 S4)

1. Register.
2. Core `music/`: pitch, key, rational duration, time signature,
   `Phrase`, and the LilyPond-subset parser and printer, with a typed
   error naming the token at fault. Tests in `packages/core/test/music/`
   (suite `core-unit`) from a table of phrases: `print(parse(s))` is
   stable, durations add up per bar, bad tokens are named.
3. Core `notation/`: the renderer extended to a four-bar phrase — whole,
   half, quarter and eighth notes, stems up and down, beams on eighth
   pairs, bar lines, the `repeat` duration mode (two and four heads), and
   line breaks at bar boundaries for a width. Tests in
   `packages/core/test/notation/` (suite `core-unit`) over the same
   table.

### Session 9: Series 1 generator and the exercise screen (V1 S5)

1. Register.
2. Core `curriculum/`: the seeded generator, taking one parameter set —
   notes per measure, pitch domain (chromatic for now), sequence type
   (one pitch, and the chromatic sequence) and rhythm type (uniform for
   now) — and `curriculum.json` with series 1 only, its rounds whole,
   half, quarter and eighth (the order D12 settled: the staff follows the
   pack, so Kite opens on four-head whole notes), each round a
   learning-path preset of those parameters. Tests in
   `packages/core/test/curriculum/` (suite `core-unit`): the same seed
   gives the same exercise, a preset and the same parameters given
   directly give the same exercise, and property tests over many seeds
   keep every exercise inside its round's rules.
3. App: the exercise player as a plain state machine: play, pause, replay
   the measure or a given note, auto-advance with the cursor following the
   timeline, a cycle choice (the measure, or the measure sequence such as
   the chromatic sequence), a speed choice of 0.25x, 0.5x, 0.75x, 1x,
   1.25x, 1.5x and 2x defaulting to 1x — scaling the tempo of the core's
   event list and never the samples' playback rate, which sets the pitch —
   count-in then play-along with metronome clicks, new seed and next
   round. Jest tests of its transitions (suite `app-check`).
4. App: the exercise screen wiring the staff, the cursor and that player
   to `AudioPort`, with the player's controls (play/pause, replay, the
   cycle dropdown and the speed slider), and creating the bank's players
   when the screen opens so the first tap sounds at once; a jest render
   test (suite `app-check`).

### Session 10: Keyboard fingering and the piano (V1 S6)

1. Register.
2. Core `instruments/`: the instrument JSON schema and loader, the
   keyboard template (SVG from a highlighted key) and `piano.json`. Tests
   in `packages/core/test/instruments/` (suite `core-unit`): every
   written pitch in the piano's range has a fingering; a pitch outside it
   throws the typed error.
3. App: the fingering picture beside the staff, following the cursor,
   with a jest test (suite `app-check`).

### Session 11: Pack from a URL and the bank builder (V1 S7)

1. Register.
2. Core `pack/`: fetch `manifest.json` and the config from a URL with a
   given `fetch`, validate, and cache; the first Kite `manifest.json`
   written by hand into `packages/core/fixtures/packs/kite-4-369/`, and
   `tools/serve-packs.mjs` serving that directory locally with CORS.
   Tests in `packages/core/test/pack/` (suite `core-unit`) with a fake
   `fetch`: a good pack loads, a bad manifest or a failed fetch throws the
   typed error.
3. App: the pack URL screen with the two platform-site defaults and the
   local one, keeping the last good pack and showing the core's error for
   a bad one; the instrument picker (piano only); settings (the player's
   speed, colourblind-safe palette, metronome) kept on the device. Jest tests
   (suite `app-check`) for keep-last-good and the settings store.
4. `tools/build-bank.mjs`: soundfont preset → one sample every three
   semitones via `fluidsynth`, the MIT notice carried along; the piano
   bank rebuilt with it, replacing session 6's provisional bank.

### Session 12: One measure at a time (V1, from session 11's feedback)

1. Register.
2. App: the exercise player steps by measure: previous- and next-measure
   actions move the cursor to the start of the measure before or after
   it, staying put at the first and the last, and starting a new pass
   when playing. Auto-advance (cycling the sequence) and looping the
   measure stay as they are. Jest tests of the new transitions (suite
   `app-check`).
3. App: the exercise screen shows one measure at a time, drawn large like
   the home screen's quarter note and filling the screen's width; the
   shown measure follows the cursor, so playback turns to the next
   measure as it reaches it, and previous- and next-measure buttons sit
   with the player's controls. The fingering picture and tapping a note
   to hear it stay. A jest render test (suite `app-check`): one measure
   is drawn, and it changes as the cursor moves on and with the buttons.

### Session 13: First oracle check and Demo 2 (V1 S8)

1. Register.
2. `tools/oracle.mjs` wraps one series-1 phrase in a LilyPond score with
   the pack's include and runs the engine's harvest; the oracle test in
   `packages/core/oracle/` compares head staff positions, colours and
   hollowness with the core's scene. Declare suite `core-oracle` in
   `dabbler.yaml` (`expensive: true`, run once on LilyPond 2.24.2 on
   `PATH` and once on 2.26.0 via `CNB_LILYPOND_2_26`, with a timeout in
   its command), kept apart from `core-unit` so the run of record needs
   only Node.
3. Add a dated *Demo 2* heading to `docs/planning/feedback.md`: series 1 on
   piano, Kite loaded from a URL, on the phone and on the web; check the
   player's controls (play, pause, replay, auto-advance, cycle), that the
   speed changes the tempo and not the pitch, and that the first tap
   sounds without delay, and that the exercise shows one measure at a
   time and turns to the next as it plays. The operator writes Demo 2's
   feedback under it before session 14.

### Session 14: Write V2's sessions from Demo 2's feedback

1. Register.
2. Read Demo 2 in `docs/planning/feedback.md`, record in
   `docs/planning/solution-plan.md` what it changes, and append V2's
   numbered sessions to this file in full (each at most three work
   steps, every test run named by its suite), ending with V2's demo and a
   plan session that writes V3's. Move V2 out of *Later slices*. This
   session writes the plan and nothing else.

### Session 15: The exercise measure fits the window (V2, from Demo 2's feedback)

1. Register.
2. App: size the exercise screen's measure to fit the window rather than
   its full width, in a small function of the window's size and the
   measure's aspect: no wider than the window less its padding, no taller
   than the height the title, the player's controls and the fingering
   picture leave, and no larger than the home screen's 320-pixel staff, so
   a wide browser window shows the whole screen without scrolling and a
   phone in portrait is still filled across. Jest tests of that function
   (suite `app-check`): a wide desktop window, a phone in portrait and a
   phone in landscape each give a measure inside the window and the cap,
   with the measure's aspect kept.
3. App: the exercise screen draws the measure at that size, centred, with
   tapping a note still finding the note under the finger. The exercise
   render test (suite `app-check`) is updated: at a wide window the
   measure is drawn at the cap, and a tap on a head plays that head's note.

### Session 16: The 45deg-369 pack beside Kite (V2, from the operator's request)

The operator asked, after session 15, to see the 45deg noteheads in the
trainer as well as Kite, to judge the sizing; both use 4-semitone heads
on the 3-6-9 staff. Configurator v1.1.0 (the ref the Kite fixtures come
from) already has the 45deg-369 fixture, but its durations name default
shapes the pack does not define (`crotchet-minim`, `semibreve`, `breve`);
a rule gives every note `ellipse-45deg`, so they are never drawn. The
operator chose that the core judge the shape a note ends up with after the
rules, not a duration's default alone, and that the fixture be taken
unchanged.

1. Register.
2. Core `pack/` and `notation/`: the loader no longer refuses a duration
   whose default shape names no shape in the pack; the scene resolves each
   head's shape after the notehead rules, and throws the typed error,
   naming the duration and the shape, only when the shape a head ends up
   with is not in the pack. Tests in `packages/core/test/pack/notation.test.ts`
   and `packages/core/test/notation/scene.test.ts` (suite `core-unit`): the
   45deg-369 config loads; a phrase in it draws every head as
   `ellipse-45deg`; a default shape that no rule overrides and the pack
   does not define throws when a head of that duration is drawn.
3. Core fixtures: `tools/copy-fixtures.mjs` also copies the 45deg-369
   config and its .ly export from Configurator v1.1.0 into
   `packages/core/fixtures/packs/45deg-369/`, beside a hand-written
   `manifest.json`, and records them in `SOURCES.json`; `node
   tools/copy-fixtures.mjs --check` passes. Tests in
   `packages/core/test/pack/pack.test.ts` (suite `core-unit`): both
   bundled packs load, each with the 3-6-9 staff and 4-semitone heads.
4. App: the pack screen offers the two packs bundled with the app, Kite
   4-369 and 45deg-369, to switch between with no network, the choice kept
   like a pack loaded from a URL; the home and exercise screens draw the
   chosen one. Jest tests (suite `app-check`): choosing 45deg-369 on the
   pack screen draws the exercise measure's heads in the 45deg shape, and
   the choice is restored on the next start.

### Session 17: One screen — the practice shell (V2, from the operator's mockup)

The operator drew the screen they had in mind, Sol and Argon reviewed it,
and the operator approved the revised mockup
`docs/planning/mockups/one-screen.svg` (`one-screen.png` is the same
picture; its four frames are named in *The one-screen redesign* in
`docs/planning/feedback.md`). This session builds frames 1 and 3 without
the rows: the home and exercise screens become one, top to bottom the
title, the round, a strip, the measure, the keyboard and the transport.

1. Register.
2. Core `instruments/`: the keyboard template draws whole octaves from a C
   to a C covering a given span of written pitches (two octaves and the
   top C for series 1's range), names each C under its key (C4, C5, C6),
   and marks the key to press with a fill and a heavier outline, so the
   mark does not rest on colour alone. Tests in
   `packages/core/test/instruments/` (suite `core-unit`): the octaves
   drawn for a span, the C names, and the pressed key's fill and outline
   for a white and a black key.
3. App: the exercise player's cycle choice becomes **loop**, with three
   values — off (the default: play to the end of the sequence, stop, and
   put the cursor back on the first bar), this bar, and the whole
   sequence; **back** goes to the start of the bar the cursor is in, or
   to the bar before when the cursor is already at a bar's start, and a
   new action goes to the start of the sequence; the replay-the-measure
   action goes, back and the loop doing its work. The settings store's
   metronome is off for a new learner. Jest tests (suite `app-check`):
   each loop value stops or loops where it says; back from inside a bar,
   from a bar's start and from the first bar; the start-of-sequence
   action; and a fresh settings store has the metronome off.
4. App: one screen at `/`, as the mockup's frame 3 — the title; the round
   in a read-only banner (series and round, and its sequence, note count
   and rhythm in words); a strip with the instrument (opening the
   instrument choice), "bar n of m" and **next round**; the measure with
   no clef and no key signature, its notes centred across it (when a
   later slice draws a clef and a key signature, the notes move to the
   right of them and close up, so the layout takes the room they need as
   a parameter, zero here); the note at the cursor in an outlined band; the keyboard of
   step 2 following the cursor; and the transport, left to right the loop
   (a tap stepping it through off, this bar and the sequence, filled when
   on), back (a hold going to the start of the sequence), play or pause
   in the middle, next and the speed (a tap stepping it through the
   player's speeds), each with a one-word caption under it, the loop's
   saying its value. The column is no wider than a phone on a wide window, the measure
   sized by `fitMeasure`. The quarter-note home screen, its pitch stepper
   and the `/exercise` route go, with their tests; the pack and settings
   screens stay, reached from the title's menu button, which session 18
   fills in. Every button has an accessible name. Jest render tests
   (suite `app-check`): the screen draws the banner, the strip, the
   measure, the keyboard and the transport with its captions; play, back
   and next move the cursor; the loop steps through its three values and
   its caption follows; a tap on a head plays its note; the speed steps.

### Session 18: The rows, the two modes and the menu (V2, from the operator's mockup)

The mockup's frames 1, 2 and 4: the learner sets the exercise directly
(*à la carte*, deferred at Demo 2 and placed here by the operator), or
follows the training program, chosen in Settings.

1. Register.
2. Core `curriculum/` and `music/`: a bar's time signature comes from its
   note count and rhythm, so every bar still adds up — four eighths are
   one 2/4 bar, three quarters one 3/4 bar; the generator takes a note
   count of 1 to 8 with the rhythms whole, half, quarter and beamed
   eighths, and the sequence types it has (one pitch, the chromatic
   sequence); a function puts a parameter set in words, for the banner
   and the folded rows ("chromatic sequence · 4 beamed eighths"). Series
   1's presets generate what they did. Tests in
   `packages/core/test/curriculum/` and `packages/core/test/music/` (suite
   `core-unit`): each count from 1 to 8 with each rhythm gives bars that
   add up to the time signature derived; the same seed gives series 1's
   rounds the exercises it gave before; the words for a parameter set.
3. App: the settings store keeps the practice mode (the training program,
   the default, or à la carte) and the à la carte parameters; in à la
   carte the player generates from them, and the strip's **new** makes a
   new exercise where the program has **next round**. The top of the
   screen in à la carte is the parameters folded to two lines (the
   notation, then the words of step 2), opening on a tap to the rows of
   frame 2 — notation (the bundled packs and a pack loaded from a URL),
   sequence, rhythm, and note count with its bar beside it ("= one 2/4
   bar") — and folding again; the program keeps session 17's banner. Jest
   tests (suite `app-check`): changing a row changes the measure drawn;
   **new** gives another exercise of the same parameters; the mode and
   the parameters are restored on the next start.
4. App: the title's menu, as frame 4 — **Settings** (the practice mode,
   the instrument, the metronome, the speed, the colour-blind palette and
   the way to the pack screen), **Progress** (the series and round the
   learner is on in the training program; the curriculum map is V4's) and
   **About** (what the trainer does, and where to get or build a custom
   notation — the platform site the pack screen's defaults name). Jest
   tests (suite `app-check`): the menu opens each of the three, and
   choosing à la carte in Settings shows the rows on the practice screen.

### Session 19: The mandolin (V2 S1)

1. Register.
2. Core `instruments/`: the fretboard template (SVG of the strings and
   the frets, the stopped fret marked on its string and an open string
   shown as open, the lowest fret for a pitch chosen) and `mandolin.json`
   (four courses G3 D4 A4 E5, at concert pitch, its starting range, range
   and beginner keys from the operator's plan §3.1, the source noted),
   accepted by the instrument loader. Tests in
   `packages/core/test/instruments/` (suite `core-unit`): every written
   pitch in the mandolin's range has a fingering, a pitch outside it
   throws the typed error, and the fretboard marks the right string and
   fret for the open strings and a stopped note on each.
3. `tools/build-bank.mjs` takes the instrument (`--instrument piano` or
   `mandolin`), each with its soundfont preset and its own range of
   samples one every three semitones; the mandolin bank built into
   `apps/trainer/assets/sounds/mandolin/` from the soundfont's mandolin
   preset, or the nearest plucked-string one where it has none, the
   preset named in the bank's `LICENSE.md` with the MIT notice. The
   piano bank is unchanged, and `node tools/build-bank.mjs --check
   --instrument <id>` passes for both.
4. App: the mandolin in the instrument choice, on the strip and in
   Settings; the fingering picture draws the fretboard for it in the
   keyboard's place; notes sound from the chosen instrument's bank. Jest
   tests (suite `app-check`): choosing the mandolin draws the fretboard
   and plays from the mandolin bank, with `AudioPort` faked.

### Session 20: Series 2–3 and the key (V2 S2)

1. Register.
2. Core `curriculum/`: the generator takes a key, with a pitch domain of
   the key's scale, the two-pitch sequence types, and for à la carte the
   scale's own sequence and random notes from it; `curriculum.json`
   gains series 2 (two pitches, fixed) and series 3 (two pitches,
   varying), as the operator's plan §4 defines them, each round a
   learning-path preset in the instrument's first beginner key. Tests in
   `packages/core/test/curriculum/` (suite `core-unit`): the same seed
   and key give the same exercise, and property tests over many seeds keep
   every series 2–3 exercise to its round's rules, inside the key's scale
   and the instrument's starting range.
3. Core: the key in a first, plain form — a function giving the key's
   scale as a one-octave phrase from its tonic for an instrument, drawn by
   the existing renderer with the tonic marked. Tests in
   `packages/core/test/curriculum/` (suite `core-unit`): the scale's
   pitches for each beginner key of the piano and the mandolin, inside
   their ranges.
4. App: **next round** goes on from series 1's last round into series 2
   and 3; before series 2 a key card shows that scale on the staff, plays
   it, and names the tonic; in à la carte the sequence row offers, for
   each beginner key of the instrument, the scale's sequence and random
   notes from it ("G major random"). The practice staff still draws no
   clef and no scale column; those wait for V4's key lesson. Jest tests
   (suite `app-check`) of the player's move into series 2, of the key
   card, and of a key's sequence chosen in the rows.

### Session 21: Real audio and Demo 3 (V2 S3)

1. Register.
2. App: the `react-native-audio-api` implementation of `AudioPort`
   (Web Audio on iOS, Android and the web), its samples decoded when the
   exercise screen opens, and the player's pass scheduled on the audio
   clock — every note and click of the timeline started at its own time,
   the cursor still following by timers — replacing the `expo-audio`
   implementation, which goes with its tests. Jest tests (suite
   `app-check`) with the library mocked: each entry of a pass is started
   at its time, scaled by the speed, on the audio clock, at the rate that
   sets its pitch.
3. The development build: `expo-dev-client`, `eas.json` with a
   `development` profile, and the README saying how the operator builds
   and installs it (`eas build --profile development`, the operator's
   Expo account) and that the web still runs with `npx expo start --web`;
   Expo Go no longer runs the app. The `app-check` suite (`tsc --noEmit`
   and jest) passes with the new packages.
4. Add a dated *Demo 3* heading to `docs/planning/feedback.md`: the one
   screen against the mockup, in the training program and à la carte; the
   mandolin and the piano, series 1–3 with the key card, on the phone in
   the development build and on the web; the metronome, switched on in
   Settings, tight. Ask the
   operator to measure and write down the delay from a tap to its sound,
   and the drift of the metronome over a minute at 1x against a reference
   metronome, on both. The operator writes Demo 3's feedback under it
   before session 23.

### Session 22: The Android development build on this machine (V2 S4)

Inserted after session 21 by the operator's choice (2026-11-22): the
phone is the operator's old Samsung, built here on Windows with no Expo
and no Apple account; an iPhone waits for a rented cloud Mac.

1. Register.
2. Give the app its Android package name in `apps/trainer/app.json`
   (`android.package`): `org.darndestdabbler.notationtrainer`, the
   operator's choice — it is permanent once the app is in the Play
   Store; the display name is
   separate and is chosen with the store listing in V7. Rewrite the
   README's phone instructions around a local Android build: Android
   Studio (the Android SDK and its JDK); Developer options and USB
   debugging on the phone; from `apps/trainer`, `npx expo run:android
   --device`, which builds the development build and installs it over USB;
   then `npx expo start` and the app opened in it. Say that Android 7.0
   (API 24) or later is needed. Keep `eas.json`, and say that the cloud
   build and the iPhone wait for a rented Mac. The generated `android/`
   folder stays ignored by git. The `app-check` suite passes.
3. Rewrite Demo 3's *Run it* in `docs/planning/feedback.md` for the
   operator's Samsung in the Android development build, the web as it is.

### Session 23: Write V3's sessions from Demo 3's feedback

1. Register.
2. Read Demo 3 in `docs/planning/feedback.md`, record in
   `docs/planning/solution-plan.md` what it changes and the latency and
   drift measured, and append V3's numbered sessions to this file in full
   (each at most three work steps, every test run named by its suite),
   ending with V3's demo and a plan session that writes V4's. Move V3 out
   of *Later slices*.
   This session writes the plan and nothing else.

### Session 24: Oval-4-369 and Oval-4-3579 (placeholder, from the operator's request)

Planned 2026-11-23 as a placeholder at the operator's request, and
rewritten in full in session 23 (2026-11-29) from Configurator sessions
83–85; its registered title keeps the placeholder's name. It does not
start before Configurator session 85 closes: it needs the Configurator ref
that carries the renamed fixture and both new ones — the 1.2.0 tag if it
is released by then, else that session's commit on `main`
(`tools/copy-fixtures.mjs` pins `v1.1.0` today).

What the Configurator settled (its `docs/planning/oval-4-3579-investigation.md`):
45deg-369 is renamed **Oval-4-369**, its shape keeping the name
`ellipse-45deg`. The operator's third notation is **Oval-3-3579**, not
Oval-4-3579: 3-semitone ovals turned 45° (axes 1.42 : 1), solid and hollow
by turns, black, on a staff with lines at 3, 5, 7 and 9 semitones, ledgers
as drawn (C takes B's ledger, C♯ its own, B and D none), and the dozenal
clef. A head an odd number of semitones tall takes its **pitch point** —
where it aligns to its semitone — 2/3 of the way up the head, not at its
centre, which the config gives as the shape's reference point
(`shapes[name].reference`, LY spec §4.1e; for this oval half a semitone
above its centre). The fourth, **Oval-3-48**, is 3-semitone ovals on
Clairnote's 4-8 staff with the same pitch point; its angle, ledgers and
clef are Configurator session 85's decisions, taken here as its fixture
has them. The core already reads ledger templates; it does not read a
shape's reference point, so today it would centre every head on its
pitch. The dozenal clef stays undrawn, as on every practice staff until
the key lesson.

What the trainer is for here: a notehead's proportions are a trade. A
wider head is easier to see when the music is drawn small, as on a phone,
and takes more room along the staff; a non-circular head held to a fixed
height and turned changes its width with the angle. The trainer is where
the operator judges it at the size music is really read.

1. Register.
2. Core `pack/` and `notation/`: the loader reads a shape's reference
   point, and the scene places each head so that point, not its centre,
   sits on the pitch, as the Configurator's preview and the engine do;
   a shape with no reference point is centred as today. Tests in
   `packages/core/test/pack/notation.test.ts` and
   `packages/core/test/notation/scene.test.ts` (suite `core-unit`): an
   Oval-3-3579 head's centre half a semitone below its pitch; Kite and
   Oval-4-369 heads where they were; Oval-3-3579's ledgers as drawn (C at
   B's, C♯ on its own, B and D none); the 3-5-7-9 and 4-8 staves' lines.
3. Fixtures: `tools/copy-fixtures.mjs` at that ref copies the renamed
   `oval-4-369` config and export (the bundled directory
   `packages/core/fixtures/packs/45deg-369/` becoming `oval-4-369/`), and
   `oval-3-3579` and `oval-3-48` with their exports, each beside a
   hand-written `manifest.json`, recorded in `SOURCES.json`; `node
   tools/copy-fixtures.mjs --check` passes. Tests in
   `packages/core/test/pack/pack.test.ts` (suite `core-unit`): the four
   bundled packs load, each with its staff and head height; the oracle in
   `packages/core/oracle/oracle.test.ts` compares an Oval-3-3579 phrase's
   head heights with the engine's (suite `core-oracle`).
4. App: the pack screen offers the four bundled packs, Kite 4-369,
   Oval-4-369, Oval-3-3579 and Oval-3-48, with no network; a choice kept
   under the old name 45deg-369 restores as Oval-4-369. Jest tests in
   `apps/trainer/__tests__/pack.test.tsx` and `packStore.test.ts` (suite
   `app-check`). Record the width-against-room trade and the pitch point
   in `docs/planning/solution-plan.md`, and add a dated heading to
   `docs/planning/feedback.md` asking the operator to compare the four on
   the phone and on the web at the sizes the practice screen draws.

### Session 25: The repeated heads overlap (V3 S1, from Demo 3's feedback)

Demo 3's points 1 and 2 (`docs/planning/feedback.md`): a Kite whole note's
four heads are spread over the bar, so they read as four quarters, where
the engine draws a repeat-mode note's heads as one overlapping cluster;
and the web console warns about the keyboard's `data-midi`.

1. Register.
2. Core `notation/`: a repeat-mode note's heads (two for a half, four for
   a whole, eight for a breve) drawn as one cluster at the note's onset,
   each overlapping the one before by the amount the engine draws for the
   pack's `engine.multinotePadding` (Kite and Oval-4-369: −0.5), with one
   stem on the head the engine puts it on (`cnb:multinote-stem-on-head`,
   which their exports set), and the bar wide enough for the cluster. Tests
   in `packages/core/test/notation/scene.test.ts` (suite `core-unit`): a
   Kite half, whole and breve give their two, four and eight heads at that
   overlap, one stem on the half, and no head of a cluster past the next
   note's.
3. The oracle: `tools/oracle.mjs` harvests each head's horizontal place
   as well as its height, and `packages/core/oracle/oracle.test.ts`
   compares the offsets of a repeat-mode note's heads from its first head,
   in head widths, with the engine's for a Kite half and whole note (suite
   `core-oracle`, both LilyPond versions).
4. Core `instruments/`: the keyboard's keys carry their pitch as
   `id="key-<midi>"` in place of `data-midi`, which React on the web
   renames and warns about. Tests in
   `packages/core/test/instruments/keyboard.test.ts` and
   `instrument.test.ts` (suite `core-unit`) and
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`) find keys by
   it.

**The breve, decided in planning** (the operator, 2026-11-30, asked while
this session was planned): the engine and the Configurator's preview draw
a repeat-mode breve not as one cluster of eight but as two semibreve
groups of four, one staff space apart, joined by a tie below. The breve
follows the engine: its eight heads are two such groups, each overlapping
as a whole note's does, the second starting a staff space after the
first's right edge, tested through the scene's `repeatedHeadOffsets`. The
core's music model has no breve (note values 1 to 16), so no phrase holds
one yet: `phraseScene` does not draw a breve, nor the tie between its
groups, until a later session adds breves to the music.

### Session 26: The note sounds when it is shown (V3 S2, from Demo 3's feedback)

Demo 3's point 12: a delay is still heard, and the highlight comes before
the note. The operator's idea, a hidden lead-in note or two at very low
volume, is taken in its cheapest form: a silent primer through the same
path.

1. Register.
2. App `audio/audioApiPort.ts`: when the practice screen opens, the audio
   context is started (on the web, on the first touch, which the browser
   requires) and primed by playing a silent buffer through the same output,
   so the first tap and the first pass pay no start-up; a tap's note is
   started at once on the audio clock; a pass is scheduled a short fixed
   lead (about 50 ms) ahead of now; and the port reports the audio clock's
   time and its output latency. Jest tests in
   `apps/trainer/__tests__/audioApiPort.test.ts` (suite `app-check`), the
   library mocked: the primer plays once on open, a tap starts at the
   clock's current time, a pass's entries start at the lead plus their
   times.
3. App: the cursor and the highlight follow the audio clock, not timers
   started beside it — the position is the audio clock's time less the
   output latency, against the pass's start — so a head is lit when its
   note is heard. Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts`
   and `index.test.tsx` (suite `app-check`), with a fake audio clock: no
   head is lit before its start on that clock, and each is lit from it.

### Session 27: Series, bar groups and the phase recipe, in the core (V3 S3, from Demo 3's feedback)

Demo 3's points 3 and 7–10: the learner sees a series and one or two
bars, never rounds; the bar(s) loop until Next; each pass has a phase, at
half speed then full. All of it is data in the core, read by the screen,
so a teacher's program file (V8) can later set it with no rewrite.

1. Register.
2. Core `curriculum/`: a series is one run of **bar groups** — its rounds'
   bars in order, a group being one bar, or two bars for quarters (drawn
   at the width an eighth bar takes now) — with a position in words
   ("Series 1 · bar 13 of 48"); the group after the last is the next
   series's first. Series 2–3 eighth bars carry both pitches in every bar.
   An à la carte exercise is one run of groups the same way. Tests in
   `packages/core/test/curriculum/curriculum.test.ts` and
   `generator.test.ts` (suite `core-unit`): series 1's groups and their
   words, quarters two bars a group, the step from a series's last group
   to the next series, both pitches in every series 2–3 eighth bar over
   many seeds, and the same seed giving the same bars as before.
3. Core `curriculum/practice.ts`, with the phase recipe in
   `curriculum.json`: passes "Listen (to beats)", "Listen (to notes)",
   "Now you try (fingering only)" twice and "Now you try (playing)"; all of
   them at half speed and then again at 1x, except for whole notes, at
   1x only; and a function giving pass *k* of a group — its phase, its
   speed, its instruction in words — for an instrument, the fingering
   passes folded into playing where the instrument's JSON says fingering
   is playing (`piano.json` yes, `mandolin.json` no). The pass's events
   from `playback/`: a click on every quarter-note beat in every pass
   (the beat of an eighth bar is a pair), the notes sounding only in
   "Listen (to notes)", and when each beat marker and each head is lit.
   Tests in `packages/core/test/curriculum/practice.test.ts`,
   `packages/core/test/instruments/instrument.test.ts` and
   `packages/core/test/playback/phrase.test.ts` (suite `core-unit`).

### Session 28: The practice loop on the screen (V3 S4, from Demo 3's feedback)

1. Register.
2. App `player/exercisePlayer.ts`: the player loops the bar group pass
   after pass by the core's recipe (session 27); the loop button sets the
   pass count, ∞ by default (loop until **Next**) and stepping through
   set counts, and with a count set the player stops on the same group
   when it is done; **Next** and **back** move by group at any moment,
   starting again at the first pass; the speed button scales the
   recipe's speeds; à la carte loops its groups the same way, **New**
   making a new exercise. Jest tests in
   `apps/trainer/__tests__/exercisePlayer.test.ts` (suite `app-check`):
   the passes in order with their phases and speeds, the piano's merged
   passes, a set count stopping on the group, ∞ looping, and Next and back
   mid-pass.
3. App `app/index.tsx`: the group drawn as one bar or two, with beat
   markers above and below it lit in time; the instruction in italics
   under the measure, with "½ speed" while a pass is at half speed; heads
   lit as the core says, notes silent in the try passes; the strip as
   "Series n · bar k of m" with no round, and the banner naming the series
   and what its bars are in words. Jest render tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): two bars
   for quarters, the markers, each phase's instruction, the half-speed
   mark, and the strip's words.
4. App settings, Progress and About: Settings gains "Half speed first" (on
   by default) and loses the metronome switch, since every pass clicks the
   beat; Progress shows the series and bar the learner is on; About's
   words follow the loop. Jest tests in
   `apps/trainer/__tests__/settings.test.tsx`, `settingsStore.test.ts` and
   `progress.test.tsx` (suite `app-check`).

### Session 29: The key card, and Demo 4 (V3 S5, from Demo 3's feedback)

Demo 3's points 4–6.

1. Register.
2. App `app/index.tsx`: the key card's scale drawn at least as large as
   the practice measure, as two bars of four where eight notes do not fit
   at that size; the highlight following each note as the scale plays, on
   the audio clock as in session 26, and back on the tonic at the end; a
   tap on a note plays it; while the card is open the strip's **Next**
   moves on into series 2 as **Start series 2** does, and the bar count of
   the round just left is not shown. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`).
3. Add a dated *Demo 4* heading to `docs/planning/feedback.md`: how to run
   it (the web, and the Samsung's development build as in Demo 3), and
   what to look at — the loop's passes and instructions, the beat markers,
   **Next**, the pass count, half speed then full, quarters as two bars,
   the overlapped heads of half and whole notes, the key card, and the
   four bundled notations, on piano and mandolin. Ask the operator to
   measure again the delay from a tap to its sound, whether a head is lit
   before it is heard, and the click's drift over a minute at 1x, on the
   phone and the web, in a table. The operator writes Demo 4's feedback
   under it before session 30.

### Session 30: Write V4's sessions from Demo 4's feedback

1. Register.
2. Read Demo 4 in `docs/planning/feedback.md`, record in
   `docs/planning/solution-plan.md` what it changes and the latency and
   drift measured, and append V4's numbered sessions to this file in full
   (each at most three work steps, every test run named by its suite),
   ending with V4's demo and a plan session that writes V5's. Move V4 out
   of *Later slices*.
   This session writes the plan and nothing else.

### Session 31: The progression, in the core (V4 S1, from Demo 4's feedback)

Demo 4's point 3, with the operator's answers (`docs/planning/feedback.md`):
a run of seven series in one scale, C major first and then the chromatic
scale, every bar 4/4 and every note at full speed.

1. Register.
2. Core `curriculum/generator.ts`: the rhythm type `quarter-quarter-half`
   beside `uniform` (a 4/4 bar of three notes), and the sequences the run
   needs in both pitch domains — one pitch a bar up the scale tonic to
   tonic (the chromatic domain's thirteen, C to the C above), each bar's
   notes different pitches of the scale drawn by the seed, and the whole
   scale in quarters across bars (C major's eight in two bars; the
   chromatic thirteen in four, the upper C a whole note). Tests in
   `packages/core/test/curriculum/generator.test.ts` (suite `core-unit`):
   each sequence's pitches and bars, no bar of the drawn sequences
   repeating a pitch over many seeds, every bar adding up to 4/4, and the
   same seed giving the same phrase.
3. Core `curriculum/curriculum.json`, `curriculum.ts` and `key.ts`: the old
   series 1–3 replaced by series 1–7 in C major and 8–14 in the chromatic
   scale — whole notes, two halves of one pitch, four quarters of one
   pitch, two halves of two pitches, quarter–quarter–half of three, four
   quarters of four, the whole scale — each series one preset of the
   generator's parameters; a bar group is one bar, the whole scale's two
   (V3's quarters as two bars go); Next from a series's last group to the
   next series's first; the scale a scale card shows before series 1 (C
   major) and series 8 (chromatic). Tests in
   `packages/core/test/curriculum/curriculum.test.ts` and `key.test.ts`
   (suite `core-unit`): the fourteen series and their groups, the group
   words, the step from series 7 to 8 and the end after 14, and both
   cards' scales.
4. App `app/index.tsx`, `app/progress.tsx`: the training program walks the
   fourteen series; the key card, renamed the scale card, opens before
   series 1 and before series 8, drawn and played as session 29 made it,
   with **Next** going into the series after it. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `progress.test.tsx` (suite
   `app-check`).

### Session 32: Listen, then your turn, with the click off (V4 S2, from Demo 4's feedback)

Demo 4's points 1 and 4: no metronome and no half speed at first; the bar
played, then the same time left silent for the learner.

1. Register.
2. Core: the phase recipe in `curriculum.json` becomes two passes,
   **Listen** and **Your turn**, at full speed only, and
   `curriculum/practice.ts` gives pass *k* of a group from it (the speeds,
   `fullSpeedOnly` and the fingering-only pass go, and with them
   `fingeringIsPlaying` in `instruments/instrument.ts`, `piano.json` and
   `mandolin.json`); `playback/phrase.ts`'s pass events take whether the
   click is on: the notes sounding only in Listen, a click on every beat
   in both passes only when it is on, and the heads lit in time in both.
   Tests in `packages/core/test/curriculum/practice.test.ts`,
   `packages/core/test/playback/phrase.test.ts` and
   `packages/core/test/instruments/instrument.test.ts` (suite
   `core-unit`).
3. App `player/exercisePlayer.ts`: the group looped as Listen then Your
   turn; the loop button's count is of those pairs, ∞ by default, stopping
   on the same group when a count runs out; the half-speed state goes and
   the click's state comes in; the speed button still scales the tempo.
   Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts` (suite
   `app-check`): the two passes in turn, a pair count stopping on the
   group, ∞ looping, no click with the click off and one a beat with it
   on, Next and back mid-pass.
4. App `app/index.tsx`, `app/settings.tsx`, `app/about.tsx`,
   `settings/settingsStore.ts`: a **Click** on/off toggle by the
   transport, captioned like the others, kept in the settings and off by
   default (the app never turns it on); the instruction in italics,
   "Listen" or "Your turn", with no "½ speed"; Settings loses "Half speed
   first" (a kept value is ignored); About's words follow. Jest tests in
   `apps/trainer/__tests__/index.test.tsx`, `settings.test.tsx`,
   `settingsStore.test.ts` and `about.test.tsx` (suite `app-check`).

### Session 33: The rhythm graph (V4 S3, from Demo 4's feedback)

Demo 4's point 2, with the operator's answers: the beat markers become a
graph under the measure.

1. Register.
2. Core `notation/rhythmGraph.ts`: a bar group's rhythm graph from its
   phrase, in beats — for each note a short column at an attack on the
   bar's first beat (the tallest height), at an attack on another beat (a
   little lower) or, off the beat, none, then the sustain height while it
   sounds, and nothing where no note sounds; a thin start line at every
   attack; a tick on every beat, the first beat's stronger — and its SVG,
   symmetric about the axis, at a given width and colour. Pass events lose
   their beat markers, which the graph replaces. Tests in
   `packages/core/test/notation/rhythmGraph.test.ts` and
   `packages/core/test/playback/phrase.test.ts` (suite `core-unit`): a
   whole note, two halves of one pitch with two start lines,
   quarter–quarter–half, four quarters and a two-bar scale, the heights in
   their order, and the ticks.
3. App `app/index.tsx` and `player/exercisePlayer.ts`: the graph drawn
   under the measure in light grey, and over it in blue up to a playhead
   read from the audio clock as the heads are (session 26), in Listen and
   in Your turn, in place of the markers above and below the bar; the
   blue told from the grey by lightness as well as hue. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `exercisePlayer.test.ts`
   (suite `app-check`), with a fake audio clock: the graph under the
   measure and none above it, nothing blue before the pass starts, the
   playhead at each beat on time, and the blue reset at each pass.

### Session 34: Larger notation, and Demo 5 (V4 S4, from Demo 4's feedback)

Demo 4's point 5: the heads are too small; Oval-4-369 by default.

1. Register.
2. App `pack/packStore.ts`: **Oval-4-369** the bundled default in place of
   Kite, which stays on the pack screen; a pack the learner chose and kept
   is still restored. Jest tests in
   `apps/trainer/__tests__/packStore.test.ts` and `pack.test.tsx` (suite
   `app-check`).
3. The notation larger and closer: core `notation/scene.ts` sets the notes
   a little closer along the staff, with no head, stem or ledger of one
   note touching the next's; app `layout/fitMeasure.ts` draws the staff
   and its heads larger in the room the top row of markers leaves (session
   33), still fitting the window. Tests in
   `packages/core/test/notation/scene.test.ts` (suite `core-unit`) and
   `apps/trainer/__tests__/fitMeasure.test.ts` (suite `app-check`).
4. Add a dated *Demo 5* heading to `docs/planning/feedback.md`: how to run
   it (the web, and the Samsung's development build as in Demo 4), and
   what to look at — the fourteen series in C major and then the chromatic
   scale, the scale card before each run, Listen then Your turn with the
   click off and the **Click** toggle, the rhythm graph and its playhead,
   Next and the pair count, and the larger Oval-4-369 notation, on piano
   and mandolin. Ask the operator to measure, in a table, the delay from a
   tap to its sound, whether a head is lit before it is heard, and, with
   the click on, its drift over a minute at 1x, on the phone and the web.
   The operator writes Demo 5's feedback under it before session 35.

### Session 35: Write V5's sessions from Demo 5's feedback

1. Register.
2. Read Demo 5 in `docs/planning/feedback.md`, record in
   `docs/planning/solution-plan.md` what it changes and the latency and
   drift measured, and append V5's numbered sessions to this file in full
   (each at most three work steps, every test run named by its suite),
   ending with V5's demo and a plan session that writes V6's. Move V5 out
   of *Later slices*.
   This session writes the plan and nothing else.

### Session 36: The rhythm graph restyled, and a short demo of it (V5 S1, from Demo 5's feedback)

Demo 5's point 3, with the operator's choices (`docs/planning/feedback.md`):
the graph drawn after the operator's reference,
`docs/planning/rhythm-cursor-v4-waveform.html`. The operator sees this
before judging anything else in Demo 5.

1. Register.
2. Core `notation/rhythmGraph.ts`: the graph as the reference draws it, in
   beats, its SVG a pure function of the playhead. A grid of a baseline, a
   tall tick on every beat and a short one on every half beat; where a note
   sounds, thin bars at a fixed pitch along the axis, their heights from an
   envelope that peaks at each note's start and tapers back to the sustain
   level, with a smaller, faster bump on each beat the note is held
   through, the peak on the bar's first beat a little the tallest (Demo
   4's order), and a deterministic jitter so a pass looks the same every
   time; nothing but the grid where no note sounds. `rhythmGraphSvg` takes
   the playhead (or none): the three bars under it lit a brighter blue
   while a note sounds, a hollow ball on the baseline at the playhead over
   unsounded time, and a light green flash behind each note's start that
   comes on as the playhead reaches it and fades (not yellow, which clashes
   with the heads' yellow band, nor blue, which merges with the lit bars).
   Session 33's columns, start lines and played-so-far colour go. Tests in
   `packages/core/test/notation/rhythmGraph.test.ts` (suite `core-unit`):
   the grid's ticks, bars only inside notes, a peak at each start taller
   than the held beats' bumps and the downbeat's the tallest, the same bars
   on every call, three lit bars at a playhead inside a note and the ball
   (no lit bar) at one in a rest, and the flash on at a start and faded a
   beat later.
3. App `app/index.tsx`: the graph drawn once under the measure, redrawn at
   each playhead the audio clock gives (session 26), with no playhead while
   paused or stopped, in place of session 33's grey and blue layers; and
   `layout/fitMeasure.ts`: the graph compressed vertically against session
   33's height, the room it frees given to the staff. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `fitMeasure.test.ts` (suite
   `app-check`), with a fake audio clock: the graph under the measure, lit
   bars at the playhead inside a note, the ball over a rest, nothing lit
   while stopped, and the graph's lower height.
4. Add a dated heading to `docs/planning/feedback.md`, *The rhythm graph
   restyled*: how to run it (the web, and the Samsung's development build
   as in Demo 5), and what to look at — the grid and the waveform against
   the reference, the three lit bars moving with the notes, the ball over
   rests and a silent stretch, the green flash at each note's start, the
   height, on piano and mandolin, in Listen and Your turn. The operator
   writes feedback under it; what it asks to change goes into a session
   inserted before session 37, or to plan session 39.

### Session 37: A counted lead-in before every pass (V5 S2, from Demo 5's feedback)

Demo 5's point 4: without a lead-in the learner cannot anticipate when to
play. A count-in, always heard, before every pass. As the operator chose on
2026-11-30, after session 35 (`docs/planning/feedback.md`, Demo 5's point
4, and the mockup at https://claude.ai/artifact/Fkk82PTVj7wuEMhKQz8goQ):
the lead-in is not drawn as beats of graph, so the bar keeps the graph's
whole width. A single large, narrow **count-in digit** just before the
graph counts up with the count-in clicks, and the graph's **beat numbers**
carry the count on into the bar (1 2 3 4 | 1 2 3 4). Its length is the
learner's: a **full bar** by default, or the bar's **last two beats**; the
count follows the meter (in 3/4, 1 2 3, or 2 3).

1. Register.
2. Core `playback/phrase.ts`: `passEvents` takes the lead-in's length in
   beats and puts that many count-in clicks before the bar(s) in both
   phases, always, whether the click is on or off (the click governs only
   the bar's own beats), each carrying its count (a full bar in 4/4: 1, 2,
   3, 4; the short lead-in: 3, 4; in 3/4: 1, 2, 3, or 2, 3), the bar's
   first beat accented as the bar's clicks are; the bar's notes, heads and
   clicks start that many beats later, the pass's end too; and
   `leadInBeats(time, length)` gives a full bar's or the last two beats'
   count for the time signature. `notation/rhythmGraph.ts` takes no
   lead-in beats: `rhythmGraphSvg` draws each beat tick's number in its
   bar (1 to the bar's beats), the number of the beat the playhead is in
   dark and the others light, and a playhead before the graph's start (the
   lead-in, given as a negative playhead) draws the ball waiting at the
   graph's start with nothing lit and no beat number dark. Tests in
   `packages/core/test/playback/phrase.test.ts` and
   `packages/core/test/notation/rhythmGraph.test.ts` (suite `core-unit`):
   four counted clicks for a 4/4 bar's full lead-in and two (3, 4) for the
   short one, three (1, 2, 3) and two (2, 3) in 3/4, all with the click
   off and with it on, in Listen and Your turn; the first note and head
   the lead-in's beats in, the pass's length; the beat numbers 1–4 under
   each bar, the playhead's dark, and the ball at the start with none dark
   at a negative playhead.
3. App `player/exercisePlayer.ts`, `app/index.tsx` and `app/about.tsx`:
   every pass, Listen and Your turn, starts with the count-in, its clicks
   played whatever the **Click** toggle says; the **count-in digit**, a
   single large narrow numeral in the room before the graph's start, shows
   each count as its click is heard (popping on each, on the audio clock
   less the output latency, as a head is lit) and fades as the bar begins;
   meanwhile the ball waits at the graph's start, and the graph's beat
   numbers take up the count from the bar's first beat; the heads are lit
   only from the bar's first note; the scale card, which is not a pass, has
   no lead-in; About's words say the count-in is always heard and how long
   it is. Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts`,
   `index.test.tsx` and `about.test.tsx` (suite `app-check`), with a fake
   audio clock: four counted clicks before each pass with the click off,
   the digit showing 1 to 4 with them and gone once the bar begins, the
   ball at the graph's start meanwhile, the beat number dark from the bar's
   first beat, no head lit before the bar begins, a pair count still
   stopping on the same group, and Next mid-lead-in.
4. App `settings/settingsStore.ts` and `app/settings.tsx`: a **Lead-in**
   setting, **Full bar** (the default) or **Two beats**, kept like the
   others, and read by the player for every pass. Jest tests in
   `apps/trainer/__tests__/settingsStore.test.ts`, `settings.test.tsx` and
   `exercisePlayer.test.ts` (suite `app-check`): the default a full bar, the
   choice kept across a restart and an unknown value read as the default,
   and two counted clicks (3, 4) before a pass when Two beats is chosen.

### Session 38: A larger graph, a compact screen, and the Metronome beside the instrument (V5 S3, from the feedback after session 37)

The operator's feedback after session 37 (`docs/planning/feedback.md`,
*After session 37*, and the mockup at
https://claude.ai/artifact/BXMeBeMZbbvMgbEwNkvp9C): the rhythm graph, and
above all its beat numbers, are too small, and the transport is crowded.
As the operator chose from the mockup, on a 360 by 640 phone: the staff
shrunk whole to **70% of the column's width**, its shapes true, which
leaves room for a clef and key and time signatures later; the graph's
waveform **2½ staff spaces** high (11 dp a space there), with the beat
numbers at **14 dp** in a row of their own under it; the piano's keys at
**60% of their height**; the mandolin's fretboard, already smaller than
the keyboard, barely lower, its strings a little closer so that their
pitch-class names can be **larger**. The count-in digit becomes a
**centred overlay** on the graph, still pulsing on each count. The
**Click** toggle moves up beside the instrument as the **Metronome**, in
the operator's icon (`docs/planning/mockups/metronome-icon.svg`), light
grey with a slash through it while off.

1. Register.
2. Core `notation/rhythmGraph.ts`, `instruments/keyboard.ts` and
   `instruments/fretboard.ts`: `rhythmGraphSvg` takes the beat numbers'
   size in pixels and draws them that size in a row of their own under
   the waveform (the row a little taller than the numbers), the waveform
   taking the height above it; the keyboard's keys drawn at 60% of their
   height, white and black alike, the C labels their size as now; the
   fretboard's strings a little closer (13 apart, down from 16) and its
   strings' pitch-class names larger (12, up from 10), its marks and
   margins fitted to them, the picture a little lower than now. Tests in
   `packages/core/test/notation/rhythmGraph.test.ts`,
   `packages/core/test/instruments/keyboard.test.ts` and
   `packages/core/test/instruments/fretboard.test.ts` (suite `core-unit`):
   the numbers at the size given and below the waveform, the waveform's
   baseline at the middle of the height above them; the keys' heights, a
   black key still shorter than a white one and the labels under them;
   the strings' gap, the names' larger size, every mark inside its
   string's gap, the picture a little lower than before.
3. App `layout/fitMeasure.ts` and `app/index.tsx`: the measure drawn at no
   more than 70% of the column's inner width (and no taller than now), its
   shapes true; the graph's box the waveform's 2½ staff spaces at the
   measure's scale plus the numbers' row at 14 dp, fitted with the
   measure; the **count-in digit** drawn centred over the graph, its
   height the graph's, popping on each count as now and fading as the bar
   begins, while the ball waits at the graph's start. Jest tests in
   `apps/trainer/__tests__/fitMeasure.test.ts` and `index.test.tsx` (suite
   `app-check`): the staff's width at 70% of the column's on a phone and
   held there on a wide window, the graph's box, the numbers' size, and
   the digit centred over the graph through the count-in, gone once the
   bar is under way.
4. App `app/index.tsx` and `app/about.tsx`: the **Metronome** toggle beside
   the instrument chip in the strip, in place of the transport's **Click**
   button: the operator's metronome icon, kept in the app as
   `src/icons/metronome.ts` from `docs/planning/mockups/metronome-icon.svg`
   with Inkscape's metadata, millimetre size and layer offset taken out and
   its viewBox fitted to the drawing, so it scales to the toggle's size;
   dark while on, and light grey with a slash through it while off (the
   default); named Metronome on and Metronome off; it keeps the
   setting the Click toggle kept, so a learner's choice carries over. The
   transport keeps the loop count, Back, Play, Next and Speed. About's
   words name the Metronome beside the instrument. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `about.test.tsx` (suite
   `app-check`): the Metronome in the strip, grey and struck through and
   off by default, turning it on clicking the bars' beats and keeping it, no
   Click button in the transport, and About's words.

### Session 39: The Metronome governs every click, the count-in's too (V5 S4, from the feedback after session 38)

The operator's feedback after session 38 (`docs/planning/feedback.md`,
*After session 38*): the Metronome should control **all** the clicks. As
the operator chose on 2026-12-01, superseding session 37's count-in clicks
always heard: with the Metronome **off** (the default) nothing clicks at
all, and the count-in is **silent**, its digit still counting over the
graph while the ball waits at its start, the bar starting the same beats
later as now; with it **on**, the count-in clicks and every beat of the
bars click as now. The lead-in's length, the Lead-in setting, the
digit and the timing are unchanged.

1. Register.
2. Core `playback/phrase.ts`: `passEvents` puts the count-in's clicks
   before the bar(s) only with the click on, as it does the bars' own
   clicks; with it off the pass has no clicks at all, its lead-in's beats
   still before the bar, so the notes, heads and the pass's end start as
   many beats later as now. Tests in
   `packages/core/test/playback/phrase.test.ts` (suite `core-unit`): with
   the click off, no clicks in Listen or Your turn, for a full bar's
   lead-in and two beats', in 4/4 and 3/4, and the first note, head and the
   pass's end where they are now; with it on, the counted count-in clicks
   and a click on every beat of the bars, as now.
3. App `player/exercisePlayer.ts`, `app/index.tsx` and `app/about.tsx`: the
   player's and the screen's words say the Metronome governs every click,
   the count-in's included; About says the count-in is counted by the
   large digit over the rhythm graph, and clicked too with the Metronome
   on. Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts`,
   `index.test.tsx` and `about.test.tsx` (suite `app-check`), with the fake
   audio clock: with the Metronome off no click is played in either pass,
   the digit still counting 1 to 4 (or 3 and 4 with Two beats) as the ball
   waits and gone once the bar begins, and the bar's note heard after the
   lead-in as now; turning the Metronome on clicks the count-in and every
   beat of both passes, and keeps it; and About's words.

### Session 40: Ledgers behind the heads, hollows filled, and Demo 6 (V5 S5, from Demo 5's feedback)

Demo 5's points 1 and 2: a ledger must never cross a head, and no line may
show through a hollow.

1. Register.
2. Core `notation/svg.ts`: `phraseSceneToSvg` draws all of a line's ledgers
   before all its heads, so in a cluster no head's ledger paints over the
   head before it; and a hollow head is drawn over a white fill of its
   outline, so no staff line or ledger shows through the hollow (the
   background colour would fill it in a future dark mode, which the app
   does not have). The single-head drawing does the same. Tests in
   `packages/core/test/notation/svg.test.ts` (suite `core-unit`): every
   ledger before every head in a whole note's cluster and across a line,
   and a white outline under each hollow head and none under a filled one;
   the heads' places are unchanged, as suite `core-oracle` confirms.
3. Add a dated *Demo 6* heading to `docs/planning/feedback.md`: how to run
   it (the web, and the Samsung's development build as in Demo 5), and
   what to look at — the restyled rhythm graph with its lit bars, ball and
   flash; the count-in before every Listen and Your turn — its count-in
   digit counting over the graph while the ball waits, silent with the
   **Metronome** off and clicked with it on (session 39), the graph's beat
   numbers carrying the count on, a full bar by default and two beats when
   chosen in Settings;
   session 38's compact screen (the staff at 70% of the width, the larger
   graph and its numbers, the shorter keyboard and the fretboard's larger
   string names) and
   the **Metronome** beside the instrument; the ledgers behind the heads
   and the hollows filled;
   and Demo 5's list again (the fourteen series, the scale card, Listen
   then Your turn, Next and the pair count, the larger Oval-4-369
   notation), on piano and mandolin. Ask the operator to
   measure, in a table, the delay from a tap to its sound, whether a head
   is lit before it is heard, and, with the click on, its drift over a
   minute at 1x, on the phone and the web. The operator writes Demo 6's
   feedback under it before session 41.

### Session 41: Manual Touch mode (V5 S6, from the operator's request before Demo 6's feedback)

The operator's request (`docs/planning/feedback.md`, *Demo 6*, given
2026-12-01 during session 40): a touch or click on a note takes the
practice screen from **Play** mode into **Manual Touch** mode, where any
note may be touched in any order, each heard and its heads lit; pressing
**Play** goes back to Play mode. Today a tap already pauses the pass,
lights the note and sounds it, and Play starts the pass again; what is
new is the mode itself, named and shown. Play from it starts the pass it
left again from its count-in, as Play after a pause does now; Next, Back
and the other moves keep it, so the next bars can be touched too. The
scale card is unchanged.

1. Register.
2. App `player/exercisePlayer.ts`: a `touch` status, Manual Touch, which a
   touched note (`replayNote`) enters from any status, the touched note's
   heads lit; Play leaves it for playing, as from a pause; Pause leaves it
   as it is; a move (Next, Back, held Back) keeps it, nothing lit. Jest
   tests in `apps/trainer/__tests__/exercisePlayer.test.ts` (suite
   `app-check`): a touch while playing, paused or stopped enters Manual
   Touch on that note; touches in any order light each; Play from it plays
   the pass it left from its count-in; Pause does nothing in it; a move
   keeps it.
3. App `app/index.tsx` and `app/about.tsx`: in Manual Touch the
   instruction line reads *Manual Touch: tap any note to hear it, or Play*
   in place of *Listen* or *Your turn*, the rhythm graph shows no playhead
   and no count-in digit, and the Play button shows Play; About says a tap
   on a note goes into Manual Touch and Play comes back out. In Demo 6 in
   `docs/planning/feedback.md`, name session 41 among the sessions it
   gathers and add a **Manual Touch** bullet to its list.
   Jest tests in `apps/trainer/__tests__/index.test.tsx` and
   `about.test.tsx` (suite `app-check`), with the fake audio clock: a tap
   mid-pass stops the pass, sounds the note, lights its heads and shows
   the Manual Touch line; a second tap on another note sounds and lights
   it; Play shows the pass's words again and its count-in; and About's
   words.

### Session 42: Write V6's sessions from Demo 6's feedback

1. Register.
2. Read Demo 6 in `docs/planning/feedback.md` (with Demo 5's table, if the
   operator has filled it in, and the feedback on session 36's short demo),
   record in `docs/planning/solution-plan.md` what it changes and the
   latency and drift measured, and append V6's numbered sessions to this
   file in full (each at most three work steps, every test run named by
   its suite), ending with V6's demo and a plan session that writes V7's.
   Move V6 out of *Later slices*.
   This session writes the plan and nothing else.

### Session 43: A tap chooses the note under it, so Manual Touch works (V6 S1, from Demo 6's feedback)

Demo 6's item 2 (`docs/planning/feedback.md`): the whole staff acts as a
single button; a tap enters Manual Touch but only ever chooses and plays
the first note, whichever note is tapped. The measure's `Pressable` in
`apps/trainer/src/app/index.tsx` hands `measure.noteAt` the press event's
`nativeEvent.locationX`, which is evidently not the distance from the drawn
measure's left (on the web it may be absent, or taken from the SVG element
under the pointer), so the nearest head is always the first; the scale
card's bars take their x the same way. The tests passed only because they
build the event's `locationX` themselves.

1. Register.
2. App `src/app/index.tsx`: the measure's and the scale card's taps reach
   `noteAt` as the distance from the drawn measure's (or bar's) left, on
   the web and the phone alike — the tap's page x less that left, read
   when the tap lands, rather than `locationX` — so a tap on any note
   chooses that note. Confirm the cause in the web build first, and say in
   the step's notes what `locationX` was. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`), their press
   events carrying the page x as the platform gives it: a tap on the
   second, the third and the last note of the measure each enters Manual
   Touch on that note, sounds it and lights its heads, and a tap on the
   scale card's last note lights and sounds that note; the tests that
   build `locationX` today are brought to the same event.
3. Add a short dated heading *Manual Touch's taps (after session 43)* to
   `docs/planning/feedback.md`, after Demo 6: how to run it as in Demo 6,
   and what to try on the web and the phone — a tap on each note of the
   measure, in any order, each heard and lit; the scale card's notes the
   same — with room for the operator's word under it.

### Session 44: The first song and the song gate (V6 S2)

The brief's songs (§1, §3): a public domain song after a series, typed by
hand in the LilyPond subset the core's parser and LilyPond both accept,
the app playing the melody while the student plays a part of the harmony
in the melody's time. V6's song is *Frère Jacques*, offered after series 3
(four quarters of one pitch), the last series in which the student plays
one pitch; the later series' songs are V7's.

1. Register.
2. Core `curriculum/songs.ts` (exported from `src/index.ts`): the songs as
   data — each a title, its source and licence (traditional, released CC0
   with the repository), the series it follows, its key and time, its
   melody and its student parts as LilyPond-subset text — *Frère Jacques*
   in C major after series 3, with two parts: **the root** held in whole,
   half and quarter notes, and **root and fifth**; and `song(id)`, the song
   with each voice parsed by `parsePhrase`. Tests in
   `packages/core/test/curriculum/songs.test.ts` (suite `core-unit`): every
   voice parses and prints back as it was written, and all voices of a
   song have the same bars in the same time.
3. The **song gate**, in the same test file (suite `core-unit`), for every
   song: the root part has one pitch and root and fifth two; the student's
   parts use only the rhythms of the series they follow and the series
   before (whole, half and quarter for series 3); the melody only rhythms
   the renderer draws (whole to eighth); and every voice, in each of an
   instrument's three beginner keys (piano C, G, F; mandolin G, D, A),
   lies inside that instrument's range.

### Session 45: The song's keys, parts and passes in the core (V6 S3)

1. Register.
2. Core `curriculum/songs.ts`: `songIn(id, key, part)`, the song moved to
   one of an instrument's beginner keys (the nearest octave that keeps it
   in the instrument's range) with the student's part chosen, `root` or
   `root-and-fifth`, as a melody phrase and a part phrase in that key; a
   key it is not offered in is a RangeError naming it. Tests in
   `packages/core/test/curriculum/songs.test.ts` (suite `core-unit`):
   *Frère Jacques* in each of piano's and mandolin's keys, its pitches
   moved by the key's interval and inside the range, and each part's
   pitches the key's root, or root and fifth.
3. Core `curriculum/curriculum.ts`: `songGroups(id, key, part)`, the song
   as a run of bar groups of two bars each, the part's bars with the
   melody's alongside, so the screen can practise it as Listen then Your
   turn; and `nextGroup` going from the last group of the series a song
   follows into that song, and from the song's last group into the next
   series. Tests in `packages/core/test/curriculum/curriculum.test.ts`
   (suite `core-unit`).

### Session 46: The song screen (V6 S4)

The song practised as an exercise is, on the practice screen: Listen plays
the melody and the student's part, Your turn the melody alone while the
student plays their part with it, each pass counted in as now and its
heads lit in time; the song shows two bars at a time, more than an
exercise does (session 11's feedback).

1. Register.
2. App `src/player/exercisePlayer.ts` and `src/settings/settingsStore.ts`:
   the player's place may be a song (Next from series 3's last bar goes
   into *Frère Jacques*, and on from its last into series 4; Back the
   other way), its key and part kept in the settings; the timeline of a
   song's pass — Listen the melody and the part, Your turn the melody
   alone — with the count-in, the Metronome, the pair count, Speed and
   Manual Touch as in an exercise. Jest tests in
   `apps/trainer/__tests__/exercisePlayer.test.ts` and
   `settingsStore.test.ts` (suite `app-check`).
3. App `src/app/index.tsx`: a song shown as its part over the melody on two
   staves, two bars a group, the lit heads in both, the rhythm graph of
   the part; the strip saying "*Frère Jacques* · bars 1–2 of 8", with a
   **Part** chip (*Root*, *Root and fifth*) and a **Key** chip stepping
   through the instrument's three beginner keys; a tap on a note of either
   staff entering Manual Touch on it. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`), with the
   fake audio clock.

### Session 47: The oracle over every rhythm and both parts, and Demo 7 (V6 S5)

1. Register.
2. `packages/core/oracle/oracle.test.ts` (suite `core-oracle`): beside the
   chromatic sequence in quarters, a phrase in every rhythm the renderer
   draws (whole, half, quarter, and eighths with their beams) and both
   voices of *Frère Jacques* — the melody and each part — in each of
   piano's keys, compared with the engine on LilyPond 2.24.2 and 2.26.0 for
   Kite 4-369 and Oval-3-3579. Suite `core-unit` runs unchanged.
3. Add a dated *Demo 7* heading to `docs/planning/feedback.md`: how to run
   it (the web, and the Samsung's development build as in Demo 6), and
   what to look at — *Frère Jacques* after series 3 with the student on the
   root, in each of the three keys, on piano and mandolin, then with root
   and fifth; Listen then Your turn on the song with its count-in and
   graph; Manual Touch's taps on any note (session 43) — and the table for
   the operator to measure the delay from a tap to its sound, whether a
   head is lit before it is heard, and, with the Metronome on, the drift
   over a minute at 1x, on the phone and the web. The operator writes
   Demo 7's feedback under it before session 48.

### Session 48: Write V7's sessions from Demo 7's feedback

1. Register.
2. Read Demo 7 in `docs/planning/feedback.md` (with Demo 5's and Demo 6's
   tables, if the operator has filled them in, and the word on session
   43's taps), record in `docs/planning/solution-plan.md` what it changes
   and the latency and drift measured, and append V7's numbered sessions
   to this file in full (each at most three work steps, every test run
   named by its suite), ending with V7's demo and a plan session that
   writes V8's. Move V7 out of *Later slices*.
   This session writes the plan and nothing else.

### Session 49: A two-bar group drawn in time, and larger (V7 S1, from Demo 7's feedback)

Demo 7's items 5 and 4 (`docs/planning/feedback.md`). On series 14 bars
3–4, bar 3's last quarter is drawn past its bar line, beside bar 4's whole
note: `staffMeasure` in `apps/trainer/src/app/index.tsx` centres every
series group with `centreBar` (`apps/trainer/src/layout/centreBar.ts`),
written for a one-bar line, which moves all the heads by one amount and
leaves the bar lines where they are. And a two-bar group (series 7, series
14's two) is fitted to the width as two bars, so its heads are drawn at
half a bar's size, too small to read.

1. Register.
2. App `src/layout/centreBar.ts`: each bar's heads, and the beams with
   them, centred between that bar's own bar lines — the first bar's from
   `lead`, each later bar's from the bar line before it — so no head
   crosses a bar line; a one-bar line is centred as now. Jest tests in
   `apps/trainer/__tests__/centreBar.test.ts` (suite `app-check`): a
   two-bar line of four quarters then a whole note keeps every head between
   its own bar lines, the whole note centred in bar 2; a one-bar line moves
   as before.
3. Core `notation/scene.ts`: `phraseScene` takes an optional spacing, a
   fraction of the distance its notes are set apart by now, never so small
   that a head, stem or ledger of one note touches the next's (session
   34's rule). Tests in `packages/core/test/notation/scene.test.ts` (suite
   `core-unit`): at a smaller spacing the onsets are closer by that
   fraction and no two notes' boxes overlap, at the default nothing moves.
4. App `src/app/index.tsx` (and `src/layout/fitMeasure.ts` if the fit
   needs it): a two-bar group of a series laid out at the closer spacing,
   so it is drawn larger in the same room; it may take more of the
   column's width than a one-bar group's 70%, the room for signatures being
   needed only before its first bar. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `fitMeasure.test.ts` (suite
   `app-check`): on a 360 by 640 window series 7's and series 14's groups
   are drawn at a larger scale than before, every head between its own bar
   lines, and a one-bar group as before.

### Session 50: The README, with the screenshot, the platform and the road ahead (from the operator's request)

The operator's request (2026-12-03, in a consultation after session 49):
the README says little, and its status still reads slice V2. It is to
show the trainer, place it among the platform's projects, say plainly
that it is a work in progress, and give an overview of the work ahead.
Inserted before V7's remaining sessions, which become 51–57. This session
writes the README and adds its picture, and changes no code.

1. Register.
2. Copy the operator's screenshot, `D:\chromatic-notation-trainer.png`
   (655 by 890: the practice screen on series 4, *Two halves, two
   pitches*, the mandolin, Oval-4-369, the rhythm graph and the
   fretboard), to `docs/images/trainer.png`, unchanged. If it is not
   there, report the step blocked and say so; never draw or generate one
   in its place.
3. `README.md` rewritten, keeping *Layout*, *Handoff artifacts*, *Running
   it* and the licence line, each corrected where the code and this plan
   have moved on (`packages/packs` joins in V9, not V5; the status line),
   and saying nothing the code does not do today. In this order:
   - **The title and what it is**, in a short paragraph: an app for the
     phone and the web that takes a chromatic notation's configuration
     and teaches a student to play from that notation on their own
     instrument.
   - **The screenshot**, `docs/images/trainer.png`, with alt text and a
     caption naming what it shows.
   - **A work in progress**, said near the top and dated: no release yet,
     the first being 1.0.0 at the end of V12; what runs today (the
     training program's fourteen series with their scale cards and
     *Frère Jacques* in three keys, and à la carte; piano and mandolin;
     the bundled notations Kite 4-369, Oval-4-369, Oval-3-3579 and
     Oval-3-48; Listen then Your turn with the count-in, the Metronome,
     the rhythm graph and Manual Touch; the web and an Android
     development build), each checked against the code before it is
     written; and what does not yet (the iPhone, the store builds, packs
     fetched from the platform site, the other instruments).
   - **Where it fits**: the trainer as one of the **four main projects**
     that together make it easier to create a custom chromatic notation
     for music and to help people learn it — the Music Glyph Toolkit for
     Inkscape (draw the notehead and clef shapes), the Chromatic Notation
     Configurator (design the notation in a browser, and export it), the
     ChromaticNotationBase engine for LilyPond (engrave music in it) and
     this trainer (learn to play from it) — four, never "the fifth
     repository"; each linked to its public repository under
     `github.com/darndestdabbler`, with the flow from one to the next
     (annotated SVG, then the config, then engraved music and the
     notation pack the trainer reads). Where each is hosted, as found on
     2026-12-03 and checked again before it is written: the Configurator
     runs on GitHub Pages at `https://configurator.darndestdabbler.org/`,
     linked as the place to try it; the trainer's source is public on
     GitHub and its web build is not yet hosted, so the README says to
     run it from source for now and that the trainer will be live on
     GitHub later (the operator, 2026-12-03), with no link to a running
     trainer until one answers.
     `chromatic-music-notation-exploration-platform` is not one of the
     four: at most one sentence names it as the landing page and the
     planned host of the notation packs (V9), with no link while its
     repository is private. A sentence on what a
     chromatic notation is — the twelve pitches of the octave each given
     a place of its own on the staff, with no sharps or flats — for the
     reader who arrives here first.
   - **How it teaches**, briefly: short series that each add one thing, a
     bar group at a time, heard first and then played, with the fingering
     shown on the instrument's own picture; then a song.
   - **The work ahead**, a table of the slices from this plan's *Later
     slices*, one line each and none promised by date: the rest of V7
     (Next greyed at the program's end and à la carte's Change; a jump to
     any series; rests, dots, ties and sixteenths; five later series), V8
     the rest of the whole curriculum, V9 packs and the second notation,
     V10 instruments, V11 teacher program files, V12 the release, with a
     pointer to `docs/sessions/session-plan.md` and
     `docs/planning/solution-plan.md` for the detail.
   No test is written or changed: suites `core-unit` and `app-check` run
   unchanged. Every link in the README resolves, and the picture's path
   is the file step 2 added.

### Session 51: Next at the program's end, and à la carte's Change (V7 S2, from Demo 7's feedback)

Demo 7's items 1 and 2. On series 14's last group, the program's last,
**Next** does nothing and looks as it always does: `nextGroup` gives
`undefined` there and the screen dispatches `next` anyway. And à la
carte's rows open only on a tap of the banner, which nothing shows.

1. Register.
2. App `src/app/index.tsx`: in the training program, **Next** greyed out
   and disabled (its `accessibilityState` saying so) on the group
   `nextGroup` has nothing after — today series 14's last — and only
   there; **Back** from it works as before. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): Next is
   disabled on series 14's last group and a press leaves the place as it
   was; it is enabled on series 14's first group, on the song's last
   group and on series 3's last; in à la carte it is enabled.
3. App `src/app/index.tsx`: a **Change** button on à la carte's banner,
   beside the exercise's words, opening its rows (notation, sequence,
   rhythm, note count); the banner's own tap still opens them, and the
   button is there again when the rows fold. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): in à la
   carte the Change button is shown, a press opens the rows, folding them
   shows it again; the training program shows none.

### Session 52: A jump to any series (V7 S3, from Demo 7's feedback)

Demo 7's item 3: reaching a series means pressing Next through every one
before it. The strip's place ("Series 14 · bars 3–4 of 4") becomes a
dropdown of the program's places.

1. Register.
2. Core `curriculum/curriculum.ts` (exported from `src/index.ts`):
   `programPlaces()`, the training program's places in their order — each
   series by id and name, and each song after the series it follows
   (*Frère Jacques* after series 3) — the order `nextGroup` walks. Tests
   in `packages/core/test/curriculum/curriculum.test.ts` (suite
   `core-unit`): fifteen places, the song fourth, and walking `nextGroup`
   from series 1's first group meets them in this order.
3. App `src/app/index.tsx`: in the training program the strip's place a
   dropdown: a press opens the list of `programPlaces()`, the current one
   marked; choosing one goes to its first group — through the scale card
   where one comes before it (series 1 and 8), as Next does — keeping the
   song's key and part, and pausing the pass as Next does; a press outside
   it closes it. Jest tests in `apps/trainer/__tests__/index.test.tsx`
   (suite `app-check`): from series 1, choosing series 12 shows its first
   group; from series 14, choosing *Frère Jacques* shows the song's bars
   1–2 in the kept key and part; choosing series 8 opens its scale card;
   à la carte shows no dropdown.

### Session 53: Rests and dots, drawn, heard and graphed (V7 S4)

The rhythms V4's progression left out, which the core's LilyPond subset
already reads (`music/lilypond.ts`) and `phraseScene` still refuses with a
RangeError. The renderer draws them itself from the pack's staff, as it
does stems, beams and flags.

1. Register.
2. Core `notation/scene.ts` and `notation/svg.ts`: **rests** drawn —
   whole, half, quarter and eighth, each at its usual staff place, a whole
   bar's rest centred in its bar — taking their time as a note of their
   value does, never lit, and no beam carried across one. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`).
3. Core `notation/scene.ts` and `notation/svg.ts`: **dotted notes** drawn —
   the dot right of the head's cluster, in a space (moved up off a line),
   the note set apart by its dotted length; a dotted quarter and eighth
   beamed on the beat as the eighths are. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`).
4. Core `notation/rhythmGraph.ts` and `playback/phrase.ts`, changed only
   where their tests fall short: a rest the grid alone, the ball crossing
   it at the playhead; a dotted note heard and graphed for its dotted
   length, a bump on each beat it is held through. Tests in
   `packages/core/test/notation/rhythmGraph.test.ts` and
   `packages/core/test/playback/phrase.test.ts` (suite `core-unit`).

### Session 54: Ties and sixteenths, drawn, heard and graphed (V7 S5)

1. Register.
2. Core `notation/scene.ts` and `notation/svg.ts`: **ties** drawn — a
   curve from each head of the tied note's cluster to the next note's,
   on the side away from the stems, across a bar line too. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`).
3. Core `notation/scene.ts` and `notation/svg.ts`: **sixteenths** drawn — a
   lone sixteenth with a double flag, a beat's sixteenths under two beams,
   and an eighth with two sixteenths (or a dotted eighth with one) under
   one beam with the second beam's stub — and their rests. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`).
4. Core `playback/phrase.ts` and `notation/rhythmGraph.ts`, changed only
   where their tests fall short: a tied note heard as one note held for
   both lengths, and graphed as one — no attack and no flash at the tie's
   end, a bump on each beat it is held through, across a bar line; a
   sixteenth's attack seen apart from the next's. Tests in
   `packages/core/test/playback/phrase.test.ts` and
   `packages/core/test/notation/rhythmGraph.test.ts` (suite `core-unit`).

### Session 55: The later series, in the core (V7 S6)

The brief's later series (§1: dotted rhythms, sixteenths, rests and
syncopation), with the eighths V4 took out of the program, after the
fourteen series: five series in **C major**, four different pitches a bar
as series 6, each bringing one new rhythm. The scale card of C major comes
before series 15, as `cardBefore` gives it after the chromatic series 14.

1. Register.
2. Core `curriculum/generator.ts`: five rhythm types past
   `quarter-quarter-half` — `eighths`, `rests`, `dotted`, `sixteenths`
   and `syncopated` (ties across the beat) — each a short list of one-bar
   4/4 patterns, the seed choosing one per bar, its notes taking four
   different pitches of the domain (a pitch coming back where a bar has
   more than four notes); `paramsInWords` naming each; the parameter
   checks taking them with four notes and the quarter rhythm. Tests in
   `packages/core/test/curriculum/generator.test.ts` (suite `core-unit`):
   every pattern fills its 4/4 bar, a seed gives the same bars every time,
   the pitches lie in the domain and the range, and the words.
3. Core `curriculum/curriculum.json`: series 15–19 after series 14, one
   for each new rhythm type, in that order. Tests in
   `packages/core/test/curriculum/curriculum.test.ts` (suite `core-unit`):
   nineteen series; the scale card before series 15 and none before 16–19;
   `nextGroup` from series 14's last group into series 15, and nothing
   after series 19's last; every later series' exercise, for a run of
   seeds on piano and mandolin, laid out by `phraseScene` in Kite 4-369
   and Oval-4-369 without a RangeError.

### Session 56: The later series on the screen, the oracle over the new rhythms, and Demo 8 (V7 S7)

1. Register.
2. App `src/player/exercisePlayer.ts` and `src/app/index.tsx`: the later
   series practised as the others are — a rest lights no head and the
   graph's ball crosses it, a tied note's heads lit once for its whole
   length, Manual Touch's taps choosing notes and never a rest; Next greyed
   on series 19's last group, the program's new end; the dropdown listing
   series 15–19; à la carte's rhythm row offering the new rhythm types.
   Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts` and
   `index.test.tsx` (suite `app-check`), with the fake audio clock.
3. `packages/core/oracle/oracle.test.ts` (suite `core-oracle`): beside
   session 47's phrases, a phrase of rests, dotted notes, ties across the
   beat and the bar line, and sixteenths, beamed and flagged, compared with
   the engine on LilyPond 2.24.2 and 2.26.0 for Kite 4-369 and
   Oval-3-3579. Suite `core-unit` runs unchanged.
4. Add a dated *Demo 8* heading to `docs/planning/feedback.md`: how to run
   it (the web, and the Samsung's development build as in Demo 7), and
   what to look at — the two-bar groups of series 7 and 14 larger, no note
   past its bar line; Next greyed on the program's last group; à la carte's
   Change; the jump to any series and to *Frère Jacques* from the strip;
   series 15–19 with their eighths, rests, dotted notes, sixteenths and
   ties, seen, heard and graphed, on piano and mandolin — and the table for
   the operator to measure the delay from a tap to its sound, whether a
   head is lit before it is heard, and, with the Metronome on, the drift
   over a minute at 1x, on the phone and the web. The operator writes
   Demo 8's feedback under it before session 57.

### Session 57: Write V8's sessions from Demo 8's feedback

1. Register.
2. Read Demo 8 in `docs/planning/feedback.md` (with Demo 5's, 6's and 7's
   tables, if the operator has filled them in), record in
   `docs/planning/solution-plan.md` what it changes and the latency and
   drift measured, and append V8's numbered sessions to this file in full
   (each at most three work steps, every test run named by its suite),
   ending with V8's demo and a plan session that writes V9's. Move V8 out
   of *Later slices*.
   This session writes the plan and nothing else.

### Session 58: A bar with sixteenths at every other bar's size (V8 S1, from Demo 8's feedback)

Demo 8's item 2 (`docs/planning/feedback.md`): on series 18, *Sixteenths*,
the whole staff, heads included, is drawn smaller than on the other
series. Session 57 measured it at half the size of series 4's, every
other series at 0.98–1.01, and found the cause systematic:
`phraseScene` (`packages/core/src/notation/scene.ts`) sets notes apart in
proportion to their time, and where a note's time gives it less room than
its heads and an eighth's gap need (a sixteenth's does) it raises the
spacing of the whole bar, which the screen then fits to the same width.
The operator asked that no other series, nor any added later, shrink so.

1. Register.
2. Core `notation/scene.ts`: in place of the floor that widens every
   note's spacing, each note is set apart by the room its time gives it at
   the spacing, or by the room its own heads, its dot and an eighth's gap
   need, whichever is more, so a short note widens only its own place; a
   bar is as wide as its notes' places. A phrase none of whose notes falls
   short is laid out exactly as now. Tests in
   `packages/core/test/notation/scene.test.ts` (suite `core-unit`): the
   4/4 bar `c'16 c'16 c'16 c'16 c'4 c'4 c'4` in Kite 4-369 and Oval-4-369
   is no wider than one and a half times a bar of four quarters, its notes
   in order, no two notes' boxes overlapping, and its quarters set apart
   as a bar of quarters' are; bars of whole notes, halves, quarters and
   beamed eighths, and a two-bar group at spacing 0.6, as before. And the
   guard, in `packages/core/test/curriculum/curriculum.test.ts` (suite
   `core-unit`): every bar of every series' exercise in `curriculum.json`
   — so a series added later is held to it too — for a run of seeds, on
   piano and mandolin, in all four bundled notations, laid out alone at
   spacing 1, is no wider than 1.1 times a 4/4 bar of four quarters in the
   same notation.
3. Core `notation/scene.ts` and `notation/rhythmGraph.ts`: each line of a
   scene gives its notes' and rests' onsets, in beats, with their x; and
   `rhythmGraphSvg` takes those places, optionally, and draws each beat
   between the places of the onsets about it, so its bars, ball and flash
   stay under the heads where a short note has widened its place; given
   none, the beats are even as now. Tests in
   `packages/core/test/notation/scene.test.ts` and
   `packages/core/test/notation/rhythmGraph.test.ts` (suite `core-unit`):
   the sixteenths bar's onsets at its heads' x; the graph's attack for each
   sixteenth under its head; even beats with no places given, unchanged.
4. App `src/app/index.tsx` and `src/layout/centreBar.ts`: `staffMeasure`
   hands the line's onsets, moved with the heads as `centreBar` moves
   them, to the rhythm graph. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` and `centreBar.test.ts` (suite
   `app-check`): on a 360 by 640 window series 18's measure is drawn at
   series 4's scale or within a tenth of it, every head between its own
   bar lines, the graph's lit bar for each sixteenth under its head; series
   4's measure and graph as before; centring moves the onsets with the
   heads.

### Session 59: The later songs, in the core (V8 S2)

The brief's songs after the series (§1): early on the student holds the
root, then root and fifth, then the roots of I, IV and V, in the melody's
own rhythm while the app plays the melody; from three pitches on they may
take the melody. *Frère Jacques* follows series 3 with the first two
parts; three more songs follow the series whose pitches and rhythms they
need, each typed by hand in C major, 4/4, on the downbeat, and released
CC0 with the repository as *Frère Jacques* is.

1. Register.
2. Core `curriculum/songs.ts`: `Part` grows `roots` (the roots of I, IV and
   V under the melody, in its rhythm or in halves and wholes) and `melody`
   (the student plays the melody while the app plays the roots); a song
   lists the parts it offers, the root always among them, and
   `songParts(id)` gives them in that order; `songIn` gives, for `melody`,
   the roots as the app's voice and the melody as the student's, and fits
   the octave over every voice the song has. Tests in
   `packages/core/test/curriculum/songs.test.ts` (suite `core-unit`):
   *Frère Jacques* offers root and root and fifth, as now; a song's
   `melody` part gives the roots as the app's voice; a part a song does not
   offer is a RangeError naming it.
3. Core `curriculum/songs.ts`: *Mary Had a Little Lamb* after series 7,
   *Yankee Doodle* after series 15 (Eighths) and *Ode to Joy* after series
   17 (Dotted rhythms), each with the root, root and fifth, the roots of I,
   IV and V and the melody, its source and licence noted. The song gate
   widened: the root part one pitch, root and fifth two, the roots at most
   the three roots of I, IV and V; the student's parts use only the note
   values, dots, rests and ties the series up to the song's teach, taken
   from each series' rhythm type, so the later series count; the melody
   offered only from series 5 on (three pitches). Tests in
   `packages/core/test/curriculum/songs.test.ts` and
   `packages/core/test/curriculum/curriculum.test.ts` (suite `core-unit`):
   the gate over every song; each new song in each of piano's and the
   mandolin's three keys in range; `programPlaces()` twenty-three places
   with each song after its series; `nextGroup` from series 7's, 15's and
   17's last group into its song, and from the song's last into the next
   series.

### Session 60: The later songs on the screen (V8 S3)

1. Register.
2. App `src/settings/settingsStore.ts`: the part kept for the song may be
   `roots` or `melody`; a part the song played does not offer is read
   back as its root. Jest tests in
   `apps/trainer/__tests__/settingsStore.test.ts` (suite `app-check`).
3. App `src/app/index.tsx` and `src/player/exercisePlayer.ts`: the
   **Part** chip steps through the song's parts in its order — Root, Root
   and fifth, Roots (I, IV, V), Melody — showing only those it offers; the
   app's voice on the upper staff and the student's under it, with
   **Melody** the roots above and the melody below, *Listen* sounding both
   and *Your turn* the app's voice alone; the dropdown listing the four
   songs after their series; **Next** and **Back** through each song as
   through *Frère Jacques*; a song's group drawn at session 58's size,
   *Yankee Doodle*'s and *Ode to Joy*'s eighths and dots included. Jest
   tests in `apps/trainer/__tests__/index.test.tsx` and
   `exercisePlayer.test.ts` (suite `app-check`), with the fake audio clock:
   Next from series 7's last group shows *Mary Had a Little Lamb*; the Part
   chip offers four parts there and two on *Frère Jacques*; with Melody,
   Your turn sounds the roots alone and lights the melody's heads in their
   time.

### Session 61: The pack's clef and key signature, drawn by the core (V8 S4)

Left out of the practice staff since Demo 1, by the operator's choice,
until the key lesson. Of the bundled packs Oval-3-3579 and Oval-3-48
enable the dozenal clef and Oval-4-369 a key signature in the
`notehead-chords` style, its scale from the tonic with a separator after
it; Kite 4-369 enables neither. The engine's drawing of them, read from
its source at the pinned ref (`v1.2.0`) and the fixtures' `.ly` files, is
the reference; the oracle compares them in session 65.

1. Register.
2. Core `pack/`: the loader reads the pack's `clef` and
   `keys.keySignature` into the `Notation`, typed, enabled or not, and
   refuses with the typed error a kind or style the core does not draw.
   Tests in `packages/core/test/pack/notation.test.ts` (suite
   `core-unit`): each bundled pack's clef and key signature as its config
   gives them; an unknown clef kind and key signature style refused,
   named.
3. Core `notation/scene.ts` and `notation/svg.ts`: `phraseScene` given
   `signature: true` draws, before the first bar of each line, the clef
   where the pack enables it and the key signature of the phrase's key
   where the pack enables it, each with its gutter, as the engine does;
   without it, nothing moves. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`): Oval-3-3579's dozenal clef before the first bar; Oval-4-369's
   key signature of C and of G, its heads at the scale's places and the
   separator after them; Kite 4-369 with neither; the notes after them
   moved on by their width.

### Session 62: The key lesson (V8 S5)

The brief's key lesson in full: the scale on this staff, the pack's key
signature if enabled, the same tune in two keys; with it the clef and the
key signature come onto the practice staff.

1. Register.
2. Core `curriculum/key.ts`: `keyLesson(key, instrument)`, the lesson's
   phrases: the key's scale from its tonic, as the scale card's, and
   *Frère Jacques*' first four bars in the key and in the next of the
   instrument's three keys. Tests in
   `packages/core/test/curriculum/key.test.ts` (suite `core-unit`): C
   major's lesson on piano, its tune in C and G; G major's on the
   mandolin, in G and D; each in the instrument's range.
3. App `src/app/index.tsx` (and `src/layout/fitMeasure.ts` if the fit
   needs it): the scale card before series 1, 8 and 15 grown into the key
   lesson — the scale drawn with the clef and key signature where the pack
   enables them, heard and lit note by note as now; under it the same tune
   in two keys, each with its signature, played on a tap; Next going on
   into the series as from the card — and the practice staff drawing the
   clef and key signature before its first bar where the pack enables
   them, the room for them taken so a bar keeps its size within a tenth.
   Jest tests in `apps/trainer/__tests__/index.test.tsx` (suite
   `app-check`): the lesson before series 1 in Oval-4-369 shows the key
   signature and in Kite 4-369 none; a tap on each tune plays it; Next
   from it opens series 1; series 4's bar on a 360 by 640 window within a
   tenth of its size before.

### Session 63: A Coming Soon page at notationtrainer.darndestdabbler.org

Inserted after session 62 by the operator's choice (2026-12-05). The
trainer's address is settled, `notationtrainer.darndestdabbler.org`, and
the operator's blog post "The Notion of a New Notation", which is about to
be pointed out on the Music Notation Project's forum, can link it now and keep
the link when V12's web export takes the address over. Until then the
address serves one static page. Nothing in the app changes.

1. Register.
2. `site/index.html`, with `site/trainer.png` a copy of
   `docs/images/trainer.png`: one page with no script, readable on a
   phone and in light and dark, that says the Chromatic Notation Trainer
   is coming soon, says in a sentence what it is (from the README's
   opening), shows the practice screen with the README's caption and alt
   text, and links the source on GitHub and the Configurator at
   `https://configurator.darndestdabbler.org/`.
3. `.github/workflows/pages.yml`, after the Configurator's: deploys
   `site/` to GitHub Pages by hand and on a push to `main` that changes
   `site/**`, with a comment that V12's web export session deploys the web
   build in its place. The README's paragraph saying the web build is not
   hosted yet gains the address and that it shows a Coming Soon page for
   now.

After the session lands, the operator turns Pages on with GitHub Actions
as its source and `notationtrainer.darndestdabbler.org` as its custom
domain (a workflow-deployed site takes its domain from that setting, not
from a `CNAME` file), runs the workflow, adds a CNAME record at DreamHost
from `notationtrainer` to `darndestdabbler.github.io`, and turns on
Enforce HTTPS once GitHub's certificate is issued.

### Session 64: The curriculum map, with progress and reset (V8 S6)

The progress screen (`apps/trainer/src/app/progress.tsx`) says only where
the learner is. It becomes the curriculum map, grown from session 52's
dropdown, with the brief's "got it" progress kept on the device.

1. Register.
2. App `src/settings/settingsStore.ts`: the places the learner has marked
   "got it", by series id and song id, kept on the device with the rest;
   `resetProgress()` clearing the marks and putting the learner back at
   series 1's first group, keeping the instrument, the notation and every
   other setting. Jest tests in
   `apps/trainer/__tests__/settingsStore.test.ts` (suite `app-check`):
   marks kept and read back; an unknown place's mark dropped on reading;
   reset clears the marks and the place and keeps the rest.
3. App `src/app/progress.tsx` and `src/app/index.tsx`: the map lists
   `programPlaces()` in order, the current place marked and each with its
   "got it" mark, a press on a place jumping there as the dropdown does,
   and a **Reset** button asking before it clears; on the practice
   screen a **Got it** button on the strip marks the current place (shown
   marked when it is), and the dropdown shows the marks. Jest tests in
   `apps/trainer/__tests__/progress.test.tsx` and `index.test.tsx` (suite
   `app-check`): the map's places and marks; a press on series 12 opens
   it; Reset asks, then clears; Got it marks series 4 and the dropdown and
   the map show it.

### Session 65: The oracle over the clef, the key signature and the new songs, and Demo 9 (V8 S7)

1. Register.
2. `packages/core/oracle/oracle.test.ts` (suite `core-oracle`): beside the
   phrases there now, Oval-3-3579's dozenal clef, Oval-4-369's key
   signature in C and G (Oval-4-369 under the oracle for these phrases
   alone, V9 widening it to every phrase), and the three new songs'
   melodies and parts in piano's keys, compared with the engine on
   LilyPond 2.24.2 and 2.26.0. Suite `core-unit` runs unchanged.
3. Add a dated *Demo 9* heading to `docs/planning/feedback.md`: how to run
   it (from `apps/trainer`, the web, and the Samsung's development build
   as in Demo 8), and what to look at — series 18 at the others' size and
   its graph under its heads; the three new songs and their parts, Roots
   and Melody among them; the key lesson before series 1, 8 and 15, and
   the clef and key signature on the practice staff in the notations that
   enable them; the curriculum map with Got it and Reset — on piano and
   mandolin, and the table for the operator to measure the delay from a
   tap to its sound, whether a head is lit before it is heard, and, with
   the Metronome on, the drift over a minute at 1x, on the phone and the
   web. The operator writes Demo 9's feedback under it before session 66.

### Session 66: Write V9's sessions from Demo 9's feedback

1. Register.
2. Read Demo 9's completed form, `docs/planning/feedback/demo-9.form.json`
   (its `status` `"submitted"`; each answer at `sections[].fields[].value`,
   as *Demo feedback through the Form App* in
   `docs/planning/solution-plan.md` says), write a summary of its answers
   and measurements under Demo 9's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what it changes and the
   latency and drift measured, and append V9's numbered sessions to this
   file in full (each at most three work steps, every test run named by
   its suite), ending with V9's demo and a plan session that writes V10's.
   V9's demo step adds Demo 10's dated heading to `feedback.md` and writes
   `docs/planning/feedback/demo-10.form.json` for the Form App: a dozen to
   two dozen targeted test scenarios, the measurements and the closing
   questions, as that section says. Move V9 out of *Later slices*.
   This session writes the plan and nothing else.

### Session 67: Every place at about the same, large size (V9 S1, from Demo 9's feedback)

Demo 9's item 1 (`docs/planning/feedback.md`): every song test reports
the song's staff drawn too small, as series 18's was, and the operator's
most important change is every staff closer to the same size and
relatively large, two bars at a decent size. Session 57 measured a song's
two-bar group at 0.50 of a one-bar group's size. The cause is in the app:
`apps/trainer/src/app/index.tsx` gives a series' two-bar group
`TWO_BAR_SHARE` and `TWO_BAR_SPACING` but a song's group (`tune` set) the
one-bar share and spacing 1, and fits both of a song's staves, stacked,
to the same width.

1. Register.
2. App `src/app/index.tsx` and `src/layout/fitMeasure.ts`: a song's
   two-bar group drawn as a series' two-bar group is, at its share and
   spacing, both of its staves at one scale, the two staves' height taken
   so neither is cut; every place of the program — a one-bar group, a
   two-bar group, a song with its two staves — drawn with its bars at a
   one-bar group's scale or within a tenth of it on a 360 by 640 window
   and on a desktop window, and no smaller where the height allows.
   Jest tests in `apps/trainer/__tests__/index.test.tsx` and
   `fitMeasure.test.ts` (suite `app-check`): *Frère Jacques* and each of
   the three new songs, in each part, at series 4's scale or within a
   tenth of it on a 360 by 640 window, every head between its own bar
   lines and the graph's lit bar under each head; series 4, 7 and 18 as
   before.
3. The guard, in `apps/trainer/__tests__/index.test.tsx` (suite
   `app-check`): every place `programPlaces()` gives — each series' first
   group and each song in each part, on piano and mandolin, in all four
   bundled notations — drawn at series 4's scale or within a tenth of it,
   so a song or series added later is held to it too.

### Session 68: The song's staves labelled, and the part change fixed (V9 S2, from Demo 9's feedback)

Demo 9's items 2 and 3: with **Melody** and **Roots** the screen does not
say which staff the student plays; and on *Ode to Joy*, changing the Part
away from **Melody** while stopped raised "Cannot read properties of
undefined (reading 'pitch')", because the player keeps the lit note's bar
and note index across the change (`setSongPart`, whose `again()` clears it
only while playing) and the screen reads that note of the new part for the
fingering picture.

1. Register.
2. App `src/player/exercisePlayer.ts` (and `src/app/index.tsx` if the
   cursor needs it): a change of part, key or instrument clears the lit
   note, playing or stopped, and the screen's cursor falls back to the
   group's first note when the lit note is not in its part. Jest tests in
   `apps/trainer/__tests__/exercisePlayer.test.ts` and `index.test.tsx`
   (suite `app-check`): on *Ode to Joy* with Melody, a melody note lit by
   a tap (Manual Touch) and the Part changed to each other part, stopped
   and playing, nothing throws and the fingering picture shows the new
   part's first note; the same on each new song.
3. App `src/app/index.tsx`: each of a song's two staves labelled with who
   plays it — "App" over the app's voice and "You" over the student's
   part, in words, beside or above the staff, not by colour alone — for
   every part, the labels moving with the voices when the part is Melody;
   the series' single staff unlabelled. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): with
   Roots the upper staff labelled App and the lower You; with Melody the
   same labels over the roots and the melody; the staves still at session
   67's size.

### Session 69: The first tap's sound on the web (V9 S3, from Demo 9's measurement)

Demo 9 measured the delay from a tap to its sound on the web at 250 ms
or more for the first note, the first latency figure since Demo 4. The
session finds where the first note's time goes (the audio context's
start or resume, the bank's samples decoded on first use, the first
note's scheduling) and removes what the cause allows.

1. Register.
2. App `src/audio/audioApiPort.ts` and `src/audio/soundBank.ts` (and
   `src/app/index.tsx` where the screen primes the audio): the cause of
   the first note's delay on the web found and written in the file's
   comments; the context started and the instrument's samples decoded
   before the first tap where the browser allows (on the first touch of
   the page, if it needs a gesture), so the first note is scheduled as
   any later one is. Jest tests in
   `apps/trainer/__tests__/audioApiPort.test.ts` and `soundBank.test.ts`
   (suite `app-check`), with the fake audio clock: the first note after a
   tap is scheduled no later than a later note is, nothing decoded on the
   tap's path once the bank is primed, and a page whose context is
   suspended until a gesture resumes it on the first touch.
3. Add to `docs/planning/feedback.md`, under Demo 9's summary, a short
   note of what session 69 found and changed, and the bound it holds the
   first note's scheduling to, for Demo 10's measurement to check.

### Session 70: The packs builder (V9 S4)

Waits for the Configurator release that carries the reference notations
(1.2.0; the Configurator is at 1.1.0 today). If it has not landed when
this session comes up, the operator chooses whether to wait or to take V10
first.

1. Register.
2. `packages/packs`: a new workspace, added to the root `package.json`'s
   `workspaces`, with `build.mjs` building each reference pack (manifest,
   config and LilyPond export) from the Configurator release, recording the
   release it was built from; suite `packs-build` in `dabbler.yaml`
   (`npm run build -w packages/packs` then its tests). Tests in
   `packages/packs/test/build.test.mjs` (suite `packs-build`): each built
   pack loads in the core's `loadNotation`; Kite 4-369 and Oval-4-369 built
   as the bundled fixtures are; a release missing a notation refused, named.
3. The built packs handed to the platform site as its README says, and the
   app's pack screen given their URLs as its suggestions. Jest tests in
   `apps/trainer/__tests__/pack.test.tsx` (suite `app-check`): each
   suggested URL loads its pack through `packStore`.

### Session 71: The packs on the trainer's own site (V9 S5)

Inserted after session 70 by the operator's choice (2026-12-06). Session
70 built the packs for the exploration platform's site, which does not
exist: that repository is private and has no `site/`, so the pack
screen's four suggested URLs load nothing. The operator would rather
retire that repository. The trainer's own site,
`https://notationtrainer.darndestdabbler.org/`, is published from `site/`
by `.github/workflows/pages.yml`, is live (the Coming Soon page, deployed
by hand on 2026-12-06), and GitHub Pages answers with
`Access-Control-Allow-Origin: *`, which the web build's fetch needs. The
packs move there, and after this session nothing in the trainer depends
on the exploration platform.

1. Register.
2. `.github/workflows/pages.yml` publishes `packages/packs/built/` as
   `packs/` beside the contents of `site/`, on a push to `main` that
   changes either, and by hand. Its comment says that the release's web
   export keeps `packs/` when it takes the address over. The packs' site
   becomes `https://notationtrainer.darndestdabbler.org/packs/`. That
   changes `SITE` in `packages/packs/build.mjs` (the built packs rebuilt,
   `node packages/packs/build.mjs --check` passing), the `homepage` of the
   bundled manifests in `packages/core/fixtures/packs/`, and the pack
   screen's suggestions in `apps/trainer/src/pack/packStore.ts`. Tests:
   `packages/packs/test/build.test.mjs` (suite `packs-build`), each built
   manifest's homepage under the new site; `apps/trainer/__tests__/pack.test.tsx`
   and `packStore.test.ts` (suite `app-check`), the suggestions at the new
   site, each loading its built pack, and a choice kept under an old
   platform URL still restored.
3. The exploration platform leaves the trainer. The About screen
   (`apps/trainer/src/app/about.tsx`) links the Configurator,
   `https://configurator.darndestdabbler.org/`, as where to make a
   notation, in place of the platform site, with
   `apps/trainer/__tests__/about.test.tsx` (suite `app-check`). Then the
   docs: `README.md` (the sentence naming the platform as landing page and
   packs' host goes, and the packs are hosted on the trainer's site), and
   `packages/packs/README.md` (the packs published with the site, no
   longer handed over). In `docs/planning/solution-plan.md` the *Done
   when* and the handoff table name the trainer's site, and a dated note
   records the move and that the trainer no longer needs the exploration
   platform. `docs/planning/brief.md` changes to match. Check: `git grep
   exploration-platform` finds it only in the session plan's history, the
   transcripts and the session logs.

After it lands, the push deploys the site with the packs. The operator
confirms `https://notationtrainer.darndestdabbler.org/packs/kite-4-369/manifest.json`
opens in a browser.

### Session 72: Oval-4-369 under the oracle, and Demo 10 (V9 S6)

1. Register.
2. `packages/core/oracle/oracle.test.ts` (suite `core-oracle`):
   Oval-4-369 under the oracle for every phrase there, as Kite 4-369 and
   Oval-3-3579 are, widening session 65's key-signature phrases, compared
   with the engine on LilyPond 2.24.2 and 2.26.0. Suite `core-unit` runs
   unchanged.
3. Add a dated *Demo 10* heading to `docs/planning/feedback.md` (how to
   run it, from `apps/trainer`, on the web and on the Samsung's development
   build; what it shows: sessions 66–72), and write
   `docs/planning/feedback/demo-10.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two dozen
   targeted tests — every place at about the same, large size, a song's
   two staves included; the staves labelled App and You; the part changed
   on each song with a note lit, nothing failing; the first tap's sound on
   the web; the exercises in Kite 4-369 and in Oval-4-369 loaded from the
   trainer's site by URL — on piano and mandolin, the measurements (tap to
   sound on the phone and the web, a head lit before it is heard, drift
   with the Metronome) and the closing questions. The operator fills it
   in and saves the completed copy before session 73.

### Session 73: Write V10's sessions from Demo 10's feedback

1. Register.
2. Read Demo 10's completed form, `docs/planning/feedback/demo-10.form.json`
   (its `status` `"submitted"`; each answer at
   `sections[].fields[].value`), write a summary of its answers and
   measurements under Demo 10's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what it changes and the
   latency and drift measured, and place what Demo 10 asks for ahead of
   V10's sessions, which are written below (74–82, from the operator's
   consultation of 2026-12-06): where its feedback calls for fixes, write
   them as sessions from 74 on (each at most three work steps, every test
   run named by its suite) and move V10's sessions back by as many, their
   text unchanged but for the session numbers they name. Then the gate on
   the touch instrument: where the phone's tap to sound is longer than the
   operator accepts for an instrument that is played (Sol asked for under
   30 ms, Argon for under 35 ms), write a session that brings it down
   before *Touch as an instrument on the screen*, which with *The touch
   instrument plays* waits for it.
   This session writes the plan and nothing else.

### Session 74: Every staff of a configuration at one height, and the fretboard's warning (from Demo 10's feedback)

Demo 10's items 2 and 3 (`docs/planning/feedback.md`). The operator asks
that every staff of one configuration be exactly one height (every 3-6-9
staff one height, every 3-5-7-9 staff one, every 4-8 staff one), the
semitone's and the octave's height about the same across configurations,
the octave allowed a little taller from 4-8 to 3-6-9 to 3-5-7-9. Today
`apps/trainer/src/app/index.tsx`'s `staffMeasure` scales a place's whole
drawing to the width `fitMeasure` gives it, so the staff's height moves
from place to place, within the tenth session 67 allows. And React warns
on the web that it does not recognise the `dataFret` prop: the mandolin
fretboard's marks carry `data-string` and `data-fret`
(`packages/core/src/instruments/fretboard.ts`), which the SVG library
renames, as it did the keyboard's `data-midi` before session 23's fix.
Demo 11 (session 83) tests both. Item 1, one part on the trainer, is
session 78's.

1. Register.
2. App `src/app/index.tsx` and `src/layout/fitMeasure.ts`: a staff's
   scale (pixels to a staff space) set by its notation and the window,
   not by the place: every staff of one configuration drawn at one height
   in every place of the program on a given window, a semitone's height
   within about a tenth across the four bundled notations, the octave no
   shorter from 4-8 to 3-6-9 to 3-5-7-9; a place's bars meeting their
   width by their spacing, up to the share they have, not by shrinking the
   staff. The key lesson's scale and tune keep their own size. Jest tests
   in `apps/trainer/__tests__/fitMeasure.test.ts` and `index.test.tsx`
   (suite `app-check`), the guard over every place `programPlaces()`
   gives, on piano and mandolin, in the four bundled notations, on a 360
   by 640 window and a desktop one: each staff's height in pixels the same
   at every place of its notation; Kite 4-369's and Oval-4-369's staves
   the same height; a semitone's height within a tenth across the four;
   every head between its own bar lines and the graph's lit bar under it,
   as session 67's guard held, which this guard replaces.
3. Core `packages/core/src/instruments/fretboard.ts`: each mark carries
   its string and fret in its id (`id="fret-<string>-<fret>"`), as the
   keyboard's keys carry their pitch, with no `data-` attribute. Tests in
   `packages/core/test/instruments/fretboard.test.ts` and
   `instrument.test.ts` (suite `core-unit`) read the id. A Jest test in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): on piano
   and mandolin, no picture the screen draws from the core (the staff,
   the rhythm graph, the fingering, the metronome, the key lesson's)
   carries a `data-` attribute, so the warning cannot come back.

### Session 75: The practice screen in landscape (V10 S1)

V10 is landscape, the scrolling song and the touch instrument (sessions
75–83), from the operator's consultation of 2026-12-06, mocked up in
rounds and reviewed three times by Sol and Argon: *Landscape, the
scrolling song and the touch instrument* in
`docs/planning/solution-plan.md` records what was decided, and
`docs/planning/mockups/landscape.svg` draws it. The slice makes no
release. It grades nothing and listens to nothing: the brief's scope for
1.0 is unchanged.

The app is locked to portrait. One- and two-bar practice stays as it is,
the bars standing still, Listen then Your turn, on with **Next**, but is
drawn for a wide screen too.

1. Register.
2. `apps/trainer/app.json`: the orientation unlocked. App, new
   `src/layout/landscape.ts`: whether a window is landscape, and the
   landscape screen's regions from its size, as the mockup's frame 1 draws
   them: a top bar of one line, the staff, the rhythm graph under it, the
   instrument's strip, and the transport as a column down the right edge.
   Jest tests in `apps/trainer/__tests__/landscape.test.ts` (suite
   `app-check`): on 640 by 360 and on 800 by 360 the regions fill the
   window and none overlaps another; a portrait window is not landscape.
3. App `src/app/index.tsx` and `src/layout/fitMeasure.ts`: in a landscape
   window the screen is laid out by those regions, the transport the
   column, the banner, the instrument, the Metronome and the place on the
   one line, the measure fitted to the staff's region; in a portrait window
   nothing changes. Jest tests in `apps/trainer/__tests__/index.test.tsx`
   and `fitMeasure.test.ts` (suite `app-check`): on 640 by 360 a two-bar
   group is drawn wider than on 360 by 640, with every control of the
   portrait screen present; on 360 by 640 the screen is as session 67's
   guard holds it.

### Session 76: Everything else in landscape (V10 S2)

1. Register.
2. App `src/app/index.tsx`: in landscape the à la carte rows, the places,
   the instrument list and the menu open as one sheet from the right over
   the stopped screen (the mockup's frame 10), and the scale card fills the
   screen. Jest tests in `apps/trainer/__tests__/index.test.tsx` (suite
   `app-check`): each opens and closes on 640 by 360; opening the sheet
   stops playback, and closing it leaves the place where it was.
3. App `src/app/settings.tsx`, `progress.tsx`, `about.tsx` and `pack.tsx`:
   each read and scrolled on 640 by 360, nothing cut off at the right or
   the bottom. Jest tests in each one's own file under
   `apps/trainer/__tests__/` (suite `app-check`).

### Session 77: The tape (V10 S3)

A song is to run past a fixed playhead. Today the staff and the rhythm
graph are SVG strings drawn again at every lit head and every playhead;
a scroll that is smooth on an old phone draws them once and moves them.

1. Register.
2. Core, new `packages/core/src/notation/tape.ts`: for a phrase laid out
   on one line, its x at any beat, between its onsets, and the line drawn
   with no lit band in it. Tests in
   `packages/core/test/notation/tape.test.ts` (suite `core-unit`): the x at
   each onset is its head's; it never falls as the beat rises, across bar
   lines and across a place a short note has widened; the drawing is the
   same at every beat.
3. App, new `src/layout/Tape.tsx`: the line and the rhythm graph under it
   drawn once and moved by a native-driven transform, so the beat that
   sounds is under a playhead fixed 22% from the left; the lit band and
   the graph's ball are drawn over the tape at the playhead, not into it.
   Jest tests in `apps/trainer/__tests__/Tape.test.tsx` (suite
   `app-check`), with the fake audio clock: the tape's offset at a beat is
   the core's x for it; across a pass the line's SVG is rendered once.

### Session 78: A song played through (V10 S4)

A song loses its value cut into two-bar groups: it is played whole, in
sequence. On a phone two drawn parts cost too much height, so the app's
part is heard and not drawn.

1. Register.
2. App `src/player/exercisePlayer.ts`: a song is one run from its first
   bar to its last after its count-in, Listen then Your turn, the pass
   count counting whole songs; **Next** goes on from the song, **Back** two
   bars back, held to its start. A series is practised in groups as before.
   Jest tests in `apps/trainer/__tests__/exercisePlayer.test.ts` (suite
   `app-check`).
3. App `src/app/index.tsx`: a song is drawn on the tape in both
   orientations, the student's part alone, the app's part sounding as now;
   the two staves and their **App** and **You** labels are removed. Core
   `packages/core/src/notation/rhythmGraph.ts`: the app's part's onsets as
   small ticks along the graph, so an entry after a long note or a rest is
   seen coming. Tests in `packages/core/test/notation/rhythmGraph.test.ts`
   (suite `core-unit`) and `apps/trainer/__tests__/index.test.tsx` (suite
   `app-check`): each song in each part, on piano and mandolin, plays to
   its end with one staff drawn and both parts sounding, a tick at each of
   the app's onsets; session 67's guard holds the song's staff to its size.

### Session 79: The touch instrument in the core (V10 S5)

An instrument to play on the screen, for a learner with none at hand. It
is not a piano keyboard, and it is one layout whatever it shows.

1. Register.
2. Core, new `packages/core/src/instruments/touch.ts`: the layout — two
   rows of buttons in whole tones, the octave's even semitones below and
   its odd ones above, half a button along; four times the usual space
   between one octave and the next, and no other mark of the octave — as
   the buttons of a range in a box, and the button at a point. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`): C4
   to E5 takes nine columns; every point of a button gives its pitch and a
   point in a space gives none; the space before each C and the C sharp
   over it is four times the others.
3. The same file, the buttons drawn, as SVG from the pack, in three faces
   (the mockup's frames 3 to 8): **heads on a staff**, the pack's head at
   its own height on one of two slices of its staff that stand still, the
   octave's lower six semitones and its upper six, the staff taken as
   repeating by the octave; **letters**, the pitch class's letter, spelled
   once from the phrase's key, on a button of the head's colour, filled for
   a solid head and outlined for a hollow one, a pack whose heads have one
   colour taking Kite's sequence of colour and fill, which the core holds;
   **large heads**, the pack's head alone, with the letter in a corner
   unless the pack's twelve heads all differ. A button can be drawn
   pressed, and ringed as a hint. Tests in the same test file (suite
   `core-unit`), in the four bundled notations: in every face no two pitch
   classes' buttons are drawn alike; a slice's lines are the staff's own;
   Oval-4-369's letters are on its colours and Oval-3-3579's on Kite's;
   Kite's large heads carry no letter and Oval-4-369's do.

### Session 80: The phone's tap to sound (from Demo 10's measurements)

The consultation gated the touch instrument on the phone's tap to sound,
the delay from a tap to its note's sound (Sol asked for under 30 ms,
Argon for under 35 ms). Demo 10 measured nothing, and the phone's figure
has never been measured, so this session has the app measure it and
brings it down. Sessions 81 and 82 wait for the operator to accept the
figure; this session's report names it.

1. Register.
2. App `src/audio/audioApiPort.ts` (and `src/app/about.tsx`, where the
   figure is shown): the tap to sound the app can see — the time from a
   touch's down to its note's start on the audio clock, with the audio
   output's reported latency (the context's base and output latency where
   the platform gives them) — measured over the last taps and shown on the
   About screen, on the phone and the web. Jest tests in
   `apps/trainer/__tests__/audioApiPort.test.ts` and `about.test.tsx`
   (suite `app-check`), with the fake audio clock: a tap's figure is its
   scheduling delay plus the reported latency; the screen shows the last
   taps' figure, and none before a tap.
3. App `src/audio/audioApiPort.ts` and `src/app/index.tsx`: the path
   brought under 30 ms where it allows — the note sounded on the touch's
   down, not its release, scheduled at the audio clock's current time with
   no look-ahead, the context created for interactive latency (the lowest
   output latency the phone offers) — each cause found written in the
   file's comments, and the figure the phone shows written under Demo 10
   in `docs/planning/feedback.md` by the operator's reading, or left for
   Demo 11 to measure where it cannot be read before the session closes.
   Jest tests in `apps/trainer/__tests__/audioApiPort.test.ts` and
   `index.test.tsx` (suite `app-check`): a touch's note is scheduled at
   its down with no delay on the fake clock; the context asks for
   interactive latency.

### Session 81: Touch as an instrument on the screen (V10 S6)

1. Register.
2. App `src/settings/settingsStore.ts`: **Touch** as a choice beside the
   instruments, sounding with the piano's bank, and its face kept, heads
   on a staff by default. App `src/app/index.tsx`: with Touch chosen the
   strip is the touch instrument in place of a fingering picture, its face
   chosen in the sheet; its range is fitted to the exercise or the song
   before the count-in and does not move while it plays, as many columns
   as the window holds at the landscape button's width (C4 to E5 on 640 by
   360, C4 to C5 on 360 by 640); a song's part that does not fit is not
   offered with Touch, the screen saying to turn the phone where landscape
   would hold it. Jest tests in
   `apps/trainer/__tests__/settingsStore.test.ts` and `index.test.tsx`
   (suite `app-check`).
3. The hint, on the touch instrument and on the fingering pictures alike:
   the note that sounds is marked in Listen and not in Your turn. Jest
   tests in `apps/trainer/__tests__/index.test.tsx` (suite `app-check`).

### Session 82: The guiano in the core (V10 S7)

The operator's choice of 2026-12-06, after session 81 (*The guiano in
place of the two-row strip* in `docs/planning/solution-plan.md`): Touch
becomes the **guiano**, an instrument for two hands in portrait. Twelve
buttons of the pitch classes on the left; on the right, octave strings
under the thumb. The left hand picks the note's name and the thumb its
octave, as a head's shape and colour give its pitch class and its place on
the staff its octave. It replaces session 79's two rows: a learner learns
one layout.

1. Register.
2. Core `packages/core/src/instruments/touch.ts`: the guiano's layout,
   fitted to a box, in place of the two rows (`touchLayout` goes). The
   twelve buttons are a grid three wide and four high, C at the bottom
   left, rising along each row and then up a row (C C♯ D, D♯ E F, F♯ G G♯,
   A A♯ B). To their right is a column of octave strings, the lowest at
   the bottom. The strings are configurable: the layout takes their
   octaves, so V11 can add or shift strings for an instrument while the
   buttons and the hands stay where they are. The default, and all V10
   uses, is three strings, C3–B3, C4–B4 and C5–B5 (the operator's choice,
   2026-12-06): every part of every song in every key lies within C3 to
   D5. The layout also gives the button or string at a point. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`): on
   a 360-wide phone's box, every button and every string of the default is
   at least 48 points each way; every point of a button or a string gives
   it, and a point in a space gives nothing; the strings' octaves, bottom
   to top, for the default and for four strings from C2.
3. The same file, the guiano drawn as SVG from the pack: the buttons in the
   three faces as now (heads on a staff, letters, large heads), and each
   string a line across its own cell named by its octave (C4–B4). A button
   and a string can each be drawn pressed and ringed as a hint. Tests in
   the same test file (suite `core-unit`), in the four bundled notations:
   in every face no two buttons are drawn alike; the hint rings one button
   and one string.

### Session 83: The guiano on the screen (V10 S8)

1. Register.
2. App `src/app/index.tsx`: with Touch chosen, the guiano stands in
   portrait where the fingering picture is, its face chosen in the
   instrument list as now; in landscape the screen says to turn the phone
   to portrait. Session 81's fitting goes: `src/layout/touchStrip.ts` and
   its tests are removed, every part of a song is offered with Touch, and
   nothing says a part is too wide. The hint rings the button and the
   string of the note that sounds, in Listen and in Manual Touch, and
   nothing in Your turn. Jest tests in `apps/trainer/__tests__/index.test.tsx`
   (suite `app-check`): the guiano in portrait and the message in
   landscape; Yankee Doodle's melody in G offered; the hint's button and
   string in Listen and none in Your turn.
3. App `src/app/index.tsx` (and `src/layout/Tape.tsx` where it must): one
   full bar ahead in portrait (the operator's goal, 2026-12-06). A song's
   tape in a portrait window is set closer, as close as it must be and no
   closer, so that the room from the playhead to the window's right edge
   always holds the song's widest bar. The staff keeps its height, and
   landscape keeps its spacing. Jest tests in
   `apps/trainer/__tests__/index.test.tsx` (suite `app-check`): on 360 by
   640, every song's widest bar fits right of the playhead; on 640 by 360
   the spacing is unchanged.

### Session 84: The guiano plays (V10 S9)

1. Register.
2. A plucked bank: `tools/build-bank.mjs` builds a guitar bank,
   `apps/trainer/assets/sounds/guitar/`, from MS Basic's nylon guitar, one
   sample every three semitones over C3 to B5, as it builds the piano's
   (the mandolin's starts at A♭3, too high for the lowest string), and
   `src/audio/soundBank.ts` carries it. Its `--check` run and a Jest test
   in `apps/trainer/__tests__/soundBank.test.ts` (suite `app-check`):
   every pitch from C3 to B5 is within a semitone of a sample.
3. App, new `src/player/touches.ts`, and `src/app/index.tsx`, the
   operator's rules. A note sounds at once through the `AudioPort` on the
   touch that completes a button and a string, in either order. If that
   touch is a button, the note is struck, with the piano's bank; if it is
   a string, the note is plucked, with the guitar's. Lifting the button
   ends the note. Lifting the string does not: the note rings on, as a
   plucked string does, until the button lifts or the sample ends. With a
   string held, each button pressed sounds a struck note in its octave;
   with a button held, each string touched sounds a plucked one. Every
   held button sounds with every held string, and each touch is drawn
   pressed. Nothing is graded: what is pressed is all the screen shows of
   what the learner played. Jest tests in
   `apps/trainer/__tests__/touches.test.ts` and `index.test.tsx` (suite
   `app-check`), with the fake audio clock: each rule above; a touch
   scheduled with no delay; nothing graded.

### Session 85: Demo 11 (V10 S10)

1. Register.
2. Add a dated *Demo 11* heading to `docs/planning/feedback.md` (how to
   run it, from `apps/trainer`, on the web and on the Samsung, which needs
   a new development build for the unlocked orientation; what it shows:
   sessions 74–84), and write `docs/planning/feedback/demo-11.form.json`
   for the Form App, valid against its `schemas/form-schema.json`, as
   *Demo feedback through the Form App* in
   `docs/planning/solution-plan.md` says: a dozen to two dozen targeted
   tests — one- and two-bar practice in landscape and in portrait; the
   sheet; a song scrolling on the Samsung without a stutter, the head
   under the playhead as it sounds, a full bar ahead in portrait; the
   app's part heard and its ticks seen; the guiano in portrait, its three
   faces in Kite 4-369 and in Oval-4-369; a struck note and a plucked one,
   a pluck ringing on after the thumb lifts, a tune tapped with the thumb
   resting on a string; the message in landscape; the hint in Listen and
   not in Your turn — the measurements (tap to sound on the guiano on the
   phone and the web, a head lit before it is heard, drift with the
   Metronome) and the closing questions. The operator fills it in and
   saves the completed copy before session 86.

### Session 86: The two-thumb guiano in the core (V11 S1)

The operator's consultation of 2026-12-07, after Demo 11 on the phone
(*The guiano for two thumbs* in `docs/planning/solution-plan.md`): the
guiano is played with two thumbs, as a phone's keyboard is, six buttons to
a thumb. Two layouts are built, to be compared on the phone in Demo 12:
the operator's hollow loop and Sol's two rows of six. Session 82's grid
goes.

1. Register.
2. Core `packages/core/src/instruments/touch.ts`: `guianoLayout` takes a
   layout, `loop` or `rows`, in place of the grid. In both, the twelve
   buttons run in a loop, each beside the next and B beside C, and a gap a
   quarter of a button wide splits them six and six.
   - `loop`: three rows. Along the bottom A♯ B, the gap, C C♯ D; D♯ in the
     middle row at the right; along the top, from the right, E F, the gap,
     F♯ G G♯; A in the middle row at the left; the middle empty. A column
     of strings stands on each outer edge, the same strings in both, the
     lowest at the bottom.
   - `rows`: C C♯ D, the gap, D♯ E F along the top; beneath them B A♯ A,
     the gap, G♯ G F♯; beneath those, one row of strings, the lowest at the
     left.

   The layout gives the place of the octave mark, at the meeting of B and
   C. The default strings are four, C3–B3 to C6–B6 (the operator's mockup;
   the exercises reach C6). `guianoAt` gives a point in a space to the
   nearest button or string within a quarter of a button's width, and
   nothing beyond that; what is lit or dimmed never changes it. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`), in
   place of the grid's: on a 360-wide phone's box, every button and string
   of `rows` is at least 48 points each way, and of `loop` at least 44
   wide and 48 high (seven columns and the gap; a keyboard's key is about
   36); in both, every pitch class's button shares an edge with the next
   one's or faces it across the gap, B and C included; six buttons lie
   left of the middle and six right; `loop` has each string twice and
   `rows` once; the strings' octaves for the default and for three from
   C3; every point of a button or a string gives it, a point just outside
   a button gives that button, and the middle of the hollow gives nothing.
3. The same file, the two layouts drawn from the pack: the buttons in the
   three faces as now; a string round, named by its octave's number; the
   octave mark, a small triangle. Beside pressed and the hint's ring, a
   string can be drawn set (the octave chosen, on every cell of that
   string) and a button dimmed, faint with its outline and its head still
   to be seen. Tests in the same test file (suite `core-unit`), in the
   four bundled notations and both layouts: in every face no two buttons
   are drawn alike; a set string is drawn unlike the others, on both edges
   of `loop`; a dimmed button is drawn unlike a lit one and keeps its
   head; the mark is drawn once; the hint rings one button and every cell
   of one string.

### Session 87: Piano mode on the screen, the thumbs' strings and the lockout (V11 S2)

The operator's consultation of 2026-12-08, after session 86: in the two
rows of six a thumb on a button covers the strings below it, so the other
thumb would cross it to reach them. The row of strings is mirrored, so
each thumb has its own; and while a thumb holds a button or a string, a
touch it cannot be making is ignored. The operator dropped the hollow
loop the same day: the two rows of six are the guiano, with no layout to
choose.

1. Register.
2. Core `packages/core/src/instruments/touch.ts`: the hollow loop goes,
   with `GuianoLayoutName` and the layout argument of `guianoLayout`, and
   the two rows of six are its only layout. Their strings run mirrored, the lowest at both outer edges and the highest once in
   the middle (3 4 5 6 5 4 3 for the default four). Every button and
   every cell of a string has a side, left or right of the gap, and the
   middle string has none: a thumb's own cells. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`), the
   loop's tests removed and every test on the two rows alone: on a
   360-wide phone's box every button at least 48 points each way and every
   string at least 44 wide and 48 high; each string but the highest twice,
   the lowest at the edges, and the highest once in the middle; for the
   default and for three from C3; the six buttons left of the gap on the
   left side and the six right of it on the right; the middle string on
   neither. The app's one call of `guianoLayout` (`src/app/index.tsx`) and
   its guiano tests in `index.test.tsx` follow: the strings drawn
   3 4 5 6 5 4 3.
3. App `src/player/touches.ts`: piano mode, the operator's default
   (Demo 11), and the lockout. A string's touch sets the octave, which
   stays set until another string is touched; C4–B4 is set at first. A
   button's touch sounds its note at once, struck, with the piano's bank,
   in the octave set as the touch lands; lifting the button ends the
   note. A string touched while a button is held changes no note that is
   sounding (Sol's rule). Session 84's rules, a note on the touch that
   completes a pair, go. The lockout, a rule checked as each touch lands,
   nothing dimmed or redrawn for it: a button touched while another
   button on its side is held is ignored (one thumb cannot be pressing
   two); a button on the other side ends the held note and sounds its own,
   so a run passing from one thumb to the other drops no note; strings
   alike; and while a string on one side is held, that side's buttons are
   ignored. The middle string belongs to neither side and locks nothing.
   Jest tests in `apps/trainer/__tests__/touches.test.ts` (suite
   `app-check`), with the fake audio clock: each rule above; B held by the
   left thumb and C touched by the right before B lifts, C sounding and B
   ended; a touch scheduled with no delay.
4. App `src/app/index.tsx`. In portrait the guiano takes the window's whole width,
   as a keyboard does, about a keyboard's height, the score above it; the
   set string is drawn set. In landscape the screen still asks for
   portrait. The hint, in Listen and in Manual Touch, rings the lit
   note's button, and its string only when its octave is not the one set
   (the operator's octave hint, Demo 11). Each touch is given its cell's
   side. Jest tests in `apps/trainer/__tests__/index.test.tsx` (suite
   `app-check`): the two rows drawn across the window's width; a string
   tapped and
   then a button sounds the note in that octave; a same-side button
   ignored while one is held; the string ringed only when the octave
   differs; the message in landscape.

### Session 88: Guitar mode, single notes and chords (V11 S3)

The operator's choice of 2026-12-08: two guitar modes. In *Guitar* a held
button frets one note, under the lockout; in *Guitar chords* the buttons
fret any number of notes, a pluck sounds them all and clears the
fretboard, so a chord is built afresh before each strum, which the
operator sees as a lesson in itself.

1. Register.
2. `tools/build-bank.mjs` builds the piano's and the guitar's banks up to
   B6, for the fourth string. Jest tests in
   `apps/trainer/__tests__/soundBank.test.ts` (suite `app-check`): every
   pitch from C3 to B6 within a semitone of a sample in both banks.
3. App `src/player/touches.ts`. *Guitar*: a held button frets its pitch
   class and sounds nothing by itself; a string's touch plucks, with the
   guitar's bank, the fretted note in that string's octave; the note rings
   on after the string lifts, until its button lifts or its sample ends.
   Session 87's lockout holds, its side rule turned about: while a button
   on one side is held, that side's strings are ignored, the string being
   the other thumb's. *Guitar chords*: a button's touch toggles its fret
   on or off, as many times as the player likes before the strum, so a
   fret set by mistake is taken off again; any number are fretted at
   once, and a fret sounds nothing; a string's touch plucks every
   fretted note in that string's octave and clears every fret; the notes
   ring until their samples end or the next pluck; no lockout. Nothing
   rests on a held string in any mode, so Demo 11's held string that
   stopped after some seconds has no rule left to break. Jest tests in
   `apps/trainer/__tests__/touches.test.ts` (suite `app-check`), with the
   fake audio clock: each rule of both modes; a chord of three plucked
   together; a fret toggled on and off again not plucked; the frets clear
   after a pluck; a second pluck ends the first
   chord.
4. App `src/settings/settingsStore.ts` and `src/app/index.tsx`: the mode,
   one of *Piano*, *Guitar* and *Guitar chords*, a stored setting chosen
   in the instrument list, *Piano* by default; a fretted button drawn
   pressed in *Guitar chords* until the pluck. Jest tests in
   `settingsStore.test.ts` and `index.test.tsx` (suite `app-check`): the
   mode kept and read back, a mode not understood read as *Piano*; a chord
   fretted, drawn, plucked and cleared on the screen.

### Session 89: The instrument named PitchOct in code (V11 S4)

The operator's choice of 2026-12-08, after session 88, with Sol's and
Argon's advice: the two-thumb instrument is the **PitchOct** (one thumb
gives the pitch class, the other the octave, true of every mode), not the
guiano, which calls to mind a guitar with piano keys, plays like neither
and is a surname. Players still see it as *Touch*: nothing on the screen
changes. Nothing is released, so the code takes the name now. Behaviour
is unchanged; every test passes as before under the new names.

1. Register.
2. Core `packages/core/src/instruments/touch.ts` and
   `packages/core/src/index.ts`: every name of the instrument becomes
   PitchOct's (`Guiano` to `PitchOct`, `GuianoSide` to `PitchOctSide`,
   `guianoLayout`, `guianoAt` and `guianoSvg` to `pitchOctLayout`,
   `pitchOctAt` and `pitchOctSvg`, `GUIANO_STRINGS` to
   `PITCH_OCT_STRINGS`, and the rest alike), the drawing's ids
   `guiano-…` becoming `pitch-oct-…`, and its comments. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`)
   follow the names, and no name, id or comment in the core says guiano.
3. App: `src/player/touches.ts` (`GuianoTarget`, `GuianoTouches` and
   `guianoTouches` to PitchOct's), `src/app/index.tsx` (its uses, the
   view's `testID` and style, its comments), and the comments in
   `src/audio/soundBank.ts`, `src/settings/settingsStore.ts` and
   `tools/build-bank.mjs`. Jest tests in `touches.test.ts`,
   `index.test.tsx` and `soundBank.test.ts` (suite `app-check`) follow
   the names, and no name, id or comment in the app or `tools/` says
   guiano. What a player sees and hears is as it was. The records of
   sessions before this one, their transcripts, the feedback forms and
   the decisions written in `docs/planning/solution-plan.md` keep the
   old word, as history.

### Session 90: The crisper hint and the pass's toggle (V11 S5)

1. Register.
2. The crisper hint (Demo 11: on the PitchOct a note's button and string
   lit visibly after it sounded). Core `touch.ts`: the PitchOct's drawing
   no longer changes with what is pressed, set, ringed or dimmed; a second
   function gives those marks alone, to be drawn over it. App
   `src/app/index.tsx` draws the marks over the standing drawing, the ring
   moved in the note's own time as a head is lit. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`): the
   drawing is the same whatever is pressed, set, ringed or dimmed, and
   the marks hold each. Jest tests in `index.test.tsx` (suite
   `app-check`), with the fake audio clock: through a Listen pass the
   PitchOct's drawing is given to the screen once, and the ring is on each
   note's button at that note's time.
3. The pass's words a toggle (Demo 11: no way to change between Listen
   and Your turn by hand). App `src/player/exercisePlayer.ts` and
   `src/app/index.tsx`: a tap on the pass's words stops what is playing
   and goes to the group's other pass, Listen to Your turn or back. Jest
   tests in `exercisePlayer.test.ts` and `index.test.tsx` (suite
   `app-check`): the tap from each pass, stopped and playing; the loop
   carries on from the pass chosen.
4. The modes named by what the thumbs do (the operator's choice of
   2026-12-08, after session 88): *Piano* becomes *Strike*, *Guitar*
   *Pluck* and *Guitar chords* *Strum*, each listed with the comparison
   after it: Strike (like a piano, one note at a time), Pluck (like a
   unitar: fret a note, pluck a string), Strum (like a guitar: fret a
   chord, strum it). No product's name is used. App
   `src/settings/settingsStore.ts` and `src/app/index.tsx`: the names and
   the instrument list's entries, the " mode" suffix gone; each mode keeps
   its sound and its stored value (`'piano'`, `'guitar'`,
   `'guitar-chords'`), so a setting already kept reads back the same.
   Jest tests in `settingsStore.test.ts` and `index.test.tsx` (suite
   `app-check`) follow the names, and each stored value still reads back
   as its mode.

### Session 91: Assistance on the PitchOct (V11 S6)

Two settings, each chosen by itself in the instrument list (the operator,
2026-12-07). They act in Your turn; Listen and Manual Touch keep the hint.
No touch is ever moved to another button because of them.

1. Register.
2. Core, new `packages/core/src/instruments/assist.ts`: the next note of
   a part at a time, the note whose start is nearest, so that a tap near
   a note's start belongs to that note and the octave is ready before the
   tap; and the pitch classes of a key's scale. Tests in
   `packages/core/test/instruments/assist.test.ts` (suite `core-unit`):
   before the first note, midway between two notes, across a rest and
   after the last; each major and minor key's seven.
3. The buttons' setting (`src/settings/settingsStore.ts`,
   `src/app/index.tsx`), one of four. *All*: as now. *In the key*: the
   buttons outside the key's scale are dimmed and still sound, and the
   next note's button is never dimmed. *Next note marked*: the next
   note's button is ringed and every button sounds (Sol's and Argon's
   addition). *Next note only*: every other button is dimmed and sounds
   nothing, nor frets in a guitar mode; its name in the list says it is rhythm practice. Jest tests in
   `settingsStore.test.ts` and `index.test.tsx` (suite `app-check`): each
   setting's buttons at a note in the key and at one outside it; a dimmed
   button sounding in *In the key* and silent in *Next note only*; nothing
   marked in *All*.
4. The octave's setting, one of three, listed in the order a learner
   moves through them (the operator, 2026-12-08: *The octave's aids on by
   default* in `docs/planning/solution-plan.md`). *Automatic*: in piano
   mode the octave is set from the next note, as LilyPond's relative
   pitches read an octave from context; the strings are still drawn, the
   octave set drawn set and the next note's string ringed, and a string's
   touch changes nothing: a string of another octave is outlined in red,
   and a toast says the octave is automatic, so the strings are off. In
   both guitar modes *Automatic* draws the row of strings as one strum
   line across the bottom, each string's octave number grey behind it
   about where its string stands; a touch anywhere on the line plucks in
   the next note's octave, and the line has no side and locks nothing.
   *Hinted*, the default: the next note's string is ringed when its octave
   is not the one set. *By hand*: as now. Jest tests in the same files
   (suite `app-check`): *Hinted* by default and a setting not understood
   read as *Hinted*; each setting across a run over B and C; in
   *Automatic* a button sounds the next note's octave with no string
   touched, and a string touched is outlined in red, changes nothing and
   brings the toast; in a guitar mode's *Automatic* a touch at either end
   of the line plucks in the next note's octave, the grey numbers drawn.

### Session 92: Adaptive rhythm on the PitchOct (V11 S7)

The operator's choice of 2026-12-07, which changes *nothing is graded*:
the PitchOct may wait for the right note. Nothing is scored and nothing is
kept.

1. Register.
2. App `src/player/exercisePlayer.ts`: the rhythm is fixed, as now, or
   adaptive. An adaptive Your turn has no clock: it stands on the part's
   first note, lit, and each note played on the PitchOct that is the note
   it stands on, pitch class and octave, moves it to the next, rests
   passed over (in *Guitar chords*, a pluck that sounds that note and no
   other: strict, the operator's word; a wrong fret is toggled off and
   the string plucked again); any other note changes nothing. After the last note the
   pass ends as a fixed one does and the loop carries on. It has no
   count-in and no click, and a song's other voice is not heard. Listen
   is always fixed. Jest tests in `exercisePlayer.test.ts` (suite
   `app-check`): the right note, a wrong one, the right pitch class in
   the wrong octave, a rest, the last note, a pluck in *Guitar chords*
   with the right note and a wrong fret moving nothing, and a fixed pass
   unchanged.
3. App `src/settings/settingsStore.ts` and `src/app/index.tsx`: the rhythm
   is a stored setting, offered with Touch alone. Each note the PitchOct
   sounds is given to the player; the rhythm graph's playhead and a
   song's tape stand at the note waited for and move as it is played;
   session 91's next note is the note waited for. Jest tests in
   `settingsStore.test.ts` and `index.test.tsx` (suite `app-check`): a tune
   played note by note at any pace reaches its end; a wrong note sounds
   and moves nothing; the setting is not offered with the piano or the
   mandolin.

Scoring how well the notes and the rhythm were played, and moving a
learner from adaptive to fixed and faster, are for a later slice.

### Session 93: Demo 12 (V11 S8)

1. Register.
2. Add a dated *Demo 12* heading to `docs/planning/feedback.md` (how to
   run it, from `apps/trainer`, on the web and on the Samsung; what it
   shows: sessions 86–92), and write
   `docs/planning/feedback/demo-12.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two
   dozen targeted tests. The two rows of six, with one tune: played
   with the eyes on the score; B4 C5 D5 C5 B4 at 90 to 120 beats a minute
   with the octave by hand; the strings with the phone's case on and off,
   in one hand and in two; a short unfamiliar phrase with every aid off,
   after practice with them on. Then piano mode, guitar mode and guitar chords; the lockout (a run
   passing between the thumbs, a same-side slip ignored); each of
   the buttons' settings and the octave's, with whether *Hinted* or
   *Automatic* is the better start for a beginner; the hint in Listen, on the
   note; the pass's words tapped; a tune in adaptive rhythm. The
   measurements (tap to sound on the PitchOct, on the phone and the web; a
   button ringed before its note is heard) and the closing questions:
   the two rows kept as they are or changed; three strings or four;
   whether landscape is wanted, the rows split in two with a row of
   strings 3 to 6 under each half. The operator fills it
   in and saves the completed copy before session 94. `README.md`'s table
   of slices is brought up to date: V11 the PitchOct for two thumbs, the
   instruments V12, the program files V13 and the release V14.

### Session 94: Write V12's sessions from Demo 11's and Demo 12's feedback

1. Register.
2. Read the two completed forms, `docs/planning/feedback/demo-11.form.json`
   and `demo-12.form.json` (each with its `status` `"submitted"`; each
   answer at `sections[].fields[].value`). Demo 11's answers about the
   PitchOct's grid and its struck and plucked notes are answered by V11 and
   are summarised as such. Write a summary of each form's answers and
   measurements under its heading in `docs/planning/feedback.md`, record
   in `docs/planning/solution-plan.md` what they change and the latency
   and drift measured, and append V12's numbered sessions to this file in
   full (each at most three work steps, every test run named by its
   suite): first whatever the forms ask of the PitchOct;
   then the instruments, each picture laid out for the landscape strip
   and the portrait screen alike; ending with V12's demo, whose step adds
   Demo 13's heading and writes
   `docs/planning/feedback/demo-13.form.json`, and a plan session that
   writes V13's. Move V12 out of *Later slices*.
   This session writes the plan and nothing else.

### Session 95: Room for the PitchOct (V12 S1, from the V11 build's feedback)

The V11 build's feedback, read in session 94 on Demo 11's form: "get rid
of the rhythm bar, tighten up the media buttons vertically (that aren't
pressed that much) and then increase the vertical size and spacing of the
PitchOct buttons." The rhythm graph goes while Touch is chosen; with the
piano and the mandolin it stays (*The V11 build's feedback* in
`docs/planning/solution-plan.md`).

1. Register.
2. Core `packages/core/src/instruments/touch.ts`: `pitchOctLayout` puts
   a space between the two rows of buttons and between the lower row and
   the row of strings (or the strum line), a fifth of a row's height; the
   buttons and strings keep their widths. `pitchOctAt` keeps its meaning:
   a point in a cell gives it, and a point in a space gives the nearer
   cell above or below, within the reach it has now. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`): on
   a 360-wide phone box of the app's new height, every button and string
   at least 60 points high, at least 12 points between rows; every point
   of a cell still gives it; a point in a space gives the nearer cell; the
   mark still where B meets C.
3. App `src/app/index.tsx`. With Touch chosen, in portrait: the rhythm
   graph is not drawn, under the bars nor on a song's tape (its ticks
   with it), and the count-in's digit is drawn over the staff in its
   place; the transport's buttons are smaller, 48 to 40 and the large
   64 to 52, its padding halved; and the PitchOct's height is taken from
   the room freed, its rows at least 60 points high. With the piano and
   the mandolin the graph and the transport's padding are as now. Jest
   tests in `apps/trainer/__tests__/index.test.tsx` (suite `app-check`):
   no rhythm graph with Touch, on a series and on a song, and one with the
   piano and the mandolin; the count-in's digit shown with Touch; the
   PitchOct's buttons at least 60 high on a 360-wide window.

### Session 96: The notes even and the octave automatic (V12 S2, from the V11 build's feedback)

The operator heard the notes from B4 to C5 sound off, C and D♯ above all,
"almost like the pitches are off and perhaps a different instrument
sound". Session 94 read the banks: every sample within 12 cents of its
pitch, but the piano's C5 and D♯5 about 3 dB louder than their
neighbours, its A5 about 7 dB quieter, and the guitar falling about 18 dB
over its range. And outside Your turn the automatic octave read the
octave only from a lit note, so B4 then C sounded C4.

1. Register.
2. `tools/build-bank.mjs` levels every sample of a bank to one loudness,
   its first second's RMS brought to the bank's target, and its `--check`
   fails a bank with a sample more than 1.5 dB from the bank's median;
   the piano's, the guitar's and the mandolin's banks are rebuilt. The
   change of timbre between the soundfont's zones is not touched. Checks:
   `node tools/build-bank.mjs --check --instrument piano`, and the same
   for `guitar` and `mandolin`. Jest tests in
   `apps/trainer/__tests__/soundBank.test.ts` (suite `app-check`) pass as
   before: every pitch from C3 to B6 within a semitone of a sample.
3. Core `packages/core/src/instruments/assist.ts`: the relative octave, a
   pitch class placed within a tritone of the last note played, as
   LilyPond's relative pitches are, upward on a tritone. Tests in
   `packages/core/test/instruments/assist.test.ts` (suite `core-unit`):
   B4 then C gives C5; C5 then B gives B4; E4 then B♭ gives B♭4 (a
   tritone, upward); F♯4 then C gives C5; and a first note, with none
   played before it, in the octave set.
4. App `src/app/index.tsx` and `src/player/touches.ts`: *Automatic* acts
   in every pass and when stopped: in Your turn from the next note, as
   now; where a note is lit, from it; and otherwise relative to the last
   note the PitchOct sounded. Jest tests in `touches.test.ts` and
   `index.test.tsx` (suite `app-check`), with the fake audio clock: B4 C5
   D5 C5 B4 played stopped, with *Automatic* and no string touched,
   sounds those five pitches, in *Strike* and in *Pluck*; Your turn still
   follows the next note.

### Session 97: The pack's lines as the pack draws them (V12 S3, from the operator's consultation)

The operator (2026-12-08): the PitchOct must show the heads faithfully,
its ledgers drawn as the imported configuration says. The session was
planned to read the staff's and ledgers' `lineDefaults` and
`lineOverrides`, which Kite-4-369 and Oval-4-369 carry (staff lines at
`thicknessPct` 20, ledgers at 40 with `widthMultiplier` 2 and
`roundedEnds`). Planning it found them retired: the Configurator retired
those settings in 1.1.0 (its session 34), and at v1.1.0 and v1.2.0, the
tags the packs are built with, its CHANGELOG says none of them is read,
its preview draws ledgers 0.2 staff spaces thick and 1.5 head widths long
(`cnb-ledger-set.js`), its export writes no line settings, and the engine
leaves LilyPond's defaults. The core's `svg.ts` and the PitchOct already
draw exactly so; the two packs carry the fields only as leftovers. The
operator chose (2026-12-09) to confirm and record that, not to draw the
leftover fields (*The Real Staff PitchOct* in
`docs/planning/solution-plan.md`).

1. Register.
2. Core `packages/core/src/pack/notation.ts`: its header comment and the
   `Staff` and `Ledgers` types say the four retired settings are not read.
   No code change. Test in `packages/core/test/pack/notation.test.ts`
   (suite `core-unit`): Kite-4-369's config, which carries them, loads to
   the same Notation as without them, and a malformed value in them is not
   refused.
3. Core `packages/core/src/notation/svg.ts`: its header comment says a
   pack's retired line settings are not drawn, so every pack's lines are
   the engine's. No drawing change. Test in
   `packages/core/test/notation/svg.test.ts` (suite `core-unit`):
   Kite-4-369's staff lines 0.1 staff spaces thick and its ledgers 0.2
   thick and 1.5 head widths long, black, without round caps, in a scene
   and in a phrase.
4. The finding recorded here and in *The Real Staff PitchOct* in
   `docs/planning/solution-plan.md`.

### Session 98: The Real Staff PitchOct (V12 S4, from the operator's consultation)

The operator's sketches of 2026-12-08, the mockup of all four packs and
Sol's and Argon's advice (*The Real Staff PitchOct* in
`docs/planning/solution-plan.md`): the PitchOct's twelve buttons become
one real staff of the pack, its heads climbing it at their true heights,
over the octave strings as now.

1. Register.
2. Core `packages/core/src/instruments/touch.ts`: `pitchOctLayout` lays
   the twelve buttons out as hexagons, pointed at top and bottom, in two
   rows of six: G♯ A A♯ B C C♯ along the bottom and D D♯ E F F♯ G along
   the top, half a hexagon to the left and a tritone over it. The rows are
   tilted so that each step right climbs one semitone's height: the same
   tilt for every pack, about 7.6°, the hexagons regular. The right
   thumb's half (B C C♯ and F F♯ G) sits a little further right, its seam
   about 4 points wider than the others at 360 points wide; the octave
   mark is a small triangle under the seam where B meets C. The thumbs'
   halves are G♯ A A♯ D D♯ E on the left and the rest on the right, and
   the lockout keeps its rule with these sides. `pitchOctAt`: a point in a
   hexagon gives it; a point in a seam, or within a quarter of a
   hexagon's width outside the face, gives the nearest; a point in an
   empty corner beyond that, nothing; a touch's half is its hexagon's. The
   strings and the strum line stay as they are, under the face. Tests in
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`): on
   a 360-wide box, each step along a row climbs one semitone's height and
   the top row stands six semitones over the bottom; every hexagon at
   least 48 points wide; every point of a hexagon gives it; a point in a
   seam the nearer; a point in an empty corner beyond reach nothing; the
   mark between B and C; the halves and the lockout.
3. Core `src/instruments/touch.ts`, `pitchOctSvg`: the staff face is one
   staff of the pack across the whole face, behind the hexagons: every
   line of the score's staff, the outermost included, at its true height
   and unbroken from edge to edge through the seams; each head at its
   pitch's height in the window G♯ to G around the staff's middle, with
   the ledgers the pack gives it, every line drawn as the score draws it
   (at the engine's defaults, session 97), so that each head, line and
   ledger is as the score shows it.
   The hexagons are pale with white seams and no outline. The letters face
   is upright letters, and the large-heads face the head centred and
   sized to the hexagon's inside, both without staff lines. The strum line
   (Pluck and Strum with the octave automatic), the strings shown as one,
   stays a wide grey band almost a string's height, never a thin line,
   so that it cannot be read as a line of the staff. What is pressed, set,
   ringed or dimmed follows the hexagon's outline. Tests in
   `touch.test.ts` (suite `core-unit`): for each bundled pack, the staff
   face's lines exactly the score's staff lines, and each head's ledgers
   the scene's, at the score's thickness; the strum line at least four
   fifths of a string's height; the letters and heads faces without staff
   lines.
4. App `src/app/index.tsx` and `src/player/touches.ts`: the PitchOct's
   height is the hexagon face's (about 20 points more than session 95's,
   taken from the staff's room above it), in landscape the face at its
   portrait width rather than stretched; touches go through the new
   `pitchOctAt`. Jest tests in `index.test.tsx` and `touches.test.ts`
   (suite `app-check`): a tap at each hexagon's centre sounds its pitch
   class; a tap in the seam between A♯ and B the nearer; a tap in an empty
   corner nothing; the lockout across the new halves; the PitchOct, the
   staff, the tape and the transport fit a 360×640 window in portrait.

### Session 99: The compact portrait screen (V12 S5, from the operator's review of session 98)

The operator, looking at the phone after session 98 (2026-12-09): the
portrait practice screen is about 740 points tall by its styles' own
sizes, against a 360×640 window, so it scrolls; the app's title and the
banner's lines take much of that, and the transport's buttons, drawn with
the system's emoji symbols (⏮ ▶ ⏭), look dated on Android.

1. Register.
2. App `src/app/index.tsx`, the top of the portrait screen: the app's
   title and the banner give way to one line, the series' description,
   summarising what the banner said, between the top and the staff, with
   a gear button beside it that opens the series' settings as a popup
   (what *Change* and the menu open today), the app's settings reached
   by a link in it; the *Got it*, *Part* and *Key* chips on one line. The
   rhythm graph stays as session 95 left it: none with Touch in portrait.
   Landscape is unchanged. Jest tests in `index.test.tsx` (suite
   `app-check`): the description line and the gear in portrait, the popup
   opening and closing and reaching the app's settings; the chips on one
   line; and, by the styles' own sizes, the title line, the chips, the
   staff or the tape, the instruction, the PitchOct and the transport fit a
   360×640 window in portrait, with Touch and with the piano.
3. App `src/app/index.tsx`, the transport: each button's glyph drawn as
   an SVG icon (back, play and pause, next, and the rest), the same in
   portrait and landscape, at the sizes session 95 gave them, in place of
   the emoji text. Jest tests in `index.test.tsx` (suite `app-check`):
   every transport button draws its icon and no emoji text, each keeping
   its accessible name, and the play button's icon turning to pause while
   playing.

### Session 100: Demo 13 (V12 S6)

1. Register.
2. Add a dated *Demo 13* heading to `docs/planning/feedback.md` (how to
   run it, from `apps/trainer`, on the web and on the Samsung; what it
   shows: sessions 95–99), and write
   `docs/planning/feedback/demo-13.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two
   dozen targeted tests, the only form of this demo. Every test's **Do**
   first says how to set the app up — the instrument chip, **Touch**, and
   each list entry by its exact name on the screen — then what to do. The
   tests: the rhythm bar gone with Touch and still there with the piano;
   the PitchOct's hexagons, each head on its staff as in the score, in
   each of the four packs; Kite-4-369's ledgers as the pack draws them, in
   the score and on the PitchOct; the strum line told apart from the
   staff's lines; a tap in a seam and in an empty corner;
   B4 C5 D5 C5 B4 even in sound,
   on the piano and in *Strike*; *Automatic* in free play across B and C;
   *Strike*, *Pluck* and *Strum*, one test each; the lockout (a run
   passing between the thumbs, a same-side slip ignored); the buttons'
   settings; the octave's, with whether *Hinted* or *Automatic* is the
   better start for a beginner; the hint in Listen; the pass's words
   tapped; a tune in *Adaptive rhythm*; the compact screen's description
   line and gear popup, and the transport's drawn icons. The measurements
   (tap to sound on the phone, read from the About screen after ten notes on the PitchOct;
   drift with the Metronome) and the closing questions: the hexagons kept
   as they are, or with a wider gap between the thumbs; three strings or
   four; whether landscape is wanted; the change that matters most;
   anything else. `README.md`'s table of slices is brought up to date: V12
   the PitchOct's fixes and its real staff, V13 the instruments, V14 the
   program files and V15 the release. The operator fills the form in and
   saves the completed copy before session 101.

### Session 101: Write V13's sessions from Demo 13's feedback

1. Register.
2. Read the completed form, `docs/planning/feedback/demo-13.form.json`
   (its `status` `"submitted"`; each answer at
   `sections[].fields[].value`). Write a summary of its answers and
   measurements under Demo 13's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what they change and the
   latency and drift measured. V13's sessions are already written: the
   operator's consultation of 2026-12-10 made V13 the NoteComb, sessions
   103–109 below, which takes the PitchOct's place, and moved the
   instruments to V14, written by session 109. So this session appends
   none. What the form asks that the NoteComb's sessions do not already
   answer — of the compact screen, the transport, the latency, or of the
   PitchOct where it still holds for thirty hexagons with no strings — it
   writes into the step of sessions 103–108 it belongs to, keeping each
   at three work steps or fewer, and what fits none of them it records in
   `docs/planning/solution-plan.md` for session 109 to place in V14. An
   answer about the strings, the octave's settings, the lockout or
   *Strum* as a mode is summarised and changes nothing: they are gone. A
   form left blank is recorded as blank and changes nothing. This session
   writes the plan and nothing else. Session 102, below, is the phone's
   start, and each demo's *Run it* from Demo 14 on gives `npm run phone`
   for the Samsung.

### Session 102: One command to start the app on the phone (from the operator's consultation)

The operator, starting Demo 13 on the Samsung (consultation of
2026-12-10): `npx expo start` typed at the repository's root started
Metro there, which looked for an `App` file the root does not have, and
the development build stopped with *keeps stopping*; before that the QR
code hung, the desktop's network being Public (the firewall refusing the
phone) and Expo free to advertise a virtual adapter's address. What
worked was the USB route: `adb reverse tcp:8081 tcp:8081`, the server
started from `apps/trainer`, and `http://localhost:8081` entered in the
development build. This session makes that one command. It changes no
app code, no native package and nothing of `apps/trainer/app.json`, so
Demo 11's development build still serves.

1. Register.
2. `tools/phone.mjs` and the root `package.json`'s scripts. `npm run
   phone`, from the root or any folder under it, finds `adb` (on `PATH`,
   else under `ANDROID_HOME`, else under
   `%LOCALAPPDATA%\Android\Sdk\platform-tools`), reads `adb devices`,
   runs `adb reverse tcp:8081 tcp:8081`, and starts `expo start
   --localhost` in `apps/trainer`, printing first the one line the
   operator needs: open the app and choose `http://localhost:8081`. It
   stops before starting the server, with a plain sentence and a
   non-zero exit, when `adb` is not found, when no phone is attached,
   when the phone is `unauthorized` (allow this computer on the phone) or
   `offline`, and when more than one device is attached (it names them).
   The root also gets `npm start` and `npm run web`, which run the
   app's own scripts in `apps/trainer`. The parsing of `adb devices` and
   the choice of commands are pure functions the script exports, and the
   script runs nothing when it is imported. Tests in
   `tools/phone.test.mjs`, run with `node --test` as a new suite,
   `tools-unit`, added to `dabbler.yaml` (covering `tools/phone.mjs`, its
   command `node --test tools/phone.test.mjs`): one device attached gives
   the reverse and then the start with `--localhost` in `apps/trainer`;
   no device, an unauthorized one, an offline one and two devices each
   give their sentence and no command; `adb`'s three places are tried in
   that order; Windows' line endings in `adb devices` are read.
3. The mistake at the root answered in words. `npx expo start` run at the
   repository's root ends at once with one sentence — the app is in
   `apps/trainer`; run `npm run phone`, or `npm run web` — instead of
   serving a bundle that stops the app on the phone; by a root
   `metro.config.js` that says so and exits, or by whatever means the
   step finds that leaves `apps/trainer`'s own Metro configuration and
   the suites as they are. The step runs `npx expo start` at the root and
   in `apps/trainer` and records in its notes what each printed. If no
   means does it without touching the app's project, the step says so in
   its notes and leaves the root as it is, and item 4's words carry the
   warning alone.
4. The words. `README.md`'s *Run the app*: `npm run phone` for the
   Samsung, with what it does, the phone plugged in, and
   `http://localhost:8081` chosen in the development build (listed under
   its recent servers after the first time); `npm run web` for the
   browser; `npx expo start` from `apps/trainer` kept as the long way,
   with the note that it is never run from the root; and Wi-Fi as the
   route without the cable, which needs the network Private or Node let
   through the firewall on port 8081. `docs/planning/solution-plan.md`,
   where it names the phone's start and under *Demo feedback through the
   Form App*: each demo's *Run it* and each form's *How to run* give
   `npm run phone` for the Samsung from Demo 14 on. No test beyond item
   2's.

### Session 103: The NoteComb laid out and drawn (V13 S1, from the operator's consultation)

The operator, playing Yankee Doodle in G on the phone (consultation of
2026-12-10): the PitchOct's face shows G♯ to G while an octave string
runs C to B, so with a string held the notes drawn lowest, G♯ to B, sound
highest. The operator's answer, tried with their thumbs on a mockup that
plays and put twice to Sol and Argon (*The NoteComb* in
`docs/planning/solution-plan.md`): thirty hexagons, each one real pitch,
in five fixed rows on one staff, with no octave strings, no scrolling and
no lockout; a note struck by a tap, or plucked by pulling it; the
instrument named the NoteComb in code, *Touch* still on the screen. V13
is sessions 103–110. This session adds the NoteComb to the core beside
the PitchOct, which the app goes on using until session 105.

1. Register.
2. Core, a new `packages/core/src/instruments/noteComb.ts`, exported from
   `src/index.ts`: `noteCombLayout(width, lowest)` lays out thirty regular
   hexagons, pointed at top and bottom, in five rows of six, each a
   written pitch, a semitone a step along a row and a tritone a row:
   F♯3–B3, C4–F4, F♯4–B4, C5–F5 and F♯5–B5 from the bottom for the default
   `lowest`, F♯3 (`NOTE_COMB_LOWEST`, 54), which may be any C or F♯. A row
   that starts on F♯ stands half a hexagon left of a row that starts on C,
   so the same note an octave up is two rows straight up the honeycomb.
   The honeycomb is tilted by atan(√3/12), about 8.2°, the same for every
   pack, so that each step right climbs one semitone's height and two
   rows climb exactly twelve; the right three columns sit a little
   further right, the seam `touch.ts` has today (about 4 points at 360
   wide), kept as a guide for the thumbs and nothing more: a hexagon has
   no side. No strings, no strum line, no octave mark. The height is the
   five rows' alone. `noteCombAt(layout, point)` gives the pitch of the
   hexagon a point is in; in a seam, or within a quarter of a hexagon's
   width outside the face, the nearest; farther off, nothing. Tests in a
   new `packages/core/test/instruments/noteComb.test.ts` (suite
   `core-unit`): on a 360-wide box, the thirty pitches 54 to 83 each
   once; each step along a row one semitone's height up, and two rows up
   twelve semitones' height, within a hundredth of a point; an octave's
   two hexagons one over the other along the honeycomb's own upright;
   every hexagon at least 48 points wide and the face no taller than 280
   points; every point of a hexagon gives its pitch, a point in a seam
   the nearer, a point beyond reach nothing; a `lowest` of C4 gives C4 to
   F6, and one that is neither a C nor an F♯ a RangeError.
3. Core `noteComb.ts`: `noteCombSvg(layout, notation, face, { key })`
   draws the pale hexagons with white seams and no outline, in
   `touch.ts`'s three faces. Heads on a staff: the staff's pattern
   repeated in every octave the face covers, each line unbroken from edge
   to edge, so the bottom row carries the lines an octave under the
   score's staff, which the score itself does not draw (the operator's
   choice: no octave of the face is bare); each hexagon's head at its
   pitch's true height on those lines, which leaves it a quarter of a
   semitone's height off its hexagon's centre, below in a row that starts
   on C and above in one that starts on F♯; and the ledgers the pack
   gives that pitch, lines and ledgers as the score draws them. Letters
   and large heads as today, without staff lines. `noteCombMarks(layout,
   options)` draws what is marked, alone, in the same frame: `pressed`
   and `chosen` pitches (a chosen note is one tapped for a strum, session
   106), the `hint`, one pitch, ringing its own hexagon and nothing when
   it lies outside the face, `dimmed` pitch classes dimming every hexagon
   of them, and `pull`, a short line from where a touch landed to where
   it is now, thickening as it nears the pull's distance, drawn round-
   ended and in the set string's brown so that it is not taken for a line
   of the staff. Tests in `noteComb.test.ts` (suite `core-unit`): for
   each bundled pack, the staff face's lines exactly the pack's pattern
   in every octave from the face's lowest note to its highest, at the
   score's thickness; each head at its pitch's height and no more than a
   quarter of a semitone from its hexagon's centre; each head's ledgers
   the scene's; the letters and heads faces without staff lines; each
   mark drawn on its own hexagon and a hint outside the face drawing
   nothing.

### Session 104: Touch's range and the tunes that fit it (V13 S2, from the operator's consultation)

The NoteComb has no way to reach a note outside its five rows, so a tune
is fitted to F♯3–B5 before it is played, the score and the sound moved
together (Sol's and Argon's advice, 2026-12-10). Today Touch takes the
piano's range, C3 to C6, and a song is moved by whole octaves until all
its voices are in it; against F♯3–B5 that rule refuses Frère Jacques,
Mary Had a Little Lamb and Ode to Joy in F, whose roots reach F3
(measured in the consultation). This session gives Touch its own range
and asks only the student's part to fit it. The PitchOct plays these
notes as it is: its strings cover them.

1. Register.
2. Core `packages/core/src/curriculum/songs.ts`: `songIn` takes the range
   the student's part must lie in, apart from the instrument's own; every
   voice is still moved by the same whole octaves, the fewest that put
   the student's part in that range, and the app's voice may then lie
   outside it, being heard and not played. A part no octave of which
   fits is a RangeError naming the song, the key and the part, as today.
   Tests in `packages/core/test/curriculum/songs.test.ts` (suite
   `core-unit`): with the range F♯3–B5 every bundled song fits in every
   one of the piano's keys and every part it offers, the student's part
   inside the range; a part that spans more than the range is refused;
   with no range given every result is what it was.
3. App `apps/trainer/src/settings/settingsStore.ts` and
   `src/app/index.tsx`: Touch plays in F♯3–B5 (the core's
   `NOTE_COMB_LOWEST` and the thirty notes above it) wherever it took the
   piano's range — the exercises' notes, the songs through item 2's
   range, the hint — the piano's bank and keys still Touch's. A key in
   which the chosen song and part cannot be fitted is not offered by the
   *Key* chip for it, and a stored key that is not offered falls to the
   first that is. Jest tests in `__tests__/index.test.tsx` and
   `__tests__/settingsStore.test.ts` (suite `app-check`): with Touch,
   every note of an exercise in each series and of each bundled song in
   each key and part lies in F♯3–B5, and the score shows the notes that
   sound; with the piano nothing changes.

### Session 105: The NoteComb in the app, struck (V13 S3, from the operator's consultation)

The NoteComb takes the PitchOct's place on the screen, in *Strike*: a tap
on a hexagon sounds its note. The strings, the octave's settings, the
relative octave and the lockout go, with the PitchOct itself; the
operator dropped the lockout on Sol's and Argon's advice. Until session
106 Touch has the one mode.

1. Register.
2. App, a new `apps/trainer/src/player/noteCombTouches.ts` and
   `src/app/index.tsx`: with Touch the screen draws `noteCombSvg` at the
   column's width in portrait and at its portrait width in landscape, its
   marks over it, and touches go through `noteCombAt`. A touch that lands
   on a hexagon strikes its pitch at once from the piano's bank, and
   lifting it ends the note; any number of touches are held at once, each
   bound to the hexagon it landed on, and none is ignored for the side it
   is on. The hint rings the next note's own hexagon; the buttons'
   settings keep their three values, *Next note only* now silencing every
   hexagon but that one and the key's scale dimming every hexagon outside
   it; adaptive rhythm is told each note as it sounds. The face is about
   59 points taller than the PitchOct with its strings (273 against 214
   at 360 wide), taken from the staff's and the tape's room. Jest tests in
   a new `__tests__/noteCombTouches.test.ts` and in
   `__tests__/index.test.tsx` (suite `app-check`): a tap at each
   hexagon's centre sounds its pitch, B4 and C5 and the same note an
   octave apart among them; two touches on one half both sound; a tap in
   a seam the nearer, one beyond reach nothing; the hint on the next
   note's hexagon and no other; and, by the styles' own sizes, the title
   line, the chips, the staff or the tape, the instruction, the NoteComb
   and the transport fit a 360×640 window in portrait.
3. App `src/settings/settingsStore.ts` and the settings' screens: the
   octave's setting is gone from the store and the screen, a stored value
   ignored; the mode's row is not shown until session 106, and a stored
   mode of any kind plays as *Strike*. Jest tests in
   `__tests__/settingsStore.test.ts` and `__tests__/index.test.tsx`
   (suite `app-check`): settings stored by the last build load without
   error, with no octave setting and Strike playing; the gear popup shows
   no octave row.
4. The PitchOct removed: `pitchOctLayout`, `pitchOctAt`, `pitchOctSvg`,
   `pitchOctMarks`, `pitchOctWritten` and `PITCH_OCT_STRINGS` from
   `packages/core/src/instruments/touch.ts` (what `noteComb.ts` uses of
   it — the faces, the letters, Kite's sequence — kept, there or moved),
   `relativePitch` from `src/instruments/assist.ts`,
   `apps/trainer/src/player/touches.ts`, and their tests; every other
   place the code or `README.md` says PitchOct says NoteComb, so that
   the name is left only in the records (the plans, the feedback, the
   transcripts), which keep it. No test beyond the suites passing whole
   (`core-unit`, `app-check`) and a search of `packages/`, `apps/`,
   `tools/` and `README.md` finding the old name nowhere, recorded in the
   step's notes.

### Session 106: Pluck/Strum by pulling a note (V13 S4, from the operator's consultation)

The operator's gesture (2026-12-10), which they tried on the mockup and
found to work well: in *Pluck/Strum* there is no strum band; a note
sounds when its hexagon is touched and pulled a little, as a finger pulls
a string, and a chord is one to three notes tapped first and then
strummed by pulling the last. The two modes are *Strike* and
*Pluck/Strum*, the operator's names; *Strum* is no longer a mode of its
own. Sol and Argon, asked about pulling, both advised it over a band,
with a distance of 10 to 14 points in any direction, the touch bound to
the hexagon it began on, and Strike kept a separate mode, since a tap has
already sounded before a pull can be told from it.

1. Register.
2. App `src/player/noteCombTouches.ts`, the mode *Pluck/Strum*: a touch
   that lands on a hexagon sounds nothing. When it has moved
   `PULL_POINTS`, 12 points, from where it landed, in any direction, it
   pulls: the chosen notes and its own sound from the guitar's bank,
   lowest first, 30 ms apart, and ring until their samples end or the
   next pull sounds; a touch pulls once, and moving on, or back, sounds
   nothing more. A touch lifted before it has pulled is a tap, which
   chooses its note, up to three: a tap on a chosen note before any pull
   takes it out again, and a fourth is ignored. Once a chosen set has
   sounded it stays chosen, so that pulling any of its notes strums it
   again; a tap on a note outside it starts a new set with that note, and
   a pull on a note outside it sounds that note alone as a new set. A
   silenced hexagon (*Next note only*) is neither chosen nor pulled.
   Adaptive rhythm is told the notes of each pull as it sounds, a chord
   as one, and a tap tells it nothing. Jest tests in
   `__tests__/noteCombTouches.test.ts` (suite `app-check`): a touch moved
   11 points sounds nothing and one moved 12 sounds its note once, from
   the guitar's bank, however far it then moves; a tap sounds nothing and
   marks its note chosen; two taps and a pull sound three notes lowest
   first whatever the order tapped; a fourth tap ignored; a chosen note
   tapped again unchosen; after a strum, a pull on any of its notes
   sounds all three again, a tap elsewhere starts a new set, and a pull
   elsewhere sounds that note alone; a touch that drifts over a
   neighbouring hexagon sounds its own note; in Strike a moving touch
   still strikes on landing and pulls nothing.
3. App `src/app/index.tsx` and `src/settings/settingsStore.ts`: the
   NoteComb's touch moves reach the touches; the chosen notes and the
   pull's line are drawn through `noteCombMarks`, and the phone gives a
   short haptic tick as a pull sounds, where it can. The mode's row is
   back with two values, *Strike* and *Pluck/Strum*, each with a line
   saying what it is like; a stored *Pluck* or *Strum* is *Pluck/Strum*.
   In Pluck/Strum the instruction line says, until the first pull of the
   visit, to touch a note and pull it a little, and to tap one or two
   notes first for a chord. Jest tests in `__tests__/index.test.tsx` and
   `__tests__/settingsStore.test.ts` (suite `app-check`): the two modes
   listed and stored; the old three ids read as the new two; a drag on a
   hexagon in Pluck/Strum sounds its note and draws the pull's line until
   it sounds; tapped notes drawn chosen; the instruction's words shown
   and gone after the first pull.

### Session 107: The Kite pack without its ledger (V13 S5, from the operator's consultation)

The operator (2026-12-10): 4-369 needs no ledger lines, kites or ovals.
The bundled Kite 4-369 draws one, at C, for C, C♯ and D, because the
Configurator's own fixture carries it
(`cnb/fixtures/kite-4-369-config.json` at the pinned commit), and the
trainer draws what the pack says: the operator's rule, which this session
keeps. The correction is the Configurator's, made in that repository
before this session; here the pack is taken again. If, when this session
starts, no Configurator commit has Kite 4-369 without the ledger, step 2
is reported blocked, saying so, and the operator decides whether to wait
or to move the session after Demo 14.

1. Register.
2. `tools/copy-fixtures.mjs`: its pinned ref becomes the Configurator
   commit the operator names, in which Kite 4-369's configuration has no
   ledger template and its export no ledger for any pitch; the fixtures
   are copied again and `packages/core/fixtures/SOURCES.json` records the
   commit. `packages/packs/build.mjs` keeps its release tag unless a
   release carries the correction, and the step's notes say which is so.
   The tests that pin Kite 4-369's ledgers (session 97's, in
   `packages/core/test/instruments/` and wherever else a search finds
   them) now pin that it draws none, in the score and on the NoteComb,
   its staff lines as before; the oracle's expectations follow the new
   export. Tests: `node tools/copy-fixtures.mjs --check` clean, and the
   suites `core-unit`, `app-check` and `core-oracle` passing.

### Session 108: The lines beyond the staff, by the Configurator's rule (V13 S6, from the operator's consultation)

The operator (2026-12-11 to 2026-12-13): a note beyond the staff should
take the staff's own lines continued — the next set of staff lines it
would meet on a continuous staff — rather than ledger lines, drawn like
the staff lines and joined across neighbouring notes, as Dodeka and Muto
draw them. For 4-369 a learner then needs no ledger lines at all, only
staff lines. The design is the Configurator's
(`docs/planning/lines-beyond-the-staff-design.md` in that repository,
after two consults with Sol and Argon and the trainer's mock-up), built in
its sessions 92–97 and released as **Configurator 1.3.0**
(commit `b3d0880`); engine **1.11.0** engraves the lines. Its §7 is this
session's brief: the trainer reads the new settings, draws the lines
itself, and pins them to the Configurator's fixture
`cnb/fixtures/lines-beyond-the-staff.json` rather than deriving the rule
again. A check before this session was planned (2026-12-13, in a scratch
copy of the trainer) found that the v1.3.0 packs load as they are,
`core-unit` and `core-oracle` (on engine 1.11.0) passing, and
`packs-build` failing only on the release it names and session 107's Kite
exception. This session takes the release and the rule, and draws each
single note's lines; session 109 joins them in the score.

1. Register.
2. `tools/copy-fixtures.mjs`: its pinned ref becomes the release tag
   `v1.3.0`, and it also copies `cnb/fixtures/lines-beyond-the-staff.json`
   to `packages/core/fixtures/lines-beyond-the-staff.json`; the fixtures
   are copied again and `SOURCES.json` records the commit.
   `packages/packs/build.mjs` builds from `v1.3.0`. In
   `packages/packs/test/build.test.mjs` the built packs name Configurator
   1.3.0, and session 107's test that let the hosted Kite pack differ by
   v1.2.0's ledger at C becomes a test that every built pack's config and
   export are the bundled fixture's, byte for byte (normalised for line
   endings). The bundled packs' `manifest.json` `built` fields name
   Configurator 1.3.0 and this session's date (Kite's still says 1.1.0).
   The exports now write `cnb:continued-lines-by-semitone`, so the
   oracle's engine checkout must be engine 1.11.0 or later; the comment at
   the head of `tools/oracle.mjs` and `dabbler.yaml`'s note on
   `core-oracle` say so. Tests: `node tools/copy-fixtures.mjs --check`
   clean, and the suites `packs-build`, `core-unit` and `core-oracle`
   passing.
3. `packages/core/src/pack/notation.ts` reads the five optional fields of
   `ledgers` as the Configurator's design §2 defines and validates them:
   `beyondStaff` (`"ledgers"`, the default, or `"octave-pattern"`),
   `reveal` (`"group"` or `"line"`), `floating` (`"next-group"` or
   `"wait"`), `gapLedgersHold` (default `true`) and `lineStyle`
   (`"staff"`, `"ledgers"` or `{ thickness, color, length, join }`, all
   four present), each bad value a `NotationError` naming the field and
   the value, and `"octave-groups"` refused as the Configurator refuses
   it. A new core function gives, for a notation and a semitone, its
   **continued lines** and its **gap ledgers**, by design §1: the staff's
   pattern beyond its outer lines in line groups, the notation's nominal
   head (the mean of its twelve crotchet heads' boxes, each placed by its
   shape's reference point), and the trigger (the head reaches the next
   line, or floats touching no line under `"next-group"`, a gap ledger it
   touches holding it under `gapLedgersHold`). The gap ledgers are the
   templates' ledgers the scene draws today, and a gap ledger at a
   continued line's height is that line, drawn once. Under
   `beyondStaff` `"ledgers"`, or with no field, the function gives no
   continued lines and the gap ledgers alone, as the trainer draws today;
   the step's notes record that the engine draws LilyPond's ledgers every
   staff space beyond such a staff, which no bundled pack now uses. Its
   test reads `lines-beyond-the-staff.json` and checks every entry: the
   nominal head of each of the four notations, and each semitone from −39
   to 48 under each of the eight combinations of `reveal`, `floating`
   and `gapLedgersHold`, the notation loaded with that combination.
   Tests: the suite `core-unit` passing.
4. The scenes take the lines: `quarterNoteScene` and each head of
   `phraseScene` carry the note's continued lines beside its gap ledgers,
   in semitones from the midpoint as the ledgers are. Touch's `staffHead`
   (`packages/core/src/instruments/touch.ts`), which draws the NoteComb's
   heads on a face that already draws the staff in every octave, keeps
   drawing the gap ledgers only, and a test says so.
   `svg.ts` draws a single note's continued lines in its pack's
   `lineStyle`: like the staff lines (the staff line's thickness and
   colour, square ends, 2 notehead widths long, centred on the head),
   like ledgers (the trainer's ledger: 0.2 staff spaces, 1.5 notehead
   widths, rounded ends), or custom (its thickness, colour and length);
   the gap ledgers are drawn as ledgers, as today. The single note's
   picture grows to hold its lines, and the phrase scene draws each head's
   lines unjoined until session 109. Tests pin, for Kite 4-369 under its
   fixture's settings, C at 0 below the staff taking the group at −9, −6
   and −3 and B at −13 the group below it too, each in the staff lines'
   ink; Oval-3-48's C ledger kept, as a gap ledger, inside its staff; and
   the custom and *like ledgers* styles each drawn as set. Tests: the
   suites `core-unit` and `app-check` passing.

### Session 109: The lines beyond the staff, joined in the score (V13 S7, from the operator's consultation)

Session 108 gives each note its continued lines. In a score the
Configurator's design (§3 and §6.3) joins them as the engine 1.11.0
engraves them: one line at each height across each run of neighbouring
notes that take it, so a passage above the staff reads as a piece of the
next staff, not as a row of short lines. This session draws them so in
the trainer's own engraving, makes room for them, and holds them to the
engine where the engine's harvest can say where it drew them.

1. Register.
2. `phraseScene` gives each line of music its **continued-line runs**:
   with the pack's `lineStyle` `"staff"`, or a custom style with `join`
   on, one run at each height across each run of neighbouring heads that
   take that line, from half a notehead width before the first head to
   half after the last. A run is broken by a rest (the trainer's phrases
   have one voice, so every rest), a note that does not take the line, a
   clef or key change, a double or final bar, and the end of a line of
   music; an ordinary bar line, an accidental or a tie does not break it,
   and there is no distance cap. A run of one head is the isolated length
   (2 notehead widths for *like the staff lines*, the custom `length`
   otherwise). With `join` off or *like ledgers*, each head keeps its own
   line, of the isolated length, shortened where it would touch its
   neighbour's. `svg.ts` draws each run in the style's ink, square-ended
   for *like the staff lines* and custom. Tests pin the Configurator's
   step 4 strip (a rising and a falling run of beamed eighths through the
   next line group, on Kite 4-369: the lines joined across the eighths),
   a rest breaking a run, a bar line not breaking one, a note between two
   groups ending the group it leaves, the end of a line of music ending
   every run, and the custom style's `join` off. Tests: the suite
   `core-unit` passing.
3. The room for the lines: a line of music's vertical extent includes its
   continued lines, so the score, the animated score and the NoteComb's
   score above it lay out a passage beyond the staff without cutting its
   lines, and the single-note views do so too. The oracle: if the engine's
   `tools/harvest_svg.py` reports the continued lines it engraves (their
   heights and their left and right ends), `packages/core/oracle/` checks
   each run's height and ends against the scene's, within the oracle's
   tolerance, for the four packs on both LilyPond versions; if it does
   not, the step's notes say so and what the harvest would need, for a
   later session. Tests: the suites `app-check` and `core-oracle`
   passing.

### Session 110: Presentation mode while playing (V13 S8, from the operator's decision in session 108)

Proposed in session 108 and approved by the operator as written
(2026-12-13): mock-ups for approval first, then the screens built and the
stop-gap removed. The lines beyond the
staff make a staff taller where a note sits just beyond it (Oval-4-369's C4
takes the line group below the staff), and on a 360 by 640 phone with Touch
in portrait the screen no longer fit: session 108's run of record found it
15 pixels over. Session 108 fitted it with a stop-gap, `touchSemitonePixels`
in `apps/trainer/src/layout/fitMeasure.ts`: with Touch in portrait, a
place's staff is drawn smaller where it would not fit over the NoteComb.
The operator's direction (2026-12-13): "shrink or hide the other areas of
the app while the app is playing … consider that we could have just one
line that shows an abbreviated Series title and a play/pause button. When
the music is stopped, the music staff can shrink and allow more controls
to be seen, which can also have a popup for yet more detailed controls.
When the person is playing along, consider it like PowerPoint in
presentation mode."

1. Register.
2. Mock-ups first, for the operator's approval before any code: the
   portrait screen while playing (one line with the abbreviated series
   title and play/pause, then the staff and the NoteComb or the fingering
   picture), and while stopped (the staff smaller, the description, the
   chips, the instruction and the transport shown, and a popup for the
   detailed controls), on a 360 by 640 phone with Touch and with the
   piano, the staff drawn at `semitonePixels`' scale with its lines beyond
   the staff. The mock-ups also weigh the idea of *Listen*/*Your turn* on
   the transport row. Tests: a mechanical check that the mock-ups are
   there.
3. The approved screens in the app, with `touchSemitonePixels` and its
   stop-gap removed: every staff at one scale again, with Touch too, and
   the portrait screen fitting a 360 by 640 phone while playing and while
   stopped, with Touch and the piano. Tests: the suite `app-check`
   passing.

### Session 111: Demo 14 (V13 S9)

1. Register.
2. Add a dated *Demo 14* heading to `docs/planning/feedback.md` (how to
   run it: `npm run phone` for the Samsung, `npm run web` for the
   browser; what it shows: sessions 103–110), and write
   `docs/planning/feedback/demo-14.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two
   dozen targeted tests, the only form of this demo. Every test's **Do**
   first says how to set the app up — the instrument chip, **Touch**, and
   each list entry by its exact name on the screen — then what to do. The
   tests: the NoteComb's thirty hexagons, each head on its staff, in each
   of the four packs; the same note an octave up found two rows above it;
   Yankee Doodle in G, the notes that sound higher drawn higher
   throughout; the top row reached by each thumb without shifting the
   grip, and the bottom row; a run across the seam and two quick notes
   under one thumb; a tap in a seam and beyond the face; each bundled
   song in each key, every note on the face and the score showing what
   sounds; the hint on the next note's hexagon; the buttons' settings;
   *Strike* against the piano for evenness of sound; *Pluck/Strum*: one
   note pulled, two and three notes tapped and strummed, a chord
   repeated, a new chord begun, a tap that pulled by mistake and a pull
   that did not sound; whether the pull sounds late against the
   Metronome; a tune in *Adaptive rhythm* in each mode; how much of the
   score is left above the NoteComb; Kite 4-369 without ledgers in the
   score and on the NoteComb (left out, and said so, if session 107 was
   blocked); the lines beyond the staff in each pack — a tune that rises
   above the staff and one that falls below it, read for where each note
   would fall on a continuous staff, the lines joined across neighbouring
   notes and broken at rests, and whether they draw less attention than
   ledger lines did. The measurements (tap to sound in Strike and touch to sound
   in Pluck/Strum, read from the About screen after ten notes each; drift
   with the Metronome) and the closing questions: the pull's distance
   shorter, as it is or longer; the strum's notes lowest first or in the
   order tapped; the range F♯3–B5 kept, or moved; whether a pull back
   without lifting should sound again; whether landscape is wanted; the
   change that matters most; anything else. `README.md`'s table of slices
   is brought up to date: V13 the NoteComb, V14 the instruments, V15 the
   program files and V16 the release. The operator fills the form in and
   saves the completed copy before session 112.

### Session 112: Write V14's sessions from Demo 14's feedback

1. Register.
2. Read the completed form, `docs/planning/feedback/demo-14.form.json`
   (its `status` `"submitted"`; each answer at
   `sections[].fields[].value`). Write a summary of its answers and
   measurements under Demo 14's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what they change and the
   latency and drift measured, and append V14's numbered sessions to this
   file in full (each at most three work steps, every test run named by
   its suite), numbered from 113: first whatever the form asks of the
   NoteComb, and what session 101 left for this session to place; then
   the instruments, each picture laid out for the landscape strip and the
   portrait screen alike; ending with V14's demo, Demo 15, whose step
   adds its heading and writes `docs/planning/feedback/demo-15.form.json`,
   one form, each test saying how to set the app up, and a plan session
   that writes V15's. Move V14 out of *Later slices*. This session writes
   the plan and nothing else.

### Session 113: The NoteComb's staff whole and the songs on the staff (V14 S1, from Demo 14's feedback)

Demo 14's tests 1 and 19: the NoteComb's bottom line group lacks its
lowest line (Oval-3-3579 its lowest two), the face drawing a line only at
a pitch one of its hexagons has. Tests 7 and 20: with Touch the songs lie
off the staff, Mary Had a Little Lamb wholly; the operator asks that a
score be placed so that as many notes as possible lie on the staff. And
the operator's item 9: the parts removed, a song being its melody alone.

1. Register.
2. Core `packages/core/src/instruments/noteComb.ts`: the face draws every
   line group it reaches whole, from the lowest line of the group under
   its lowest note to the highest line of the group over its highest, the
   face's drawing grown to hold them where they lie beyond the hexagons.
   Tests in `packages/core/test/instruments/noteComb.test.ts` (suite
   `core-unit`): for each bundled pack, every group the face reaches drawn
   with each of its lines, the bottom group's lowest line among them (two
   more lines than today in Oval-3-3579, one more in the others), each at
   the score's thickness.
3. Core `packages/core/src/curriculum/songs.ts`: a song is its melody
   alone; `Part`, `Accompaniment`, `offers`, `parts` and `songParts` go,
   with the app's voice under the melody. `songIn` takes the staff's span,
   the pitches of its outer lines, and moves the melody by the whole
   octaves that, of those putting it in the instrument's range, put the
   most notes between those lines, both included; a tie goes to the fewest
   octaves moved, then upward. A melody no octave of which fits is a
   RangeError naming the song and the key. Tests in
   `packages/core/test/curriculum/songs.test.ts` (suite `core-unit`): each
   bundled song in each key, with F♯3–B5 and with the piano's range, in
   each pack's span, has as many notes on the staff as any octave in range
   gives; Mary Had a Little Lamb with Touch lies on the staff; a melody
   wider than the range refused. The oracle and the packs' printables
   follow the one voice (suites `core-oracle` and `packs-build`).
4. App `src/app/index.tsx` and `src/settings/settingsStore.ts`: no
   *Part* chip, a stored part ignored, Listen playing the melody alone,
   and each song placed by `songIn` with the chosen pack's span. Jest
   tests in `__tests__/index.test.tsx` and `__tests__/settingsStore.test.ts`
   (suite `app-check`): settings stored by the last build load with no
   part; no Part chip; with Touch, each song in each key and pack drawn
   with the notes `songIn` gives, the most on the staff.

### Session 114: Pluck while playing, a strum down and up, the buttons simpler and the Metronome heard (V14 S2, from Demo 14's feedback)

Demo 14's test 10: in *Pluck/Strum* a wrong tap left chosen spoils the next
note; the operator chose (2026-12-14, session 112) that it plucks only
while a passage plays. The closing questions: a strum down sounding lowest
to highest and a strum up highest to lowest. Test 9: *In the key* dims only
in Your turn, and *Next note only* is one setting too many. Test 18: the
Metronome is not heard in Fixed rhythm.

1. Register.
2. App `src/player/noteCombTouches.ts`: while a passage plays (Listen or
   Your turn, with or without Adaptive rhythm), *Pluck/Strum* plucks: a
   tap chooses nothing and a pull sounds its own note alone, the chosen
   notes cleared as the passage starts; stopped, notes are tapped and
   strummed as now. A strum's order follows the pull: a pull moving down
   the screen sounds lowest first, one moving up highest first, one
   moving sideways lowest first. Jest tests in
   `__tests__/noteCombTouches.test.ts` (suite `app-check`): while playing,
   a tap marks nothing and a pull after it sounds its note alone and tells
   Adaptive rhythm that note; stopped, chords as before; three chosen
   notes pulled down sound low to high, pulled up high to low, pulled
   sideways low to high.
3. App `src/settings/settingsStore.ts`, `src/app/index.tsx` and the gear's
   popup: *Buttons* has three values, *All*, *In the key* and *Next note
   marked*; *Next note only* goes, and a stored one reads as *Next note
   marked*. *In the key* dims the hexagons outside the key in Listen, in
   Your turn and stopped. Jest tests in `__tests__/settingsStore.test.ts`
   and `__tests__/index.test.tsx` (suite `app-check`): the three values
   listed and stored; the old id read; the dimming in each pass and
   stopped.
4. The Metronome in Fixed rhythm: the step finds why it is not heard with
   Touch in Fixed rhythm (in each pass, in presentation mode and out of
   it), mends it, and says in its notes what it was. Jest tests in
   `__tests__/exercisePlayer.test.ts` or `__tests__/index.test.tsx`, after
   what it was (suite `app-check`): with the Metronome on and Touch in
   Fixed rhythm, the clicks of the count-in and of every beat are
   scheduled in Listen and in Your turn, while playing in presentation
   mode; with it off, none.

### Session 115: A held note sustained, the web's decode error and the rhythm graph gone (V14 S3, from Demo 14's feedback)

Demo 14's test 12 and the operator's item 5: the piano's sound does not
last a whole note; the operator would keep a strong attack and follow it
with a softer, more organ-like sustain. Item 14: on the web, now and then,
*Uncaught (in promise) Error: Cannot decode audio data: unsupported or
invalid audio format*. Item 12: the rhythm graph, which the operator chose
(2026-12-14, session 112) to remove everywhere.

1. Register.
2. A piano note sustained, the Piano's and Touch's *Strike*: its sample
   plays as now and, under it, an organ-like tone at the note's pitch (a
   few harmonics, softer than the attack) rises as the sample fades and
   is held while the key or hexagon is held, or for the note's written
   length in Listen and Your turn, then released over a short fade. The
   guitar's and the mandolin's plucked notes are left to ring as now.
   `src/audio/AudioPort.ts` and `src/audio/audioApiPort.ts` gain what the
   tone needs, on the phone and the web alike. Jest tests in
   `__tests__/audioApiPort.test.ts`, `__tests__/exercisePlayer.test.ts`
   and `__tests__/noteCombTouches.test.ts` (suite `app-check`): a held
   Strike note starts its tone and lifting ends it; a whole note in Listen
   holds its tone for its length and no longer; a plucked note starts
   none.
3. The decode error: the step finds which file the web fails to decode
   and why, and mends it, saying so in its notes; whatever the cause, a
   sample that will not decode leaves its notes silent, logged once, with
   no uncaught rejection. Jest tests in `__tests__/audioApiPort.test.ts`
   and `__tests__/soundBank.test.ts` (suite `app-check`): a failing decode
   rejects nothing uncaught and later notes of other samples still sound.
4. The rhythm graph removed everywhere: from the practice screen with
   every instrument and from a song's tape (`src/app/index.tsx`,
   `src/layout/Tape.tsx`), and `rhythmGraphSvg` with the graph's drawing
   from `packages/core/src/notation/rhythmGraph.ts` and
   `src/index.ts`; what else uses its timing (the tape's cues, the
   count-in's digit over the staff) keeps it, moved where it belongs.
   Tests: `packages/core/test/notation/rhythmGraph.test.ts` keeps what
   tests the timing and loses the rest; `__tests__/index.test.tsx` and
   `__tests__/Tape.test.tsx` find no rhythm graph with the piano, the
   mandolin or Touch, the count-in still shown (suites `core-unit` and
   `app-check`).

### Session 116: The top line, the chips line and presentation mode (V14 S4, from Demo 14's feedback)

The operator's items 6–11, 13 and 15, and their word (2026-12-14, session
112) that every layout change is mocked up and approved before it is
built, as session 110's presentation mode was. The top line shows the
operator's icon (`d:\chromatic-notation-trainer-icon.svg`, not to scale),
then the series, then Listen/Your turn; the chips line becomes the gear,
the instrument, Key, Got it and the Metronome; presentation mode gains
its media icons and its own exit.

1. Register.
2. Mock-ups first, for the operator's approval before any code, in
   `docs/planning/mockups/` with a form,
   `docs/planning/feedback/session-116-mockups.form.json`, valid against
   the Form App's `schemas/form-schema.json`, as session 110's was: on a
   360 by 640 phone in portrait with Touch and with the piano, and in
   landscape with the piano. The top line: the icon, which opens a
   closeable About popup; the series' dropdown in place of the
   description; a Listen/Your turn toggle beside it that changes the pass
   without pausing and shows which is on. The chips line: the gear, the
   instrument, *Key*, *Got it* as a check mark from light grey to
   blue-green, and the Metronome, with an obvious mark on the right while
   it scrolls. Presentation mode: its top line with repeat, back,
   play/pause and next, and an exit of its own, pause staying in it. The
   score centred between the chips line and the instrument. The operator
   fills the form in and saves it before step 3; the step's notes say so.
   Tests: a mechanical check that the mock-ups and the form are there and
   the form parses.
3. The top line and the chips line built as approved, the icon copied
   into the app (as `src/icons/` draws the Metronome) and the About popup
   opened from it. Jest tests in `__tests__/index.test.tsx` (suite
   `app-check`): the top line's icon, series and toggle; the toggle
   changing the pass with the music still playing; the chips in the
   approved order; Got it's two states; the scroll's mark shown while the
   chips overflow; the About popup opened and closed.
4. Presentation mode built as approved, and the score centred. Jest
   tests in `__tests__/index.test.tsx` and `__tests__/fitMeasure.test.ts`
   (suite `app-check`): the media icons while playing; pause staying in
   presentation mode and the exit leaving it; the score's centre midway
   between the chips line and the instrument, playing and stopped, and
   the portrait screen fitting 360 by 640 with Touch and the piano.

### Session 117: The settings popup in tabs (V14 S5, from Demo 14's feedback)

The operator's items 2–4: the popup is awkward to navigate; it closes
after each choice, hiding the change and stopping a second; its choices
are not grouped. Mocked up first.

1. Register.
2. Mock-ups first, for the operator's approval before any code, in
   `docs/planning/mockups/` with a form,
   `docs/planning/feedback/session-117-mockups.form.json`, valid against
   the Form App's schema: the popup with large tabs, *Series | General |
   Progress | About*, each holding what today's popup and its *Settings*,
   *Progress* and *About* screens hold; a choice leaving the popup open
   and showing what is chosen; each group of options a row of option
   buttons, the groups between horizontal rules; on a 360 by 640 phone in
   portrait and in landscape. The operator fills the form in and saves it
   before step 3. Tests: a mechanical check that the mock-ups and the form
   are there and the form parses.
3. The popup built as approved: the tabs, the option groups and their
   rules, the popup staying open after a choice and closed by its own
   button or a tap outside. Jest tests in `__tests__/index.test.tsx`,
   `__tests__/settings.test.tsx`, `__tests__/progress.test.tsx` and
   `__tests__/about.test.tsx` (suite `app-check`): each tab shows its
   groups; a choice is stored and shown chosen with the popup still open;
   two choices made in one visit; every setting reachable as before.
4. The launcher icon, as the operator asked on 2026-12-15: the app's
   launcher, adaptive and monochrome icons, its splash and its favicon
   rendered from the operator's icon
   (`d:/chromatic-notation-trainer-icon-concept-4.svg`, the drawing
   `src/icons/appIcon.ts` holds), black on white, in place of Expo's
   defaults in `assets/images/`, and `app.json`'s adaptive icon and splash
   backgrounds white. Done before step 3, while the operator fills the
   form in. Tests: a mechanical check that each image is a PNG of its
   size and `app.json` names them on white.

### Session 118: Every pull plucks, and the piano as it was (V14 S6, the operator's report of 2026-12-15)

The operator, 2026-12-15, during session 117: with Touch in *Pluck/Strum*
a pull sometimes sounds nothing and has to be made again; in *Strike* the
piano sounds bad since session 115's sustain tone. The operator chose to
remove the tone: a piano note is its sample alone, as before session 115.

1. Register.
2. Every pull plucks. The practice screen scrolls, and a pull up or down
   the NoteComb can be taken by its scroll view, the touch cancelled
   before it has pulled: the NoteComb keeps every touch it starts until
   the finger lifts. Since session 114 the touches are made anew as a
   passage starts or stops, dropping a pull then under way: they are made
   once, and whether a passage plays is read as each pull sounds
   (`src/app/index.tsx`, `src/player/noteCombTouches.ts`). Jest tests in
   `__tests__/noteCombTouches.test.ts` and `__tests__/index.test.tsx`
   (suite `app-check`): a pull begun while stopped and finished after Play
   still plucks; the NoteComb does not give its touch up to the scroll
   view; a pull down, up and sideways each sounds.
3. The piano as it was: session 115's tone removed, `tone` from
   `src/audio/AudioPort.ts` and `src/audio/audioApiPort.ts` and its uses
   in `src/audio/soundBank.ts`, `src/player/noteCombTouches.ts` and the
   player; session 115's decode fix stays. Tests in
   `__tests__/audioApiPort.test.ts`, `__tests__/soundBank.test.ts`,
   `__tests__/noteCombTouches.test.ts` and
   `__tests__/exercisePlayer.test.ts` (suite `app-check`): the tone's
   tests go; a note in *Strike* and a piano note in Listen start their
   sample and no tone.

### Session 119: Stems by the pack (V14 S7, from Demo 14's feedback)

The operator's item 1: in Yankee Doodle the stems are far too tall in
3-48 (about an octave), a little short in 3-3579 (about five semitones)
and a little long in 4-369 (about nine); 3-48's should be eight
semitones, as on Clairnote's landing page, 3-3579's six, 4-369's seven to
eight; perhaps a rule from 3-48's eight that weighs the head's height
and where the stem meets it; a smart default, configurable, which may
need the engine; mocked up first, every staff side by side with
conventional notation. Today the trainer draws every stem 3.5 staff
spaces (`STEM_LENGTH_SPACES` in `packages/core/src/notation/scene.ts`),
and the oracle does not check stems.

1. Register.
2. Mock-ups first, for the operator's approval before any code:
   `docs/planning/mockups/stems.svg` and a form,
   `docs/planning/feedback/session-119-mockups.form.json`, valid against
   the Form App's schema. The four packs and conventional notation side
   by side, a bar of Yankee Doodle in each with stems up and down, at
   candidate lengths: 3-48 at eight semitones; 3-3579 at five (today's)
   and six; 4-369 at seven, seven and a half, eight and nine (today's);
   conventional at 3.5 staff spaces; and a rule from 3-48's eight that
   weighs each pack's head height and the stem's attachment, its lengths
   shown beside the operator's. The operator chooses in the form and
   saves it before step 3. Tests: a mechanical check that the mock-up and
   the form are there and the form parses.
3. Core `scene.ts`: each notation's stem length by the approved rule, in
   place of `STEM_LENGTH_SPACES`; the beams and the flags follow. Tests in
   `packages/core/test/notation/scene.test.ts` and `svg.test.ts` (suite
   `core-unit`): each pack's stem the approved length; and the app's
   room for the score still fitting (suite `app-check`). The setting the
   operator wants configurable is recorded in
   `docs/planning/solution-plan.md` as a handoff to the Configurator, whose
   packs hold the notation's settings, and to the engine, which engraves
   stems; the trainer reads it from the pack once a Configurator release
   carries it.

### Session 120: Every line equally thick in semitones (V14 S8, from session 119's second form)

The operator approved in session 119's second form
(`docs/planning/feedback/session-119-mockups-2.form.json`, 2026-12-16)
every pack's lines drawn equally thick in semitones, as Kite 4-369 draws
them, exactly as round 2 of `docs/planning/mockups/stems.svg` shows them:
stems 0.39, staff lines 0.3, ledger lines 0.6, beams 1.44 and bar lines
0.57 semitones. Today `packages/core/src/notation/svg.ts` gives each
thickness in staff spaces (`STAFF_LINE_SPACES`, `LEDGER_SPACES`,
`STEM_SPACES`, `BEAM_SPACES`, `BAR_LINE_SPACES`), as LilyPond does, so the
lines grow with a pack's staff space: a 3-48 stem is 0.52 semitones thick,
a 3-3579 stem 0.26. The mock-up is approved already; this session builds
it. The thicknesses are also handed to the Configurator and the engine as
settings of the pack (*Stems and line thickness* in
`docs/planning/solution-plan.md`): the trainer holds the approved values
until a Configurator release carries them, and then reads them from the
pack.

1. Register.
2. Core `svg.ts`: the score's ink drawn as the mock-up drew it, at Kite's
   sizes in semitones in every pack: the staff lines, ledger lines, stems,
   beams and bar lines at the thicknesses above, and the flags, dots,
   ties, rests and continued lines at Kite's sizes too. The scene's
   geometry stays as it is, except that a second beam (`SECOND_BEAM_SPACES`
   in `scene.ts`) stays clear of the first in every pack. Touch's own staff
   (`packages/core/src/instruments/touch.ts`) draws its lines and ledger
   lines at the same thicknesses. Tests in
   `packages/core/test/notation/svg.test.ts`, `scene.test.ts` and
   `packages/core/test/instruments/touch.test.ts` (suite `core-unit`):
   each pack's staff lines, ledger lines, stems, beams and bar lines the
   approved thickness in semitones; a second beam clear of the first in
   3-3579, the narrowest staff space; and the app's room for the score
   still fitting (suite `app-check`).

### Session 121: The ukulele, and the recorder's picture mocked up (V14 S9)

V14's instruments are two, by the operator's word in the consultation of
2026-12-14: the ukulele and the soprano recorder, beside the piano and the
mandolin. Four instruments say what this release is: not every instrument.
The seventeen others of the brief are documented in its §3 and are in no
session (*Four instruments* in `docs/planning/solution-plan.md`). Each of
the two has its JSON, coverage test, a method-book check with the source
noted, and its picture laid out for the landscape strip and the portrait
screen. The recorder's picture is mocked up first. The ukulele uses the
fretboard the mandolin has.

1. Register.
2. Mock-ups first, for the operator's approval before any code, in
   `docs/planning/mockups/` with a form,
   `docs/planning/feedback/session-121-mockups.form.json`, valid against
   the Form App's schema: the soprano recorder's holes (the thumb hole and
   seven, a half-covered hole and the two double holes shown), one written
   note in the landscape strip and on the portrait screen; and the
   instrument list of four with Touch. The operator fills the form in and
   saves it before session 122. Tests: a mechanical check that the
   mock-ups and the form are there and the form parses.
3. Core `packages/core/src/instruments/`: `ukulele.json` on the fretboard
   template, at pitch, in the standard tuning G4 C4 E4 A4 with the G
   string high (the guitar's top four strings a fourth up, so its chord
   shapes are the guitar's), with its start, range and keys checked
   against a beginner's method book with the source noted (or, as
   `mandolin.json` does, saying no book was opened). Tests in
   `packages/core/test/instruments/instrument.test.ts` and
   `fretboard.test.ts` (suite `core-unit`): it loads; every written pitch
   of its range has a fingering, and none outside it; the fretboard draws
   a tuning whose first string is not its lowest; every song's part lies
   in its range in each of its keys.
4. Its bank: `tools/build-bank.mjs` gains the ukulele's, from MS Basic's
   preset or the nearest it has, named in its `LICENSE.md`; the app offers
   the ukulele with its bank. Tests: `node tools/build-bank.mjs --check
   --instrument ukulele`, and Jest tests in `__tests__/soundBank.test.ts`
   and `__tests__/index.test.tsx` (suite `app-check`): the ukulele listed,
   its picture drawn in both orientations, its notes sounding from its
   bank.

### Session 122: The soprano recorder, and the instrument list (V14 S10)

1. Register.
2. Core: the recorder's holes template as approved in session 121's form,
   drawn for the landscape strip and the portrait screen, and
   `sopranoRecorder.json` in Baroque (English) fingering, the fingering of
   the school recorders and beginner methods the operator's students meet
   (the operator, 2026-12-14), sounding an octave above its written notes,
   with its start, range, keys and fingerings checked against a beginner's
   method book with the source noted. Tests in a new test file named after
   the template's source file, and in
   `packages/core/test/instruments/instrument.test.ts` (suite
   `core-unit`): it loads; every written pitch of its range has a
   fingering, and none outside it; every song's part lies in its range in
   each of its keys.
3. Its bank by `tools/build-bank.mjs`, from MS Basic's recorder preset or
   the nearest it has, named in its `LICENSE.md`, and the app offering the
   recorder: the first instrument whose sound does not die away, so a held
   note sounds for its written length, by session 115's held tone under
   the sample or by a looped sample, whichever keeps a whole note whole at
   the slowest pace. Tests: the bank's `--check`, and Jest tests in
   `__tests__/soundBank.test.ts` and `__tests__/index.test.tsx` (suite
   `app-check`): the recorder listed, drawn in both orientations, sounding
   from its bank an octave up, a whole note at the slowest pace sounding
   to its end.
4. App: the instrument list as approved in session 121's form — the
   piano, the mandolin, the ukulele, the soprano recorder and Touch — a
   stored instrument kept. Jest tests in `__tests__/index.test.tsx` and
   `__tests__/settingsStore.test.ts` (suite `app-check`): each instrument
   once, in the approved order; the portrait screen fitting 360 by 640
   with the largest picture.

### Session 123: Demo 15 (V14 S11)

1. Register.
2. Add a dated *Demo 15* heading to `docs/planning/feedback.md` (how to
   run it: `npm run phone` for the Samsung, `npm run web` for the
   browser; what it shows: sessions 113–122), and write
   `docs/planning/feedback/demo-15.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two
   dozen targeted tests, the only form of this demo. Every test's **Do**
   first says how to set the app up — the gear, the instrument chip, and
   each tab and option by its exact name on the screen — then what to do.
   The tests: the NoteComb's line groups whole in each pack; each song in
   each key on the staff, its melody alone; *Pluck/Strum* plucking while
   playing and strumming when stopped; a strum down and up; the buttons'
   three settings, *In the key* in every pass; the Metronome in Fixed
   rhythm; every pull plucking, down, up and sideways, while playing
   and stopped; the piano in *Strike* its sample alone; no decode error
   on the web; the top line, the toggle not
   pausing, the chips line and its scroll's mark, *Got it*'s check, the
   About popup; presentation mode's media icons, pause and exit; the score
   centred; the settings popup's tabs and groups, staying open; the stems
   and the lines' thickness in each pack; no rhythm graph anywhere; one
   exercise on the ukulele and on the soprano recorder, each picture
   against the real instrument
   where one is at hand, in landscape and in portrait; a whole note held
   on the recorder; the instrument list. The measurements (tap to sound in
   *Strike* and touch to sound in *Pluck/Strum*, read from the About
   screen after ten notes each; drift with the Metronome on the phone and
   the web) and the closing questions: the stems and the lines' thickness;
   the instrument list; the change that matters most; anything else.
   `README.md`'s table of slices is brought up to date: V14 Demo 14's
   fixes, the ukulele and the soprano recorder, V15 the program files and
   V16 the release.
   The operator fills the form in and saves the completed copy before
   session 124.

### Session 124: Write V15's sessions from Demo 15's feedback

1. Register.
2. Read the completed form, `docs/planning/feedback/demo-15.form.json`
   (its `status` `"submitted"`; each answer at
   `sections[].fields[].value`). Write a summary of its answers and
   measurements under Demo 15's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what they change and the
   latency and drift measured, and append V15's numbered sessions to this
   file in full (each at most three work steps, every test run named by
   its suite), numbered from 125: first whatever the form asks of V14's
   fixes and instruments, each layout change mocked up and approved
   before it is built; then the teacher program files; ending with V15's
   demo, Demo 16, whose step adds its heading and writes
   `docs/planning/feedback/demo-16.form.json`, one form, each test saying
   how to set the app up, and a plan session that writes V16's. Move V15
   out of *Later slices*. A form left blank is recorded as blank and
   changes nothing. This session writes the plan and nothing else.

### Session 125: The Play Area, the About tab and à la carte's first label (V15 S1, from Demo 15's feedback)

Demo 15's test 19, whose notes are about presentation mode: the
instrument sits at the screen's bottom, and the operator would have it
just under the music, for every instrument. The operator's answer in
session 124 (2026-12-17) is the **Play Area**: the score or bars, a
margin and the instrument measured as one block, the margin at most a
maximum (100 or 200 px) and shrinking until the block fits, the block
centred vertically. Test 13: About as a few bullet points and a link.
And the closing note: before anything plays, à la carte's dropdown shows
the pack's name, where the operator would have it start on the chromatic
scale. Each is a layout change, so each is mocked up and approved before
it is built.

1. Register.
2. Mock-ups first, for the operator's approval before any code, in
   `docs/planning/mockups/` with a form,
   `docs/planning/feedback/session-125-mockups.form.json`, valid against
   the Form App's `schemas/form-schema.json`, as session 116's was: on a
   360 by 640 phone in portrait with the piano, the recorder and Touch,
   and in landscape with the piano. Presentation mode's Play Area: the
   score or bars, the margin and the instrument as one block, centred
   vertically, with a maximum margin of 100 px and of 200 px side by
   side, the least margin about 20 px, and how the margin shrinks on a
   screen too short for the whole block. The stopped screen with and
   without the same Play Area under its chips line, for the operator to
   choose. The About tab as bullet points from the operator's draft (for
   learning a chromatic notation: it plays selected bars and songs, gives
   progressively harder exercises, and in Adaptive rhythm waits for the
   right note; for playing along: an on-board instrument that looks like
   the notes, fingering shown for some instruments, and Strike, Pluck and
   Strum), with a link to `https://notationtrainer.darndestdabbler.org/`
   for instructions, *Tap to sound* kept. And à la carte's dropdown
   showing its exercise, the chromatic scale by default, in place of the
   pack's name. The operator fills the form in and saves it before step
   3; the step's notes say so. Tests: a mechanical check that the
   mock-ups and the form are there and the form parses.
3. The Play Area built as approved, its measure in
   `src/layout/fitMeasure.ts` beside the score's (or in a file of its own
   named for it, with its test file): the space the score or bars need
   and the instrument's, the margin at its maximum where the block fits
   and shrunk where it does not, never under the least, the block centred.
   Jest tests in `__tests__/fitMeasure.test.ts` and
   `__tests__/index.test.tsx` (suite `app-check`): the margin at its
   maximum on a tall screen and shrunk on a short one; the block centred
   in presentation mode with each instrument, the piano, the mandolin,
   the ukulele, the recorder and Touch; the portrait screen still fitting
   360 by 640; on the stopped screen as the form chose.
4. The About tab's bullets and link, and à la carte's first label, as
   approved. Jest tests in `__tests__/about.test.tsx` and
   `__tests__/index.test.tsx` (suite `app-check`): the bullets and the
   link shown, *Tap to sound* after taps; à la carte's dropdown reading
   its exercise, the chromatic scale by default, and no pack's name.

### Session 126: The recorder's sound, the piano in Strike and the web's Tape warning (V15 S2, from Demo 15's feedback)

Demo 15's test 20: "Something is really wrong with the recorder. It
played way too slowly and sounded garbled." Its whole note (test 21) was
not tested. Test 8: "Strike doesn't sound like a piano. It is still off",
after session 118 removed the held tone. Test 9: on the web, while Frère
Jacques plays, React's *Cannot update a component (`ForwardRef`) while
rendering a different component (`Tape`)*: `src/layout/Tape.tsx` sets
its Animated value while it renders.

1. Register.
2. The recorder's sound found and fixed: whatever makes it slow and
   garbled (the looped sample's rate, its loop points against the
   sample's own length, or its octave), the step's notes saying which,
   with a whole note at 0.25x still sounding steadily to its end. Tests:
   Jest tests in `__tests__/soundBank.test.ts` and
   `__tests__/audioApiPort.test.ts` (suite `app-check`): the recorder's
   note at its written length and its own pitch an octave up, its loop
   inside its sample; and `node tools/build-bank.mjs --check --instrument
   recorder` if its bank is rebuilt.
3. The piano in *Strike* made the Piano's own note: the same sample, the
   same start and the same fade as the Piano instrument plays it, the
   difference found and named in the step's notes. Jest tests in
   `__tests__/noteCombTouches.test.ts` or `__tests__/exercisePlayer.test.ts`
   (suite `app-check`): a hexagon struck plays the piano's note exactly as
   a key of the Piano does, held or released.
4. The web's warning: the Animated value moved out of `Tape`'s render
   into an effect, so no component is updated while the tape renders.
   Jest test in `__tests__/Tape.test.tsx` (suite `app-check`): a song's
   tape rendered and moved past the playhead logs no *Cannot update a
   component* error, its strip still where the playhead puts it.

### Session 127: Pluck and Strum apart (V15 S3, from the operator's consultation)

The operator, 2026-12-18, having practised on the NoteComb: in
*Pluck/Strum* a tap while stopped chooses a note for a chord, which trips
a student who means only to play single notes as on a guitar. *Pluck* and
*Strum* are modes of their own again, three with *Strike*. No series,
song or program holds a chord yet (chords are a slice after 1.0, *Later
slices* below), so *Strum* is for playing freely, and its line says so.
No mock-up: the mode's list gains a third value, as it had until session
106, and nothing else on the screen moves.

1. Register.
2. App `src/player/noteCombTouches.ts`: three modes, strike, pluck and
   strum. *Pluck*: a touch that lands sounds nothing, a pull of
   `PULL_POINTS` sounds its own note alone from the guitar's bank, and a
   tap chooses nothing and is drawn as nothing, stopped or playing — what
   Pluck/Strum does today while a passage plays. *Strum*: as Pluck/Strum
   is today, a tap while stopped choosing up to three notes, a pull
   strumming them down or up, and only plucking while a passage plays.
   Adaptive rhythm is told each pull's notes as now. Jest tests in
   `__tests__/noteCombTouches.test.ts` (suite `app-check`): in Pluck a
   tap while stopped marks nothing and a pull after it sounds its own
   note alone, once, from the guitar's bank; in Strum every test of
   Pluck/Strum's still passes under its new name; in Strike a moving
   touch still strikes on landing and pulls nothing.
3. App `src/settings/settingsStore.ts`, `src/app/index.tsx` and the
   settings popup: the mode's row has three values, *Strike (like a
   piano, one note at a time)*, *Pluck (like a guitar: pull a note to
   pluck it)* and *Strum (like a guitar: tap notes first, then pull one
   to strum the chord; for playing freely, the exercises have no chords
   yet)*. The stored ids are those of before session 106: `guitar` is
   Pluck, so a stored Pluck/Strum reads as Pluck, and `guitar-chords` is
   Strum, no longer read as another. Until the first pull of the visit
   the instruction line says in Pluck how a note is pulled, and in Strum
   that too and how notes are tapped first. Jest tests in
   `__tests__/settingsStore.test.ts`, `__tests__/settings.test.tsx` and
   `__tests__/index.test.tsx` (suite `app-check`): the three modes listed
   with their lines, each stored and read back; settings stored by the
   last build with `guitar` loading as Pluck; a tap on a hexagon in Pluck
   drawing nothing chosen; tapped notes drawn chosen in Strum and a pull
   strumming them; each mode's instruction shown and gone after the first
   pull.

### Session 128: The ABC subset in the core (V15 S4, from the operator's consultation)

The operator's consultation of 2026-12-18 (*The program file in ABC* in
`docs/planning/solution-plan.md`): a teacher's series are written music,
not the generator's parameter sets, and they are written in ABC. Free
online editors show and play ABC as it is typed, one file holds many
tunes, and it can write the chords a later slice brings. This session is
the reader of one tune; session 129 is the program around it.

1. Register.
2. Core `packages/core/src/music/abc.ts`: one ABC tune read into the
   `Phrase` the LilyPond subset gives (`music/lilypond.ts`), by the ABC
   standard 2.1, the file's header comment citing each rule it takes
   from it. The header: `X:`, `T:`, `M:` (a fraction, `C` or `C|`), `L:`
   (the standard's default where it is left out), `K:` (a major or minor
   key by its tonic, its sharps and flats applied to the notes); `C:`,
   `N:`, `Q:` and the other information fields read and ignored. The
   body: the notes `C`–`B` and `c`–`b` with `,` and `'` (`C` is middle
   C), `^`, `_` and `=` carried to the bar's end as the standard says,
   a length as a multiplier (`2`, `/2`, `3/2`) that makes one note of the
   core's (whole to sixteenth, one or two dots), rests `z`, ties `-`,
   the bar lines `|`, `||` and `|]`, comments `%` and a line continued
   with `\`. Spaces between notes change nothing: the notation beams as
   it beams the built-in music. Every bar fills the metre. An `AbcError`
   names the line, the column and the text at fault for anything else,
   each in words a teacher can act on: a chord `[CEG]` ("chords are not
   supported yet"), a repeat or an ending, a tuplet, a grace note, a
   decoration, a chord symbol, a broken rhythm `>`, lyrics `w:`, a
   second voice `V:`, a field inside the music, a double sharp or flat,
   a length that is no single note ("write it as tied notes"), a bar too
   short or too long (a pickup bar included), a key or metre it does not
   know. Tests in `packages/core/test/music/abc.test.ts` (suite
   `core-unit`): the four built-in songs written in ABC give the phrases
   their LilyPond text gives; notes across each octave's boundary
   (`B, C`, `B c`, `b c'`) and an octave's leap at their own pitches;
   each length from a whole note to a sixteenth, dotted and double
   dotted, under `L:1/4`, `L:1/8` and no `L:`; a key's sharps and flats
   applied and a natural undoing one for its bar alone; rests and ties,
   a tie across a bar line; and each fault refused by its name with its
   line and column.
3. `abc.ts` exported from `packages/core/src/index.ts`, and the oracle
   over the ABC reading: `packages/core/oracle/` gains the four songs
   read from ABC, drawn as the engine draws them (suite `core-oracle`).
   Tests: the oracle's new cases; `packages/core/test/index.test.ts`
   (suite `core-unit`) the export.

### Session 129: The teacher's program file (V15 S5, from Demo 3's feedback)

The teacher program files, as Sol and Argon advised after Demo 3 and as
the operator's consultation of 2026-12-18 wrote them: a program is one
ABC file, each tune a series, in the file's order. A series is *Bars*,
practised a bar at a time as a built-in series is, or *Score*, a piece
practised two bars at a time as a song is. What ABC has no field for is
a `%%` directive, which other ABC programs ignore, so the file still
opens in any ABC editor. No account, no student names in the file, no
editor in the app, no generated series in the file. The operator asked
for plenty of examples a teacher can copy and change, above all where
notes cross an octave's boundary and where the lengths change. How a
student opens a program is a layout change, so it is mocked up here and
built in session 130.

1. Register.
2. Core `packages/core/src/curriculum/program.ts`: the program file read
   and validated. `%%program-title`, before the first tune, is its
   title; `%%program-passes` (`listen`, `your-turn`, in the order
   wanted) its passes, the built-in recipe's where it is left out, and
   the same directive inside a tune that series' own. Each tune is a
   series: `X:` its number, which is what its progress is kept by, `T:`
   its name, `%%series bars` or `%%series score` its kind, a score where
   it is left out, and its music read by `music/abc.ts`. Each fault is
   named with its line: no title, no tune, a tune with no `X:` or no
   `T:`, a number used twice, a tune with no notes, a `%%program-` or
   `%%series` directive it does not know, a pass it does not know, and
   the ABC reader's own. A series' groups come in the shape
   `curriculum.ts` gives the built-in ones (`BarGroup[]`): a bar a group
   for Bars, two bars a group for Score, the series in its written key
   and moved by whole octaves into the instrument's range as `songIn`
   chooses the octave, and a series no octave fits refused for that
   instrument by name. Tests in
   `packages/core/test/curriculum/program.test.ts` (suite `core-unit`):
   a program of two series read, its title, names, kinds and passes; a
   series' own passes; the groups of a Bars and of a Score series; a
   series fitted to the NoteComb and to the recorder, and one that fits
   neither refused; each fault refused with its name and line.
3. The examples and the guide. In `site/programs/`, published with the
   site so that each has a link: `starter.abc`, a template with a
   comment on every line that says what to change; `octaves.abc`, Bars
   series that cross each octave's boundary going up and coming down
   (`A, B, C D`, `A B c d`, `a b c' d'`), leap an octave, and run two
   octaves through; `durations.abc`, Bars series whose lengths change
   within a bar (quarters to eighths to sixteenths, a dotted quarter and
   its eighth, a double dot, a half against quarters), the same bar
   written under `L:1/4` and under `L:1/8`, with rests, and with ties
   inside a bar and across a bar line; `keys.abc`, sharps, flats and
   naturals, an accidental carried through its bar, and series in G, F,
   B♭ and A minor; `songs.abc`, the four built-in songs as Score series;
   and `first-term.abc`, a program as a teacher might write one, Bars
   and Score mixed, with its passes set. `docs/program-files.md`, how a
   teacher writes one: copy an example and change it; a table of every
   symbol the trainer reads, each with a bar that uses it; what it
   refuses and what to write instead; how to see and hear a tune in an
   online ABC editor before opening it in the trainer; and, under a
   heading of its own, that a program holds no chords yet, so *Strum* is
   for playing freely — with a comment in the file that this paragraph
   and the reader's refusal change when chords come (*Later slices*).
   Tests in `packages/core/test/curriculum/program.test.ts` (suite
   `core-unit`): every file in `site/programs/` read without a fault,
   each of its series fitting the piano; every bar the guide's table
   shows read by `music/abc.ts`; and the oracle over the examples'
   series (suite `core-oracle`).
4. Mock-ups first, for the operator's approval before any code, in
   `docs/planning/mockups/` with a form,
   `docs/planning/feedback/session-129-mockups.form.json`, valid against
   the Form App's `schemas/form-schema.json`: where a program is opened
   (from a file, from a link) on the settings popup's Series tab; how its
   series show in the series' dropdown and on the Series tab beside the
   built-in program, a series that does not fit the instrument included;
   where a fault's words and line are shown; and its progress on the
   Progress tab. The operator fills the form in and saves it before
   session 130. Tests: a mechanical check that the mock-ups and the form
   are there and the form parses.

### Session 130: A program opened from a file or a link (V15 S6)

1. Register.
2. As approved in session 129's form, a program, an `.abc` file, opened
   from a file and from a link, fetched and cached as
   `src/pack/packStore.ts` caches a pack, in
   `src/program/programStore.ts`, its fault shown in words with its line
   where the core refuses it; the series' dropdown and the Series tab
   offering its series, a Bars series played a bar at a time and a Score
   series two bars at a time, each in the chosen notation. Jest tests in
   `__tests__/programStore.test.ts` and `__tests__/index.test.tsx` (suite
   `app-check`): a program opened from a file and from a link, cached and
   opened again offline; a bad program refused with its fault and line;
   its series in the dropdown; a Bars and a Score series drawn and
   stepped through; a series that does not fit the instrument shown as
   approved.
3. Progress kept per program on the device, the built-in program's
   progress kept as it is in the settings stored by the last build, and
   the Progress tab showing the chosen program's. Jest tests in
   `__tests__/settingsStore.test.ts` and `__tests__/progress.test.tsx`
   (suite `app-check`): *Got it* in a teacher's program leaving the
   built-in program's progress alone; settings stored by the last build
   loading with their progress; a reset clearing only the chosen
   program's.

### Session 131: Demo 16 (V15 S7)

1. Register.
2. Add a dated *Demo 16* heading to `docs/planning/feedback.md` (how to
   run it: `npm run phone` for the Samsung, `npm run web` for the
   browser; what it shows: sessions 125–130), and write
   `docs/planning/feedback/demo-16.form.json` for the Form App, valid
   against its `schemas/form-schema.json`, as *Demo feedback through the
   Form App* in `docs/planning/solution-plan.md` says: a dozen to two
   dozen targeted tests, the only form of this demo. Every test's **Do**
   first says how to set the app up — the gear, the instrument chip, and
   each tab and option by its exact name on the screen — then what to do.
   The tests: the Play Area in presentation mode with each instrument, on
   a tall screen and a short one, and on the stopped screen if approved;
   the About tab; à la carte's first label; the recorder's sound in an
   exercise, and a whole note held at 0.25x; the piano in *Strike* beside
   the Piano; no Tape warning on the web; *Pluck*, where a tap while
   stopped chooses nothing and a pull plucks, and *Strum*, where taps
   choose a chord and a pull strums it, each mode's line read; a
   teacher's program opened from a file and from a link (the examples at
   `https://notationtrainer.darndestdabbler.org/programs/`), on the phone
   and the web, a Bars series and a Score series played, the octaves' and
   the durations' examples read against their ABC, and its progress kept
   apart from the built-in program's; an example changed in a text editor
   by the guide and opened; a bad program refused with words that say
   what to fix. The measurements (tap to sound in *Strike* and touch to
   sound in *Pluck*, read from the About tab after ten notes each; drift
   with the Metronome on the phone and the web) and the closing
   questions: the Play Area's margin; the program file and its guide;
   Pluck and Strum apart; the change that matters most; anything else.
   `README.md`'s table of slices is brought up to date: V15 Demo 15's
   fixes, Pluck and Strum apart and the program files, V16 the release.
   The operator fills the form in and saves the completed copy before
   session 132.

### Session 132: Write V16's sessions from Demo 16's feedback

1. Register.
2. Read the completed form, `docs/planning/feedback/demo-16.form.json`
   (its `status` `"submitted"`; each answer at
   `sections[].fields[].value`). Write a summary of its answers and
   measurements under Demo 16's heading in `docs/planning/feedback.md`,
   record in `docs/planning/solution-plan.md` what they change and the
   latency and drift measured, and append V16's numbered sessions to this
   file in full (each at most three work steps, every test run named by
   its suite), numbered from 135: first whatever the form asks of V15's
   fixes and the program files, each layout change mocked up and approved
   before it is built; then the release's work, its guide pages carrying
   `docs/program-files.md` and saying that the exercises, the songs and
   the programs hold no chords yet, so *Strum* is for playing freely;
   ending with the release
   session, headed `Release 1.0.0 (release: 1.0.0)` with no steps. Move
   V16 out of *Later slices*. A form left blank is recorded as blank and
   changes nothing. This session writes the plan and nothing else.

### Session 133: Nine packs, and every stem behind its notehead (from the operator's consultation)

Rewritten in the operator's consultation of 2026-12-24. This session was
to add Oval-4-48 alone, from Configurator 1.4.0, and session 134 the nine
packs from 1.5.0. With 1.5.0 released, the nine are built here, once, and
1.4.0's `engine.stemsBehindHeads` never becomes a setting of the trainer;
session 134 keeps the *Stem* switch on the screen.

The design is the operator's, of 2026-12-21 and 2026-12-22, with Sol's
and Argon's advice. The operator rebuilt the oval noteheads on one outline
(3.19 semitones tall, so two heads a minor third apart just touch; the
heads in `D:\notehead-configs`), saw them engraved in six notations, and
settled this:

- A stem's place, in the middle of the head or at its side, is a choice
  within a pack and not a pack of its own. The Configurator carries both
  sets into the config: each shape's `anchors` is the set in use, so a
  config or a pack written before this loads unchanged, and the other set
  is written beside it, each labelled with its place. Its LilyPond export
  carries both when the notation has both.
- A stem is always drawn behind its notehead, with no setting, and is
  clipped to the outside of the head's outline, so no stem shows inside a
  hollow, filled or cut out.
- A false hollow is filled with the colour of the surface the score is
  drawn on, not with white.
- The minim anchors are optional in the Configurator; the trainer reads
  the crotchet anchors only, as today.
- Nine sample packs, in this order (the operator, 2026-12-24: Kite first,
  then the ovals, then the heart and the parallelogram; it replaces the
  ovals-first order of 2026-12-22): Kite 4-369, Oval-4-369, Oval-3-369,
  Oval-2-3579, Oval-3-3579, Oval-3-48, Oval-4-48, Heart-4-369 and
  Para-3-3579. A new learner starts on Kite 4-369, where the app has
  started on Oval-4-369. The heart and the parallelogram are there so
  that Kite is not alone in being no oval. Each of the nine offers both
  places for its stem. The heart, the parallelogram and the six ovals are
  four colours by pitch class from C, repeating every 4 semitones
  (`#000000`, `#50b4e9`, `#cc79a7`, `#725def`), by three fills, repeating
  every 3 (solid and the head's two hollows: split and backslash for the
  oval and the parallelogram, the left half and the right half for the
  heart). Oval-4-369, Oval-3-3579 and Para-3-3579 take the head narrowed
  until it is as wide as it is tall. Two hearts a major third apart leave
  a gap of about half a semitone, which the operator keeps.

It builds from Configurator **1.5.0**, tagged `v1.5.0`, and its oracle
needs engine **1.13.0** or later. The release's fixtures carry the nine
notations and both anchor sets: each shape's `anchors` is the set in use,
`anchorsPlace` (`"middle"` or `"side"`) says where it is, and
`otherAnchors` holds the same points at the other place.
`engine.falseHollowColor`, the engraved page's colour, is read past, and
so is an `engine.stemsBehindHeads` in a config saved by 1.4.0, whatever
it says. The trainer draws no time signature, so a config's
`timeSignature` section is read past too.

1. Register.
2. The core reads both anchor sets, and draws every stem behind its head
   and clipped to it. `loadNotation` (`src/pack/notation.ts`) reads, for
   each shape, `anchorsPlace` and `otherAnchors` where the config has
   them, into the `Notation`: a shape with `anchors` alone loads as
   today, an `anchorsPlace` that is neither `middle` nor `side` is
   refused naming the field, and so are an `otherAnchors` without an
   `anchorsPlace` and one missing `crotchetUp` or `crotchetDown`.
   The `Notation` says whether the stem's place can be chosen, which is
   when every shape a notehead rule can reach has both sets, and which
   place is the pack's own. The scene (`src/notation/scene.ts`) takes the
   place asked for and falls back to the pack's own when the notation
   cannot offer it. `sceneToSvg` and `phraseSceneToSvg`
   (`src/notation/svg.ts`) draw each stem before its head, and before
   every head of its cluster in a repeat-mode note, and clip it to the
   outside of the heads' outlines, in every pack and without reading
   `engine.stemsBehindHeads`; flags and beams keep their order and still
   join the stem's far end. They take the surface's colour and fill a
   hollow head's outline with it, white when none is given. Tests in
   `test/pack/notation.test.ts`, `test/notation/scene.test.ts` and
   `test/notation/svg.test.ts` (suite `core-unit`): both sets read, one
   set alone, each refusal; the choice offered only when every reachable
   shape has both; the stem at each place, and the fallback; the stem's
   rect before the head's path and clipped, in a single note, in a
   phrase and in a cluster, with the 1.4.0 setting true, false and
   absent; the hollow's fill in the surface's colour and in white.
3. Nine packs. `packages/packs/build.mjs` builds from `v1.5.0` and its
   `NOTATIONS` gains `oval-3-369`, `oval-2-3579`, `oval-4-48`,
   `heart-4-369` and `para-3-3579` and takes the order above, which is
   the order the pack screen and the settings list them in. Each has its
   name and description, the four existing packs' descriptions rewritten
   where their heads or colours changed, so `built/` holds nine packs and
   the site serves each at `packs/<id>/`; whatever changed in the four
   rebuilt is named in the report. `tools/copy-fixtures.mjs` and
   `packages/core/fixtures/SOURCES.json` take the nine into
   `packages/core/fixtures/packs/` with the release's
   `lines-beyond-the-staff.json`. `packages/packs/README.md` and
   `README.md` name nine packs. Tests:
   `packages/packs/test/build.test.mjs` (suite `packs-build`), the nine
   built and a release without one of them refused by name;
   `test/pack/pack.test.ts` and the tests that walk the packs (suite
   `core-unit`), the nine loaded and drawn, each offering the choice,
   each one's lines beyond the staff held to the fixture;
   `packages/core/oracle/oracle.test.ts` (suite `core-oracle`), the five
   new packs held to their LilyPond engravings at the pack's own place,
   and one oval at its other place.
4. The app offers the nine. `apps/trainer/src/pack/packStore.ts` bundles
   the nine in the order above and suggests their URLs, and
   `BUNDLED_PACK`, the pack a new learner starts on, becomes Kite 4-369;
   a learner's kept choice is restored over it, as today. Tests in
   `__tests__/packStore.test.ts` and `__tests__/pack.test.tsx` (suite
   `app-check`): the nine offered in order and chosen, Kite 4-369 the
   start with nothing kept, a kept choice restored; the tests in
   `__tests__/index.test.tsx` that took Oval-4-369 as the start choose it
   or take Kite.

### Session 134: The Stem switch on the screen (from the operator's consultation)

The operator's consultation of 2026-12-21 made a stem's place, in the
middle of the head or at its side, a choice within a pack. Session 133
gives the core both places and the app the nine packs that offer them;
this session puts the choice on the screen. Its other work moved to
session 133 on 2026-12-24.

1. Register.
2. The switch on the screen. The settings popup gains *Stem*, *Middle* or
   *Side*, shown only while the chosen pack offers the choice. The choice
   is kept for each pack by `apps/trainer/src/settings/settingsStore.ts`,
   starts at the pack's own place, and returns to it when a kept choice
   is one the pack no longer offers; a learner's progress is the pack's,
   whichever place is chosen. Every score the app draws (the exercise,
   the song, the Tape and the instruments' staves) takes the chosen place
   and the colour of the surface it sits on. The switch's place in the
   popup is mocked up and approved before it is built. Tests in
   `__tests__/settingsStore.test.ts`, `__tests__/settings.test.tsx` and
   `__tests__/index.test.tsx` (suite `app-check`): the switch shown for
   a bundled pack and absent for a pack with one set; the choice kept for
   each pack apart
   and across a restart; a kept choice the pack no longer offers falling
   back; the score redrawn at the chosen place.

### Session 135: The web export and its suite (V16 S1)

Demo 16's form came back blank (session 132), so V16 is the release's
work alone. It follows sessions 133 and 134, whose nine packs and *Stem*
switch it tests and the guide describes; if Demo 16's form is filled in
later, what it asks is an inserted session before the release. This
session publishes nothing: the web build goes to the site in session 138.

1. Register.
2. The web export. `npm run export -w apps/trainer` runs `npx expo export
   --platform web` into `apps/trainer/dist/`, ignored by git. The
   exported pages carry a title and a description. Whatever the export
   shows that `npm run web` does not (a sound or a pack that does not
   load, a page that does not open by its own address) is fixed here and
   named in the report.
3. The suite `app-web-uat`: Playwright, a development dependency of
   `apps/trainer`, on Chromium, over the exported files, served locally as
   GitHub Pages serves them (`/about` is `about.html`), with no request
   leaving the machine: a pack or a program asked of the trainer's site is
   answered from `packages/packs/built/` and `site/programs/`. Its files
   are `apps/trainer/web-uat/*.spec.ts`, which `app-check`'s jest is told
   to pass over. `npm run uat -w apps/trainer` exports first and then runs
   them, so no test starts a build, with a time limit per test and for the
   whole run; `dabbler.yaml` declares it as a suite covering
   `apps/trainer/` and `packages/core/src/`, and `README.md` says how to
   run it, the browser's one-time install included. The flows, in a
   phone-sized window: the app opens with no error on the console; a pack
   chosen, and one loaded by its URL; each instrument chosen; an exercise
   played through Listen and Your turn, then *Got it*; a song opened and
   its key changed; a teacher's program opened from its link and from a
   file, and one with a chord in it refused in words; the settings and the
   progress still there after a reload. The step is proved by `app-web-uat`
   and `app-check`.

### Session 136: The guide on the trainer's site (V16 S2)

The Coming Soon page stays the site's home until session 138; the guide
goes live beside it, at
`https://notationtrainer.darndestdabbler.org/guide/`.

1. Register.
2. The guide's words, in Markdown under `docs/guide/`, for a student and
   a teacher who have never seen the trainer, each screen's page with a
   picture of it taken from the web export (`docs/guide/images/`):
   `index.md`, what the trainer is, what a chromatic notation is, the
   first five minutes, and the pages; `practice.md`, the practice screen,
   Listen and Your turn, the lead-in and the Metronome, songs, *Got it*;
   `settings.md`, the settings popup tab by tab, by the names on the
   screen, *Stem* included; `instruments.md`, the four instruments and
   Touch, its face, its buttons, its rhythm, and *Strike*, *Pluck* and
   *Strum*; `packs.md`, the nine notation packs, loading one by its URL,
   and making a notation of one's own in the Chromatic Notation
   Configurator, described and linked
   (<https://configurator.darndestdabbler.org/>), since the About tab no
   longer names it; `privacy.md`, what is kept, on the device only, no
   account and nothing collected, what is fetched when a pack or a program
   is opened by its link, and the sound banks' licence notices. Where
   `instruments.md` describes *Strum*, and where `index.md` leads a
   teacher to the program files, the guide says that the exercises, the
   songs and the programs hold no chords yet, so *Strum* is for playing
   freely; `docs/program-files.md` is brought to say the same if it does
   not.
3. The guide's pages. `tools/build-guide.mjs` turns `docs/guide/*.md` and
   `docs/program-files.md` into HTML pages with one Markdown library
   (`marked`, a development dependency at the root) and one template, in
   the site's present style, light and dark, each page with the guide's
   list of pages; a link to an `.md` file becomes a link to its page.
   `.github/workflows/pages.yml` runs it into `_site/guide/` and also
   runs on a change to its sources; the pages themselves are not
   committed. Tests in `tools/build-guide.test.mjs` (suite `tools-unit`,
   whose command and cover gain the file): every source has its page,
   `program-files.html` among them; every link between pages and every
   picture leads to a file that is there; a missing one is refused by name.
4. The links to it. The About tab's *Instructions* link opens the guide,
   and the Series tab's link under **Teacher's program** opens
   `guide/program-files.html`; the words on the screen are unchanged, so
   nothing is mocked up. `site/index.html` links the guide, its teachers'
   part linking the program files' page in place of the file on GitHub.
   Tests in `__tests__/about.test.tsx` and `__tests__/index.test.tsx`
   (suite `app-check`): each link's address.

### Session 137: The phone's release build and the stores' text (V16 S3)

The session prepares; the operator builds for the stores and submits. It
needs no store account, and 1.0.0 does not wait for the stores.

1. Register.
2. The app's configuration for a release. `apps/trainer/app.json` gains
   the iPhone's bundle identifier, `org.darndestdabbler.notationtrainer`
   as on Android, and its declaration that it uses no encryption of its
   own; the icons and the splash image are checked against what each store
   asks. `apps/trainer/eas.json` gains a `preview` profile (an Android
   package to install directly) and a `production` one (the stores'
   builds, the build number raised by EAS). Its check reads the
   configuration with `npx expo config`; `app-check` holds.
3. The release build on the operator's Samsung, built on this machine
   with no account (`npx expo run:android --variant release`, after the
   prebuild as Demo 16's *Run it* says): the app starts with no
   development server and with the network off, an exercise sounds, a
   program opens from a file, and, with the network on, from a tapped
   link. What fails is fixed here. The report says what was tried on the
   phone and by whom; with no phone attached, it says that it was not
   tried, and the operator tries it before session 139.
4. `docs/store-release.md`: the store text (the name, the short and the
   full description, the keywords, the category, and the guide's
   `privacy.html` as the privacy address), the answers to each store's
   privacy form, the pictures each asks for and where they are, and the
   operator's steps in order: the Expo, Apple and Google accounts, `eas
   build --profile production` for each platform, and `eas submit` to
   TestFlight and to Play internal testing. The text claims four
   instruments and Touch and no more, and no latency figure, none having
   been measured since Demo 10. Its check is that each address and file it
   names is there.

### Session 138: The documents, the version and the web build live (V16 S4)

The web build becomes public when this session lands, one session before
the release, because the release session has no steps. The operator opens
`https://notationtrainer.darndestdabbler.org/` on the phone and on the
computer, and is content with it, before starting session 139.

1. Register.
2. The documents and the version. `README.md` drops *A work in progress*
   and says what 1.0.0 does, with the nine packs, the four instruments and
   Touch, the site, the guide, a new picture of the practice screen, and
   chords as the work ahead. `CHANGELOG.md` is written, its first entry
   1.0.0 with what the trainer does and what it does not do yet: no
   chords, Touch in portrait only, the store builds in testing or not yet
   submitted, whichever is so. `version.json`, `apps/trainer/app.json` and
   the `package.json` files that carry a version say 1.0.0, with
   `package-lock.json`. The check compares the versions; `app-check` holds.
3. The web build at the site's address. `.github/workflows/pages.yml`
   installs with `npm ci`, exports the web build and puts it at the site's
   root, with `packs/`, `programs/` and `guide/` beside it at the
   addresses they have, and runs also on a change to `apps/trainer/` or
   `packages/core/`; the Coming Soon page and its picture are removed, the
   list of example programs being in the program files' page. The
   workflow's opening comment is brought up to date. The check assembles
   the site as the workflow does and finds the app, a pack's manifest, an
   example program and the guide in it; `app-web-uat` proves the app.
4. Rehearse the packaging: `dabbler packaging --rehearse`, which packs and
   pushes nothing, and read the archive's list of files: the source, the
   guide and the licences in, the process records out, as `.gitattributes`
   says. The archive leaves out `docs/planning` and `docs/sessions`, so a
   link to either in a document it carries goes to GitHub.

### Session 139: Release 1.0.0 (release: 1.0.0)

### Session 140: The README's picture, from the phone (from the operator's consultation)

From the operator's consultation of 2026-12-28. The README's picture is a
browser window at a phone's size, with the piano and Kite 4-369; the
operator's blog post shows a newer one, taken on the phone, with Touch. This
session puts that picture in the README. It changes no code and nothing the
site serves, and it calls for no release: the README is read on GitHub.

1. Register.
2. Copy the operator's screenshot,
   `D:\Projects\blog-notion-of-a-new-notation\content\posts\the-notion-of-a-new-notation\trainer.jpg`
   (1080 by 2050: the practice screen on the phone, *Frère Jacques* in G,
   Your turn, an oval notation on a 3-5-7-9 staff, and the Touch
   instrument's hexagons under the staff, one ringed in yellow), to
   `docs/images/trainer.jpg`, unchanged, and remove
   `docs/images/trainer.png`, which nothing else uses. If the screenshot is
   not there, report the step blocked and say so; never draw or generate
   one in its place. The check is that `docs/images/trainer.jpg` is a JPEG
   of 1080 by 2050 and that `docs/images/trainer.png` is gone.
3. `README.md`: the picture is `docs/images/trainer.jpg`, at the width the
   present one has, with alt text and a caption that say what this picture
   shows: the phone, the song and its key, the notation by its name, and
   Touch. The notation is named as the operator names it; the plan's
   reading of the picture is Oval-3-3579, to be confirmed with the operator
   before it is written. Nothing else in the README changes. The check is
   that the README names `docs/images/trainer.jpg`, that the file is there,
   and that the README no longer names `trainer.png` or the piano in the
   picture's alt text and caption.

### Session 141: The oracle suite, faster and only when code changes (from the operator's consultation)

From the operator's consultation of 2027-01-01. Session 140 changed the
README and a picture, and waited 29 minutes for `core-oracle`, which
usually takes about seven and a half. The suite engraves one phrase at a
time, and for each it starts three programs in turn: LilyPond to ask its
version, LilyPond to engrave, and Python to harvest. The operator's rule is
that the one run that must be whole is the run before a release. This
session keeps every comparison, makes the suite faster, and leaves it out of
a session that changes no code. No release.

1. Register.
2. **The version asked once.** `packages/core/oracle/oracle.test.ts` checks
   each LilyPond's version once in a run, not once an engraving. A missing
   or wrong version still fails every test that needs it, in the same words.
3. **Several engravings at a time.** `tools/oracle.mjs` runs its programs
   without blocking (`execFile` in place of `execFileSync`), and the tests
   take their engravings from one small pool, each in its own temporary
   folder as now. The pool is half the machine's processors, at least one
   and at most eight, so that the computer stays usable. A program's time
   limit starts when the program starts, and no test fails for the time it
   waited its turn. `node tools/oracle.mjs <music.ly>` prints what it
   prints now. The check is that the tests' names and number are the same
   before and after and all pass, and that a place made wrong on purpose
   still fails, then is put back. The suite is timed before and after, one
   after the other on the same machine, and both times are reported.
4. **Only when code changes.** In `dabbler.yaml`, `core-oracle` declares
   `select` and `test_name`, and `testing.selection.smoke` names
   `packages/core/oracle/oracle.test.ts`, so that the framework (4.2.1)
   runs the oracle when a `.ts` or `.mjs` source file changes and none of
   it when only documents and pictures do. The framework still runs the
   suite whole before a release, and whole where its last whole run was
   short. The file's comment says so, and says what does not start the
   oracle before a release: a change to a program in `site/programs/` or to
   a fixture alone. The check asks the framework's own selection, or reads
   its code where no command shows it, for three changes: `README.md`
   alone selects nothing, `packages/core/src/notation/scene.ts` selects the
   oracle, and `tools/oracle.mjs` selects it. If the framework cannot be
   set so, report the step blocked and say why.

Non-goals: no phrase, pack, LilyPond version or tolerance is dropped or
loosened; no result is kept from one run to the next; no other suite's
settings change, since each of them is usually done in under two minutes;
no change to the framework, which the operator is changing separately.

Tests: suite `core-oracle` itself.

### Used by hand or by an AI, and open to contributors: what sessions 142 to 152 are for

From the operator's consultation of 2027-01-01, with a survey of the four
repositories. The operator wants each of the four tools usable in two
ways: by a person working in the application, and by an AI that works
from published schemas, documents and commands. And the four are to be a
community's: people contribute, or clone them and make something better.
What the survey found here:

- **A program of one's own works today**, from a file or an address, and
  `docs/program-files.md` says the format precisely, with six examples on
  the site. It has no version, and nothing checks a program outside the
  app, though `parseProgram` gives its errors with line numbers.
- **A notation of one's own needs a web site.** A pack loads by address
  only (`apps/trainer/src/app/pack.tsx`), from a folder with a
  hand-written `manifest.json` on a site that allows it. There is no
  file to open and no command that makes the folder.
- **The manifest has no schema**: it is TypeScript in
  `packages/core/src/pack/pack.ts`. `/schemas/` on the site answers 404.
- **No page for an AI**, no `llms.txt`, and no page that takes a person
  through the four tools from a shape to a lesson.
- **No CONTRIBUTING, no test on a pull request** (`pages.yml` deploys and
  tests nothing), and `AGENTS.md` tells a visitor's AI that it is the
  orchestrator.

Proposed as **1.1.0**, a minor version: commands, an opened file and
documents are added, and every pack and program loads as it did. The
toolkit's sessions 19–22, the Configurator's 116–123 and the engine's
59–62 are the same work in those repositories. Sessions 142, 143 and 145
wait for nothing. **Session 144 waits for the toolkit's 1.3.0, the
Configurator's 1.7.0 and the engine's 1.15.0**, because it names their
addresses and checks that each answers.

### Session 142: Commands that check a program and make a pack, and the schemas (from the operator's consultation)

An AI asked for a learning program writes an ABC file; a person or an AI
with a notation has the Configurator's two files. Each needs to know
before opening the app whether the file is right, and the second needs
the pack's folder made. The rules exist in the core; this session gives
them commands and publishes what they check against. No release: session
152 publishes.

1. Register.
2. **`npm run check-program -- <file.abc or address>`**
   (`tools/check-program.mjs`, through `tsx` as the core's tests run). It
   reads the program with `parseProgram`, prints each error with its
   line and the replacement `docs/program-files.md` gives for a refused
   construct, and exits 1 on any. With none it prints what the program
   holds: its title, its passes, and each series with its notes, bars,
   key and range, so that an AI can compare what it wrote with what it
   meant. `--json` prints the same as JSON. The check is that the six
   programs in `site/programs/` pass and that a bad sample for each
   refusal in `docs/program-files.md` fails on the right line.
3. **`npm run check-pack -- <folder or address>`**
   (`tools/check-pack.mjs`): the manifest by `loadManifest`, the config
   by `loadNotation`, each error printed with the file and the field; a
   key the manifest's schema does not name is an error, `--lenient`
   making it a warning. With none it prints the pack's name, its staff
   lines, its heads and its stem places. The check is the nine built
   packs and a bad sample for each rule.
4. **`npm run make-pack -- <config.json> <export.ly> --out <folder>`**
   (`tools/make-pack.mjs`), with `--id`, `--name`, `--description`,
   `--author` and `--homepage`, the name taken from the config's
   `meta.notationLabel` when it is not given. It copies the two files,
   writes the `manifest.json` the loader reads (`packVersion`,
   `configSchema`, `config`, `lilypondInclude` and the rest), runs step
   3's check on the folder, and says how to load it: served from a site,
   or opened as a file once session 143 lands. `packages/packs/build.mjs`
   writes its manifests through the same function, and the nine built
   packs come out byte for byte as they are.
5. **The manifest's schema**, JSON Schema 2020-12,
   `packages/core/schemas/pack-manifest-1.schema.json`, its `$id`
   `https://notationtrainer.darndestdabbler.org/schemas/pack-manifest-1.schema.json`,
   every property described, refusing a property it does not name. A
   test holds it and `loadManifest` to the same verdict for the nine
   packs and the bad samples. For the config it names the
   Configurator's schema by its address
   (`https://configurator.darndestdabbler.org/schemas/1.0/config.schema.json`,
   its session 116) and copies nothing.
6. **The program format gets a version.** `docs/program-files.md` is
   headed *Program files, format 1*, says that a program is ABC text and
   so has no JSON Schema, that `check-program` is what checks one, and
   what would make a format 2. A summary of the format as data,
   `site/schemas/program-format-1.json` (each directive with its
   meaning, each construct read and each refused with its replacement),
   is written from the same table the page and the parser's messages
   use, and a test holds the three to one another.
7. **On the site.** `.github/workflows/pages.yml` publishes `/schemas/`
   with the manifest's schema, the program format's summary and an index
   page. The check assembles the site as the workflow does and finds
   each at the path its `$id` or the page names.
8. `README.md` and `docs/guide/packs.md` (*Making a notation of your
   own*) name the three commands in place of the hand-written manifest.

Non-goals: no npm package, the commands run from a clone; no change to
what the app loads; no schema for the config, which is the
Configurator's.

Tests: `tools/check-program.test.mjs`, `tools/check-pack.test.mjs` and
`tools/make-pack.test.mjs` join `tools-unit`; the schema's parity test
is in `packages/core/test/` (suite `core-unit`); `packs-build` holds the
nine packs unchanged.

### Session 143: A notation opened from a file (from the operator's consultation)

A person who has designed a notation in the Configurator has its saved
config on the computer or the phone, and the trainer asks for a web
address. Programs already open from a file (`programStore.ts`,
`openFile`); a notation should too. No release: session 152 publishes.

1. Register.
2. **A mock-up first**, for the operator to approve before anything is
   built, as V14 settled for every layout change: the pack screen with
   *Open a file* beside the address, what an opened notation looks like
   in the list and in Settings, how it is removed, and what is shown
   when the file is refused. It is a page under `docs/planning/mockups/`
   at 360 by 640 and at a desktop width.
3. **Open a file.** The pack screen opens either the Configurator's
   saved config, a `.json` alone, or a pack's `manifest.json` with its
   config beside it where the platform gives both. A config alone gets
   its name from `meta.notationLabel`, else from the file's name. It is
   read by `loadNotation` as a pack's config is, its errors shown as the
   address's are, and it is kept in the app's own storage with the
   packs loaded by address, so it is there at the next start and
   offline. On Android a `.json` shared to or opened with the trainer
   goes the same way where `+native-intent.tsx` can take it; if it
   cannot, the report says so and the screen's button is the way.
4. **The words.** `docs/guide/packs.md` puts the file first and the
   address second, and says what the Configurator's Save gives.

Non-goals: no editing of a notation in the trainer; no export of a pack;
no change to the nine packs or to what a pack may hold.

Tests: the store's and the screen's tests in `app-check`; a case in
`app-web-uat` that opens the Kite config from a file, practises one
series with it, restarts and finds it there, and one that opens a bad
file and reads the error; `core-unit` for anything the core gains.

### Session 144: From a shape to a lesson: the page that joins the four, and the page for an AI (from the operator's consultation)

Each repository says what its own tool does. Nothing takes a person, or
an AI, through the four in order. The trainer's site already carries the
guide and the example programs, so the page lives here, and the three
other repositories link to it. It also puts right what session 125 left:
About dropped its link to the Configurator, and the site must describe
and link it. **Waits for the toolkit's 1.3.0, the Configurator's 1.7.0
and the engine's 1.15.0.** No release: the site is published by the push.

1. Register.
2. **`docs/guide/make-your-own.md`, *Make your own notation and
   lessons*.** The four tools in order, each with what goes in, what
   comes out and where the file goes next: shapes drawn in Inkscape with
   the toolkit; the notation designed in the Configurator and saved; a
   score engraved with the engine; the notation and a program opened in
   the trainer. For each, two short columns: **by hand** (the
   application, the button, the tutorial's address) and **with an AI**
   (the format or schema's address, the command, the tool's own AI
   guide). It says what needs installing for each route, and which steps
   need nothing but a browser: the Configurator, and the trainer with a
   config and a program opened from files.
3. **`docs/guide/ai.md`, *Using the four tools with an AI*.** Written
   for the person and for the AI they hand it to. What to give the AI,
   one list of addresses; the whole chain as one worked example, run in
   this session and its files kept under `site/examples/ai/`: a
   notehead's SVG, formatted and checked; a config that uses it,
   validated and rendered; its export, a sample sheet engraved; a pack
   made and checked; a program of three series written and checked; the
   two opened in the trainer. Then, for the trainer's own part, what a
   program can hold and what it refuses (melody only: no chords,
   tuplets, repeats or pickup bars), how to write for a learner (the
   order of the examples in `site/programs/`, `starter.abc` as the
   template), and three prompts that work, each run against
   `check-program`. Then what an AI with no terminal can still do:
   write the program and the config, which the trainer and the
   Configurator check when the person opens them.
4. **`llms.txt`** at the site's root: what the trainer is and what the
   four tools are, in a few lines, then the addresses of the two pages
   above, `program-files.html`, `/schemas/`, `/programs/`, `/packs/`,
   and the three companions' guides for an AI, their schemas and their
   formats. The workflow publishes it.
5. **The guide's index and the README** link both pages first among
   what a teacher or a designer reads, and the README's table of the
   four repositories gains each one's guide for an AI. The guide says
   what the Configurator is and links it, and About's link is
   considered again with the operator.
6. **Every address answers.** `tools/build-guide.test.mjs` holds every
   link within the site. A second check, run in this session and named
   in its report, fetches every address on the two pages and in
   `llms.txt` that is outside the site, and the step is blocked, not
   worked around, while one of them does not answer.

Non-goals: no MCP server and no packaged skill, the pages, the schemas
and the commands being what any AI can use; no code in the app.

Tests: `tools-unit` (the guide's pages and links, `llms.txt` in the
assembled site, the worked example's files each passing the command
that checks it).

### Session 145: Contributing, CI, and a word for a visiting AI (from the operator's consultation)

Nothing tells a person how to contribute, how the maintainer would have
the work done, or that the code may be cloned and taken elsewhere; no
test runs on a pull request; and a visitor's AI that opens the
repository reads `AGENTS.md` and takes itself for the orchestrator. No
release.

**Before it starts**, the operator: turns GitHub Discussions on for the
repository (Issues are on); gives the address the Code of Conduct names
for reports; and confirms or changes the rule for outside pull requests
proposed in step 2.

1. Register.
2. **`CONTRIBUTING.md`, modelled on the toolkit's.** The model is
   `CONTRIBUTING.md` in `inkscape-music-glyph-toolkit`: the same
   sections in the same order, under the same headings, with a list of
   them at the top, and its wording kept wherever it fits this
   repository. The step reads that file first, and a difference from it
   is one this repository needs.
   - **Where to ask, and where to report.** A question or help getting
     started in Discussions, a fault or an idea in Issues (a fault says
     the device, the browser or the build, the pack, and what
     happened), a security fault privately as `SECURITY.md` says, and
     the Code of Conduct.
   - **The licence: CC0 1.0.** A contribution is given to the public
     domain, and anyone may clone the code and build something else
     from it, with no permission asked and a fork owed nothing back.
     The sound banks are under their own licences, which is unaffected.
   - **Setting up.** `npm ci`, Chromium once for the UAT, and what each
     suite needs beyond that (the Configurator's and the engine's
     checkouts for `packs-build` and `core-oracle`). A short map of the
     source: the core, the app, the packs, the tools, the site.
   - **Running the tests.** A table of the suites in `dabbler.yaml`,
     each with what it covers and its command, and which of them CI
     runs.
   - **Adding a test.** A file's tests are in the file named after it,
     beside it; a new function gets a test there, a changed one has its
     tests updated, a removed one takes its tests with it; a new suite
     goes in `dabbler.yaml` and, where CI can run it, in the workflow.
   - **How the maintainer would have the work done.** The maintainer
     **strongly prefers** that a contributor work with
     [dabbler-ai-orchestration](https://github.com/darndestdabbler/dabbler-ai-orchestration),
     or with something equivalent, which means anything that ensures
     three things: all work is cross-verified by another AI agent, one
     that did not write it; all work is covered by automated tests; and
     all work is sufficiently documented, for the person who uses the
     trainer and for the next person who changes it. The repository is
     already set up for it: `AGENTS.md`, `dabbler.yaml`,
     `docs/sessions/` and `docs/transcripts/`. It is a strong
     preference and not a condition, so a pull request made another way
     is still read. The maintainer is happy to help any developer get
     started with dabbler-ai-orchestration, and says to ask in
     Discussions.
   - **A pull request from outside.** **Proposed rule:** it is opened
     against `main`, and the template asks how the change was
     cross-verified, which tests cover it and what documents it; CI
     runs every suite but `core-oracle` (`core-unit`, `app-check`,
     `app-web-uat`, `packs-build` and `tools-unit`), and a failing
     suite is fixed in the pull request; the maintainer runs
     `core-oracle`, reviews it and merges it between sessions, never in
     the middle of one; and a change too large to review in one reading is
     asked for in parts. A change to what the trainer does says so in
     `CHANGELOG.md` and in the README or the guide's page that
     describes it. Then what is wanted most, from the README's *The
     work ahead*: chords, instruments, notations as packs, programs for
     `site/programs/`.
3. **`CODE_OF_CONDUCT.md`**, the Contributor Covenant 2.1, with the
   operator's address for reports. **`SECURITY.md`**, short: the app
   keeps its data on the device, as the guide's privacy page says, and
   how to report a fault privately.
4. **`.github/`**: issue forms for a fault (the device, the browser or
   the build, the pack, what happened), for an idea, and for a program
   or a notation offered to the site; a pull request template with the
   three questions step 2 names (how the change was cross-verified,
   which tests cover it, what documents it); and a workflow, apart from
   `pages.yml`, that runs `core-unit`, `app-check`, `app-web-uat`,
   `packs-build` and `tools-unit`, each with `dabbler.yaml`'s command,
   on every pull request and every push to `main`. For `app-web-uat`
   it installs Chromium. For `packs-build` it checks the Configurator
   out beside this repository, at the release the packs pin, where
   `packages/packs/test/build.test.mjs` looks for it
   (`../chromatic-notation-configurator`); a runner checks out only
   within its workspace, so both repositories go into folders of their
   own there. Neither suite has run on Linux: the session's own push
   is the first run, the step reads its result, and a suite that fails
   there for the runner's reasons and not the code's is reported, with
   the reason, and left out of the workflow and the rule rather than
   loosened.
5. **`AGENTS.md`, outside the managed fence**, and `CLAUDE.md`'s tail: a
   paragraph for an AI that was not started by Dabbler. It is not the
   orchestrator; to write a program or a pack it reads
   `docs/guide/ai.md`; to contribute it reads `CONTRIBUTING.md`. The
   check is that `dabbler bootstrap` leaves the paragraph where it is.
6. **The README**, *Running it*: what is the maintainer's own (the
   phone by name, `npm run phone`) moves to `docs/maintaining.md`,
   linked, nothing lost; what a contributor needs stays.

Non-goals: no code change; no oracle in CI, which needs two LilyPond
versions, Python and the engine's checkout, has run only on Windows, and
is run whole before every release. An oracle job started by hand is a
later session's, once a first run on Linux shows it passes.

Tests: a test in `tools-unit` holds the workflow to `dabbler.yaml`:
every suite but `core-oracle` is there, with its command, and no other;
it follows every link in the README and the new files,
and holds `CONTRIBUTING.md` to its seven headings, to every suite in
`dabbler.yaml` being in its table, and to the three things the
preference names.

### Session 146: The Tests workflow on a runner Playwright supports (from the operator's consultation)

Inserted before the changelog and the release, which become 147 and 148.
Every run of the Tests workflow has failed since session 145 added it,
all three at the same step, before a single suite ran: `npx playwright
install --with-deps chromium` ends with *Playwright does not support
chromium on ubuntu26.04-x64*. `ubuntu-latest` is now Ubuntu 26.04, and
the Playwright the app pins, 1.60, has no build for it. So no suite has
yet run on Linux, and session 145's first run proved nothing. No release.

1. Register.
2. **The runner named.** `.github/workflows/tests.yml` runs on
   `ubuntu-24.04`, which Playwright 1.60 supports, and not on
   `ubuntu-latest`; its comment says why, and that the name moves on
   when the pinned Playwright supports a later release. `pages.yml`
   installs no browser and keeps `ubuntu-latest`. `CONTRIBUTING.md`
   says which runner CI uses only where it already names one.
3. **A run on Linux before the session lands.** The step puts its change
   on a branch of its own at the remote, without moving `main` and
   without leaving anything in the working tree, and opens a draft pull
   request from it, which starts the workflow. It reads the run. A step
   that fails for the workflow's reasons (a package the runner lacks, a
   path, a checkout) is fixed in the workflow, in this session, and run
   again. A suite that fails for the code's reasons, or that cannot pass
   on Linux, is reported with its log and the reason, and is left out
   of the workflow, of `CONTRIBUTING.md`'s table of what CI runs and of
   the test that holds the two together, rather than loosened; a later
   session gets it. The pull request is closed and the branch deleted
   when the step ends, whichever way it went.

Non-goals: no newer Playwright, which would change what `app-web-uat`
runs with and is a session of its own; no code change outside the
workflow, the test that holds it and the document that describes it; no
oracle in CI.

Tests: `tools/contributing.test.mjs` holds the workflow's runner to a
named Ubuntu release, never `ubuntu-latest`, beside what it already
holds. The run of record for the workflow is step 3's, green, and then
the session's own push to `main`, which the operator reads.

### Session 147: Touch in a browser (from the operator's consultation)

Inserted before the changelog and the release, which become 148 and 149.
The operator, on an iPhone, 2027-01-01: whichever hexagon of Touch is
pressed, the lowest note sounds. An iPhone runs the web build. There
`touchComb` (`apps/trainer/src/app/index.tsx`) reads each finger's
`locationX` and `locationY`, which Android gives and a browser's touch
does not, so the place is NaN; `polygonDistance` answers 0, inside, for
NaN, and `noteCombAt` gives the first hexagon, F#3. Reproduced in
Chromium on the web export with touches sent to three hexagons; with the
two fields supplied, each pressed its own. In the same export a mouse
pressed nothing: the comb listens for fingers alone. `app-web-uat` chose
Touch and pressed no hexagon, so it saw neither. No release: session 152
publishes.

1. Register.
2. **A finger's place, from the page.** `touchComb` takes each touch's
   place from its `pageX` and `pageY` less the comb's left and top on
   the page, as `tapX` does for the measure, in a browser and on Android
   alike. A strike sounds no later than it does now, and a touch's down,
   moves and up stay in their order. `noteCombAt` gives no hexagon for a
   place that is not a number.
3. **The mouse.** In a browser the mouse's button pressed on a hexagon
   is a touch landing, its move with the button down a pull, and its
   release a lift, on the comb or off it: *Strike*, *Pluck* and *Strum*
   work with a mouse. The mouse events a browser sends after a finger's
   touch do not sound the note a second time.
4. **The page still under a pull.** In a browser a pull that starts on
   the comb does not scroll the page or select anything.

Non-goals: no change to how Touch looks, to its three modes or to what
it sounds; no keyboard play; no landscape Touch; no new phone build.

Tests: `noteComb.test.ts` has the place that is not a number.
`index.test.tsx` gives its touches a place on the page, with the comb
away from the page's corner. `app-web-uat` presses at least three
hexagons far apart with a finger and with the mouse, each marking its
own and no other, and in *Pluck* pulls a note with each, the page not
moving; these fail on the code as it stands. Chromium stands for Safari
here.

**After it:** the push publishes the web build, and the operator tries
Touch on the iPhone: *Strike*, *Pluck* and *Strum*.

### Session 148: Ovals first, the stem at the side, and the pack screen (from the operator's consultation)

Inserted before the changelog and the release, which with sessions 149
and 150 after it become 151 and 152.
The operator, 2027-01-01, looking at the settings for notation packs:

- The pack chosen is not shown blue, as every other setting chosen is.
  `pack.tsx` draws each pack as a grey "Use …" button, and only the
  *Current pack* line above them changes.
- After a pack is chosen there is no way back to the settings, to set
  the stem's place for it. *Notation pack* closes the settings popup as
  it opens the pack screen (`GeneralGroups`' `onLeave`, and the à la
  carte rows' in `index.tsx`), so Back lands on the practice screen.
- Oval-4-369 comes first and is the pack a new learner starts on; Kite
  4-369 moves to just before the heart. Most music notationists prefer
  ovals, which dominate musicnotation.org, and the trainer should not
  lead with a head they do not like. It replaces the Kite-first order of
  2026-12-24 (session 133).
- The stem stands at the side of the head unless the learner says
  otherwise, which notationists would prefer too.

Not here: Oval-4-48's head, which the operator finds far too big and
wants at 45°. It takes the 30° head at 4.25 semitones tall, 6.00 wide,
as the mock-ups of 2026-12-21 had it; the 45° head, as wide as it is
tall, is Oval-4-369's. The change is the Configurator's, in its
`oval-4-48` notation, and reaches the trainer's packs with a release of
it, in session 150. No release: session 152 publishes.

1. Register.
2. **The order and the start.** The nine are listed Oval-4-369,
   Oval-3-369, Oval-2-3579, Oval-3-3579, Oval-3-48, Oval-4-48, Kite
   4-369, Heart-4-369, Para-3-3579, wherever they are listed:
   `BUNDLED_PACKS` and `PACK_URLS` (`pack/packStore.ts`, *Local Kite*
   still last) and `NOTATIONS` (`packages/packs/build.mjs`). Oval-4-369
   is current until a pack is loaded, chosen or restored, and takes the
   place of one of the learner's own that is removed while in use. A
   pack already kept stays the learner's pack, Kite 4-369 among them,
   and one kept as 45deg-369 is still Oval-4-369, found by its id and
   not by its place in the list. The packs' files do not change:
   `build.mjs --check` holds.
3. **The stem at the side.** `stemPlaceOf` (`settings/settingsStore.ts`)
   gives the side where the pack offers the choice and the learner has
   kept none for it; a place kept stays, and a pack that offers no
   choice keeps its own. The *Stem* switch shows *Side* chosen then.
   The core and the packs' configs do not change.
4. **The pack in use, blue.** On the pack screen the pack in use, a
   bundled one or one of the learner's own, is drawn as a chosen option
   is in the settings, blue with white words, and says so to a screen
   reader (`selected`); the others stay grey. Choosing another moves the
   blue at once. The *Current pack* line stays.
5. **Back to the settings.** Left by Back, the pack screen opened from
   the settings popup returns to the popup, open on the tab it was left
   from, with the *Stem* switch as the pack now in use has it; this
   holds for the General tab's *Notation pack* and for the à la carte
   row that opens the pack screen, in the app and in a browser. Nothing
   plays while the popup is open, as now. The Settings screen of its own
   (`settings.tsx`) already gets Back.
6. **The guide.** `docs/guide/index.md` says the trainer starts with
   Oval-4-369 and shows its first notes in it; `docs/guide/packs.md`
   lists the nine in the new order, names Oval-4-369 as the start and as
   what takes a removed pack's place, and says the stem starts at the
   side; `README.md` lists the nine in the new order. The guide's
   pictures that show a stem, the pack screen or the settings are made
   again.

Non-goals: no change to any pack's files, head or name; no change to
Oval-4-48's head; no Configurator release; no change to what the
LilyPond export carries; no new pack.

Tests: `packStore.test.ts` has the order, Oval-4-369 as the start and
after a removal, a kept Kite 4-369 restored, and 45deg-369 restored as
Oval-4-369. The tests beside `settingsStore.ts` have the side with no
place kept, a kept middle holding, and a pack with no choice keeping its
own. `pack.test.tsx` has the pack in use selected and no other, bundled
and the learner's own, moving with a choice. `index.test.tsx` has the
popup open again on its tab after Back from the pack screen, from both
ways in, and `settings.test.tsx` the *Stem* switch at *Side* for a pack
newly chosen. `packages/packs/test/build.test.mjs` has the order.
`app-web-uat` (`packs.spec.ts`) chooses a pack, sees it blue, goes back,
and sets the stem in the popup. Tests that took Kite 4-369 or a middle
stem as what the app starts with are changed to say so, or to the new
start.

**After it:** the push publishes the web build, and the operator opens
the settings, chooses a pack and sets its stem.

### Session 149: The clef whole on a song's tape (from the operator's consultation)

The operator, 2027-01-01: in some notations, Oval-3-48 for one, the
dozenal clef is cut off on the left; see *Mary Had a Little Lamb* and
*Ode to Joy* in Oval-4-48 and Oval-3-48. A song runs on the tape
(`layout/Tape.tsx`), which at rest stands with its first note under the
playhead, `PLAYHEAD_SHARE` (0.22) of the window from its left, and cuts
what falls outside the window. The clef and key signature stand before
the first note, and where they are wider than that share the clef is
pushed out. Measured on the web build in a window 390 wide, every song
alike: Oval-4-48 loses 26 pixels, the whole clef; Oval-3-48 11;
Oval-3-369 and Heart-4-369 7; Oval-4-369 4; Kite 4-369 2; Oval-2-3579,
Oval-3-3579 and Para-3-3579 none. In a window 1280 wide none is cut. A
series' bars are not on the tape, and show the clef whole. No release:
session 152 publishes.

1. Register.
2. **The playhead no nearer the left than the clef and key signature
   need.** The tape's playhead stands `PLAYHEAD_SHARE` of the window
   from its left, or further right where the line's start, its margin,
   clef and key signature up to its first note, is wider than that: at
   rest and at a song's first beat the whole clef is inside the window,
   with the margin the drawing gives it, in every bundled pack and in a
   pack of the learner's own. The lit band and the tap that finds a note
   follow the same playhead. The song's spacing (`songSpacing`,
   `index.tsx`) takes the room right of that playhead, so a full bar
   ahead is still in view, as the operator asked on 2026-12-06. In
   landscape and on a wide window, where the share already holds the
   line's start, nothing moves.

Non-goals: no change to the clef's size or place on the staff, to the
key signature, or to the core's drawing; no change to a series' bars; no
clef that stays in view as the tape runs.

Tests: `Tape.test.tsx` has a line whose start is wider than the share,
its strip at rest leaving the line's left edge inside the window, and
one whose start is narrower, its playhead where it was. `index.test.tsx`
has the song's spacing taken from the room right of the playhead that is
used. `app-web-uat` opens *Mary Had a Little Lamb* in Oval-4-48 and in
Oval-3-48 in a window 390 wide and finds both of the clef's digits
wholly inside the tape's window, at rest and as the first note sounds;
this fails on the code as it stands.

**After it:** the push publishes the web build, and the operator opens
*Mary Had a Little Lamb* and *Ode to Joy* in Oval-4-48 and Oval-3-48 on
the phone.

### Session 150: Oval-4-48's 45° heads, and a song from the window's left edge (from the operator's consultation)

Inserted before the changelog and the release, which become 151 and 152.
The operator, 2027-01-01, after session 149:

- Oval-4-48 still has its old heads: 30° ovals 4.25 semitones tall and
  6.00 wide. The 45° heads, 4.25 wide, are in the Configurator's 1.7.2,
  released the same day; the trainer's packs are built from its 1.5.0.
- A song has a little margin on the left that it does not need. Without
  it, and with the narrower heads, more of the next bar is seen.

Measured on the web build, *Mary Had a Little Lamb* at rest in C: in a
window 390 wide the staff starts 12 to 16 pixels from the left of the
window, by the pack; on a window 844 by 390, 33 to 94. Part is the staff
space the drawing leaves before the staff, and the rest is the playhead
held at `PLAYHEAD_SHARE` (0.22) of the window where the line's start is
narrower than that. No release: session 152 publishes.

1. Register.
2. **The nine packs from Configurator 1.7.2.** `REF` in
   `packages/packs/build.mjs` and `tools/copy-fixtures.mjs`, and the
   checkout's `ref` in `.github/workflows/tests.yml`, say `v1.7.2`;
   `packages/packs/built/` and the core's fixtures are made again by
   their own commands, the fixtures' hand-written manifests saying 1.7.2.
   Oval-4-48's heads are then Oval-4-369's, and its manifest's
   description, in `build.mjs`, says they are as wide as they are tall.
   Oval-3-369's heads sit half a semitone lower, on the pitch point of
   the other heads 3 semitones tall, as 1.7.2 has them, and its
   description says so (the operator, 2027-01-01, in this session). The
   other seven draw as they did: each config gains only
   `collisionSemis`, which is for chords. The exports
   need engine 1.14.0 or later, and `tools/oracle.mjs`, `dabbler.yaml`
   and the documents that say 1.13.0 say so; `core-oracle` holds on both
   LilyPonds. A learner who has the bundled Oval-4-48 in use, kept from
   before, has the new heads after the update; one opened from a file
   keeps the heads in its file.
3. **A song starts at the window's left edge.** At rest and at a song's
   first beat the staff starts at the left of the tape's window, in every
   pack, in portrait, in landscape and on a wide window: the playhead
   stands where that puts the first note (`playheadX`, `Tape.tsx`), and
   `PLAYHEAD_SHARE` goes. The clef keeps its place on the staff, so it is
   whole, as session 149 made it. The lit band follows the playhead, and
   the song's spacing in portrait takes the room right of it, so the
   widest bar has more. This replaces session 149's rule that nothing
   moves in landscape and on a wide window.
4. **The full bar ahead, measured again** in the nine packs and four
   songs in windows 360, 390 and 412 wide. The songs the test of session
   149 lists as too wide in Oval-4-48 (`TOO_WIDE`, `index.test.tsx`) are
   struck from it where they now fit, and `docs/planning/solution-plan.md`
   says where the playhead stands and which songs, if any, still run
   wider.
5. The guide's pictures of Oval-4-48 and Oval-3-369
   (`docs/guide/images/`) are made again, with any other that shows their
   old heads or a song's old margin, and looked at.

Non-goals: no change to the core's drawing, to the clef or to a series'
bars; no chords; nothing else taken from the Configurator's 1.6.0 to
1.7.2; no change to a notation opened from a file.

Tests: `packs-build` finds the built packs current with v1.7.2. The
core's pack tests have Oval-4-48's heads 4.25 semitones wide,
Oval-3-369's half a semitone under their pitch and the version 1.7.2. `packStore.test.ts` restores a kept Oval-4-48 with the new
heads. `Tape.test.tsx` has the staff's left edge at the window's, for a
narrow window and a wide one, with the band at the same playhead.
`index.test.tsx` has the widest bars in the room right of it.
`app-web-uat` keeps session 149's test of the clef and finds the staff's
left edge at the window's in Oval-4-48 and Oval-3-48.

**After it:** the push publishes the web build, and the operator opens
the four songs in Oval-4-48 on the phone, upright and turned.

### Session 151: The changelog and version 1.1.0 (from the operator's consultation)

1.1.0 is the three commands, the schemas, a notation opened from a file,
the two guide pages and the community files, Touch put right in a
browser, the ovals first with the stem at the side, Oval-4-48 on the 45°
head, and a song's tape from the window's left edge, its clef whole.
Proposed as 1.1.0, a minor version. No release: the next session publishes.

1. Register.
2. `CHANGELOG.md` gains 1.1.0, dated, with what is new and what is
   still not there (chords; the store builds, whichever way they stand).
   `version.json`, `apps/trainer/app.json` and the `package.json` files
   that carry a version say 1.1.0, with `package-lock.json`. The check
   compares the versions; `app-check` holds.
3. **The stores' screenshots**, at the operator's word (2027-01-01): the
   fifteen in `docs/images/store/` are replaced by those taken from
   session 150's web build, in `.dabbler/scratch/store150/out/`, at the
   same names and sizes, or taken again with `store150/shots.mjs` if the
   app has changed since. They show Oval-4-369, its stems at the side and
   its staff from the window's left edge; the fifth, another notation, is
   Kite 4-369. Each is looked at. The icon and the feature graphic stay.
4. `dabbler packaging --rehearse`, and the archive's list read: the
   commands, the schemas, the guide and the community files in, the
   process records out, as `.gitattributes` says.

Non-goals: no feature work.

Tests: every suite, whole, as before a release.

### Session 152: Release 1.1.0 (release: 1.1.0)

**After it:** the operator opens
`https://notationtrainer.darndestdabbler.org/llms.txt` and the two guide
pages, and a notation from a file on the phone.

### Session 153: A Background page in the guide (from the operator's consultation)

The operator, 2027-01-02, brought a draft page, *Background: kinds of
notation, and what is known*, with a patch that adds it to the guide, and
a note of the errors and unverified claims in the research behind it (a
deep-research report and a review of it). The page sorts notations by
seven questions, places the trainer's nine among the chromatic staff
notations of the Music Notation Project, and says what has been tried
elsewhere and what nobody has tested. It is for teachers and designers,
and is the first page of the guide that makes claims about other
people's work, so each claim was read against its source before this
session was planned. No release: the push publishes the site, and the
page goes into the next release's archive with the rest of the guide.

The consultation's corrected draft is `docs/planning/background-page.md`.
What it changed in the operator's draft, and why:

- **The gallery.** "Most of them give the same six answers" became a
  statement about the trainer's nine, with "many in the gallery" beside
  it and the admission that the gallery was not gone through system by
  system. The gallery page states no such count and sorts by neither
  layout nor rhythm signs.
- **What the gallery sorts by**: line spacing and lines per octave, the
  6-6 and 7-5 patterns, and what solid and hollow show. It does not sort
  by how long notes are written, which the draft said.
- **The criteria.** They are seventeen. Numbers 9, 8 and 3 are the three
  the draft names (octave periodicity, the twelve pitches spaced
  proportionally, independence of any instrument); none fixes a
  direction for time or asks for conventional rhythm signs. Number 7,
  one color, "considered essential", is one the nine packs do not meet
  as drawn, and the page now says so. At the operator's word
  (2027-01-02) it then gives the designer's argument for a looser
  reading, marked as an argument: a notation must not rely on color,
  and may use it as a second sign. In each of the nine, pitch is shown
  twice over, by the place on the staff and by the head (its color with
  its shape or fill), so the system is overdetermined and nothing
  needed is lost in one color.
- **Pitch patterns** are found "in the lines of a notation's staff or in
  its noteheads", as the Project's tutorial has it, where the draft had
  lines, color or shape. The operator, 2027-01-02, doubts that either
  pattern holds in any of the nine, and the page now says none is best
  described as 6-6 or 7-5: eight are 4-3 (four colors, three fills) and
  Kite 4-369 is 3-2-2 (three colors, two fills, two directions), each
  pitch having its own look beside its own place. Kite's config does
  make odd semitones hollow, which alone would be 6-6, and the page
  says that and why it does not read so. The lines' pattern is hard to
  see where a three-semitone head's pitch point is off its middle and
  where a head is taller than the space between lines (3-3579, 4-369).
  The Configurator can make a 6-6 or a 7-5 notation, by two fills or by
  where the lines are put, and the page says so.
- **Examples, not proposals.** At the operator's word, and to be very
  clear on the page: the nine notations are there to exercise the tools
  and show that they take more than solid and hollow ovals. The
  operator is not selling them. The page says this in bold near its
  top and again under the nine packs, and the argument about color is
  given as an argument, not as the designer's case for the packs.
- **Long notes.** Clairnote DN and TwinNote are named for the double
  stem on a half note, from their own pages. Clairnote SN writes rhythm
  conventionally, so "Clairnote" alone would be wrong there.
- **Klavarskribo.** "Mostly in the Netherlands" went: Wikipedia's figure
  is for "the Netherlands and abroad". Its two figures carry no citation
  there, and the page says so. "As its inventor had hoped" became what
  the article says: Pot expected the music world to take it up and was
  disappointed. The table has "Any; keyboard first".
- **Dodeka.** Designed in the 1980s (not 2016), tested by its makers in
  2018, who call the study small.
- **The 2024 study** (Cheng et al., read in full): 213 adults aged 18 to
  81, each seeing four of the ten notations, two of which were made for
  the study. The tasks and the result are restated as the paper has
  them. One of the ten, a piano tablature with colored lines for the
  black keys and conventional signs for length, is the nearest to a
  chromatic staff, and the page now names it with its mixed result,
  where the draft said only that none of the ten was one.
- **The 1991 study** (Rogers). The publisher's page refuses automated
  readers, so it was read from its ERIC abstract (EJ434991) and
  Wikipedia's summary: no clear evidence that color improved
  achievement, and some pupils unable to read uncolored notation well.
  The page gains the first of these.
- **Spelling**: American, at the operator's word (2027-01-02), ahead of
  the rest of the site, which session 154 changes.

Left for this session to check, at the operator's word (2027-01-02):

- Not checked, and left as the draft had them under its own caveat
  ("as it is usually described"): the table's rows for shape notes,
  Jianpu, tonic sol-fa and guitar tablature, and "Accounts differ" on
  Jianpu in teaching.

1. Register.
2. **The page.** `docs/planning/background-page.md` becomes
   `docs/guide/background.md`, without its comment, and the draft in
   `docs/planning/` is removed. The sentence that the nine are examples
   and not proposals stays in bold near the top, whatever else is
   reworded. Every link on the page is opened: each leads
   where the page says, and a claim whose source no longer bears it out
   is changed to what the source says, or taken out, and the step's
   notes say which.
3. **The four rows.** Each of the table's rows for shape notes, Jianpu,
   tonic sol-fa and guitar tablature is read against one source that
   describes the notation, cell by cell: how pitch is known, the staff,
   the grid, short notes, long notes and the instrument. A cell the
   source does not bear out is changed to what it says. Shape notes'
   grid is expected to become "seven letters, and four or seven
   degrees", the four-shape system having four shapes for seven
   degrees. "Accounts differ" on Jianpu in teaching stays only if two
   sources are found that differ, and is otherwise taken out. The
   operator's suggested source,
   `https://chromatone.center/theory/notes/alternative/`, was read by
   the consultation: it is a list of nine notations with a page each,
   naming no author and citing no study. It has nothing on shape notes
   or tonic sol-fa, and its numbered-notation page does not say how
   lengths are written, so it settles none of those three rows. Its
   tablature page bears out "fingering" for pitch ("instrument
   fingering rather than musical pitches") and may be cited for that
   row; its unsourced claims, such as how many in China read jianpu,
   are not taken up. The page may link to it as another list of
   alternative notations, and claims nothing on its strength. The
   step's notes name the source used for each row. The caveat under
   the table stays.
4. **In the guide.** `tools/build-guide.mjs` has the page in `PAGES`,
   named *Background*, after *With an AI*; `docs/guide/index.md` lists
   it in *The pages of this guide*, after *Using the four tools with an
   AI*, and *For teachers and designers* there points to it in a
   sentence. `docs/guide/make-your-own.md` links to it once, where it
   says which notations the tools are for.
5. **Elsewhere.** `README.md` names the page where it names the guide's
   pages for teachers and designers. `CHANGELOG.md` is not touched: it
   has no section for what is not yet released, and the next release's
   session writes the entry.

Non-goals: no release and no version change; no change to the app, the
packs or the other guide pages' claims; no line for the page in
`llms.txt`; no new research beyond checking the page's own links and the
four rows; no blog post, and nothing from the research report that the page does not
use.

Tests: `tools/build-guide.test.mjs` already holds every source to a page
and every link between pages to a heading, so it fails until the page is
in `PAGES` and passes with it, `packs.md#the-nine-packs` among its
links. It gains a test that the built *Background* page is listed by
every page, after *With an AI*, and that the index's table names it.

**After it:** the push publishes the site, and the operator reads
`https://notationtrainer.darndestdabbler.org/guide/background.html`.

### Session 154: American English across the site (from the operator's consultation)

The operator, 2027-01-02: the whole site is to be in American English,
not British. Today the app says *Practise* and *Colourblind*, the guide
has a page called *Practising* and writes colours, licence and grey, and
the README, the changelog, the contributing page and the example
programs do the same. Session 153's page is already American. No
release: the push publishes the site, and the next release carries the
app's words to the stores.

1. Register.
2. **The app's words.** Every word a learner sees or a screen reader
   says is American: *Practice* for the verb as for the noun, *Color*,
   *Colorblind*, *gray*, *center* and the rest, in the settings, the
   practice screen, Progress, the pack screen, About and the page's
   HTML. What is kept on a device does not change: a stored key such as
   `colourblindSafe` keeps its name, so nobody's settings are lost.
3. **The guide and the site.** `docs/guide/*.md`,
   `docs/program-files.md`, `site/llms.txt` and the comments in
   `site/programs/*.abc` and `site/examples/`, with `README.md`,
   `CONTRIBUTING.md`, `CHANGELOG.md` and `docs/store-release.md`'s
   listing texts. *Practising* becomes *Practicing* as the page's title
   and its name in `PAGES`; the file stays `practice.md`, and a heading
   whose words change keeps every link to it working. Where the guide
   gives both names of a note value, the American comes first, as now.
   A quotation, a licence's own text and another project's name are
   left as they are written.
4. **The formats stay.** A pack manifest's `licence` field is part of
   the published schema (pack-manifest-1) and of every pack made so
   far, and keeps its spelling; the guide's prose says *license* and
   names the field as it is. `make-pack` takes `--license` as well as
   `--licence`, and the guide shows `--license`.
5. **The pictures.** The guide's pictures and the stores' screenshots
   that show a changed word are taken again, and each is looked at.

Non-goals: no renaming of files, identifiers, stored keys or schema
fields; no change to comments in the source or to the planning and
session documents; no change to the Configurator's site or the other
two tools, which are their own repositories; no change of wording
beyond spelling and the few words that differ (*practise*, *grey*,
*licence*, *towards*, *learnt*).

Tests: the app's tests that look for *Practise* or *Colourblind* look
for the new words, and one holds that settings kept under the old keys
are still read. `tools/make-pack.test.mjs` has `--license` and
`--licence` writing the same manifest. `tools/build-guide.test.mjs`
gains a test that no built page of the guide, nor `llms.txt`, holds a
word from a short list of British spellings (colour, practis-, grey,
centre, favour, licence outside code), so the site stays American.
`app-web-uat` finds the settings by their new names.

**After it:** the push publishes the site, and the operator reads the
settings in the app and the guide's first pages.

---

### Session 155: A shorter Background page (from the operator's consultation)

The operator, 2027-01-02, on the guide's *Background* page: it is busy, and
claims more expertise than its author has. What sorts the notations stays;
most of the rest, the research above all, is greatly condensed, and the page
without its tables comes to about half its length (1,704 words now, 770 in
the text below). The page also says that the trainer's nine all use color
and so do not meet the Music Notation Project's criterion, and is to say
that the colors came from palettes made for color-blind readers, and that
they tell the reader something more. No release: the push publishes the
site.

What was checked on 2027-01-02, so the session need not do it again:

- **Where the colors come from.** [NCEAS's list of palettes](https://www.nceas.ucsb.edu/sites/default/files/2022-06/Colorblind%20Safe%20Color%20Schemes.pdf),
  page 2, shows Okabe and Ito's, with black, sky blue `#56b4e9` (ours is
  `#50b4e9`) and puce `#cc79a7` (ours exactly), and the IBM Design
  Library's, whose violet swatch is ours, `#725def`, as near as the picture
  can be measured. The RGB numbers printed under the IBM row are Paul Tol's
  by mistake: measure the swatch, do not read them.
- **Whether they stay apart.** Complete protan, deutan and tritan vision
  simulated (Machado and others, 2009) on the packs' colors: the closest
  pair under each is 14 (sky blue and puce), 16 (sky blue and puce) and 23
  (sky blue and violet) in CIEDE2000. No real reader was asked.
- **What they tell.** The page's own *Pitch pattern* entry: four colors
  that come round every four semitones in eight of the nine, and three
  every three in Kite 4-369.

1. Register.
2. **The page.** `docs/guide/background.md` becomes the text below. Its two
   tables are kept as they are, where the brackets say, but for two links:
   in the second, *Klavarskribo* leads to
   `https://en.wikipedia.org/wiki/Klavarskribo` and *Dodeka* to
   `https://en.wikipedia.org/wiki/Dodeka_music_notation`, which the text
   taken out held.

   > # Background: kinds of notation
   >
   > This page is for teachers and designers who want to know where the trainer's
   > notations sit among other ways of writing music. You do not need it to use
   > the trainer.
   >
   > The sorting is a rough one, made for this guide by someone who is not a music
   > scholar. The trainer's nine notations are **examples, not proposals**: they
   > show what the four tools can do, and nothing here argues that they are better
   > than another.
   >
   > ## Seven questions to ask of a notation
   >
   > [The first table, as it is]
   >
   > Short and long notes are asked about separately because several notations
   > answer the two differently, the trainer's among them.
   >
   > ## Some notations, sorted
   >
   > [The second table, with two links added]
   >
   > Most of these have variants that would be sorted a little differently.
   >
   > ## The family the trainer's notations belong to
   >
   > The [Music Notation Project](https://musicnotation.org/) has collected some
   > fifty chromatic staff notations in
   > [its gallery](https://musicnotation.org/systems/gallery/). The trainer's nine,
   > like many of those, give these six answers:
   >
   > - time runs left to right, and pitch is height;
   > - a note is known by its place on the staff;
   > - the staff's lines repeat in every octave;
   > - there are twelve places to an octave;
   > - a quarter note and anything shorter is written as in conventional
   >   notation, with stems, flags and beams;
   > - the notation is not tied to one instrument.
   >
   > These are the notations the four tools are for:
   > [Make your own notation and lessons](make-your-own.md) says what they can and
   > cannot make.
   >
   > Inside the family the notations differ:
   >
   > - **The staff's lines**: how far apart they are, and how many there are to an
   >   octave.
   > - **The pitch pattern.** A [6-6 pattern](https://musicnotation.org/tutorials/6-6-and-7-5-pitch-patterns/)
   >   tells the two whole-tone scales apart, so that a chord or an interval looks
   >   alike in every key. A 7-5 pattern tells A to G apart from the other five, as
   >   a piano's keys do. Either is found in the staff's lines or in the noteheads.
   > - **What solid and hollow mean**: a note's length, its pitch, or neither.
   > - **Long notes.** Where solid and hollow show pitch, a half note needs another
   >   sign, such as the double stem of
   >   [Clairnote DN](https://clairnote.org/dn/rhythm-notation/).
   >
   > ### Where the trainer's nine packs sit
   >
   > A pack's name has three parts: the **shape** of its heads, how **tall** a head
   > is in semitones, and **where the staff's lines are**, in semitones above each
   > C. Oval-4-369 has oval heads about four semitones tall, on lines 3, 6 and 9
   > semitones above each C. [Notation packs](packs.md#the-nine-packs) shows all
   > nine.
   >
   > - **Lines.** *369* has lines a minor third apart, *3579* a whole step apart,
   >   and *48* a major third apart, which is
   >   [Clairnote's staff](https://clairnote.org/staff/).
   > - **Pitch pattern.** None of the nine is best described as 6-6 or 7-5. Eight
   >   have what might be called a 4-3 pattern: four colors that come round every
   >   four semitones, and three fills that come round every three. Kite 4-369 has
   >   a 3-2-2 pattern: three colors, two fills and kites pointing two ways. Either
   >   gives each of the twelve pitches a look of its own.
   > - **Solid and hollow** show pitch, never length.
   > - **Long notes** are repeated heads: two for a half note, four for a whole
   >   note.
   >
   > The [Configurator](https://configurator.darndestdabbler.org/) will make a
   > notation that chooses otherwise, a 6-6 or a 7-5 one among them.
   >
   > ### Color
   >
   > The Project's [criteria](https://musicnotation.org/systems/criteria/) ask that
   > a notation can be written in one color, partly for readers who are
   > color-blind. The trainer's nine all use color, so as they are drawn they do
   > not meet this one. Their colors do come from two
   > [palettes made for color-blind readers](https://www.nceas.ucsb.edu/sites/default/files/2022-06/Colorblind%20Safe%20Color%20Schemes.pdf),
   > Okabe and Ito's and the IBM Design Library's, and no note depends on them: its
   > place on the staff is enough alone.
   >
   > What the color adds is a sign of the interval. In eight of the nine, a note
   > keeps its color when it moves by a major third; in Kite 4-369, by a minor
   > third.
   >
   > ## What is known about learning from them
   >
   > Very little, as far as we know. We have found no study that follows beginners
   > on a chromatic staff like these, or that asks how easily they go on to
   > conventional notation. The choices made in the nine packs are untested, and
   > the trainer collects no results.
   >
   > Two studies of other notations are a place to start reading:
   >
   > - [Ten notations compared](https://eprints.whiterose.ac.uk/220861/1/cheng-et-al-2024-exploring-the-comprehensibility-of-ten-different-musical-notation-systems-and-underlying-factors.pdf)
   >   (2024), none of them a chromatic staff of this family.
   > - [Color added to conventional notation](https://eric.ed.gov/?id=EJ434991)
   >   (1991), for beginners on wind instruments. It found no clear evidence that
   >   the color helped.
   >
   > If you know of work that belongs here, or of a mistake on this page,
   > [Contributing](https://github.com/darndestdabbler/chromatic-notation-trainer/blob/main/CONTRIBUTING.md)
   > says where to write.

3. **What leads to it.** In `docs/guide/index.md`, the table's row says *For
   teachers and designers: kinds of notation, and where the trainer's sit
   among them.*, and the sentence under *For teachers and designers* ends at
   *other ways of writing music*. The page's name in the list stays
   *Background*.
4. Read the built page, at a phone's width and a desktop's.

Non-goals: no change to the tables but the two links; no change to the
notations' colors or to the *Colorblind-safe* palette; no claim that the
colors were tested with color-blind readers; no new research.

Tests: none new. `tools/build-guide.test.mjs` builds the page, follows the
guide's own links and holds its spelling American.

**After it:** the push publishes the site, and the operator reads
`https://notationtrainer.darndestdabbler.org/guide/background.html`.

---

## Later slices (not yet numbered)

Each slice is broken into numbered sessions by the plan session that ends
the slice before it, from that slice's demo feedback. They are listed here
so the whole road is visible; none of them is a session yet. Every demo
below gathers its feedback through the Form App: its demo session writes
`docs/planning/feedback/demo-<n>.form.json`, a dozen to two dozen targeted
tests with the measurements, beside its heading in
`docs/planning/feedback.md`, and the plan session after it reads the
completed form (*Demo feedback through the Form App* in
`docs/planning/solution-plan.md`).

**Deferred from Demo 1's feedback, for a plan session to place.** The
*à la carte* menu is placed: sessions 17–18 build it into the one screen,
and each later slice adds values to its rows (the larger note counts in
landscape; more pitch domains, sequence types and rhythm types). The
dozenal clef and the scale column on the practice staff, left out by the
operator's choice until V8's key lesson. A suggested pace, from how
well the learner keeps up, kept just below frustration. For V12, longer or
looped samples for sustained instruments, so a slow pace does not cut
them short.

Demo 4's feedback made V4 the quiet loop (sessions 31–35 above) and moved
each slice below back by one. Demo 5's feedback made V5 the graph and the
lead-in (sessions 36–42 above) and moved them back by one again: the first
song is V6 and the release V11. Demo 6's feedback opened V6 with the tap
fix (session 43) and left the slices their numbers; V6 is sessions 43–48
above. Demo 7's feedback opened V7 with its fixes (sessions 49, 51 and 52)
and cut the whole curriculum in two: V7 is the fixes and the later rhythms
with their series (sessions 49–57 above, session 50, the README, inserted
among them by the operator's request), the rest of the whole curriculum is
V8, and the slices after it moved back by one, the release now V12.
Demo 8's feedback opened V8 with the sixteenths fix (session 58), and V8
moved out of this list: it is sessions 58–65 above, the slices below
keeping their numbers. Demo 9's feedback, the first gathered through the
Form App, opened V9 with its fixes (sessions 67–69), and V9 moved out of
this list: it is sessions 67–72 above (session 71, the packs on the
trainer's own site, inserted by the operator's choice), the slices below
keeping their numbers. The operator's consultation of 2026-12-06 put a new V10 before
the instruments — landscape, the scrolling song and the touch instrument,
sessions 75–83 above, so that each instrument's picture is laid out once
for both orientations — and moved the slices below back by one: the
instruments are V11, the teacher program files V12 and the release V13.
Demo 10's feedback put its fixes before V10 (session 74) and the phone's
tap to sound inside it (session 80), the slices below keeping their
numbers. The operator's choice of 2026-12-06, after session 81, put the
guiano in place of the two-row strip (sessions 82–84), and Demo 11 and
V11's plan session moved to 85 and 86, the slices below keeping their
numbers. The operator's consultation of 2026-12-07, after Demo 11 on the
phone, put a new V11 before the instruments — the guiano for two thumbs,
sessions 86–94 above, written in the consultation with Sol's and Argon's
advice — and moved the slices below back by one: the instruments are V12,
the teacher program files V13 and the release V14. Demo 11's form is read
with Demo 12's, by session 94. The operator's consultation of 2026-12-08,
after session 86, mirrored the two rows' strings and added the lockout
(session 87) and the chord guitar mode (session 88), moving the crisper
hint and the pass's toggle to session 89 and the sessions after it on by
one; the same day the operator dropped the hollow loop, the two rows of six
being the guiano. After session 88 the operator named the instrument the
PitchOct in code, *Touch* still on the screen, in a session of its own
(89), moving the crisper hint and the pass's toggle to 90 and the sessions
after it on by one, to 91–94. The V11 build's feedback, read by session 94
on Demo 11's form (Demo 12's left blank), put the PitchOct's fixes before
the instruments as V12 at the operator's word (2026-12-08) — room for the
PitchOct, the notes even and the octave automatic, Demo 13 and V13's plan
session, sessions 95–98 above — and moved the slices below back by one:
the instruments are V13, the teacher program files V14 and the release
V15. From Demo 13 on, a demo has one form, and each test says how to set
the app up. The operator's consultation of 2026-12-08, after session 95,
put the pack's line settings and the Real Staff PitchOct into V12 before
its demo (sessions 97–98, with Sol's and Argon's advice), moving Demo 13
and V13's plan session to 99 and 100, the slices below keeping their
numbers. The operator's review of session 98 (2026-12-09), the portrait
screen scrolling at 360×640, put the compact portrait screen and the
transport's drawn icons into V12 as session 99, moving Demo 13 and V13's
plan session to 100 and 101. The operator's consultation of 2026-12-10,
starting Demo 13 on the phone, added session 102, one command to start
the app on the phone, after the plan session. The same day's
consultation, the operator finding the PitchOct's lowest-drawn notes its
highest in sound, put a new V13 before the instruments — the NoteComb,
thirty real pitches on one staff, struck or pulled, sessions 103–111
above (108 and 109, the lines beyond the staff, inserted 2026-12-13), written in the consultation with Sol's and Argon's advice — and
moved the slices below back by one: the instruments are V14, the teacher
program files V15 and the release V16. Session 101 reads Demo 13's form
into those sessions and writes none of its own. Demo 14's feedback, read
by session 112 with the operator's answers of 2026-12-14, opened V14 with
its fixes and the screen's redesign, every layout change mocked up and
approved before it is built, before the instruments, and V14 moved out of
this list: it is sessions 113–125 above, the slices below keeping their
numbers. The operator's consultation of 2026-12-14, after session 114,
kept V14's instruments to two, the ukulele and the soprano recorder in
Baroque fingering, beside the piano and the mandolin — four instruments,
saying that this release is not every instrument — and took the seventeen
others of the brief out of the plan, documented in the brief's §3 and in
no session: the fretted strings, the bowed strings, the brass, the
woodwinds and the bells (sessions 119–123 as session 112 wrote them)
became the ukulele (119) and the recorder with the instrument list (120),
Demo 15 and V15's plan session moved to 121 and 122, and V14 is sessions
113–122 above, the slices below keeping their numbers. The operator's
report of 2026-12-15, during session 117 (pulls that sound nothing, the
piano's sustain tone sounding bad), put session 118 — every pull plucks,
the tone removed — after it, moving the sessions after it on by one, to
119–123, and V14 is sessions 113–123. Session 119's second form
(2026-12-16) approved every line equally thick in semitones, and session
120 builds it, moving the sessions after it on by one, to 121–124: V14
is sessions 113–124.
Demo 15's feedback, read by session 124 with the operator's answer of
2026-12-17 (the Play Area, mocked up first), opened V15 with its fixes
before the teacher program files, and V15 moved out of this list: it is
sessions 125–130 above, the release V16 keeping its number. The
operator's consultation of 2026-12-18, after session 126, wrote the
program file as ABC, a series being written music and no longer the
generator's parameter sets, and took Pluck and Strum apart: Pluck and
Strum apart is session 127, the ABC subset in the core 128, the program
file with its examples and guide 129, a program opened 130, and Demo 16
and V16's plan session moved to 131 and 132: V15 is sessions 125–132.
The operator's consultation of 2026-12-19 added session 133, Oval-4-48
as the fifth pack with its stems behind the noteheads, after the plan
session, since it waits for Configurator 1.4.0 and engine 1.12.0. The
operator's consultation of 2026-12-21 added session 134 after it — the
stem's place chosen within a pack, every stem behind its head and clipped
to it, and nine packs (seven, then nine on 2026-12-22) — which waits for the Configurator release after
1.4.0; V16's sessions are numbered from 135.
The operator's consultation of 2026-12-24, with Configurator 1.5.0
released, moved the nine packs and the stems behind their heads into
session 133, in place of Oval-4-48 alone, put Kite 4-369 first and made
it the pack a new learner starts on, and left session 134 the *Stem*
switch.
Demo 16's form was blank when session 132 read it, so it changed nothing,
and V16, the release, moved out of this list: it is sessions 135–139
above, the last of them Release 1.0.0. **Proposed version: 1.0.0,
major**, the first public release; no release comes before it.

**After 1.0 — Chords (not yet sized).** The operator, 2026-12-18:
alternative notations are judged partly by how chords look, the same
interval and different intervals at various pitches, with some
consistency wanted, so chords will be useful. A note of several pitches
in the core's `Phrase`; the heads stacked on one stem in every notation,
under the oracle; the pitches sounded together; a chord's fingering on
each instrument that can play one, and what an instrument that cannot
does; Adaptive rhythm's strict or loose rule for *Strum* (the operator,
2026-12-08); and ABC's `[CEG]` read by `music/abc.ts` in place of its
refusal, with `docs/program-files.md`, the guide pages and *Strum*'s
line in the settings changed to say that programs hold chords.
