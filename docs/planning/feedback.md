# Demo feedback

Each demo has a dated heading: how to run it, what to look at, and the
operator's feedback written under it before the next slice is planned.

## Demo 1a (2026-11-19)

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the phone: `npx expo start`, then scan the QR code with the free
  Expo Go app.

**Look at.** One Kite 4-369 quarter note on the Kite staff, stepped with
the − and + buttons from middle C (C4) through the twelve pitch classes,
and on down to C3 and up to C5. For each pitch, check the head's shape
(kite up or down), hollowness, colour (sky blue, rose or black), the side
its stem is on, and the ledgers below and above the staff and at middle C.

**Feedback.** Write what to change here.

## Demo 1b (2026-11-20)

**Run it.** From `apps/trainer`, as for Demo 1a:

- in a browser: `npx expo start --web`;
- on the phone: `npx expo start`, then scan the QR code with Expo Go.

**Listen for.** Tap the staff and hear the shown note on a piano, at
concert pitch. Step from C3 to C5 with − and +, tapping at each pitch, on
the phone and in the browser. Check that each note sounds at the pitch
shown and a semitone from its neighbours, that the tone stays even across
the range (the bank has one sample every three semitones, each stretched
at most a semitone), that the sound starts promptly, and that a quick
second tap restarts the note. On the phone, it should sound with the
silent switch on.

**Feedback** (Demo 1a and 1b, given 2026-11-20, run on the web).

1. **The interface is pretty good**, generally speaking.
2. **Too much manual clicking.** Add media-player controls for playing,
   auto-advancing, pausing and replaying the full measure or any given
   note:
   - a **cycle** dropdown: cycle the measure, or the measure sequence
     (here, the chromatic scale);
   - a **speed** slider defaulting to 1x, with 0.25x, 0.5x, 0.75x, 1.25x,
     1.5x and 2x.
3. **Learning paths and à la carte sequences** — a platform requirement,
   to be built incrementally. Menu options let the learner either have
   the system present **learning-path** sequences, or invoke **à la
   carte** sequences by choosing:
   - (a) the **number of notes at a time**: 1, 2, 3, 4 … 8 (the larger
     counts may need the phone turned to landscape);
   - (b) the **scale and mode domain**: chromatic, or a particular scale
     or mode;
   - (c) the **sequence type**: chromatic sequence, a specific scale's
     sequence, intervals on a specific scale, random notes from a scale,
     random chromatic notes, and so on;
   - (d) the **rhythm type**: uniform, mixed easy, mixed harder, and so
     on.
4. **A delay in the sound.** Not terrible, but the first time a note is
   clicked there is a slight delay before it sounds.

**Notes for session 7** (the engine's, not the operator's):

- On 3: the learning path and à la carte could be one generator with one
  set of parameters (notes per measure, pitch domain, sequence type,
  rhythm type). A learning-path step is then a curated preset of those
  parameters, and à la carte lets the learner set them directly. Session
  9's seeded generator and `curriculum.json` are where this lands, so the
  generator's parameters should be shaped for both from the start.
- On 2: the speed slider changes the tempo, i.e. the timing of the
  core's event list (`noteEvents`' `bpm`). It must not change the
  samples' playback rate, which here sets the pitch.
- On 2, the goal behind the slider (the operator's): let learners reach
  the next fingering at a pace **just below frustration level**. A fixed
  slider is the first step; later, the app could suggest a pace from how
  well the learner keeps up, and keep it just under that.
- On 2, for V6: the samples are two seconds long with a fade-out, which
  suits a piano's decay at slow tempi. Sustained instruments (flute,
  violin) will need longer or looped samples so a slow pace does not cut
  them short.
- On 4: the first tap of each sample creates its `expo-audio` player and
  loads the file (`apps/trainer/src/audio/expoAudioPort.ts`). Creating
  the twelve players when the screen opens should remove the first-tap
  delay. Whatever latency remains on the web is the HTML audio element's,
  which V2's `react-native-audio-api` replaces.

