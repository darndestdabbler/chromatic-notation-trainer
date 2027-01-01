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
| Phone (development build) | not reported | not measured |
| Web | a delay still heard; not measured as a number | not measured |

On the web the highlight was seen to come **before** the note sounds.
Neither figure was measured as a number; Demo 4 asks again.

**Feedback** (the operator, given 2026-11-29 in session 23, run on the
web, with screenshots of the practice screen):

1. **The repeated heads should overlap.** Series 1's first round showed a
   Kite whole note as four heads spread across the bar. "That is correct,
   but the half notes, whole notes and double whole notes have
   overlapping heads (by default, 50% horizontal overlap, I believe)."
   The pack says so: Kite's and 45deg-369's configs carry
   `engine.multinotePadding: -0.5`, and their LilyPond exports set
   `cnb:multinote-overlap 0.3333` and `cnb:multinote-stem-on-head #t`.
   The core spreads a note's heads over its time
   (`packages/core/src/notation/scene.ts`) and reads neither setting, and
   the oracle checks no head's horizontal place, so nothing caught it.
2. **A console error on the web**: React does not recognise the
   `dataMidi` prop. The keyboard's keys carry `data-midi`, which the SVG
   library renames on the web. Harmless, and to be removed.
3. **Eighths.** The operator first asked for a quarter rest between eighth
   pairs, clicked by the metronome, then withdrew it: "It seems a bit
   boring to have the user play the same note as eighth notes over and
   over again, but perhaps it is OK for initial rounds. The more
   interesting bar would have two or more pitches in the eighth notes.
   Perhaps we don't need the rests yet." Rests stay with the rest of the
   curriculum.
4. **The key card's scale (C major) is too small.** "The staff is too
   small. Make it larger." All eight notes are drawn as one bar squeezed
   into the card's width.
5. **The key card's highlight does not move with the played notes.** The
   card always draws the band at the tonic.
6. **The key card's Next round does nothing.** While the card is open,
   the strip above it still shows the round just finished ("Bar 8 of
   12") and its **Next round**, which only asks for the open card again;
   the card moves on from its own **Start series 2**.
7. **Series and bars, not rounds.** "By default, the trainer plays the
   same currently presented bar(s) repeatedly until the user hits the
   next button. The difference between series, rounds, and bars is
   confusing. This needs to be more intuitive. For this simple trainer, I
   think that it would be sufficient to have a series and a bar or two
   bars. So 'next' would be next bar(s)."
8. **Listen, then try.** "What if by default the bar just repeated. Then
   the first two times through the user was encouraged to listen. (I
   would have beat markers below and above the bar, and the first time
   through, the metronome highlights only the beat markers for the bar,
   and then subsequent times through, the notes are played with both the
   notes and beat markers highlighted at appropriate times.) Then the
   next two times through, the user is encouraged to focus on the
   fingering only, and then after that to focus on playing the notes. For
   vocals and piano, clearly the last two phases would be the same, but
   for strumming instruments, horns, and woodwinds, the fingering is
   independent of the sound." The screen says which, in italics:
   "Listen (to beats/notes)", then "Now you try (fingering only/
   playing)", and "the looping button could simply be the number of loops
   for the bar(s)".
9. **Half speed first.** "Except for whole notes, I think that it would be
   good for initial rounds to have each bar played at half speed at first
   and then full speed -- with it clearly marked as half speed -- although
   this could be a configuration."
10. **Quarters as two bars.** "The current spacing for eighth notes could
    be used for two bars of quarter notes."
11. **The mandolin** "looks good".
12. **The delay.** "There is still a delay when playing notes. Also, we
    shouldn't show the highlight until the note is actually played. I am
    wondering if we need to have a hidden lead-in note or two that are
    played at very low volume prior to the actual bar so that the timing
    is better."
13. **Teacher configuration.** "I am now wondering if the trainer needs to
    be configurable -- both for the within bar training and the series
    training. I think that a music teacher would appreciate this.
    Configurable aspects might be things like ... design a program (or
    multiple series), design an individual series, assign a program to a
    particular student. Perhaps we should get input from Sol and Argon on
    this."

**The operator's answers** to the questions asked in session 23:

- **The pass count**: the loop button sets how many passes the bar(s)
  play, ∞ by default (loop until **Next**); with a count set, playback
  stops on the same bar(s) when it is done.
- **Half speed**: except for whole notes, all the passes once at half
  speed, marked "½ speed", then all of them again at 1x; a setting may
  turn it off.
- **What the learner hears in the passes**: "Listen (to beats)" is clicks
  only, with the beat markers lit; "Listen (to notes)" is clicks and
  notes, the notes and markers lit as they sound; "Now you try" is clicks
  only, the notes silent so the learner's own playing is heard, the notes
  and markers still lit in time.
- **The beat in an eighth-note bar** is the quarter note: one marker and
  one click for each pair of eighths.
- **V3 is the practice loop**: the redesign and the fixes above, ending in
  Demo 4. The first song moves to V4 and the later slices each move back
  by one.
- **Teacher configuration**: V3 keeps the phase recipe and the series as
  data in the core, with no file format, importer or editor; teacher
  program files, which a student opens from a file or a link, are a later
  slice after the curriculum and before the release.
- **Session 24 stays first**, rewritten now, and still starts only after
  Configurator session 85 closes; V3's sessions follow it.

**Sol and Argon on teacher configuration** (gpt-6.2-sol and
gemini-4-argon, asked through the router at the operator's request, read
only). Both: yes, as data, with no teacher screens for 1.0 — a program
being a list of named series whose steps are the generator's existing
parameter set, plus the pass settings. Sol: one versioned JSON program
file per program, imported by the student ("assignment is delivery": the
teacher sends the file by whatever channel they use; progress kept per
program on the device; no student names in files); in V3 prove the loop,
with no schema, importer or editor, and pilot file import in a small slice
before the release. Argon: keep the phase schedule as data in the core
now, so a teacher's file later needs no rewrite; put a flag in the
instrument's JSON for whether fingering and playing are one pass; share a
program later as a link or a hosted `programUrl`, fetched as a pack is.
Both warned that ten or more passes a bar will tire a learner on an easy
one: **Next** must work at any moment, and the tempo must be marked.
Argon added that the beat must stay audible in the try passes, which the
operator's answer above settles.

**The Configurator's notations** (the operator, during session 23, from
Configurator sessions 83–85): 45deg-369 is renamed **Oval-4-369**. The
operator's third notation is **Oval-3-3579**, not Oval-4-3579: 3-semitone
ovals at 45° (axes 1.42 : 1), solid and hollow by turns, on the 3-5-7-9
staff, with the pitch point — where the head aligns to its semitone — 2/3
of the way up the head rather than centred, "which allows a more natural
alignment of notehead and staff lines"; its config gives it as the
shape's reference point (`shapes[name].reference`), and its ledgers are
as drawn (C takes B's ledger, C♯ its own). A fourth, **Oval-3-48**, uses
Clairnote's staff with slightly different notehead sizes and vertical
placement; Configurator session 85, which adds it, was still open.
Session 24 is rewritten for all three.

## The four notations side by side (2026-11-29, after session 24)

**Run it** as for Demo 3: `npx expo start --web` from `apps/trainer` in a
browser, and the Android development build on the Samsung.

**Compare** the four bundled packs, **Kite 4-369**, **Oval-4-369**,
**Oval-3-3579** and **Oval-3-48**, chosen in the practice screen's
notation row or on the pack screen. Look at each one on the phone and on
the web, at the sizes the practice screen draws it: the practice measure
and the key card's scale.

- **Seeing a head when it is small**: which heads are easy to tell apart,
  solid from hollow and one pitch from the next, on the phone.
- **The room each takes**: how much space each head needs along the staff,
  and so how much fits one line. A wider head is easier to see and takes
  more room; a turned oval's width changes with its angle.
- **The pitch point**: Oval-3-3579's and Oval-3-48's heads sit with their
  pitch 2/3 of the way up the head. Do they read naturally against the
  staff lines and the ledgers (C on B's ledger, C♯ on its own)?
- **The staves**: 3-6-9, 3-5-7-9 and Clairnote's 4-8 at these sizes.

**Feedback**: not yet given.

## Demo 4 (2026-11-30)

The end of V3, the practice loop: sessions 24–29 together.

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 3
  (rebuilt with `npx expo run:android --device` only if the native
  modules changed since it was installed), then `npx expo start` and open
  the app in the development build.

**Look at and listen for.** On the phone and on the web, with the
**piano** and then the **mandolin** (the instrument chip in the strip),
in the training program:

- **The loop's passes and their instructions.** Play, and leave the bar(s)
  looping: the instruction in italics under the measure goes
  *Listen (to beats)* (clicks only), *Listen (to notes)* (clicks and
  notes), then *Now you try*: on the mandolin *(fingering only)* twice and
  then *(playing)*, on the piano *(playing)* throughout, the notes silent
  so your own playing is heard.
- **The beat markers** above and below the bar: one lit on each beat as
  its click is heard; in an eighth-note bar, one for each pair of eighths.
  The heads are lit with their notes in every pass but *Listen (to
  beats)*.
- **Next** at any moment, mid-pass: on to the next bar(s) from their first
  pass, the strip saying "Series n · bar k of m"; **Back** to the bar(s)
  before, held to go to the first.
- **The pass count**: the loop button steps ∞ (loop until Next), 1, 2, 5
  and 10; with a count set, playback stops on the same bar(s) when the
  passes are done.
- **Half speed then full**: from the half notes on (bar 13), every pass
  first at half speed, marked "½ speed", then all again at 1x; whole notes
  at 1x only. **Half speed first** in Settings turns it off.
- **Quarters as two bars** (bars 25–36): two bars of four quarters side by
  side, eight beat markers.
- **The overlapped heads** of half and whole notes: a half's two heads and
  a whole's four drawn as one cluster at the note's onset, each a third
  over the one before, as the engine engraves them.
- **The key card**: Next from series 1's last bar (bar 48) opens it.
  - its scale drawn at least as large as the practice measure, as two bars
    of four one above the other where eight do not fit;
  - the highlight following each note as the scale plays, and back on the
    tonic at the end (again with **Hear the scale**);
  - a tap on a note playing it;
  - **Next** in the strip going into series 2, as **Start series 2** does,
    with no bar count of series 1 left in the strip.
- **The four bundled notations**, **Kite 4-369**, **Oval-4-369**,
  **Oval-3-3579** and **Oval-3-48**, chosen on the pack screen or in the
  à la carte notation row, in the practice measure and on the key card.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound (a slow-
  motion video of the tap with the sound, or an app that measures it);
- **lit before heard**: whether any head is lit before its note is heard,
  in a pass and on the key card;
- **drift**: over one minute at 1x (60 beats a minute), how far the
  clicks drift from a reference metronome started with them.

| | Tap to sound | A head lit before it is heard? | Drift over a minute at 1x |
|---|---|---|---|
| Phone (development build) | not run | not run | not run |
| Web | not measured | not measured | not measured |

None of the three was measured as a number, for the second demo running.

**Feedback** (the operator, given 2026-11-30 in session 30, run on the
web): "The UI is better, but we need some changes":

1. **No anxiety at first.** "In the earliest series, we should not make
   users anxious with the metronome or exact rhythm. We should start with
   a single bar whole note that waits for 4 beats between each replay.
   During both the playing and waiting, the metronome should be silent,
   but the beat markers should show activity. We do not need to play at
   1/2 speed. So eliminate that. The metronome should be silent by
   default. I think that I said this already." (Said in Demo 3's
   feedback, point 3, of the eighths; V3 nonetheless clicked the beat in
   every pass.)
2. **A rhythm graph in place of the beat markers.** "The beat markers
   should evolve to be more like a continuous graph with the main beat in
   the measure getting the largest amplitude and the other beats getting
   slightly less amplitude. I am thinking that the graph would be like a
   histogram whose bars are symmetric about the x axis, whose bars are
   constant when there is off-beat sound, and whose bars are absent when
   there is a rest. The histogram is light grey where the attack/sustain
   has yet to be played, and it is blue where the attack and sustain for
   the note have been played -- that is, it is an animated graph. There
   should be four bar heights/depths -- the greatest for the main beat,
   the next greatest for the minor beats, the next greatest for sustained
   output, and a zero height/depth for rests. ... We may not need it at
   the top and bottom the graph -- just the bottom should be fine."
3. **A progression of series.** "A series of whole notes for each pitch
   in a particular scale -- e.g., chromatic, C major) could be followed by
   a series of two half notes of the same pitch in that same scale, and
   then four quarter notes of the same pitch in that same scale -- all at
   normal speed. Then, two half notes of different pitches. Then, three
   notes of different pitches. Then, four notes of different pitches.
   Then, the whole scale. Again, the series does not advance to the next
   bar until the user clicks next."
