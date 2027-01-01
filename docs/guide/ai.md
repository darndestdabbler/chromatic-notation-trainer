# Using the four tools with an AI

An AI can draw a notehead, design a chromatic notation, engrave music in it
and write lessons for it, because each of these is a text file, and each tool
has a command that checks the file. This page is for you and for the AI you
hand it to: give it the whole page.

[Make your own notation and lessons](make-your-own.md) says what the four
tools are, and how to do the same by hand.

- [What to give the AI](#what-to-give-the-ai)
- [One example, from end to end](#one-example-from-end-to-end)
- [Writing a program](#writing-a-program)
- [Three prompts that work](#three-prompts-that-work)
- [An AI with no terminal](#an-ai-with-no-terminal)

## What to give the AI

Give it this page's address, and the ones under the work you want done. An AI
that cannot open a web page needs the files themselves: save them from your
browser and attach them.

- **A notehead or a clef**
  - The toolkit's guide for an AI:
    <https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/using-with-ai.md>
  - The format of its files:
    <https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/glyph-svg-format.md>
- **A notation**
  - The Configurator's guide for an AI:
    <https://configurator.darndestdabbler.org/guide/ai-assisted-workflow.md>
  - The schema, every setting there is:
    <https://configurator.darndestdabbler.org/schemas/1.0/config.schema.json>
  - Notations to start from:
    <https://configurator.darndestdabbler.org/assets/examples/README.md>
- **An engraved score**
  - The engine's guide for an AI:
    <https://github.com/darndestdabbler/lilypond-chromatic-notation-base/blob/main/docs/using-with-ai.md>
- **A program of lessons**
  - This page: <https://notationtrainer.darndestdabbler.org/guide/ai.html>
  - The format, all of it:
    <https://notationtrainer.darndestdabbler.org/guide/program-files.html>
  - The same format as data:
    <https://notationtrainer.darndestdabbler.org/schemas/program-format-1.json>
  - The template to start from:
    <https://notationtrainer.darndestdabbler.org/programs/starter.abc>
- **A notation pack**, to put a notation on the web
  - The steps:
    <https://notationtrainer.darndestdabbler.org/guide/packs.html#putting-it-on-the-web>
  - The manifest's schema:
    <https://notationtrainer.darndestdabbler.org/schemas/pack-manifest-1.schema.json>

## One example, from end to end

An AI ran the commands in the six steps below on 1 January 2027. They make a
notation called *Lens-3-369* and a program to practise in it. The files are
here to open and compare.

To run the commands, put the four repositories side by side in one folder, and
work from the trainer's:

```sh
git clone https://github.com/darndestdabbler/inkscape-music-glyph-toolkit
git clone https://github.com/darndestdabbler/chromatic-notation-configurator
git clone https://github.com/darndestdabbler/lilypond-chromatic-notation-base
git clone https://github.com/darndestdabbler/chromatic-notation-trainer
python -m pip install -r inkscape-music-glyph-toolkit/requirements-dev.txt
npm install --prefix chromatic-notation-configurator
cd chromatic-notation-trainer
npm install
```

They need Git, Python 3.8 or later, Node.js 24 and LilyPond 2.24 or 2.26. The
Configurator draws a PNG through a browser of its own, installed once, in its
folder, with `npx playwright-core install chromium`.

### 1. The notehead

The AI wrote [lens-notehead.svg](https://notationtrainer.darndestdabbler.org/examples/ai/lens-notehead.svg),
two curves that meet in a point at each side, with a smaller lens inside for
the hollow notes. The toolkit's command scaled it to 3 semitones and added the
stems, and its check found no fault, so it printed nothing:

```sh
python ../inkscape-music-glyph-toolkit/music_glyph_toolkit.py --active_tab=tab_notehead --nh_semitones=3.0 --stem_places=both --output=site/examples/ai/lens-notehead-formatted.svg site/examples/ai/lens-notehead.svg
python ../inkscape-music-glyph-toolkit/music_glyph_toolkit.py --check site/examples/ai/lens-notehead-formatted.svg
```

The result is [lens-notehead-formatted.svg](https://notationtrainer.darndestdabbler.org/examples/ai/lens-notehead-formatted.svg).

### 2. The notation

The AI wrote [lens-3-369.json](https://notationtrainer.darndestdabbler.org/examples/ai/lens-3-369.json):
three staff lines an octave, three colours that come round every three
semitones, and lenses solid and hollow by turns. It copied the two outlines
from the formatted file into the notation's `shapes`, and the stems' places
from its stem rectangles. Then it checked the file and drew it:

```sh
node ../chromatic-notation-configurator/cnb/cli/cnb.mjs validate site/examples/ai/lens-3-369.json
node ../chromatic-notation-configurator/cnb/cli/cnb.mjs render site/examples/ai/lens-3-369.json site/examples/ai/lens-3-369.png --png
```

The first try was refused. The AI had made up names for a ledger line's
settings, and the check named each one:

```text
error: ledgers.templates[0].semiWithinOctave is missing
error: ledgers.templates[0].triggers is not a setting this version knows, and is not read: the nearest known name is "triggerPCs"
```

With the schema's own names it was valid, and the picture showed what was
meant:

![The Configurator's drawing of Lens-3-369: each of the twelve notes twice, an octave apart, as lenses in black, blue and orange-red, solid and hollow by turns](https://notationtrainer.darndestdabbler.org/examples/ai/lens-3-369.png)

### 3. The engraving

The Configurator's command exported the notation for LilyPond, and the
engine's engraved a sample sheet of it:

```sh
node ../chromatic-notation-configurator/cnb/cli/cnb.mjs export site/examples/ai/lens-3-369.json site/examples/ai/lens-3-369.ly
python ../lilypond-chromatic-notation-base/tools/sample_sheet.py site/examples/ai/lens-3-369.ly --out site/examples/ai
```

The export is [lens-3-369.ly](https://notationtrainer.darndestdabbler.org/examples/ai/lens-3-369.ly),
and this is the sheet:

![The sample sheet of Lens-3-369, engraved: the chromatic scale up and down, each length of note with its rest, the intervals, the twelve major key signatures and eight bars of the Ode to Joy](https://notationtrainer.darndestdabbler.org/examples/ai/lens-3-369-sample-sheet.png)

### 4. The pack

A pack is for putting a notation on the web. To open it from a file, the
`.json` alone is enough, but making the pack is also how an AI checks that the
trainer can open it:

```sh
npm run make-pack -- site/examples/ai/lens-3-369.json site/examples/ai/lens-3-369.ly --out site/examples/ai/lens-3-369-pack --description "Lenses in three colours, solid and hollow by turns" --licence CC0-1.0
npm run check-pack -- site/examples/ai/lens-3-369-pack
```

This too was refused once:

```text
lens-3-369-config.json: ledgers.proximityRule: is missing
```

**A file can be valid for the Configurator and still be refused by the
trainer**, because the Configurator fills in every setting left out, and the
trainer fills in few. There are two ways to put that right:

- Open the file in the Configurator and **Save** it. The saved file has every
  setting.
- Or write these settings even where they are the default, as the AI did here:
  `staff.midpoint`; `ledgers.templates` and `ledgers.proximityRule`; each
  rule's `name` and `priority`; `durations.representationMode`; and
  `durations.definitions`, each with its `defaultShape`, `defaultHollow` and
  `hasStem`.

The trainer also draws less than the Configurator can design.
[Step 2 of Make your own](make-your-own.md#2-design-the-notation) lists what
to keep to.

### 5. The program

The AI wrote [hot-cross-buns.abc](https://notationtrainer.darndestdabbler.org/examples/ai/hot-cross-buns.abc),
two exercises that teach what a tune needs and then the tune, and checked it:

```sh
npm run check-program -- site/examples/ai/hot-cross-buns.abc
```

With no fault to report, the command prints what each series holds, to compare
with what was meant. The third is the tune:

```text
X:3 Hot Cross Buns
  two bars at a time; passes: listen, listen, your-turn
  17 notes, 4 bars of 4/4, C major, C4 to E4
  E4 D4 C4 | E4 D4 C4 | C4 C4 C4 C4 D4 D4 D4 D4 | E4 D4 C4
```

### 6. In the trainer

Last, `lens-3-369.json` and `hot-cross-buns.abc` were opened in
[the trainer](https://notationtrainer.darndestdabbler.org/), each with **Open
a file**. Save the two and you can do the same:

![The trainer's practice screen with the first two bars of Hot Cross Buns in Lens-3-369, above a piano keyboard with the first note's key in blue](https://notationtrainer.darndestdabbler.org/examples/ai/lens-3-369-trainer.png)

What the commands cannot say is whether a notation is easy to read, or a
lesson good to learn from. A person looks, plays, and decides.

## Writing a program

A program is one text file in ABC notation, which an AI writes easily. The
trainer reads only a part of ABC, so an AI that writes ABC from memory will
use things it refuses.
[Writing a program](https://notationtrainer.darndestdabbler.org/guide/program-files.html)
is the whole of what it reads.

### What it holds, and what it refuses

A program has a title and one or more series, each in its own key and metre.
A series is **a melody, one note at a time**, with rests and ties. The trainer
refuses, among others:

- **chords**, and chord symbols such as `"G7"`;
- **tuplets**, such as a triplet;
- **repeats and endings**: write the music out;
- **pickup bars**: every bar fills its metre, so put rests before the first
  note;
- slurs, grace notes, ornaments and words.

The command names the line of each fault and what to write instead:

```sh
npm run check-program -- my-program.abc
```

It reports the first fault in each series, so check again after every
correction, until it prints what the program holds. Then compare that with the
tune: a wrong note is no fault to the command.

### Writing for a learner

The command cannot judge this part, so tell the AI who the program is for.

- **One new thing in each series**: a note, a length, a leap. The next series
  uses it again.
- **Few notes at first.** Three neighbouring notes make a first series. Add
  the next note beside them.
- **Steps before leaps, and long notes before short ones.**
- **Short series.** Four bars are enough for an exercise, and eight to sixteen
  for a song.
- **End with a song** that uses only what the series before it taught.
- **`%%series bars` for an exercise**, practised a bar at a time, and
  **`%%series score` for a song**, two bars at a time. Each bar or pair of
  bars is heard and played by itself, so it should make sense alone.
- **Hear it again where it is hard**: `%%program-passes listen listen
  your-turn` in a song, or `listen your-turn your-turn` for more practice.
- **Keep to the instrument.** The trainer moves a series by whole octaves to
  fit the instrument, but one that fits at no octave is passed over. A
  series that stays within an octave fits every instrument.

### Learn from the examples

These are the trainer's own example programs, in a good order for reading:

| Program | What to take from it |
| --- | --- |
| [starter.abc](https://notationtrainer.darndestdabbler.org/programs/starter.abc) | The template: every line has a comment. Start from a copy of it. |
| [first-term.abc](https://notationtrainer.darndestdabbler.org/programs/first-term.abc) | How a teacher orders it: two or three exercises, then a song that uses them. |
| [durations.abc](https://notationtrainer.darndestdabbler.org/programs/durations.abc) | How to write dots, rests and ties. |
| [keys.abc](https://notationtrainer.darndestdabbler.org/programs/keys.abc) | Sharps, flats and naturals, and other keys. |
| [octaves.abc](https://notationtrainer.darndestdabbler.org/programs/octaves.abc) | Crossing from one octave to the next, and leaps. |
| [songs.abc](https://notationtrainer.darndestdabbler.org/programs/songs.abc) | Whole songs, two bars at a time. |

## Three prompts that work

An AI answered each of these as it stands, and `check-program` passed each
answer. Change the tune, the instrument and the learner, and leave the rest.

### First notes on an instrument

```text
Write a program for the Chromatic Notation Trainer, for somebody in
their first week on the soprano recorder. Use only the notes B, A
and G above middle C, and only whole, half and quarter notes. Write
four series of four bars each: B and A; then G as well; then the
same notes with a quarter rest to breathe; then a short tune of your
own from the three notes. Each bar is heard once and played twice.

Read https://notationtrainer.darndestdabbler.org/guide/ai.html and
follow
https://notationtrainer.darndestdabbler.org/guide/program-files.html,
which is all that the trainer reads. Start from
https://notationtrainer.darndestdabbler.org/programs/starter.abc

Answer with one .abc file. If you can run commands, check it with
check-program and correct it until it passes, then compare what the
command prints with what I asked for. If you cannot, say that it is
not checked.
```

The answer: [prompt-1-recorder.abc](https://notationtrainer.darndestdabbler.org/examples/ai/prompt-1-recorder.abc)

### A song, and the exercises that lead to it

```text
Write a program for the Chromatic Notation Trainer that teaches the
French folk song "Au clair de la lune", in G major and 4/4, all
sixteen bars. First look at what the song needs: its steps, its
leaps and its range. Write an exercise of four bars for each of
those, easiest first, practised a bar at a time. Then write the
song, practised two bars at a time and heard twice before it is
played.

Read https://notationtrainer.darndestdabbler.org/guide/ai.html and
follow
https://notationtrainer.darndestdabbler.org/guide/program-files.html,
which is all that the trainer reads. Start from
https://notationtrainer.darndestdabbler.org/programs/starter.abc

Answer with one .abc file. If you can run commands, check it with
check-program and correct it until it passes, then compare the notes
the command prints with the song, bar by bar. If you cannot, say
that it is not checked.
```

The answer: [prompt-2-au-clair-de-la-lune.abc](https://notationtrainer.darndestdabbler.org/examples/ai/prompt-2-au-clair-de-la-lune.abc)

### A tune you already have

Most ABC tunes on the web have something the trainer refuses. This one has a
pickup bar, chord symbols and slurs.

```text
Make this ABC tune into a program for the Chromatic Notation
Trainer, as one song practised two bars at a time. Keep every note
and its length. Change only what the trainer refuses, and tell me
each thing you changed.

X:1
T:When the Saints Go Marching In
M:4/4
L:1/4
K:C
C E F | "C"G4 | z C E F | G4 |
z C E F | "C"G2 E2 | C2 E2 | "G7"D4 |
z (E E D) | "C"C3 C | E2 G2 | "F"(G F3) |
z2 E F | "C"G2 E2 | "G7"C2 D2 | "C"C4 |]

Read https://notationtrainer.darndestdabbler.org/guide/ai.html and
follow
https://notationtrainer.darndestdabbler.org/guide/program-files.html,
which is all that the trainer reads.

Answer with one .abc file. If you can run commands, check it with
check-program and correct it until it passes. If you cannot, say
that it is not checked.
```

The answer: [prompt-3-when-the-saints.abc](https://notationtrainer.darndestdabbler.org/examples/ai/prompt-3-when-the-saints.abc).
The pickup bar is filled out with a rest before it, and the chord symbols and
the slurs are left out.

## An AI with no terminal

An AI in a chat window cannot run the commands, but it can write both files,
and the web pages check them when you open them. Nothing needs installing.

1. **The notation.** Ask for it with
   [the Configurator's prompt for a whole notation](https://configurator.darndestdabbler.org/guide/ai-assisted-workflow.md),
   and save the answer as a `.json` file. In
   [the Configurator](https://configurator.darndestdabbler.org/), choose
   **Open…**. The page lists what is wrong or doubtful. Give that to the AI,
   and open its correction.
2. **Save it from the Configurator.** The trainer needs the saved file, which
   has every setting, and not the AI's own.
3. **The program.** Ask for it with one of the prompts above, and save the
   answer as an `.abc` file.
4. **Open both in the trainer**: the notation under **General → Notation pack
   → Open a file**, and the program under **Series → Teacher's program → Open
   a file**. If the trainer refuses one, it says which setting or which line is
   the reason. Give the AI those words, and open its correction.

It can also write a notehead's drawing or a score as text, but checking those
takes [the toolkit or Inkscape](make-your-own.md#1-draw-a-notehead), and
[LilyPond](make-your-own.md#3-engrave-a-score).

An AI that has checked nothing should say so, and not say that the file is
right.