## After session 11 (2026-11-21)

**Feedback** (the operator, after session 11):

> I'm not that fond of the user interface. I think that the main screen
> with a large notehead looks good. I had imagined that learners would
> see just one measure at a time -- not the whole series -- at least at
> first. For playing a whole song, they would see more notes or perhaps
> auto-scrolling measures.

Asked how the learner moves from one measure to the next, the operator
chose auto-advance during playback plus previous- and next-measure
buttons, with looping the measure kept. Session 12 was inserted for it;
the song screen's view is V3's.

## Demo 2 (2026-11-21)

**Run it.** From the repository root, serve the Kite pack:
`node tools/serve-packs.mjs` (port 8080). Then, from `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the phone: `npx expo start`, then scan the QR code with Expo Go.

On the home screen, **Change pack** opens the pack screen: enter
`http://localhost:8080/kite-4-369/` (on the phone, this machine's network
address in place of `localhost`), or tap **Local Kite**, then **Load**.
Choose the piano, then **Series 1 exercises**.

**Look at and listen for.** Series 1 on piano, the Kite pack loaded from a
URL, on the phone and on the web:

- **one measure at a time**, drawn large, turning to the next measure as
  playback reaches it; **‹ Measure** and **Measure ›** step by hand;
- the player's controls: **Play** and **Pause**, **↺** to replay the
  measure, tapping a note to hear it, auto-advance (playback going on from
  measure to measure by itself), and the **Cycle** choice: loop the
  measure, or the whole sequence; **Next ⏭** moves to the next round
  (whole, half, quarter, eighth notes) and **⟳ New** makes a new exercise;
- the **Speed** choice (0.25x to 2x, also in Settings): it changes the
  tempo, never the pitch — a note sounds the same at 0.5x as at 2x;
- the **first tap** of the screen sounds without delay;
- the fingering picture beside the measure following the note played.

**Feedback** (the operator, given 2026-11-21 in session 14, run on the
web in a wide browser window, with a screenshot of the exercise screen):

> I think that we need some UI work here ...

The screenshot shows a series 1 whole-note measure (four Kite heads)
scaled to the full width of the window: the staff runs well over a
thousand pixels wide and past the bottom of the window, while the title,
the player's controls and the piano picture above it sit small at the
top. Asked which faults to fix, the operator chose one:

1. **The measure is drawn too big.** On a wide window it is scaled to the
   window's full width, so it dwarfs everything else on the screen and
   does not fit in view. It should be sized so the whole screen fits.

Asked where the fix goes and about the *à la carte* menu, the operator
chose:

- the fix is **the first session of V2**, before the mandolin, series 2–3
  and the new audio build on the screen;
- the **à la carte menu stays deferred**, not placed in V2.

## The one-screen redesign (2026-11-21)

**Feedback** (the operator, after session 15, with a mockup drawn in
Inkscape):

> I was envisioning a UI that was more like this.