4. **Listen, then your turn.** "Each series should first play the bar (or
   bars) (during the 'Listen' phase) and then wait for the same amount of
   time but animate the rhythm bar during the 'Your turn' phase."
5. **Larger notation.** "The noteheads are a little small for the demos.
   I am wondering if we should just use the oval noteheads, rather than
   the kite noteheads for the demos. At any rate, if you could make the
   staff larger and the noteheads larger but a little closer together,
   that would help."

**Sol and Argon on Demo 4** (gpt-6.2-sol and gemini-4-argon, asked through
the router at the operator's request, read only). Both: the quiet
listen-then-your-turn loop is right, and dropping the click, the
fingering-only passes and half speed loses nothing a beginner needs at
first; the graph bottom only; **beat ticks on the graph's axis**, the
first beat's stronger, and a **playhead** crossing them, so a sustained
whole note or a silent turn still shows the four beats; grey to a darker
blue, told apart by lightness as well as hue and kept apart from the
heads' colours, the blue meaning time elapsed (the app does not hear the
learner); the progression's order sound, all in 4/4, three notes as
quarter–quarter–half, four notes as four quarters, the scale as eight
quarters over two bars, upper tonic included; **C major before the
chromatic scale**; eighths only after the quarters; **Oval-4-369** as the
default notation, Kite still selectable, the semitone step taller and the
margins tighter. They differed on how an attack shows: Sol, a thin start
line on every attack, an off-beat attack at sustain height, a gap only
ever meaning a rest; Argon, a small gap before every attack and a fifth
height for off-beat attacks. On the metronome, Sol: a Click on/off toggle
by the transport, never required; Argon: switched on by the app once
rhythms mix.

**The operator's answers** to the questions asked in session 30:

