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