The operator's mockup is one phone screen, top to bottom: the title
"Notation Trainer" and a hamburger menu; five rows, each a label and a
boxed value (notation: kite - 4, 3-6-9; sequence: G major random; note
count: 4; rhythm: barred eighths; play to: sequence end); one measure
across the width, with the dozenal clef (the characters "50" and the
key's scale as a column of heads on a yellow line) and four eighths
beamed in pairs; a three-octave keyboard across the width; and round
previous, play and next buttons with the speed, "1x", beside them.

The operator added:

- the menu holds **Settings**, **Progress** and **About**. Settings
  decides whether to practise *à la carte* or follow the training
  program; Progress shows progress through the training program; About
  says what the trainer does and where to get or build a custom notation;
- the **metronome is optional and off by default** — "it can be
  annoying"; once the learner knows the notes it adds gentle pressure;
- the speed stays on the main screen; the rest can go in Settings;
- the **dozenal clef and key signature may be left out** if that makes
  sense.

**Sol and Argon's review** (gpt-6.2-sol and gemini-4-argon, asked through
the router at the operator's request). Both: one screen is the right
direction, but the rows take too much of it; fold them, and show the
training program's round as a read-only summary; derive the bar from the
note count (four eighths are one 2/4 bar); *play to* should offer both
ends and both loops; three octaves are too small on a phone; keep replay,
new exercise, next round, "bar n of m" and the instrument in view; cap
the width on a wide window; say "beamed eighths". They differed on the
clef (Sol: bring it in with the key lesson; Argon: drop the scale column)
and the metronome (Sol: in Settings; Argon: beside the speed).

**The mockup approved** (the operator, 2026-11-21: "OK, let's do it"):
`docs/planning/mockups/one-screen.svg`, with `one-screen.png` the same
picture. Its four frames:

1. **à la carte, rows folded** — the rows as two lines, a strip with the
   instrument, "bar 1 of 4" and **new**, the measure with no clef and an
   outlined band on the note at the cursor, a two-octave keyboard with the
   Cs named and the key to press filled and outlined, the transport
   (replay, previous, play, next, 1x) and *play to* under it;
2. **à la carte, rows open** — notation, sequence, rhythm and note count
   ("= one 2/4 bar") as the operator drew them;
3. **training program** — a read-only banner for the round, and **next
   round** in the strip;
4. **menu** — Settings, Progress, About.

The metronome is in Settings, off by default. The clef and the scale
column wait for the key lesson. Sessions 17 and 18 were inserted for it.

The operator, on seeing it (2026-11-21): folding the rows by default is
fine; the clef can stay out for now, but **the measure keeps enough room
for the clef and the key signature**.

Asked what play, rewind and repeat would each do, the operator settled the
transport: **no separate repeat button; the loop at the far left, play in
the middle** — loop, back, play, next, speed. The loop steps through off,
this bar and the whole sequence, replacing *play to*; back goes to the
start of the bar, then to the bar before, and a hold goes to the start of
the sequence; each button has a one-word caption. The mockup was redrawn
with this; frames 1 to 4 are otherwise as above.

On the redrawn mockup the operator said it looks fine, and settled the
clef's room: **with no clef and key signature the notes are centred in
the measure; when a clef and a key signature are drawn, the notes move to
the right and may be closer together.** No room is held empty.

During session 17 (2026-11-22) the mockup's keyboard labels, C4, C5 and C6,
disagreed with series 1's range, which was then C3 to C5 (MIDI 48 to 72).
Asked, the operator chose to **move series 1 to C4 to C6** (MIDI 60 to 84),
two octaves centred on the Kite staff's midpoint, at once. The piano bank
was extended to C6 to play it.
## Demo 3 (2026-11-22)

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: build the Android development build on this
  machine and install it over USB once, as the README says (Android
  Studio, USB debugging on the phone, then
  `npx expo run:android --device`), then `npx expo start` and open the app
  in the development build. Expo Go no longer runs the app.

**Look at and listen for.** On the phone in the development build and on
the web:

- **the one screen against the mockup**
  (`docs/planning/mockups/one-screen.svg`), in the **training program**
  (the round's banner, **Next round**) and **à la carte** (the rows, folded
  and open, and **New**), chosen in Settings;
- **the mandolin and the piano**, each with its own fingering picture and
  sound bank;
- **series 1–3**: next round goes on from series 1's last round to the
  **key card** (the scale drawn and played, the tonic named), then into
  series 2 and 3 in the instrument's first key;
- **the metronome**, switched on in Settings: **tight**, each click on
  the beat with the notes, at every speed, now that every note and click
  of a pass is started on the audio clock.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound (a slow-
  motion video of the tap with the sound, or an app that measures it);
- **metronome drift**: over one minute at 1x (60 beats a minute), how far
  the metronome's clicks drift from a reference metronome started with it.

| | Tap to sound | Drift over a minute at 1x |
|---|---|---|
| Phone (development build) | | |
| Web | | |

**Feedback** (the operator, before session 23):