- **An attack** is a thin start line (Sol's): every attack has one, so
  two halves of one pitch read as two notes; an off-beat attack stays at
  sustain height with its line; a gap means a rest and nothing else. The
  four heights stand, with beat ticks on the axis and a playhead.
- **The metronome** is off by default everywhere, with a **Click** on/off
  toggle by the transport; the app never switches it on.
- **C major first**, then the same progression in the chromatic scale.
- **No fingering-only turn**: Listen, then Your turn, on every
  instrument.
- **V4 is these changes**, ending in Demo 5; the first song moves to V5
  and each later slice moves back by one.
- Demo 4 was **run on the web** only; nothing was measured.

## Demo 5 (2026-11-30)

The end of V4, Demo 4's feedback put in: sessions 31–34 together — the
progression of series (31), Listen then Your turn with the click off (32),
the rhythm graph (33), and the larger notation with Oval-4-369 the default
(34).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 4
  (rebuilt with `npx expo run:android --device` only if the native
  modules changed since it was installed), then `npx expo start` and open
  the app in the development build.

**Look at and listen for.** On the phone and on the web, with the
**piano** and then the **mandolin** (the instrument chip in the strip),
in the training program:

- **The fourteen series**: series 1–7 in C major, then 8–14 the same
  progression in the chromatic scale — whole notes, two halves of one
  pitch, four quarters of one pitch, two halves of two pitches, quarter–
  quarter–half of three pitches, four quarters of four pitches, and the
  whole scale (C major's eight as two bars of quarters; the chromatic
  thirteen as four bars, the upper C a whole note). Every bar 4/4, every
  note at full speed.
- **The scale card** before each run: before series 1 (C major) and
  series 8 (the chromatic scale) — the scale played with its highlight
  following each note, **Hear the scale** to play it again, a tap on a
  note to hear it, and **Start series 1** (or 8) to begin.
- **Listen, then Your turn**: each bar (or the scale's bars) played once
  under *Listen*, then the same time left silent under *Your turn* for you
  to play it, the heads lit in time in both. The click is **off** by
  default; the **Click** toggle by the transport (♩) turns a click on
  every beat on in both passes, and off again; it stays as you left it.
- **The rhythm graph** under the measure, in place of the beat markers:
  light grey, symmetric about its axis — the tallest column at an attack
  on the bar's first beat, a little lower on another beat, the sustain
  height while a note sounds, nothing for a rest — a thin start line at
  every attack (two halves of one pitch read as two notes), and a tick on
  every beat, the first beat's stronger. Its **playhead**: the graph turns
  darker blue from the left as the pass is heard, in Listen and in Your
  turn, starts again from the left at each pass, and is gone while paused
  or stopped.
- **Next and the pair count**: **Next** at any moment, mid-pass, on to the
  next bar(s) from their Listen, the strip saying "Series n · bar k of m",
  and from a series' last bar into the next series; **Back** to the bar(s)
  before, held to go to the first. The passes button (∞, 1, 2, 5, 10)
  counts Listen–Your turn pairs: ∞ loops until Next; with a count set,
  playback stops on the same bar(s) when the pairs are done. **Speed**
  still scales the tempo.
- **The larger notation**: **Oval-4-369** the notation the app opens in,
  its heads larger and a little closer together, the staff drawn larger
  where the window has room, and no head, stem or ledger line of one note
  touching the next's. **Kite 4-369** (and Oval-3-3579 and Oval-3-48)
  still on the pack screen; a notation you chose and kept is still the
  one the app opens in.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound (a slow-
  motion video of the tap with the sound, or an app that measures it);
- **lit before heard**: whether any head is lit before its note is heard,
  in a pass and on the scale card;
- **drift**: with the **Click** on, over one minute at 1x (60 beats a
  minute), how far the clicks drift from a reference metronome started
  with them.

| | Tap to sound | A head lit before it is heard? | Drift over a minute at 1x (click on) |
|---|---|---|---|
| Phone (development build) | | | |
| Web | | | |

The table is left for the operator to fill in later; nothing in it was
measured by the time of the plan session (35).

**Feedback** (the operator, given 2026-11-30 in chat after session 34
closed, recorded by session 35). The operator wants to **see the new
rhythm styling (point 3) before evaluating anything else in Demo 5**; the
rest of Demo 5's list is looked at again in Demo 6.

1. **Ledger lines go behind the noteheads, never in front.** Today
   `phraseSceneToSvg` in `packages/core/src/notation/svg.ts` draws each
   head's ledgers and then the head, one head at a time, so in a whole
   note's cluster each head's ledger paints over the head before it. All
   of a line's ledgers are to be drawn before all its heads.
2. **Hollows are false hollows, not real holes.** No staff line or ledger
   may show through a hollow head. Today the head's path is drawn with
   `fill-rule="evenodd"`, which cuts a real hole. The operator's answer:
   fill the hollow **white**. The only exception would be a future dark
   mode, with light heads and lines on a dark ground, where the background
   colour would fill it instead; the app has no dark mode today.
3. **Restyle the rhythm graph** after the operator's reference,
   [`rhythm-cursor-v4-waveform.html`](rhythm-cursor-v4-waveform.html)
   (copied here unchanged). The reference draws a faint grid — a baseline,
   a tall tick on every beat and a short one on every half beat — and,
   only where a note sounds, a waveform of thin bars of slightly uneven
   height that peaks at each note's start and tapers back, with a smaller
   bump on each beat the note is held through; a rest shows the grid
   alone. Everything is drawn as a pure function of the playhead in beats.
   The operator's choices among its options:
   - the cursor is the **moving window** of three lit bars under the
     playhead, not a fill of what has been played so far;
   - a **hollow ball** on the baseline over unsounded time;
   - the note-start flash **light blue or green**, not yellow, which would
     clash with the heads' yellow band;
   - the graph **compressed vertically**;
   - the cursor **brighter** (a brighter blue, or a bright green).
4. **Lead-in beats, always**, or the learner cannot anticipate when to
   play. The operator chose:
   - **two beats**;
   - **always heard**: a count-in click even with the **Click** toggle
     off, which governs only the clicks during the bar;
   - before **every pass**, both *Listen* and *Your turn*.

   **Later choice (2026-11-30, after session 35 closed; recorded by session
   36).** The operator approved a different lead-in, mocked up at
   https://claude.ai/artifact/Fkk82PTVj7wuEMhKQz8goQ, to save the bar its
   width: no beats of graph before the bar, but a single large, narrow
   **count-in digit** just before the graph that counts up with the
   count-in clicks (popping on each, fading as the bar starts) while the
   ball waits at the graph's start, and **beat numbers** at the graph's
   beat ticks, the current beat's dark, so the count runs on (1 2 3 4 |
   1 2 3 4). The length is **configurable**: in 4/4 a **full bar** (1, 2,
   3, 4) by default, or **two beats** (3, 4), which supersedes "two beats"
   above; in other meters the count follows the meter (3/4: 1, 2, 3, or 2,
   3). The clicks are still always heard, before every pass. Session 37
   builds it.

## The rhythm graph restyled (2026-11-30, after session 36)

A short demo of Demo 5's point 3 alone, before anything else in Demo 5 is
judged: the rhythm graph under the measure redrawn after the operator's
reference, [`rhythm-cursor-v4-waveform.html`](rhythm-cursor-v4-waveform.html),
with the operator's choices among its options.

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 5
  (no native module changed, so the installed build serves), then
  `npx expo start` and open the app in the development build.

Open the reference beside it in a browser for comparison.

**Look at.** On the phone and on the web, with the **piano** and then the
**mandolin**, in **Listen** and in **Your turn**:

- **The grid and the waveform** against the reference: a faint baseline, a
  tall tick on every beat and a short one on every half beat; where a note
  sounds, thin grey bars of slightly uneven height, peaking at each note's
  start and tapering back to the sustain level, with a smaller bump on
  each beat a note is held through (a whole note's beats 2, 3 and 4), the
  bar's first beat a little the tallest. The bars look the same on every
  pass.
- **The three lit bars**: while a note sounds, the three bars under the
  playhead lit a brighter blue, moving with the notes and in time with
  what is heard; nothing lit while stopped or paused, and back at the left
  at each pass.
- **The ball**: a hollow blue ball on the baseline over unsounded time.
  Nothing in the program sounds less than its whole bar yet — there are no
  rests before V7, and the lead-in is session 37's — so the ball is not
  seen in the app until session 37's lead-in, where it waits at the
  graph's start; the reference shows it over rests and the lead-in.
- **The green flash**: a light green flash behind each note's start as the
  playhead reaches it, fading within a beat — clear of the heads' yellow
  band and of the lit blue bars.
- **The height**: the graph lower than before (1¼ staff spaces under the
  bars, down from 2), the staff given the room it frees.

**Feedback.** The operator writes it under this heading. What it asks to
change goes into a session inserted before session 37, or to plan session
39.

## After session 37 (2026-12-01)

**Feedback** (the operator, after trying session 37's count-in): the graph
is a bit too small, the beat numbers especially. To make room: the piano's
keys need not be proportional and can be compressed vertically by up to
half; the mandolin's fretboard a little, with its strings much closer
together; the staff by about a quarter, and it is still large.

**The mockup.** https://claude.ai/artifact/BXMeBeMZbbvMgbEwNkvp9C draws
the practice screen at several compressions from the app's own drawings.
The operator chose, on a 360 by 640 phone:

1. **The staff shrunk whole to 70%** of the width, its shapes true: room
   for a clef and key and time signatures later. (Staff 229.6 by 107.4 dp,
   a staff space 11.1 dp.)
2. **The graph** 46 dp in all: its waveform 2½ staff spaces, and the beat
   numbers at **14 dp** in a row under it. **The keyboard** 70 dp, its keys
   at 60% of their height.
3. **The count-in digit** as an overlay centred on the graph, to save
   room, keeping its pulse on each beat.
4. **The transport is too crowded**: the **Click** toggle moves up beside
   the instrument, named **Metronome**, struck through with a slash while
   off, as it is by default.

**Then** (the operator, the same day): the fretboard need not be
compressed much, being already smaller than the keyboard, but its strings
can be a little closer so that their pitch-class names can be larger. The
operator drew the Metronome's icon, now
[`mockups/metronome-icon.svg`](mockups/metronome-icon.svg) (drawn at 50 mm
in Inkscape, so the app resizes it), light grey while off.

Session 38 builds it, inserted before Demo 6, which becomes session 39.

## After session 38 (2026-12-01)

**Feedback** (the operator, after session 38): the Metronome should control
all the clicks, not just some of them. Since session 37 it governed only
the clicks on the bars' own beats, in Listen and Your turn alike; the
count-in's clicks were heard before every pass whatever it said.

**Chosen** (the operator, the same day): a **silent count-in** with the
Metronome off. Nothing clicks at all while it is off, as it is by default;
the count-in digit still counts over the graph while the ball waits, and
the bar starts as many beats later as now. With it on, the count-in and
every beat of the bars click as now. (The other choice, no count-in at all
with the Metronome off, was not taken: the counted time to come in on is
kept.)

Session 39 builds it, inserted before Demo 6, which becomes session 40; V6's
plan session becomes 41.

## Demo 6 (2026-12-01)

The end of V5, Demo 5's feedback put in: sessions 36–41 together — the
restyled rhythm graph (36), the count-in with its digit and beat numbers
(37), the compact screen and the **Metronome** (38), the Metronome
governing every click (39), the ledgers behind the heads with the
hollows filled (40), and Manual Touch mode (41, the operator's request
below). Demo 5's own list, set aside while the graph was
restyled, is looked at again here.

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 5
  (no native module has changed since session 22, so the installed build
  serves; rebuild with `npx expo run:android --device` only if one has),
  then `npx expo start` and open the app in the development build.

**Look at and listen for.** On the phone and on the web, with the
**piano** and then the **mandolin** (the instrument chip in the strip),
in the training program:

- **The rhythm graph**, restyled after the operator's reference: a faint
  baseline with a tall tick on every beat and a short one on every half
  beat; where a note sounds, thin grey bars peaking at its start and
  tapering back, with a smaller bump on each beat it is held through. The
  **three lit bars** under the playhead, a brighter blue, moving in time
  with what is heard and nothing lit while stopped or paused; the
  **hollow ball** on the baseline over unsounded time; the **light green
  flash** behind each note's start, fading within a beat.
- **The count-in** before every *Listen* and every *Your turn*: the large
  **count-in digit** counting over the graph while the ball waits at its
  start, popping on each beat and fading as the bar begins; **silent**
  with the Metronome off (the default) and **clicked** with it on, the
  bar starting as many beats later either way (session 39). The graph's
  **beat numbers** carry the count on through the bar (1 2 3 4 | 1 2 3 4),
  the current beat's dark. A **full bar** (1, 2, 3, 4) by default; **two
  beats** (3, 4) when *Two beats* is chosen under **Lead-in** in Settings.
- **The compact screen** (session 38): the staff at 70% of the width, its
  shapes true; the larger graph and its beat numbers; the shorter keyboard;
  the fretboard's strings closer, their names larger. The **Metronome**
  beside the instrument, struck through and light grey while off, as it is
  by default: with it on, the count-in and every beat of both passes click.
- **The ledgers and the hollows**: no ledger line crosses a head — in a
  whole note's cluster of heads above or below the staff, each head sits
  over every ledger — and no staff line or ledger shows through a hollow
  head, which is filled white. Look at both in Oval-4-369 and in Kite 4-369
  on the pack screen.
- **Manual Touch** (session 41): a tap on a note, in a pass or stopped,
  stops the pass and goes into Manual Touch — the line under the measure
  reads *Manual Touch: tap any note to hear it, or Play*, the graph shows
  no playhead and no count-in digit — and sounds the note and lights its
  heads; tap any other note, in any order, to hear it and see it lit;
  **Next** and **Back** keep Manual Touch on the next bars; **Play** goes
  back to Play mode, the pass it left starting again from its count-in.
- **Demo 5's list again**:
  - **the fourteen series**: 1–7 in C major, 8–14 the same progression in
    the chromatic scale, every bar 4/4 at full speed;
  - **the scale card** before series 1 and series 8: the scale played with
    its highlight following, **Hear the scale**, a tap on a note to hear
    it, and **Start series 1** (or 8);
  - **Listen, then Your turn**: each bar played once, then left silent for
    you to play, the heads lit in time in both; a tap on a note in the
    measure pauses the pass, lights that head and plays it;
  - **Next and the pair count**: **Next** at any moment into the next
    bar(s) and from a series' last bar into the next series, the strip
    saying "Series n · bar k of m"; **Back**, held to go to the first; the
    passes button (∞, 1, 2, 5, 10) counting Listen–Your turn pairs;
    **Speed** scaling the tempo;
  - **the larger notation**: **Oval-4-369** the notation the app opens in,
    and no head, stem or ledger of one note touching the next's.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound (a slow-
  motion video of the tap with the sound, or an app that measures it);
- **lit before heard**: whether any head is lit before its note is heard,
  in a pass and on the scale card;
- **drift**: with the **Metronome** on, over one minute at 1x (60 beats a
  minute), how far the clicks drift from a reference metronome started
  with them.

| | Tap to sound | A head lit before it is heard? | Drift over a minute at 1x (Metronome on) |
|---|---|---|---|
| Phone (development build) | | | |
| Web | | | |

**Feedback** (the operator, item 1 during session 40 and item 2 given
2026-12-01 in chat during session 42, recorded by session 42, which plans
V6's sessions from it). Nothing else in Demo 6's list was remarked on, and
the table above is left for the operator to fill in later.

1. **Manual Touch mode** (the operator, 2026-12-01, during session 40,
   before the demo was run). Clicking on a note to play it is liked. A
   touch or click on a note takes the screen from **Play** mode into
   **Manual Touch** mode, where any note can be played in any order, each
   lit as it is heard; pressing **Play** goes back to Play mode. Session
   41 builds it, inserted before Demo 6's feedback is written; V6's plan
   session becomes 42.
2. **Manual Touch is not working as asked** (the operator, 2026-12-01,
   during session 42). The whole staff seems to be treated as a
   single button: a tap does enter Manual Touch, but only the first note
   can be selected and played, whichever note is tapped. A reading of the code
   suggests why: the measure's `Pressable` in `apps/trainer/src/app/index.tsx`
   hands `measure.noteAt` the press event's `nativeEvent.locationX`, which
   is evidently not the distance from the measure's left, so the head
   `noteAt` finds nearest is always the first. The scale card's taps use
   the same pattern. Session 41's tests passed a tap's x themselves, so
   they did not catch it. Session 43, V6's first, fixes it: a tap chooses
   the note under it, on the measure and on the scale card.

## Manual Touch's taps (2026-12-01, after session 43)

Session 43 fixes Demo 6's item 2. On the web a tap's press event carried
no `locationX` at all, and on the phone it was measured from the shape
under the finger, so every tap found the first note. A tap's x is now its
page x less the left of the measure (or the scale card's bar), read as the
tap lands.

**Run it** as in Demo 6, from `apps/trainer`: `npx expo start --web` in a
browser; on the Samsung, the installed development build (no native module
has changed) and `npx expo start`.

**Try**, on the web and on the phone:

- **The measure**: tap each note, in any order — the last, the first, one
  in the middle — stopped and mid-pass. Each tap goes into Manual Touch and
  that note is heard and its heads lit, not the first note's. On a bar of
  several notes (series 7 has eight quarters) tap them all.
- **The scale card** (before series 1 and series 8): tap each note of the
  scale, in any order, on each of its bars. Each is heard and lit, and a
  tap while the scale plays stops it.

**Feedback.** The operator writes it under this heading.

## Demo 7 (2026-12-01)

The end of V6, Demo 6's feedback put in: sessions 43–47 together —
Manual Touch's taps choosing the note under them (43), the first song,
*Frère Jacques*, in the core with its two parts for the student (44), the
song moved into each instrument's three beginner keys and walked after
series 3 (45), the song on the practice screen (46), and the oracle
widened to every rhythm the renderer draws and to the song's voices in
piano's keys (47, nothing to look at on the screen).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 6
  (no native module has changed since session 22, so the installed build
  serves; rebuild with `npx expo run:android --device` only if one has),
  then `npx expo start` and open the app in the development build.

**Look at and listen for.** On the phone and on the web, in the training
program:

- **The song after series 3**: **Next** from series 3's last bar goes into
  *Frère Jacques*. The banner names the song; the strip says
  "Frère Jacques · bars 1–2 of 8", with a **Part** chip and a **Key**
  chip. Two staves, two bars a group: the student's part under the
  melody, the rhythm graph of the part under them. **Next** steps through
  its four groups and from its last into series 4; **Back** from series
  4's first comes back into the song's last, and from the song's first
  into series 3's last.
- **The root**: with the **Part** chip on **Root**, the part is the key's
  root alone, in whole, half and quarter notes. Step the **Key** chip
  through the instrument's three keys — on the **piano** C, G and F, then
  on the **mandolin** (the instrument chip) G, D and A — and look at the
  song moved into each, both staves in the key, the melody and the part
  read and heard together. The part and the key are kept: leave the app
  and come back to find them as you left them.
- **Root and fifth**: the **Part** chip on **Root and fifth**, the part
  now moving between the root and the fifth, in each of the three keys on
  both instruments.
- **Listen, then Your turn on the song**: the **count-in** before each
  (silent, or clicked with the **Metronome** on); *Listen* sounding the
  melody and the part together, *Your turn* the melody alone for you to
  play the part; the heads of **both staves** lit in their own notes'
  time, the melody's eighths lit one by one over the part's held notes,
  and the graph's lit bars moving with the part. **Speed**, the pair
  count and the Metronome as on an exercise.
- **Manual Touch's taps** (session 43): a tap on any note goes into Manual
  Touch and sounds that note and lights its heads — not the first note's.
  On the song, tap notes of **either staff**, the melody's and the
  part's, in any order; on a series' measure (series 7 has eight
  quarters) tap each note; on the scale card before series 1 and 8, each
  note of each bar. **Play** goes back to Play mode.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound (a slow-
  motion video of the tap with the sound, or an app that measures it);
- **lit before heard**: whether any head is lit before its note is heard,
  in a pass of the song and on a series' measure;
- **drift**: with the **Metronome** on, over one minute at 1x (60 beats a
  minute), how far the clicks drift from a reference metronome started
  with them.

| | Tap to sound | A head lit before it is heard? | Drift over a minute at 1x (Metronome on) |
|---|---|---|---|
| Phone (development build) | | | |
| Web | | | |

**Feedback.** The operator writes Demo 7's feedback under this heading,
and fills in the table above, before session 48, which plans from it.

1. **The end of the program is not shown** (the operator, 2026-12-01,
   after session 47). Everything else looked good. On series 14's last
   group, "Series 14 · bars 3–4 of 4", **Next** does nothing: it is the
   program's last group, so there is nowhere to go, but nothing says so
   and the button looks as it always does. **Next** should be greyed out
   (disabled) on the program's last group.
2. **À la carte's choices are hidden** (the operator, 2026-12-01, after
   session 47). À la carte looked as if it only plays four eighth notes:
   nothing shows that the banner must be tapped to open its rows
   (notation, sequence, rhythm, note count). Something visible, such as a
   **Change** button beside the exercise's words, should open them.
3. **Jump to any series** (the operator, 2026-12-01, after session 47).
   Reaching a series means pressing Next through every one before it. The
   series indicator ("Series 14 · bars 3–4 of 4", on the right of the
   strip) could instead be a dropdown, there or at the top, listing every
   series and the song after series 3, Frère Jacques, so the student can
   jump to any of them, and back to Frère Jacques in particular.
4. **The two-bar measures are too small** (the operator, 2026-12-01, after
   session 47). On a whole-scale series' two-bar group (series 14 · bars
   3–4, and series 7) the heads are too small to read: the two bars are
   fitted to the width, so they are drawn at half a bar's size. Draw the
   measures larger and put less space between the notes.
5. **A note drawn in the wrong bar** (the operator, 2026-12-01, after
   session 47, with a screenshot). On series 14 · bars 3–4, bar 3's last
   quarter is drawn after the bar line, in bar 4 beside the whole note. A
   reading of the code suggests why: `apps/trainer/src/app/index.tsx`
   centres every series group's notes with `centreBar`
   (`apps/trainer/src/layout/centreBar.ts`), which is written for a
   one-bar line: it moves all the heads by one amount and leaves the bar
   lines where they are. On a two-bar group whose notes are not balanced
   about its middle (bar 3's four quarters, then bar 4's one whole note)
   the heads move right past bar 3's bar line. A two-bar group should be
   drawn in time, as the song's staves are, or each bar centred within its
   own bar lines.

## Demo 8 (2026-12-04)

The end of V7, Demo 7's feedback put in and the later series added:
sessions 48–56 together — V7 planned from Demo 7's feedback (48); a
series' two-bar group drawn in time and larger, no note past its bar line
(49); the README (50, nothing new on the screen); **Next** greyed on the
program's last group and à la carte's **Change** button (51); the strip's
place dropdown, to jump to any series or to *Frère Jacques* (52); rests
and dots (53), ties and sixteenths (54) drawn, heard and graphed; the
later series 15–19 in the core (55); and those series on the screen, in à
la carte's rhythm row and in the oracle (56).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 7
  (no native module has changed since session 22, so the installed build
  serves; rebuild with `npx expo run:android --device` only if one has),
  then `npx expo start` and open the app in the development build.

**Look at and listen for.** On the phone and on the web, in the training
program:

- **The two-bar groups, larger** (Demo 7's items 4 and 5): series 7 and
  series 14's bars 1–2 and 3–4 drawn larger than before, the notes closer
  together, and every note inside its own bar. On series 14 · bars 3–4,
  bar 3's last quarter sits before the bar line, not beside bar 4's whole
  note.
- **The program's end** (item 1): on series 19's last group, "Series 19 ·
  bar 4 of 4", now the program's last, **Next** is greyed out and does
  nothing; **Back** still works.
- **À la carte's Change** (item 2): in à la carte (Settings), a **Change**
  button beside the exercise's words opens the rows; **Done** folds them.
  The **Rhythm** row now offers, after Whole, Half, Quarter and Beamed
  eighths, the later series' rhythms — **Eighths**, **With rests**,
  **Dotted**, **Sixteenths** and **Syncopation** — each a 4/4 bar, the
  note count fixed at four while one is chosen; **Quarter** brings back
  the plain rhythm and the note count.
- **The jump** (item 3): the strip's place ("Series 1 · bar 1 of 8") opens
  the program's places, the current one marked. Choose any series — 12,
  say, or 18 — and then *Frère Jacques*, the song after series 3, to jump
  straight there; a press outside the list closes it.
- **Series 15–19**, after series 14 (the C major card before series 15):
  **Eighths**, **Rests**, **Dotted rhythms**, **Sixteenths** and
  **Syncopation**, four different pitches of C major a bar. Look at the
  beams over eighths and sixteenths, the flags on a lone eighth or
  sixteenth, the rests, the dots, and the ties across the beat; listen to
  each rhythm in Listen, and watch the rhythm graph follow it. Through a
  **rest** nothing is lit and the graph's ball runs on across its beats; a
  **tied note** is lit once, at its attack, and stays lit through the
  note it is tied to, heard as one note. Tap a note, and near a rest:
  Manual Touch lights and sounds the nearest note, never the rest. Do all
  of this on the **piano** and then on the **mandolin**.

**Measure and write down**, on the phone and on the web:

- **tap to sound**: the delay from a tap on a note to its sound;
- **lit before heard**: whether any head is lit before its note is heard,
  on series 15–19 above all;
- **drift**: with the **Metronome** on, over one minute at 1x (60 beats a
  minute), how far the clicks drift from a reference metronome started
  with them.

| | Tap to sound | A head lit before it is heard? | Drift over a minute at 1x (Metronome on) |
|---|---|---|---|
| Phone (development build) | | | |
| Web | | | |

**Feedback.** The operator writes Demo 8's feedback under this heading,
and fills in the table above, before session 57, which plans from it.

Given in chat during session 57 (the operator, 2026-12-05):

1. **Much better.** Demo 7's fixes and the later series looked good;
   nothing else in Demo 8's list was remarked on.
2. **Series 18 drawn smaller.** On series 18, *Sixteenths*, the whole
   staff, noteheads included, is drawn smaller than on the other series,
   and the heads are harder to see. It is to be drawn at the size the
   others are. And no other series is to have the same problem, nor is
   any series added later to come out smaller through the same cause in
   the code.

**Measured in session 57.** The width `phraseScene` lays each series'
groups out at, for eight seeds, on piano and mandolin, in all four
bundled notations, turned into the size the screen draws them at (the
share of the column a group is fitted to over its width), relative to
series 4's: series 18 at **0.50** in every notation and on both
instruments, every other series, 1–17 and 19, at 0.98–1.01. The song's
two-bar groups, at a one-bar group's share, are at 0.50 as Demo 7 showed
them. The cause is systematic, in the core: `phraseScene`
(`packages/core/src/notation/scene.ts`) sets notes apart in proportion to
their time, and when any note's time gives it less room than its heads
and an eighth's gap need — a sixteenth's does — it widens the spacing of
the **whole bar** to suit that note; the screen then fits the twice-wide
bar to the same width, so everything in it is drawn at half the size.
Any phrase with a sixteenth would shrink so: à la carte's *Sixteenths*
rhythm, and any series or song added later.

**Not measured.** Demo 8's table, like Demo 5's, 6's and 7's, was not
filled in: no tap-to-sound delay, no word on a head lit before it is
heard, no drift.

## Demo 9 (2026-12-05)

The end of V8, Demo 8's feedback put in and the brief's later songs, key
lesson and curriculum map added: sessions 57–65 together — V8 planned
from Demo 8's feedback (57); series 18's sixteenths drawn at every other
bar's size, its rhythm graph under its heads (58); the later songs in
the core (59) and on the screen (60) — *Mary Had a Little Lamb* after
series 7, *Yankee Doodle* after series 15 and *Ode to Joy* after series
17 — with the Part chip's **Root**, **Root and fifth**, **Roots (I, IV,
V)** and **Melody**; the pack's clef and key signature drawn by the core
(61); the key lesson (62); the Coming Soon page at
notationtrainer.darndestdabbler.org (63, nothing new on the screen); the
curriculum map with **Got it** and **Reset** (64); and the oracle over
the clef, the key signature and the new songs (65, nothing new on the
screen).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 8
  (no native module has changed since session 22 — `apps/trainer/package.json`
  was last changed in session 21 — so the installed build serves; rebuild
  with `npx expo run:android --device` only if one has), then
  `npx expo start` and open the app in the development build.

**Look at and listen for.** On the phone and on the web, in the training
program, on the **piano** and then on the **mandolin**:

- **Series 18 at the others' size** (Demo 8's item 2): series 18,
  *Sixteenths*, drawn at the size series 4 and every other series are,
  its heads as easy to see; the rhythm graph's bars, ball and flash under
  each head, the sixteenths' included, as the group plays.
- **The new songs**: Next from series 7's last group opens *Mary Had a
  Little Lamb*, from series 15's *Yankee Doodle* and from series 17's
  *Ode to Joy*, each also in the strip's place dropdown after its series.
  The **Part** chip steps through four parts on each new song — **Root**,
  **Root and fifth**, **Roots (I, IV, V)** and **Melody** — and two on
  *Frère Jacques*. With **Roots** the melody is on the upper staff and the
  student's roots under it; with **Melody** the roots are above and the
  melody below. **Listen** sounds both voices, **Your turn** the upper
  voice alone, the student's heads lit in their time. Look at *Yankee
  Doodle*'s eighths and *Ode to Joy*'s dotted notes.
- **The key lesson** before series 1, 8 and 15, in place of the scale
  card: the key's scale drawn with the clef and key signature where the
  notation enables them, heard and lit note by note; under it the same
  tune in two keys, each with its own signature, played on a tap; **Next**
  going on into the series.
- **The clef and key signature on the practice staff**, before the first
  bar, in the notations that enable them: Oval-3-3579 and Oval-3-48 the
  dozenal clef, Oval-4-369 the key signature, Kite 4-369 neither (change
  the notation in Settings). A bar keeps its usual size beside them.
- **The curriculum map**: the menu's **Progress** lists every place of the
  program in order, the current one marked; a press on a place (series
  12, say) jumps there. **Got it** on the strip marks the current place,
  shown as **Got it ✓**, and the mark shows in the map and in the place
  dropdown. **Reset** in the map asks "Reset progress?" before it clears
  every mark and puts the learner back at series 1, the instrument, the
  notation and every other setting kept.

**Measure**, on the phone and on the web: **tap to sound** (the delay
from a tap on a note to its sound); **lit before heard** (whether any
head is lit before its note is heard, on the new songs and series 15–19
above all); and **drift** (with the **Metronome** on, over one minute at
1x, 60 beats a minute, how far the clicks drift from a reference
metronome started with them).

**Feedback, through the Form App.** Demo 9's tests and measurements are
in [`feedback/demo-9.form.json`](feedback/demo-9.form.json): eighteen
targeted tests, each saying what to do and what to expect, with a result
to choose, then the three measurements and two open questions. Open
<https://formapp.darndestdabbler.org/>, press **Choose a Form File**, pick
the file, fill it in (saving and reopening as needed), press **Mark
Feedback as Complete**, and save the completed copy over the form in the
repository, or say where it was saved. Session 66 reads the answers from
it, writes their summary under this heading, and plans V9 from them.

**Read in session 66.** The form came back submitted (2026-12-05),
tested on the web only. What works, by the form's tests: 1–2, series 18
at the others' size and its graph under its heads; 8, the songs on the
mandolin; 9–12, the key lesson (its scale, the tune in two keys, Next on
into the series and the lessons before series 8 and 15, Kite with
neither clef nor key signature); 13–14, the dozenal clef and the key
signature on the practice staff; 15–18, the curriculum map (the list and
a jump, Got it, the marks kept, Reset).

To act on:

1. **The songs' staff too small.** Every song test (3–7) reports the
   song's staff drawn too small, "just like the issue with Series 18
   before". The operator's most important change, in their words:
   "Please make all the staffs closer to the same size and relatively
   large so that it is easier to see the staffs. For the musical scores,
   I understand that they might be smaller. That's OK if there are more
   than two bars, but two bars should be rendered at a decent size."
   Session 57 measured the cause: a song's two-bar group is fitted to the
   width a one-bar group takes, so it is drawn at **0.50** of a one-bar
   group's size.
2. **Who plays which staff.** With **Melody** (and with **Roots**) it is
   not clear which staff the student plays and which the app plays: "Is
   the user playing the bottom and the computer playing the top? If so,
   perhaps it should be labelled?"
3. **An error on a part change.** On *Ode to Joy*, changing the Part away
   from **Melody** raised the uncaught error "Cannot read properties of
   undefined (reading 'pitch')" (the operator's screenshot, given in chat
   during session 66). The player keeps the lit note's bar and note index
   when the part changes while stopped (`exercisePlayer.ts`'s
   `setSongPart`, whose `again()` clears it only while playing), and the
   screen reads that note of the new part for the fingering picture
   (`index.tsx`'s `cursor`); the new part's bar has fewer notes, so there
   is none at that index.

**Measured.** Tap to sound on the web: 250 ms or more for the first note.
The phone was not tested; no word on a head lit before it is heard; no
drift measured.

**Session 69** looked for where the first note's time goes on the web.
Not in decoding: the screen fetches and decodes the instrument's samples
when it opens, in an offline context that needs no gesture, so none is
decoded on a tap's path. The cause is the browser's autoplay rule: it
keeps the audio context suspended until the page is used, and the screen
resumed it only on a pointer-up — the tap's own — so the first note
waited for the browser to start the audio output. Now the audio port
(`audioApiPort.ts`) resumes a suspended context on the first touch of the
page, a pointer-down included (a mouse press counts before it ends), and
the screen preloads the bank by the bank's own list (`soundBank.ts`'s
`bankSamples`), which its tests show holds every sample a note of the
instrument's range or a click plays. The bound, for Demo 10 to measure:
once the context runs, the first tap's note is scheduled at the tap's
time on the audio clock, as any later tap's is, with nothing decoded on
its path — so the first note's tap to sound should match a later note's.
A first touch that is itself the first tap on a note may still pay part
of the browser's start-up, less the length of the press.

