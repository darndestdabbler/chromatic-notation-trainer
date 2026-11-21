# Project work plan — sessions

**Written by `dabbler` as a fold of `activity-log.json`.**
Hand edits are overwritten by the next append. The record is the log;
this page is one view of it.

---

## Sessions

The numbered sessions are declared from `session-plan.md`; each one's task is what its own plan step declared.

| # | Session | Releasable | Declared |
| ---: | --- | --- | --- |
| 1 | Author or import the solution plan | no | 2026-11-19 |
| 2 | Challenge the plan, then break it into numbered sessions | no | 2026-11-19 |
| 3 | Skeleton — the workspace, the core and the app | no | 2026-11-19 |
| 4 | Packaging — the source archive | no | 2026-11-19 |
| 5 | One note on the Kite staff (V0 S2, Demo 1a) | no | 2026-11-19 |
| 6 | It makes a sound (V0 S3, Demo 1b and feedback) | no | 2026-11-20 |
| 7 | Revise V1 from Demo 1's feedback | no | 2026-11-20 |
| 8 | Phrases and durations (V1 S4) | no | 2026-11-20 |
| 9 | Series 1 generator and the exercise screen (V1 S5) | no | 2026-11-20 |
| 10 | Keyboard fingering and the piano (V1 S6) | no | 2026-11-20 |
| 11 | Pack from a URL and the bank builder (V1 S7) | no | 2026-11-20 |
| 12 | One measure at a time (V1, from session 11's feedback) | no | 2026-11-21 |
| 13 | First oracle check and Demo 2 (V1 S8) | no | 2026-11-21 |
| 14 | Write V2's sessions from Demo 2's feedback | no | 2026-11-21 |
| 15 | The exercise measure fits the window (V2, from Demo 2's feedback) | no | 2026-11-21 |
| 16 | The 45deg-369 pack beside Kite (V2, from the operator's request) | no | 2026-11-21 |
| 17 | One screen — the practice shell (V2, from the operator's mockup) | — | not declared |
| 18 | The rows, the two modes and the menu (V2, from the operator's mockup) | — | not declared |
| 19 | The mandolin (V2 S1) | — | not declared |
| 20 | Series 2–3 and the key (V2 S2) | — | not declared |
| 21 | Real audio and Demo 3 (V2 S3) | — | not declared |
| 22 | Write V3's sessions from Demo 3's feedback | — | not declared |

### Session 1 — Author or import the solution plan

**Releasable: no.**

Import the operator-approved brief (docs/planning/brief.md, drawn from D:\Projects\chromatic-notation-trainer-plan.md) as docs/planning/solution-plan.md: the objective a reader can act on; the Production split the operator already answered in brief section 2 (three static handoffs, no API tier, no database, progress on the device only); the Handoff artifacts with the standard command for each (eas build and npx expo export --platform web for the app, node packages/packs/build.mjs for the packs, tools/build-bank.mjs for the sound banks); the three modules of one npm workspace (packages/core, packages/packs, apps/trainer) with each one's responsibility, contract (inputs, guarantees, failure), dependency direction (app -> core, packs -> core), the reason for each cut and the cuts deferred; how each module is a project (an npm workspace package listed in the root package.json workspaces, reaching core through a workspace dependency); and the vertical slices V0-V7 with their deliverables and demos, each scoped to a handful of sessions, plus the operator's open points.

### Session 2 — Challenge the plan, then break it into numbered sessions

**Releasable: no.**

Challenge the cuts of docs/planning/solution-plan.md and record the answers in its rationale: for each module (packages/core, packages/packs, apps/trainer) whether it should exist now, whether its contract is a promise a named suite or test can prove, and whether the dependency direction hides the decisions most likely to change (the Configurator schema behind the typed Notation, the audio library behind AudioPort, the curriculum as data); decide each deferred cut (audio package, tools/ as a package, curriculum/songs/instruments as packages, a server) or say why it stays deferred; say how the core is consumed (as TypeScript source, no build step) and which architecture test the skeleton adds; and say when each open operator point blocks. Then append numbered sessions to docs/sessions/session-plan.md: session 3 the skeleton (workspace, packages, suites core-unit and app-check, architecture test, README), session 4 the packaging session (git archive pack, no push, checked by dabbler packaging --rehearse), sessions 5-6 the rest of V0 ending in Demo 1 and feedback, session 7 a plan session revising V1 from that feedback, sessions 8-12 V1 in full ending in Demo 2, and session 13 a plan session that writes V2's sessions from Demo 2's feedback; V2-V7 and the proposed release 1.0.0 are kept as unnumbered slice headings with a scope line and their demo, as the brief directs.

### Session 3 — Skeleton — the workspace, the core and the app

**Releasable: no.**

Lay down the walking skeleton: a private root package.json declaring the npm workspace (packages/core and apps/trainer) with its lock file and node_modules ignored; packages/core as dependency-free TypeScript consumed as source (exports at src/index.ts, tsx its one devDependency, a node --test script), with src/index.ts exporting the app's title, its test, and the architecture test proving the core's package.json has no dependencies and every import under src/ is relative; apps/trainer scaffolded with create-expo-app (TypeScript, Expo Router, SDK 58 pinned exactly at expo 58.0.26) and pruned to a minimal Stack layout and an index screen that shows the core's exported title, depending on the core at "*", with react-native-svg, jest-expo and a check script (tsc --noEmit then jest) and one jest test rendering the index screen; and the suites core-unit and app-check declared in dabbler.yaml, with README.md describing the handoff artifacts and how to run the app (npx expo start, --web, Expo Go).

### Session 4 — Packaging — the source archive

**Releasable: no.**

Declare how this repository packs a release, as its siblings do: add a `packaging:` block to `dabbler.yaml` whose `pack` is `git archive --format=zip --worktree-attributes --output={output}/chromatic-notation-trainer-{version}.zip HEAD` and which has no `push`, since it publishes to no feed; add `.gitattributes` marking `/.vscode`, `/AGENTS.md`, `/CLAUDE.md`, `/docs/sessions`, `/docs/transcripts` and `/docs/planning` `export-ignore` so the archive leaves out editor settings, AI-engine instructions and process records; and add `version.json` at `{ "version": "0.0.0" }` until V7 sets 1.0.0. The block is proven by `dabbler packaging --rehearse`, which packs and pushes nothing.

### Session 5 — One note on the Kite staff (V0 S2, Demo 1a)

**Releasable: no.**

Put one Kite 4-369 quarter note on screen (V0 S2, Demo 1a). A root script, tools/copy-fixtures.mjs, reads cnb/fixtures/kite-4-369-config.json at the pinned Configurator tag v1.1.0 (git show from the sibling checkout, ../chromatic-notation-configurator by default), writes it to packages/core/fixtures/ and records the tag and commit in packages/core/fixtures/SOURCES.json; its --check mode exits non-zero when the copy or the record is not current. The core's pack/ module validates parsed config JSON into a typed Notation (shapes, staff, ledgers, noteheadRules, durations, display), throwing a NotationError that names the field at fault for a missing or wrong-typed field and for an unsupported one (a version other than "1.0", an unknown representationMode, an enabled pitchAxis, a legacy palette section -- the Configurator moved colours onto noteheadRules, so head colour comes from the rules, black when none applies). The core's notation/ module turns one written pitch (MIDI number) at a quarter into a scene -- staff lines from semitonePattern around the midpoint, the head's shape, hollowness and colour by resolving noteheadRules in priority order, the stem from the shape's crotchet anchor, ledgers by the ledger templates and proximity rule, all in semitone units -- and renders the scene to an SVG string, porting the semantics of the Configurator's staff and ledger code at the same tag. The app's index screen draws that SVG with react-native-svg's SvgXml under a pitch stepper (down/up a semitone, showing the pitch name), and docs/planning/feedback.md gains a dated Demo 1a heading saying how to run it and what to look at.

### Session 6 — It makes a sound (V0 S3, Demo 1b and feedback)

**Releasable: no.**

Make the shown note sound. The core gains playback/note.ts: a written MIDI pitch plus an instrument's transposition (semitones from written to sounding: 0 concert, -2 B-flat, -9 E-flat alto) gives the sounding MIDI number and its frequency (A4 = 440 Hz), and a timed event list for one note (start 0, duration from beats and tempo), tested in packages/core/test/playback/note.test.ts. A provisional piano bank of twelve samples, one every three semitones from MIDI 39 (E-flat 2) to 72 (C5) so that written C3-C5 is covered at concert, B-flat and E-flat pitch, is cut by hand this once from MuseScore 4's MS Basic.sf3 (MuseScore General 0.2, FluidR3-derived, MIT; the operator confirmed the licence) and committed under apps/trainer/assets/sounds/piano/ with the soundfont's notice. The app gains the AudioPort interface, its expo-audio implementation, and a piano bank module that picks the nearest sample for a sounding pitch and the playback rate 2^(semitones/12) that shifts it there, with a jest test against a faked AudioPort; tapping the staff on the home screen plays the shown note at concert pitch. A dated Demo 1b heading in docs/planning/feedback.md says how to tap and hear it on the phone and the web, for the operator's Demo 1 feedback before session 7.

### Session 7 — Revise V1 from Demo 1's feedback

**Releasable: no.**

Revise V1 from Demo 1's feedback and the operator's answer on D12 (given 2026-11-20: keep series 1's order whole, half, quarter, eighth, with the staff following the pack, so Kite opens on four-head whole notes). Amend sessions 8-12 of docs/sessions/session-plan.md: session 9's seeded generator takes one parameter set (notes per measure, pitch domain, sequence type, rhythm type), with series 1's rounds as curated learning-path presets of it, and supports the chromatic sequence; its control state machine becomes a media player (play, pause, replay the measure or any given note, auto-advance, a cycle choice of the measure or the measure sequence, a speed choice of 0.25x to 2x defaulting to 1x that scales the event list's tempo and never the samples' playback rate); its exercise screen shows those controls and creates the bank's players when it opens, removing the first-tap delay; session 11's settings keep the speed instead of a tempo; session 12's Demo 2 says to check the controls, the speed and the first tap. Add to Later slices the deferred items: the a la carte menu, a suggested pace kept just below frustration, and longer or looped samples for sustained instruments in V6. Record in docs/planning/solution-plan.md a Demo 1 feedback note saying what changed and why, add learning paths and a la carte sequences to the objective as a platform requirement built incrementally, and mark D12 answered.

### Session 8 — Phrases and durations (V1 S4)

**Releasable: no.**

Add the core's music model and the four-bar phrase renderer. In `packages/core/src/music/`: a rational duration (`duration.ts`: reduced num/den, add, compare, and a note value from a base of 1, 2, 4, 8 or 16 with dots); pitch, key, time signature, note and `Phrase` (`phrase.ts`: a pitch as step, alteration and octave with its MIDI number, a key as tonic and major/minor, a time signature and its bar length, a note as pitch or rest with base, dots and tie, and a phrase as time, key and bars of notes); and the LilyPond-subset parser and printer (`lilypond.ts`: absolute pitch letters with `is`/`es`, `'` and `,`, durations with dots carried over when omitted, `~` ties, `r` rests, `|` bar checks, `\time` and `\key`), the printer writing one canonical form so `print(parse(s))` is stable, and a `LilyPondError` naming the token at fault and its offset — an unknown token, or a bar check where the durations do not add up to a full bar. In `packages/core/src/notation/`: `phraseScene(notation, phrase, width)` laying a phrase out as lines of whole bars that fit the width, with bar lines, heads spaced by onset time, stems up or down by the existing rule, a beam joining each pair of eighths that starts on a beat (both stems turned the way of the note farther from the midpoint), and in `repeat` mode a half or whole note drawn as `repeatCounts` heads (two and four in Kite) sharing its time; an eighth takes the crotchet's head; and `phraseSceneToSvg` drawing it. The existing `quarterNoteScene` and `sceneToSvg` keep their behaviour and share the head and stem code. Tests in `packages/core/test/music/` and `packages/core/test/notation/` (suite `core-unit`) read one table of phrases (`test/music/phrases.ts`).

### Session 9 — Series 1 generator and the exercise screen (V1 S5)

**Releasable: no.**

Build series 1 end to end on piano. In the core, add `curriculum/`: a seeded generator that takes one parameter set (notes per measure, pitch domain `chromatic`, sequence type `one-pitch` or `chromatic`, rhythm type `uniform`) plus a seed and a written range and returns a 4/4 `Phrase` -- `one-pitch` repeats one seeded pitch in every bar, `chromatic` gives each bar one pitch rising a semitone a bar from a seeded start, and `uniform` makes every note the value that fills the bar in `notesPerMeasure` notes -- and `curriculum.json` with series 1 only, its rounds whole, half, quarter and eighth in that order (D12), each round a learning-path preset of those parameters (the chromatic sequence, so the measure sequence is the chromatic scale), read through a small lookup that turns (series, round, seed, range) into an exercise. Also in the core, `playback/phrase.ts`: a phrase's timed note events at sounding pitch at a given bpm, each carrying its bar and note index, and the metronome's clicks (accent on the downbeat) for a count-in bar and for the bars played along. In the app, a plain reducer-style exercise player (play, pause, replay the measure, replay a given note, timed ticks that auto-advance the cursor along the timeline, cycle `measure` or `sequence`, speed 0.25x-2x defaulting to 1x that scales only the bpm passed to the core and never a sample's playback rate, count-in then play-along with clicks, new seed, next round), with jest tests of its transitions; a short click sample made by a committed script; an `AudioPort.preload` that the `expo-audio` port implements by creating each sample's player up front; and an exercise screen drawing the phrase on the Kite staff with a cursor over the current head, wired to the player and `AudioPort`, with play/pause, replay, new seed and next round buttons, a cycle dropdown (`@react-native-picker/picker`) and a stepped speed slider (`@react-native-community/slider`), preloading the piano bank and the click when it opens, reached from the index screen, with a jest render test.

### Session 10 — Keyboard fingering and the piano (V1 S6)

**Releasable: no.**

Add the core's instruments/ folder and show the piano's fingering on the exercise screen. In the core: keyboard.ts draws the keyboard template, an SVG string of the keys over a written range with one key highlighted; instrument.ts defines the instrument JSON schema as a TypeScript type (id, name, template, transposition, start and range as written MIDI pitch ranges, three beginner keys) with a loader that validates parsed JSON into it and throws a typed InstrumentError naming the field at fault, plus fingeringSvg(instrument, written) that draws the instrument's template for a written pitch and throws InstrumentError for a pitch outside the instrument's range; piano.json carries the piano's row of plan section 3.1 (transposition 0, start C4-G4, range C3-C6, keys C, G, F) and is exported loaded. Tests in packages/core/test/instruments/ (suite core-unit) prove every written pitch in the piano's range draws a picture with exactly that key highlighted, and pitches either side of the range throw InstrumentError. In the app, the exercise screen draws the piano's fingering picture beside the staff for the written pitch at the cursor, following it as the cursor moves, and the player takes its transposition from piano.json instead of its own constant; a jest test (suite app-check) proves the picture highlights the cursor's pitch and changes when a tap moves the cursor.

### Session 11 — Pack from a URL and the bank builder (V1 S7)

**Releasable: no.**

Load a notation pack from a URL and rebuild the piano bank with a script (V1 S7). The core gains pack/pack.ts: a typed PackError, loadManifest validating a packVersion 1 manifest (id, name, description, author, licence, homepage, config, configSchema "1.0", lilypondInclude, built, optional printables; file names relative and inside the pack), and packLoader(fetch), which fetches <pack URL>/manifest.json and the config it names with the given fetch, validates both (the config through loadNotation) and caches each good pack by URL, throwing PackError for a failed fetch, a non-OK status, unparsable JSON or a bad manifest. The first Kite pack directory is packages/core/fixtures/packs/kite-4-369/: a hand-written manifest.json beside the config and the Configurator's .ly export, both copied from the pinned Configurator ref by tools/copy-fixtures.mjs; tools/serve-packs.mjs serves packages/core/fixtures/packs locally with CORS. The core also gains notation/palette.ts, colourblindSafe(notation), which maps the notehead rules' colours onto the Okabe-Ito colourblind-safe set, for the palette setting. The app gains a settings store (the player's speed, colourblind-safe palette on or off, metronome on or off, the instrument) and a pack store that starts from the bundled Kite pack, loads a URL through the core, keeps the last good pack on the device with @react-native-async-storage/async-storage, and on a bad URL keeps that pack and shows the core's error; the pack screen offers the two platform-site URLs and the local one; the home screen gains the instrument picker (piano only) and links to the pack and settings screens; the exercise screen draws the current pack's notation in the chosen palette, keeps its speed in the settings, and leaves out the play-along clicks when the metronome is off (the count-in still clicks). tools/build-bank.mjs renders one sample every three semitones from a soundfont preset with fluidsynth, encodes them as the bank's mp3s with ffmpeg and writes LICENSE.md with the soundfont's MIT notice carried along verbatim; the piano bank (MIDI 39 to 72 from MS Basic.sf3, Grand Piano) is rebuilt with it, replacing session 6's hand-cut bank.

### Session 12 — One measure at a time (V1, from session 11's feedback)

**Releasable: no.**

Make the exercise screen work one measure at a time (V1, from session 11's feedback). The exercise player (apps/trainer/src/player/exercisePlayer.ts) gains previous- and next-measure actions that move the cursor to the first note of the measure before or after the cursor's, staying put at the first and the last measure, and start a new pass when the player is counting in or playing (and only move the cursor when it is stopped or paused); auto-advance through the sequence and looping the measure are unchanged. The exercise screen (apps/trainer/src/app/exercise.tsx) stops drawing the whole phrase as scrolling staff lines and draws only the measure at the cursor, scaled to fill the screen's width as large as the home screen's quarter note, so it turns to the next measure as playback reaches it; previous- and next-measure buttons join the player's controls; the fingering picture, the cursor highlight and tapping a note to hear it stay. Jest tests in apps/trainer/__tests__/exercisePlayer.test.ts for the transitions and in apps/trainer/__tests__/exercise.test.tsx for the one-measure view (suite app-check).

### Session 13 — First oracle check and Demo 2 (V1 S8)

**Releasable: no.**

Check the core's scene against the LilyPond engine for the first time, and set up Demo 2. tools/oracle.mjs takes a phrase's LilyPond music, wraps it in a score that includes the pack's .ly export (packages/core/fixtures/packs/kite-4-369) and the engine's cnb/test-ids.ly, engraves it to SVG with a given lilypond executable, runs the engine's tools/harvest_svg.py on it, and returns one record per notehead: measure, beat, MIDI number, staff-relative vertical position and colour from the harvest, and hollowness read from the SVG beside it (the engine draws a hollow head's cut-out inside the head's element, which the harvest does not record). The engine checkout is CNB_ENGINE or ../lilypond-chromatic-notation-base, and Python is CNB_PYTHON or python (python3 off Windows). packages/core/oracle/oracle.test.ts generates series 1's quarter round (twelve bars of a chromatic sequence, so every pitch class, stems up and down) for a fixed seed, prints it with printPhrase, runs the oracle once with the lilypond on PATH (asserting it reports 2.24.2) and once with CNB_LILYPOND_2_26 (asserting 2.26.0), and compares each engraved note with the core's phraseScene heads for the same bar and note: the vertical position in semitones from the staff midpoint (from the harvest's 0-1 staff-relative value over the scene's lowest and highest staff lines, within a small tolerance), the colour (the harvest's rgb percentages against the scene's hex), and hollowness. The test fails, naming what is missing, when LilyPond, the engine or Python is not found. A package script `oracle` in packages/core runs it with a per-test time limit, and dabbler.yaml declares suite core-oracle (expensive, both LilyPond versions, apart from core-unit so the run of record still needs only Node). docs/planning/feedback.md gets a dated Demo 2 heading saying how to run it and what to look at, with the operator's feedback to be written under it before session 14.

**Amended after acceptance:**

- 2026-11-21 — step 'oracle': its checks: A step check runs in a built environment without CNB_LILYPOND_2_26, so it cannot run the 2.26.0 half; the check runs the 2.24.2 half (PATH only), and suite core-oracle, which inherits the shell, runs both. (claude-code (anthropic, claude-opus-5-5))
- 2026-11-21 — the non-goal 'No change to the core's source or scene: where the engine and the scene disagree, the test reports it and the fix is a later session's, not this one's.', dropped: The oracle found the scene centres the Kite staff on C4 and the engine on C5; asked, the operator said they put dozenal 50 (C5) in the middle when they hand-draw Kite, so the engine is right and the scene moves an octave in this session, making the position test strict. (claude-code (anthropic, claude-opus-5-5))

### Session 14 — Write V2's sessions from Demo 2's feedback

**Releasable: no.**

Plan V2 from Demo 2's feedback. The operator gave it in this session's chat (2026-11-21, with a screenshot of the exercise screen in a wide browser window): the exercise screen needs UI work, and the fault they chose is that the measure is drawn too big (it is scaled to the full window width, so on a wide window it dwarfs the controls and the fingering picture and runs off the bottom). They want the fix as the first V2 session and the a la carte menu kept deferred. This session writes that feedback under the Demo 2 heading of docs/planning/feedback.md, records in docs/planning/solution-plan.md what it changes (a Demo 2 feedback note, the phases numbering and the V2 row), and appends V2's numbered sessions to docs/sessions/session-plan.md in full: session 15 fits the exercise measure to the window, session 16 adds the mandolin (fretboard template, mandolin.json, its bank and the picker), session 17 adds series 2-3 with the key in a first plain form, session 18 replaces expo-audio with react-native-audio-api in a development build and adds the Demo 3 heading, and session 19 writes V3's sessions from Demo 3's feedback. Each has at most three work steps and names the suite of every test run. V2 leaves Later slices, and the deferred note there says a la carte stays deferred by the operator's choice.

### Session 15 — The exercise measure fits the window (V2, from Demo 2's feedback)

**Releasable: no.**

Size the exercise screen's measure to fit the window instead of scaling it to the window's full width. A small function, fitMeasure in apps/trainer/src/layout/fitMeasure.ts, takes the window's width and height, the measure's aspect (height over width, from its viewBox) and the pixels the title, the player's controls and the fingering picture take above it, and returns a width and height with that aspect that is no wider than the window less its padding, no taller than the height left below that content less its padding, and no taller than the home screen's 320-pixel staff. Jest tests in apps/trainer/__tests__/fitMeasure.test.ts show a wide desktop window, a phone in portrait and a phone in landscape each give a measure inside the window and the cap with the aspect kept (the portrait phone filled across). The exercise screen measures the height of the content above the measure with onLayout, draws the measure at fitMeasure's size, centred, and maps a tap back to the scene through the drawn scale so tapping a note still finds the note under the finger; its render test is updated so that at a wide window the measure is drawn at the 320-pixel cap and a tap on a head plays that head's note.

### Session 16 — The 45deg-369 pack beside Kite (V2, from the operator's request)

**Releasable: no.**

Bring the 45deg-369 pack into the trainer beside Kite, taking Configurator v1.1.0's fixture unchanged. tools/copy-fixtures.mjs also copies the 45deg-369 config and its .ly export into packages/core/fixtures/packs/45deg-369/, beside a hand-written manifest.json, and records them in SOURCES.json. In the core, loadNotation no longer refuses a duration whose defaultShape names no shape in the pack; resolveHead throws a NotationError naming the duration and the shape only when the shape a head ends up with after the notehead rules is not in the pack, and phraseScene takes its spacing unit from the crotchet head as resolved (pitch class 0) rather than the duration's default shape, so a 45deg-369 phrase draws every head as ellipse-45deg. Core tests show the 45deg-369 config loads, its phrase heads are all ellipse-45deg, an unoverridden missing default shape throws when drawn, and both fixture packs load through packLoader with the 3-6-9 staff and 4-semitone heads. In the app, the pack store bundles both packs (BUNDLED_PACKS) and gains choose(pack), which makes a bundled pack current and keeps it exactly as a loaded pack is kept; the pack screen offers a 'Use <name>' button for each bundled pack, needing no network, and the home and exercise screens, which already draw the current pack, draw the chosen one. Jest tests show choosing 45deg-369 on the pack screen draws the exercise measure's heads with the 45deg shape, and the choice is restored on the next start.