## Demo 10 (2026-12-06)

The end of V9, Demo 9's feedback put in and the packs moved to the
trainer's own site: sessions 66–72 together — V9 planned from Demo 9's
form (66); every place of the program, a song's two-bar group and its two
staves included, drawn at about the same, large size (a one-bar group's,
or within a tenth of it), with a guard in the tests over every place
(67); a song's two staves labelled **App** and **You**, and a change of
part, key or instrument clearing the lit note, so the part change on
*Ode to Joy* no longer fails (68); the first tap's sound on the web, the
audio started on the first touch of the page and the instrument's samples
preloaded (69); the reference packs built by `packages/packs` (70) and
published on the trainer's own site,
<https://notationtrainer.darndestdabbler.org/packs/>, the pack screen
suggesting their URLs and the About screen linking the Configurator (71);
and Oval-4-369 under the oracle for every phrase (72, nothing new on the
screen).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`;
- on the operator's Samsung: the Android development build, as in Demo 9
  (no native module has changed since session 22 — `apps/trainer/package.json`
  was last changed in session 21 — so the installed build serves; rebuild
  with `npx expo run:android --device` only if one has), then
  `npx expo start` and open the app in the development build.

**Look at and listen for.** On the phone and on the web, on the **piano**
and then on the **mandolin**:

- **Every place at about the same, large size** (Demo 9's item 1): a
  one-bar group (series 4), a two-bar group (series 7) and each song, its
  two staves together, drawn with their heads at about the same size, a
  song's no smaller than a series'.
- **App and You** (Demo 9's item 2): each of a song's two staves labelled,
  **App** over the voice the app plays and **You** over the student's
  part; with **Roots** App above and You below, with **Melody** the
  labels following the voices; a series' single staff unlabelled.
- **The part change** (Demo 9's item 3): on each song, a note lit (a tap
  in Manual Touch, or while it plays), then the **Part** chip pressed
  through every part, stopped and playing — nothing fails, and the
  fingering picture shows the new part's note.
- **The first tap's sound on the web** (Demo 9's measurement): the first
  tap on a note, the page just opened, sounds as quickly as a later tap.
- **The packs on the trainer's site**: in **Settings**, **Notation pack**;
  under **Pack URL** press **Kite 4-369**, then **Load**, and the current
  pack is Kite 4-369 loaded from its URL on the trainer's site; the same
  with **Oval-4-369**. In each, the exercises and a song drawn in that
  notation (Oval-4-369 with its key signature before the first bar), and
  the key lesson's scale with its signature.

**Measure**, on the phone and on the web: **tap to sound** (the delay
from a tap on a note to its sound, the first note after the page opens
and a later one); **lit before heard** (whether any head is lit before
its note is heard); and **drift** (with the **Metronome** on, over one
minute at 1x, 60 beats a minute, how far the clicks drift from a
reference metronome started with them).

**Feedback, through the Form App.** Demo 10's tests and measurements are
in [`feedback/demo-10.form.json`](feedback/demo-10.form.json): targeted
tests, each saying what to do and what to expect, with a result to
choose, then the measurements and two open questions. Open
<https://formapp.darndestdabbler.org/>, press **Choose a Form File**, pick
the file, fill it in (saving and reopening as needed), press **Mark
Feedback as Complete**, and save the completed copy over the form in the
repository, or say where it was saved, before session 73, which reads the
answers from it, writes their summary under this heading, and plans from
them.

**Read in session 73.** The form came back submitted (2026-12-06),
tested on the web only. What works, by the form's tests: 1, a one-bar and
a two-bar group at one size; 6, a series' staff unlabelled; 7–8, the part
changed with a note lit, stopped and playing; 9, the first tap's sound on
the web; 10–11, Kite 4-369 loaded from the trainer's site and its
exercises; 13–14, Oval-4-369's exercises and the loaded pack kept; 15,
the songs on the mandolin.

To act on:

1. **A single part on this trainer.** Tests 2 and 3, a song's two staves,
   are reported broken: "I thought that I said that we should dispense
   with the two-part setup. I think that it is too hard to fit everything
   on the screen with two parts — unless they are combined on the same
   staff. In some ways, it isn't bad, it is just a little small." *Ode to
   Joy* looks a little better in size, "but I think that we should stick
   to a single part on this trainer." V10's *A song played through*
   already does this: the student's part alone drawn, the app's part
   heard. Tests 4 and 5 (App and You) were not tested for the same reason.
2. **Every staff of one configuration at one height.** In the operator's
   words: "we really need to work on standardizing the sizes of the
   staffs. All 3-6-9 staffs should be exactly the same height. All
   3-5-7-9 staffs should be exactly the same height. All 4-8 staffs should
   be exactly the same height. The vertical height of an octave can be
   slightly bigger when going from a 4-8 to a 3-6-9 staff and from a 3-6-9
   staff to a 3-5-7-9 staff. But generally speaking the vertical height of
   a semitone and an octave should be somewhat consistent across the
   different staff configurations." Today a place's staff is scaled with
   the width its bars are fitted to, so its height moves from place to
   place, within the tenth session 67 allows.
3. **A console warning on the web.** Test 12, Oval-4-369 from the
   trainer's site: "Occasionally I get a React error on the notation pack
   screen. I've mentioned it before": React does not recognise the
   `dataFret` prop on a DOM element. The mandolin's fretboard marks carry
   `data-string` and `data-fret` (`packages/core/src/instruments/fretboard.ts`),
   which the SVG library renames on the web, as it did the keyboard's
   `data-midi` (Demo 3's item 2, fixed then for the keyboard only, its
   keys carrying their pitch in their id).

**Measured.** Nothing: tap to sound on the phone and on the web, a head
lit before it is heard, and drift on the phone and on the web are all
"not measured" or "not checked". The phone's tap to sound, which the
touch instrument waits for, has still never been measured. The closing
questions (the one change that matters most, anything else) were left
blank.

**Session 80.** The app now measures its own tap to sound and shows it
on the About screen, on the phone and the web: for each tap on a note,
the time from the tap's handling to its note's start on the audio clock,
plus the output latency the device reports (the audio context's base and
output latency), averaged over the last ten taps; before a tap the
screen shows none. It starts from the app's handling of the tap, so the
touch system's own delay is not in it, and the output's latency is the
one reported, not one measured at the speaker. Causes removed: the note
sounded on the finger's lift, so the whole press was on the path, and
now sounds on the touch's down (the exercise's bars and the scale
card's); the audio context took its default latency, and is now made
for interactive latency, the lowest output latency the platform offers.
A tap's note already took no look-ahead: it starts at the audio clock's
current time. The phone's figure was not read before the session
closed: **Demo 11 reads the phone's tap to sound from the About screen**,
after ten taps on notes, the figure sessions 81 and 82 wait for (under
30 ms by Sol, under 35 ms by Argon).

## Demo 11 (2026-12-07)

The end of V10, landscape, the scrolling song and the touch instrument:
sessions 74–84 together — every staff of one configuration drawn at one
height in every place of the program, a semitone about one height across
the four bundled notations, and the fretboard's `dataFret` warning gone
(74); the practice screen in landscape, the transport a column down the
right edge (75), and everything else in landscape, the menu, the
instruments, the rows and the places opening as one sheet from the right,
the scale card filling the screen and the settings screens scrolling
(76); the tape, a song drawn once and moved past a playhead fixed 22% from
the left (77); a song played through from its first bar to its last, the
student's part alone drawn and the app's part heard, its onsets small
ticks along the rhythm graph (78); the touch instrument in the core (79);
the phone's tap to sound measured and shown on the About screen, the
note sounded on the touch's down (80); **Touch** in the instrument list,
with the hint marked in Listen and not in Your turn (81); and the
**guiano** — twelve pitch-class buttons on the left, C at the bottom left,
and three octave strings on the right, C3–B3, C4–B4 and C5–B5 — in the
core (82), on the screen in portrait, with *Turn the phone to portrait to
play Touch* in landscape and a song set so that one full bar is always
ahead in portrait (83), and playing: a note struck with the piano's bank
when a button completes it, plucked with the new guitar bank when a
string does, a pluck ringing on after the string lifts until the button
lifts or the sample ends (84).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`. The guiano is played with two
  fingers at once, a button and a string, so on the web it needs a touch
  screen; with a mouse alone it cannot be played;
- on the operator's Samsung: **a new Android development build**,
  `npx expo run:android --device`, with the phone connected. Session 75
  unlocked the orientation in `apps/trainer/app.json`, a native setting
  the installed build (session 22's) does not carry, so without the new
  build the app stays in portrait. Then `npx expo start` and open the app
  in the new build, with the phone's auto-rotate on.

**Look at and listen for.** On the phone and on the web, on the piano
unless an item says otherwise; the strip's place (*Series 1 · bar 1 of
8*, or the song's) opens every place of the program:

- **One- and two-bar practice in both orientations**: series 4 (one bar)
  and series 7 (two bars) in portrait and turned to landscape, the bars
  standing still, Listen then Your turn, on with **Next**; in landscape
  the chips, the place and the pass's words on one top line and the
  transport a column down the right. Every staff of one configuration one
  height (Demo 10's item 2), from place to place and in Kite 4-369 and
  Oval-4-369 alike.
- **The sheet**: in landscape the menu (☰), the instrument chip and the
  place each open one sheet from the right over the screen, playback
  stopped, and **✕** closes it, the place where it was.
- **A song played through**: *Mary Had a Little Lamb*, *Frère Jacques*,
  *Yankee Doodle* and *Ode to Joy* each run from their first bar to their
  last on the tape — on the Samsung without a stutter, the head under the
  playhead as it sounds, and in portrait the whole of the next bar always
  in view right of the playhead. Only the student's part is drawn (Demo
  10's item 1); the app's part is heard, and its onsets are ticks along
  the rhythm graph, so an entry after a long note or a rest is seen
  coming.
- **The guiano**: choose **Touch** in the instrument list (the instrument
  chip), and the guiano stands where the fingering picture was, in
  portrait; its faces, **Heads on a staff**, **Letters** and **Large
  heads**, are chosen in the same list, in **Kite 4-369** and in
  **Oval-4-369** (Menu, **Settings**, **Notation pack**, *Use …*). A
  button pressed with a string held is struck (the piano); a string
  touched with a button held is plucked (the guitar), and rings on after
  the thumb lifts until the button lifts. A tune is tapped on the buttons
  with the thumb resting on a string. In landscape the strip says *Turn
  the phone to portrait to play Touch*. The hint rings the button and the
  string of the note that sounds in Listen and in Manual Touch, and
  nothing in Your turn; the piano's and the mandolin's fingering pictures
  likewise.

**Measure**, on the phone and on the web: **tap to sound** on the guiano,
read from the About screen (Menu, **About**, *Tap to sound: … ms*) after
ten notes played on it — the figure sessions 81 and 82 were gated on,
under 30 ms by Sol and under 35 ms by Argon, which Demo 10 left
unmeasured; **lit before heard** (whether any head is lit before its note
is heard, on the songs above all); and **drift** (with the **Metronome**
on, over one minute at 1x, 60 beats a minute, how far the clicks drift
from a reference metronome started with them).

**Feedback, through the Form App.** Demo 11's tests and measurements are
in [`feedback/demo-11.form.json`](feedback/demo-11.form.json): targeted
tests, each saying what to do and what to expect, with a result to
choose, then the measurements and two open questions. Open
<https://formapp.darndestdabbler.org/>, press **Choose a Form File**, pick
the file, fill it in (saving and reopening as needed), press **Mark
Feedback as Complete**, and save the completed copy over the form in the
repository, or say where it was saved, before session 92, which reads the
answers from it with Demo 12's and writes their summary under this
heading. (Until the operator's consultation of 2026-12-07 this was
session 86. The guiano for two thumbs, sessions 86–91, now comes first,
and answers this form's tests of the guiano's grid.)

**Read in session 94.** The form came back submitted (2026-12-09),
tested on the phone. It was filled in against the V11 build that Demo 12
shows, not Demo 11's: the operator's words name the PitchOct, the rhythm
bar and the automatic octave. What works, by the form's tests: 1–2,
one- and two-bar practice in portrait and in landscape; 3, every staff of
one configuration at one height; 4, the sheet from the right; 5, a song
scrolling on the Samsung without a stutter; 6, the head under the
playhead as it sounds; 7, a full bar ahead in portrait; 8, the app's part
heard and its ticks seen; 11, the three faces in Oval-4-369; 17, the hint
in Listen.

Tests 12–16 (a struck note, a plucked note, a pluck ringing on, a tune
with the thumb resting on a string, the message in landscape) and 18 (no
hint in Your turn) were not tested: "You didn't give me very good
instructions for this. You need to say how to configure the app to work
this way." They describe Demo 11's grid, whose struck and plucked notes
V11 answered with **Strike**, **Pluck** and **Strum**; Demo 13 tests
those again, each test saying how to set the app up.

To act on:

1. **Room for the PitchOct** (test 9 and the closing question). "I think
   that we should consider removing the rhythm bar so that there is more
   room for the PitchOct buttons. We could make the buttons a little
   bigger and add vertical space between them. That will make it easier
   to play them." And, as the one change that matters most: "get rid of
   the rhythm bar, tighten up the media buttons vertically (that aren't
   pressed that much) and then increase the vertical size and spacing of
   the PitchOct buttons."
2. **The notes from B4 to C5** (test 10 and anything else). "The buttons
   look really good, but the notes sound weird — going from B to C
   (believe) — from the fourth to fifth octave. C, and D♯ sound funny —
   almost like the pitches are off and perhaps a different instrument
   sound." The operator's guess: "the problem lies in the fact that the
   auto-octave isn't working." What session 94 read: every sample of the
   three banks is within 12 cents of its pitch, so none is out of tune;
   but the piano's C5 (72) and D♯5 (75) samples are about 3 dB louder
   than their neighbours and its A5 (81) about 7 dB quieter, and the
   guitar's samples fall about 18 dB from C♯3 to B♭6. And the automatic
   octave, outside Your turn, reads the octave only from a lit note: with
   nothing lit, B4 then C sounds C4, a seventh down, where C5 was meant.

**Measured.** Nothing: tap to sound on the phone and on the web, a head
lit before it is heard, and drift on the phone and on the web were all
left blank. The phone's tap to sound is still unmeasured.

## Demo 12 (2026-12-08)

The end of V11, the PitchOct for two thumbs: sessions 86–92 together —
the two-thumb instrument in the core, twelve pitch-class buttons in two
rows of six split by a gap, C C♯ D, the gap, D♯ E F along the top and B A♯
A, the gap, G♯ G F♯ beneath, so each button is beside the next and B
beside C, with a small triangle, the octave mark, where B meets C, and
four octave strings, C3–B3 to C6–B6 (86); the hollow loop dropped, the
strings mirrored under the buttons, 3 4 5 6 5 4 3, so that each thumb has
its own; piano mode, a string's touch setting the octave (C4–B4 at
first) and a button's touch sounding its note at once; the **lockout**, a
same-side touch ignored while a thumb holds a button or a string, and a
button on the other side ending the held note and sounding its own, so a
run passing between the thumbs drops no note; the instrument across the
window's whole width, the octave set drawn set and the hint ringing the
string only when its octave is not the one set (87); the guitar modes,
single notes fretted and plucked and chords fretted and strummed, the
piano's and the guitar's banks built up to B6 for the fourth string (88);
the instrument named the **PitchOct** in code, one thumb giving the pitch
class and the other the octave, and still **Touch** on the screen (89);
the crisper hint, the ring drawn over a standing picture in the note's
own time; the pass's words a toggle, a tap going from Listen to Your turn
or back; and the modes named by what the thumbs do, **Strike** (like a
piano, one note at a time), **Pluck** (like a unitar: fret a note, pluck
a string) and **Strum** (like a guitar: fret a chord, strum it) (90); the
two assistance settings for Your turn, **Buttons** (*All*, *In the key*,
*Next note marked*, *Next note only (rhythm practice)*) and **Octave**
(*Automatic*, *Hinted*, the default, and *By hand*) (91); and **Adaptive
rhythm**, an adaptive Your turn with no clock that stands on each note,
lit, until it is played, pitch class and octave (92).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`. The PitchOct is played with two
  thumbs at once, so on the web it needs a touch screen; with a mouse
  alone it cannot be played;
- on the operator's Samsung: `npx expo start`, and open the app in Demo
  11's development build, which still serves: `apps/trainer/app.json`
  has not changed since session 75, and the banks and the code reach the
  build through Metro. (A new build, `npx expo run:android --device`, is
  needed only if the app will not open in it.)

**Look at and listen for.** On the phone in portrait, unless an item says
otherwise. Choose **Touch** in the instrument list (the instrument chip);
with Touch chosen the same list offers its faces, its modes
(*Strike (like a piano, one note at a time)*, *Pluck (…)*, *Strum (…)*),
**Buttons: …**, **Octave: …**, and *Fixed rhythm* or *Adaptive rhythm*.

- **The two rows of six, with one tune**: played with the eyes on the
  score rather than the buttons; B4 C5 D5 C5 B4 at 90 to 120 beats a
  minute with **Octave: By hand**, the octave changed by a string between
  B and C; the strings with the phone's case on and off, held in one hand
  and in two; a short unfamiliar phrase with every aid off (*Buttons:
  All*, *Octave: By hand*), after practice with them on.
- **The modes**: in *Strike* a button sounds at once in the octave set; in
  *Pluck* a held button frets its note and a string plucks it, ringing on
  until the button lifts; in *Strum* buttons toggle frets, any number,
  and a string strums them all and clears them.
- **The lockout**: a run passing between the thumbs (B with the left, C
  with the right before B lifts) drops no note; a second button touched
  by the same thumb's side while one is held is ignored.
- **The settings**: each of *Buttons* and *Octave* in Your turn, and
  whether *Hinted* or *Automatic* is the better start for a beginner;
  *Automatic*'s red outline and its toast, *The octave is automatic, so
  the strings are off*, when a string of another octave is touched.
- **The practice loop**: the hint in Listen, ringing the note's button as
  the note sounds; the pass's words tapped, going from Listen to Your turn
  and back; a tune in *Adaptive rhythm*, Your turn waiting on each note
  until it is played and moving the rhythm graph's playhead, or a song's
  tape, as it is.

**Measure**, on the phone and on the web: **tap to sound** on the
PitchOct, read from the About screen (Menu, **About**, *Tap to sound: …
ms*) after ten notes played on it; and **ringed before heard** (whether
any button is ringed before its note is heard, in Listen above all).

**Feedback, through the Form App.** Demo 12's tests, measurements and
closing questions (the two rows kept as they are or changed; three
strings or four; whether landscape is wanted, the rows split in two with
a row of strings 3 to 6 under each half) are in
[`feedback/demo-12.form.json`](feedback/demo-12.form.json). Open
<https://formapp.darndestdabbler.org/>, press **Choose a Form File**, pick
the file, fill it in (saving and reopening as needed), press **Mark
Feedback as Complete**, and save the completed copy over the form in the
repository, or say where it was saved, before session 94, which reads it
with Demo 11's and writes their summaries under their headings.

**Not run as a form.** Demo 12's form was left blank. The operator
(2026-12-08, in session 94) asked for one form per demo, and for fewer
things tested at once: with Demo 11's form still open, two forms stood
over one build. The V11 build's feedback came on Demo 11's form, read
above under its heading. Demo 12's tests go to Demo 13 (session 97),
each saying how to set the app up (the chip and the list entry, by name)
before what to do.

## Demo 13 (2026-12-09)

The end of V12, the PitchOct's fixes and its real staff: sessions 95–99
together — room for the PitchOct, the rhythm graph not drawn while
**Touch** is chosen in portrait (under the bars and on a song's tape, its
ticks with it), the count-in's digit drawn over the staff in its place,
the transport's buttons smaller, and the PitchOct's rows taller with a
space between them (95); every sample of the piano's, the guitar's and
the mandolin's banks levelled to one loudness, and **Octave: Automatic**
acting in every pass and when stopped, a pitch class placed within a
tritone of the last note played, so that B4 then C gives C5 (96); the
packs' retired line settings confirmed unread, every staff line and
ledger drawn at the engine's defaults, as the Configurator draws them
(97); the PitchOct as one real staff of the pack, its twelve buttons
hexagons in two rows tilted so that each step right climbs a semitone,
G♯ A A♯ B C C♯ along the bottom and D D♯ E F F♯ G along the top, every
line of the score's staff behind them and each head at its height with
the ledgers the pack gives it; a tap in a seam giving the nearer hexagon
and one in an empty corner nothing; the strum line a wide grey band, not
a line of the staff (98); and the compact portrait screen, the app's
title and the banner giving way to one line, the series' description,
with a gear button beside it that opens the series' settings as a popup
(the places, then **Settings**, **Progress** and **About**), the chips
on one line under it, and the transport's glyphs drawn as icons in place
of the emoji (99).

**Run it.** From `apps/trainer`:

- in a browser: `npx expo start --web`. The PitchOct is played with two
  thumbs at once, so on the web it needs a touch screen; with a mouse
  alone it cannot be played;
- on the operator's Samsung: `npx expo start`, and open the app in Demo
  11's development build, which still serves: `apps/trainer/app.json`
  has not changed since session 75, and the banks and the code reach the
  build through Metro. (A new build, `npx expo run:android --device`, is
  needed only if the app will not open in it.)

**Look at and listen for.** On the phone in portrait, unless a test says
otherwise. Every test of the form begins with how to set the app up: the
instrument chip (*Instrument: …*) opens the instrument list, **Piano**,
**Mandolin** and **Touch**; with Touch chosen the same list offers its
faces (**Heads on a staff**, **Letters**, **Large heads**), its modes
(**Strike (like a piano, one note at a time)**, **Pluck (like a unitar:
fret a note, pluck a string)**, **Strum (like a guitar: fret a chord,
strum it)**), **Buttons: …**, **Octave: …**, and **Fixed rhythm** or
**Adaptive rhythm**. The notation pack is chosen from the gear,
**Settings**, **Notation pack**, *Use Kite 4-369* (or *Use Oval-4-369*,
*Use Oval-3-48*, *Use Oval-3-3579*).

- **The screen with Touch**: no rhythm graph with Touch, and the graph
  still there with the piano; the description line and the gear's popup;
  the transport's drawn icons.
- **The real staff**: the hexagons, each head on its staff as in the
  score, in each of the four packs; Kite 4-369's ledgers as the pack
  draws them, in the score and on the PitchOct; the strum line told apart
  from the staff's lines; a tap in a seam and in an empty corner.
- **The notes and the octave**: B4 C5 D5 C5 B4 even in sound, on the
  piano and in *Strike*; *Automatic* in free play across B and C.
- **The modes and the lockout**: *Strike*, *Pluck* and *Strum*, one test
  each; a run passing between the thumbs dropping no note, and a
  same-side slip ignored.
- **The settings and the practice loop**: each **Buttons** setting and
  each **Octave** setting; the hint in Listen; the pass's words tapped,
  going from Listen to Your turn and back; a tune in *Adaptive rhythm*.

**Measure**: **tap to sound** on the phone, read from the About screen
(the gear, **About**, *Tap to sound: … ms*) after ten notes played on the
PitchOct, the figure still unmeasured since Demo 10; and **drift** (with
the **Metronome** on, over one minute at 1x, 60 beats a minute, how far
the clicks drift from a reference metronome started with them).

**Feedback, through the Form App.** Demo 13's tests, measurements and
closing questions (whether *Hinted* or *Automatic* is the better start
for a beginner; the hexagons kept as they are or with a wider gap
between the thumbs; three strings or four; whether landscape is wanted;
the change that matters most; anything else) are in
[`feedback/demo-13.form.json`](feedback/demo-13.form.json), the only
form of this demo. Open <https://formapp.darndestdabbler.org/>, press
**Choose a Form File**, pick the file, fill it in (saving and reopening
as needed), press **Mark Feedback as Complete**, and save the completed
copy over the form in the repository, or say where it was saved, before
session 101, which reads it and writes its summary under this heading.

**Not run as a form.**
Demo 13's form was left blank: its `status` is still `"blank"`, and no
test, measurement or closing question has an answer. The operator
(2026-12-10, in session 101), having overhauled the app since, deferred
any further feedback until the instrument is fixed: the PitchOct gives
way to the NoteComb (sessions 103–107), and the next feedback is Demo
14's form on it (session 108). Tap to sound and drift, on the phone and
on the web, are still unmeasured.

## Demo 14 (2026-12-13)

V13, the NoteComb: sessions 103–110 together — the NoteComb laid out and
drawn, thirty hexagons in five rows of six real pitches, F♯3 to B5, a
semitone a step to the right and a tritone a row up, so the same note an
octave higher is two rows above, the rows tilted so that every step
climbs, and the pack's staff behind them in every octave the face
covers, each head at its pitch's true height (103); **Touch** given its
own range, F♯3–B5, a song's student part moved by whole octaves to lie
in it and the **Key** chip stepping only through the keys that fit
(104); the NoteComb on the screen in the PitchOct's place, struck from
the piano's bank, any number of notes held at once, the hint ringing the
next note's own hexagon, and the PitchOct removed (105); the second
mode, **Pluck/Strum**, where a touch that lands sounds nothing and a
pull of a little way, in any direction, sounds it from the guitar's
bank, a tap choosing up to three notes first for a chord that a pull on
any of them strums lowest first, the chord kept so a pull strums it
again and a tap outside it beginning a new one, with a short vibration
at each pull where the phone gives one (106); Kite 4-369 taken again
from the Configurator without its ledger (107); the lines beyond the
staff by the Configurator's rule, each note above or below the staff
carrying the lines it would have on a continuous staff (108), joined in
the score across neighbouring notes that take the same line and broken
at rests (109); and the presentation mode, where while the music plays
the portrait screen is one line (the series' short title and
play/pause), the staff and the NoteComb, and when it stops the
description, the chips, the instruction and the transport come back,
Touch's choices moving to the gear's popup (110).

**Run it.** From the repository's root:

- on the operator's Samsung: `npm run phone`, the phone attached by USB,
  then open the app in Demo 11's development build and choose
  `http://localhost:8081`; the build still serves, since
  `apps/trainer/app.json` has not changed since session 75;
- in a browser: `npm run web`. The NoteComb is played with two thumbs at
  once, so on the web it needs a touch screen; with a mouse alone its
  tests are *Did not test*.

**Look at and listen for.** On the phone in portrait, unless a test says
otherwise. Every test of the form begins with how to set the app up: the
instrument chip (*Touch ▾*, read aloud as *Instrument: Touch*) opens the
instrument list, **Piano**, **Mandolin** and **Touch**; with Touch
chosen, the gear beside the description opens the **Series settings**
popup, whose **Touch** heading lists its faces (**Heads on a staff**,
**Letters**, **Large heads**), its modes (**Strike (like a piano, one
note at a time)**, **Pluck/Strum (like a guitar: pull a note to pluck
it, tap notes first to strum a chord)**), **Buttons: All**, **Buttons:
In the key**, **Buttons: Next note marked**, **Buttons: Next note only
(rhythm practice)**, and **Fixed rhythm** or **Adaptive rhythm**; its
**Place** dropdown holds the series and the songs (*Song · Frère
Jacques*, *Song · Mary Had a Little Lamb*, *Song · Yankee Doodle*,
*Song · Ode to Joy*). The notation pack is chosen from the gear,
**Settings**, **Notation pack**, *Use Kite 4-369* (or *Use Oval-4-369*,
*Use Oval-3-48*, *Use Oval-3-3579*).

- **The NoteComb's face**: the thirty hexagons, each head on its staff,
  in each of the four packs; the same note an octave up two rows above
  it; Yankee Doodle in G, the notes that sound higher drawn higher
  throughout; a tap in a seam and beyond the face.
- **The hands**: the top row reached by each thumb without shifting the
  grip, and the bottom row; a run across the seam, and two quick notes
  under one thumb.
- **The songs and the practice loop**: each bundled song in each key,
  every note on the face and the score showing what sounds; the hint on
  the next note's hexagon; each **Buttons** setting; a tune in
  *Adaptive rhythm* in each mode; how much of the score is left above
  the NoteComb, playing and stopped.
- **Strike**: against the piano, for evenness of sound.
- **Pluck/Strum**: one note pulled; two and three notes tapped and
  strummed; a chord repeated; a new chord begun; a tap that pulled by
  mistake and a pull that did not sound; whether the pull sounds late
  against the Metronome.
- **The staff**: Kite 4-369 without ledgers, in the score and on the
  NoteComb; the lines beyond the staff in each pack, a tune that rises
  above the staff and one that falls below it, read for where each note
  would fall on a continuous staff, the lines joined across neighbouring
  notes and broken at rests, and whether they draw less attention than
  ledger lines did.

**Measure**: **tap to sound** in *Strike* and **touch to sound** in
*Pluck/Strum*, each read from the About screen (the gear, **About**,
*Tap to sound: … ms*, the average of the last ten notes) after ten notes
played in that mode — in Pluck/Strum the figure starts when the pull is
taken, not when the finger lands; and **drift** (with the **Metronome**
on, over one minute at 1x, how far the clicks drift from a reference
metronome started with them). Both are still unmeasured since Demo 10.

**Feedback, through the Form App.** Demo 14's tests, measurements and
closing questions (the pull's distance shorter, as it is or longer; the
strum's notes lowest first or in the order tapped; the range F♯3–B5
kept, or moved; whether a pull back without lifting should sound again;
whether landscape is wanted; the change that matters most; anything
else) are in [`feedback/demo-14.form.json`](feedback/demo-14.form.json),
the only form of this demo. Open <https://formapp.darndestdabbler.org/>,
press **Choose a Form File**, pick the file, fill it in (saving and
reopening as needed), press **Mark Feedback as Complete**, and save the
completed copy over the form in the repository, or say where it was
saved, before session 112, which reads it and writes its summary under
this heading.

**Read in session 112.** The form came back submitted (2026-12-14),
tested on the phone only. What works, by the form's tests: 2, the same
note an octave up two rows above it; 3, Yankee Doodle in G drawn higher
where it sounds higher; 4, a tap in a seam and beyond the face; 5, the
top and bottom rows reached by each thumb; 6, a run across the seam and
two quick notes under one thumb; 8, the hint on the next note's hexagon;
11, the score left above the NoteComb; 13, one note pulled; 14, two and
three notes tapped and strummed; 15, a chord repeated; 16, a new chord
begun; 17, no tap pulled by mistake and no pull silent; 22, the lines
beyond the staff joined across neighbouring notes and broken at rests;
23, those lines drawing less attention than ledgers did.

What is off:

1. **The NoteComb's bottom line group** (tests 1 and 19). "Oval 3-3579
   seems to be missing the bottom-most two staff lines in the bottom
   staff group. Oval 3-48, Kite 4-369, and Oval 4-369 seem to be missing
   the bottom-most staff line in the bottom staff group. Otherwise, the
   NoteComb works well." And of Kite 4-369: "Again, we are missing the
   bottom-most staff line in NoteComb." The face draws a line only at a
   pitch one of its thirty hexagons has, so the group under F♯3 is cut.
2. **The songs off the staff with Touch** (tests 7 and 20). "Frere
   Jacques and Mary had a Little Lamb have noteheads not on the Staff
   Core. Ode to Joy have most of the notes not on the Staff Core. Music
   needs to be adjusted so that as much of the score as possible is
   placed on the Staff Core." Of Mary Had a Little Lamb: "Did you intend
   to have Mary Had a Little Lamb rendered totally outside of the Staff
   Core when using Touch? … generally speaking a score should be adjusted
   so that as many notes as possible fall within the Staff Core."
3. **The buttons' settings** (test 9). "Right now 'Buttons: In the key'
   only seems to work with the Your Turn." And: "I have no idea what the
   'Buttons: next note only (rhythm practice)' is supposed to do. Are we
   overcomplicating this? It seems like we are." *Next note only* silences
   every hexagon but the next note's; *In the key* dims, outside Your
   turn, nothing.
4. **A wrong tap in Pluck/Strum** (test 10). Adaptive rhythm "works
   pretty well", but "if I accidentally hit the wrong button, I have to
   toggle off the wrong button before playing the right note or the
   adaptive mode won't regard it as correct. For play along that involves
   only individual notes, I am wondering if it makes sense to … restrict
   it to plucking … it just adds a little complexity to allow strumming
   when strumming only creates errors."
5. **The piano's sustain** (test 12). "We need just a bit more sustain
   with the piano. It doesn't have enough for a whole note."

Broken: 18, the pull against the Metronome: "I don't hear the metronome
in fixed rhythm." Not tested: 21, a tune rising above the staff: "I don't
think that we have a song that does rise above the Staff Core" (nothing
Touch plays does, F♯3–B5 lying under every pack's upper lines).

**Measured.** Nothing: tap to sound in *Strike*, touch to sound in
*Pluck/Strum*, and drift on the phone and on the web were each answered
"did not measure". Tap to sound on the phone is still unmeasured since
Demo 10.

**Closing questions.** The pull's distance: as it is (12 points). The
strum's order: not sure yet, "see below"; a pull back sounding again: not
sure yet, with a proposal in its place: "allow a strum up and strum down
and produce different sounds. So a strum down would be lowest to highest
and a strum up would be highest to lowest. I seem to recall that mandolin
has this." The range F♯3–B5: kept. The NoteComb in landscape: not
wanted, portrait is enough, so Touch stays portrait-only. The change that matters most: left
blank.

**Anything else**, the operator's fifteen items as numbered (two are
numbered 9), summarised:

1. **Stems by the pack.** In Yankee Doodle's score the stems are far too
   tall in 3-48 (about an octave), a little short in 3-3579 (about five
   semitones) and a little long in 4-369 (about nine). The operator would
   have 3-48 at eight semitones, as on Clairnote's landing page, 3-3579
   at six, and 4-369 at eight or perhaps seven and a half or seven,
   perhaps by a formula from 3-48's eight that weighs the head's height
   and the stem's attachment; mocked up first with every staff side by
   side, and conventional notation (3.5 staff spaces, an octave) beside
   them; a smart default, configurable, which may need the engine.
2. **The settings popup in tabs**, large enough to be seen: *Series |
   General | Progress | About*.
3. **A choice not closing the popup**, so the change is seen and several
   can be made.
4. **Each group of options an option group** of option buttons, the
   groups between horizontal lines.
5. **The piano's sustain**: too short for a whole note on the NoteComb;
   perhaps a strong initial attack, then a softer, more organ-like
   sustain, or a sustain setting.
6. **The chips line's scroll made obvious**, with a clear ellipsis on the
   right.
7. **Listen/Your turn**: tapping it pauses the music and the change cannot
   be seen. The series need not be shown both in the dropdown and at the
   top: the series' dropdown moves to the top line with Listen/Your turn
   beside it, the two going together; the settings icon moves elsewhere.
8. **The gear first on the chips line**, left of the instrument.
9. **The parts removed.** "We don't really need to have multiple parts.
   That just adds complication." Students play a score later; the parts
   confused the operator, took vertical space on the staff and room on the
   chips line.
9. (second) **The chips line** becomes: settings icon | instrument | Key
   | Got it | Metronome.
10. **Got it** as a check mark that toggles from light grey to blue-green.
11. **The app's icon**, which the operator drew (`d:\chromatic-notation-trainer-icon.svg`,
    not to scale): the top line shows the icon, the series' name and
    Listen/Your turn in place of the app's name, the icon opening a
    closeable About popup; in presentation mode more media icons at the
    top: repeat, back, play/pause and next.
12. **The rhythm bar**: still seen on some screens. "Do we need it?"
13. **Presentation mode's exit**: pause leaves presentation mode today; a
    separate exit button, so a pause can be followed by carrying on.
14. **The web's error**, still sometimes: "Uncaught (in promise, id:216)
    Error: Cannot decode audio data: unsupported or invalid audio
    format."
15. **The score centred** in the area between the chips line and the
    instrument; today its place varies.

**Answered in session 112** (the operator, 2026-12-14): the rhythm graph
is removed everywhere, not only with Touch; *Pluck/Strum* plucks only
while a passage plays, a tap then choosing nothing, and chords are chosen
when stopped; and every layout change is mocked up and approved before it
is built, as session 110's presentation mode was.

## Demo 15 (2026-12-17)

V14, Demo 14's fixes and two more instruments: sessions 113–122 together.
The NoteComb draws every line group it reaches whole, the bottom group's
lowest line (Oval-3-3579's lowest two) no longer cut; a song is its
melody alone, with no *Part* chip, moved by the whole octaves that put the
most of its notes on the staff of the chosen pack (113). *Pluck/Strum*
plucks while a passage plays, a tap then choosing nothing, and chooses
chords only when stopped; a chord pulled down the screen strums lowest
first, pulled up highest first, sideways lowest first; Touch's buttons
have three settings, **All**, **In the key** and **Next note marked**,
*In the key* dimming the notes outside the key in Listen, in Your turn and
stopped; and the Metronome is heard in Fixed rhythm (114). The web's
*Cannot decode audio data* error is mended, a sample that will not decode
leaving its notes silent; and the rhythm graph is gone from every screen,
the count-in's digit kept (115). The top line is the app's icon, the
series' dropdown in the description's place and a **Listen/Your turn**
toggle (an ear and a hand) that changes the pass without pausing; the
chips line is the gear, the instrument chip, a song's *Key*, **Got it** as
a check mark from light grey to blue-green, and the Metronome, fading
under an ellipsis on the right while it scrolls; presentation mode's one
line holds its exit, Passes, Back, Play/Pause and Next, with the toggle,
pause staying in it and only the exit leaving it; and the score is centred
between the chips line and the instrument (116). The gear opens the
settings popup in large tabs, **General**, **Series**, **Progress** and
**About**, each its groups of option buttons between rules, a choice
shown chosen with the popup still open, closed by its ✕ or a tap outside;
the app's icon opens it on **About**; and the launcher icon, splash and
favicon are the operator's drawing (117). Every pull plucks, the NoteComb
keeping its touch from the screen's scroll, and the piano in *Strike* is
its sample alone again, session 115's held tone removed (118). Each
pack's stems are as long as rule 3 makes them, 3-48 7.03, 3-3579 5.99,
Oval-4-369 7.95 and Kite 6.99 semitones past the head (119), and every
pack's lines are equally thick in semitones, as Kite's are: stems 0.39,
staff lines 0.3, ledger lines 0.6, beams 1.44 and bar lines 0.57 (120).
The **Ukulele**, on the mandolin's fretboard in its re-entrant tuning G4
C4 E4 A4, with its own sound bank (121); and the soprano recorder,
**Recorder** in the list, in Baroque fingering, written C4–D6 and sounding
an octave up, its holes drawn along the strip in both orientations, the
first instrument whose note is held for its written length, a looped
sample to the end of a whole note; and the instrument list, **Touch**,
**Mandolin**, **Piano**, **Recorder**, **Ukulele** (122).

**Run it.** From the repository's root:

- on the operator's Samsung: `npm run phone`, the phone attached by USB,
  then open the app in Demo 11's development build and choose
  `http://localhost:8081`. The build still serves this demo's JavaScript,
  sounds and pictures; `apps/trainer/app.json` changed in session 117 for
  the launcher icon and the splash only, which show in a new development
  build and not in Demo 11's, so the phone's launcher still shows Expo's
  icon;
- in a browser: `npm run web`. The NoteComb is played with two thumbs at
  once, so on the web it needs a touch screen; with a mouse alone its
  tests are *Did not test*.

**Look at and listen for.** On the phone in portrait, unless a test says
otherwise. Every test of the form begins with how to set the app up: the
**gear**, first on the chips line, opens the **Settings** popup on its
tabs. **General** holds **Instrument** (**Touch**, **Mandolin**,
**Piano**, **Recorder**, **Ukulele**), and with Touch chosen **Touch's
face**, **Touch plays** (**Strike**, **Pluck/Strum**), **Touch's
buttons** (**All**, **In the key**, **Next note marked**) and **Touch's
rhythm** (**Fixed rhythm**, **Adaptive rhythm**); then **Speed**,
**Lead-in**, **Palette** and **Notation pack**, whose button opens the pack
screen (*Use Kite 4-369*, *Use Oval-4-369*, *Use Oval-3-3579*, *Use
Oval-3-48*). **Series** holds **Practise** and **Place**, the series and
the songs (*Song · Frère Jacques*, *Song · Mary Had a Little Lamb*, *Song ·
Yankee Doodle*, *Song · Ode to Joy*); the series' dropdown on the top line
opens the same list. The instrument chip (*Piano ▾*, read aloud as
*Instrument: Piano*) opens the instrument list too.

- **The NoteComb and the songs**: the line groups whole in each pack; each
  song in each key on the staff, its melody alone.
- **Pluck/Strum and the buttons**: plucking while playing and strumming
  when stopped; a strum down and up; the buttons' three settings, *In the
  key* in every pass; every pull plucking, down, up and sideways, while
  playing and stopped.
- **Sound**: the Metronome in Fixed rhythm; the piano in *Strike* its
  sample alone; no decode error on the web.
- **The screen**: the top line and the toggle not pausing; the chips line
  and its scroll's mark; *Got it*'s check; the About popup; presentation
  mode's media icons, pause and exit; the score centred; the settings
  popup's tabs and groups, staying open.
- **The notation**: the stems and the lines' thickness in each pack; no
  rhythm graph anywhere.
- **The instruments**: one exercise on the ukulele and one on the
  recorder, each picture against the real instrument where one is at hand,
  in landscape and in portrait; a whole note held on the recorder; the
  instrument list.

**Measure**: **tap to sound** in *Strike* and **touch to sound** in
*Pluck/Strum*, each read from the **About** tab (the gear, **About**,
*Tap to sound: … ms*, the average of the last ten notes) after ten notes
played in that mode, in Pluck/Strum the figure starting when the pull is
taken; and **drift** (with the **Metronome** on, over one minute at 1x,
how far the clicks drift from a reference metronome started with them) on
the phone and on the web. None of them has been measured since Demo 10.

**Feedback, through the Form App.** Demo 15's tests, measurements and
closing questions (the stems and the lines' thickness; the instrument
list; the change that matters most; anything else) are in
[`feedback/demo-15.form.json`](feedback/demo-15.form.json), the only form
of this demo. Open <https://formapp.darndestdabbler.org/>, press **Choose a
Form File**, pick the file, fill it in (saving and reopening as needed),
press **Mark Feedback as Complete**, and save the completed copy over the
form in the repository, or say where it was saved, before session 124,
which reads it and writes its summary under this heading.

**Read in session 124.** The form came back submitted (2026-12-17),
tested on the phone and on the web. What works, by the form's tests: 1,
the NoteComb's line groups whole in each pack; 2, each song in each key
on the staff, its melody alone; 3, Pluck/Strum plucking while playing
and strumming when stopped; 4, a strum down and up; 5, the buttons'
three settings, *In the key* in every pass; 6, every pull plucking; 7,
the Metronome in Fixed rhythm; 11, the chips line and its scroll's mark;
12, *Got it*'s check; 14, presentation mode's media icons, pause and
exit; 15, the score centred; 16, the settings popup's tabs and groups,
staying open; 17, the stems and the lines' thickness in each pack; 18, no
rhythm graph anywhere; 22, the instrument list.

Test 10, the top line and the toggle not pausing, was marked broken, but
for something the operator accepts: "The toggle starts the music again.
I don't have a problem with that. I think that it's OK."

What is off:

1. **The piano in Strike** (test 8, broken). "Strike doesn't sound like
   a piano. It is still off." Session 118 removed session 115's held
   tone; what Strike plays is still not the Piano's own note.
2. **A React warning on the web** (test 9). The decode error is gone, but
   in its place, while Frère Jacques plays: "Cannot update a component
   (`ForwardRef`) while rendering a different component (`Tape`)". The
   call stack shows an Animated value set while `Tape` renders, its
   listener updating another component.
3. **The About text** (test 13). "I think that there are too many words
   here. I would put some bullet points regarding what it does and then
   refer them to a website for more detailed instructions or a
   tutorial." The operator's draft, "like this (but better)":

   > For learning a custom chromatic music notation:
   > * Plays selected bars and selected musical scores
   > * Provides progressively harder training exercises
   > * Can wait for correctly played note (Adaptive Rhythm)
   >
   > For playing along …
   > * Provides an on-board instrument that looks like the notes
   > * Animates fingering for some selected instruments
   > * Provides options for striking (like a piano) — just press a note;
   >   plucking (single string) — just pull or push a note; strumming
   >   (multiple strings) — press 1–2 notes, then pull/push the last note

4. **The instrument at the screen's bottom in presentation mode** (test
   19, marked a problem; its notes are about presentation mode, not the
   ukulele's fretboard). "In presentation mode, the recorder is at the
   bottom of the screen. It would be better if the app could determine
   the vertical area of the screen needed to render the music and then
   place the instrument just below that (with a margin of maybe 20
   pixels. Note that this applies to all instruments."
5. **The recorder's sound** (test 20, broken). "Something is really wrong
   with the recorder. It played way too slowly and sounded garbled."

Not tested: 21, a whole note held on the recorder.

**Measured.** Nothing: tap to sound in *Strike*, touch to sound in
*Pluck/Strum*, and drift on the phone and on the web were all left blank.
Tap to sound on the phone is still unmeasured since Demo 10.

**Closing questions.** The stems and the lines' thickness: right. The
instrument list: right. The change that matters most: left blank.
Anything else:

- **Adaptive rhythm**: "The Adaptive mode is really great!! Nice job!"
- **The NoteComb's colours**: "The colors/hollowness (and the shapes with
  Kite) really help a lot. I think that I am relying on those colors more
  than the position on the staff. That may be good and bad in a way." No
  change is asked.
- **The dropdown's first label**: "Currently, before anything is played,
  the dropdown at the top shows the choice of Notation, not the series.
  That may be confusing to users. Could it just start with the
  Chromatic scale?" À la carte's dropdown shows the pack's name, though its
  exercise is the chromatic sequence by default.

**Answered in session 124** (the operator, 2026-12-17): the **Play
Area**. The app measures the vertical space the score or bars need, the
space the instrument needs, and a maximum margin between them (perhaps
100 or 200 px); together they are the Play Area, one block. In
presentation mode, where the phone can hold the whole Play Area it is
centred vertically on the screen; where it cannot, the margin shrinks
until it fits. Like every layout change, it is mocked up and approved
before it is built.

## Demo 16 (2026-12-20)

V15, Demo 15's fixes, Pluck and Strum apart, and a teacher's program:
sessions 125–130 together. The **Play Area**: the score or bars, a margin
and the instrument measured as one block, the margin 100 px where the
block fits and shrunk where it does not, never under 20 px, the block
centred vertically; in presentation mode, and on the stopped screen under
its chips line, as session 125's form chose (*with*). The **About** tab is
two short lists, *For learning a chromatic notation* and *For playing
along*, and a link to the instructions at
`notationtrainer.darndestdabbler.org`, *Tap to sound* kept under them. À la
carte's dropdown reads its exercise, *Chromatic sequence · 4 beamed
eighths* by default, no longer the pack's name (125). The recorder's
sound mended, a whole note at 0.25x sounding steadily to its end; the
piano in *Strike* the Piano's own note, its sample, start and fade; and
the web's *Cannot update a component … while rendering … (`Tape`)*
warning gone (126). **Pluck** and **Strum** are modes of their own again,
three with **Strike**: in Pluck a tap chooses nothing, stopped or
playing, and a pull plucks its own note; in Strum taps while stopped
choose up to three notes and a pull strums them; until the first pull,
the instruction line says how (127). The core reads a subset of ABC, the
standard's notes, lengths, rests, ties, bar lines, keys and metres, and
refuses everything else by name with its line and column (128). A
teacher's **program** is one ABC file, each tune a series, *Bars*
practised a bar at a time or *Score* two bars at a time, with its passes;
its examples, `starter.abc`, `octaves.abc`, `durations.abc`, `keys.abc`,
`songs.abc` and `first-term.abc`, are at
<https://notationtrainer.darndestdabbler.org/programs/> (each by its own
name, e.g. `…/programs/octaves.abc`; the site's home page lists them),
and the guide to writing one is
[`docs/program-files.md`](../program-files.md) (129). A student opens a
program from a file or a link on the Series tab's **Teacher's program**
group; its title becomes a third choice under **Practise**, its series
fill the top line's dropdown, a series no octave of the instrument fits
is grey with its reason, a fault is shown in words with its line, and its
progress is kept apart from the built-in program's (130).

**Run it.** From the repository's root:

- on the operator's Samsung: **a new development build is needed first.**
  Session 130 added two native packages, `expo-document-picker` (the file
  picker) and `expo-file-system`, and an Android intent filter in
  `apps/trainer/app.json` (a link to a `.abc` file opening the trainer),
  so the last build cannot open a file and does not answer a tapped link.
  From `apps/trainer`, with the phone attached by USB: `npx expo prebuild
  --platform android --clean`, which writes the native project again
  with the intent filter; put `sdk.dir` and `cmake.dir` (CMake 4.1.2) back
  into `android/local.properties`, which the prebuild deletes, and undo
  its rewrite of `package.json`'s `android` and `ios` scripts with `git
  checkout apps/trainer/package.json`; then `npx expo run:android
  --device`. After that, as before: `npm run phone` from the root, and
  open the app at `http://localhost:8081`. The new build also shows the
  launcher icon of session 117;
- in a browser: `npm run web`. The NoteComb is played with two thumbs at
  once, so on the web it needs a touch screen; with a mouse alone its
  tests are *Did not test*. The examples are served with CORS open, so
  the web opens them by their link.

**Look at and listen for.** On the phone in portrait, unless a test says
otherwise. Every test of the form begins with how to set the app up: the
**gear**, first on the chips line, opens the **Settings** popup on its
tabs. **General** holds **Instrument** (**Touch**, **Mandolin**,
**Piano**, **Recorder**, **Ukulele**), and with Touch chosen **Touch's
face**, **Touch plays** (**Strike**, **Pluck**, **Strum**, the chosen
one's line under them), **Touch's buttons** and **Touch's rhythm**
(**Fixed rhythm**, **Adaptive rhythm**); then **Speed** (0.25x to 2x),
**Lead-in**, **Palette** and **Notation pack**. **Series** holds
**Practise** (**Training program**, a program's title once one is open,
**À la carte**), **Place**, and **Teacher's program**: *Open a file* and
*Open a link* (its field and **Open**) with no program, or the program's
title, its file and the day it was opened, with *Open another* and
*Remove*. **Progress** shows the chosen program's progress, and
**About** the two lists. The instrument chip (*Piano ▾*) opens the
instrument list too.

- **The screen**: the Play Area in presentation mode with each
  instrument, on a tall screen and a short one, and on the stopped
  screen; the About tab; à la carte's first label.
- **Sound**: the recorder in an exercise, and a whole note held at 0.25x;
  the piano in *Strike* beside the Piano; no Tape warning on the web.
- **Pluck and Strum**: in Pluck a tap while stopped chooses nothing and a
  pull plucks; in Strum taps choose a chord and a pull strums it; each
  mode's instruction line.
- **A teacher's program**: opened from a file and from a link, on the
  phone and on the web; a Bars series and a Score series played; the
  octaves' and the durations' examples read against their ABC; its
  progress kept apart from the built-in program's; an example changed in
  a text editor by the guide and opened; a bad program refused with words
  that say what to fix.

**Measure**: **tap to sound** in *Strike* and **touch to sound** in
*Pluck*, each read from the **About** tab (the gear, **About**, *Tap to
sound: … ms*, the average of the last ten notes) after ten notes played
in that mode, in Pluck the figure starting when the pull is taken; and
**drift** (with the **Metronome** on, over one minute at 1x, how far the
clicks drift from a reference metronome started with them) on the phone
and on the web. None of them has been measured since Demo 10.

**Feedback, through the Form App.** Demo 16's tests, measurements and
closing questions (the Play Area's margin; the program file and its
guide; Pluck and Strum apart; the change that matters most; anything
else) are in [`feedback/demo-16.form.json`](feedback/demo-16.form.json),
the only form of this demo. Open <https://formapp.darndestdabbler.org/>,
press **Choose a Form File**, pick the file, fill it in (saving and
reopening as needed), press **Mark Feedback as Complete**, and save the
completed copy over the form in the repository, or say where it was
saved, before session 132, which reads it and writes its summary under
this heading.

**The form came back blank (session 132, 2026-12-23).** The form in the
repository is as session 131 wrote it, its `status` still `"blank"`: no
test answered, no measurement taken and no closing question answered. So
it changes nothing in the plan. It approves nothing either: V15's fixes,
Pluck and Strum apart, and a teacher's program are untried by the operator
as far as this record goes, and tap to sound, touch to sound and drift are
still not measured since Demo 10.
