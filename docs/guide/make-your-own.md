# Make your own notation and lessons

Four free tools take you from a shape you draw to a lesson somebody plays.
Each makes a file, and the next one opens it. You can do every step by hand,
or have an AI do it.

| You want to | The tool | By hand | With an AI: have it read |
| --- | --- | --- | --- |
| **Draw** high-quality noteheads and clefs | [Music Glyph Toolkit](#1-draw-a-notehead) | Yes, in Inkscape, with the toolkit's extension | [The toolkit's guide for an AI](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/using-with-ai.md) |
| **Design** a notation\*: its noteheads, staff, ledger lines, key signatures and clef | [Chromatic Notation Configurator](#2-design-the-notation) | Yes, in [a web browser](https://configurator.darndestdabbler.org/) | [The Configurator's guide for an AI](https://configurator.darndestdabbler.org/guide/ai-assisted-workflow.md) |
| **Engrave** sheet music in that notation\*\* | [ChromaticNotationBase](#3-engrave-a-score) | Yes, by adding one line to a LilyPond score | [The engine's guide for an AI](https://github.com/darndestdabbler/lilypond-chromatic-notation-base/blob/main/docs/using-with-ai.md) |
| **Learn** the notation, or **teach** it with a program of your own | [Chromatic Notation Trainer](#4-make-a-lesson) | Yes, in [a web browser](https://notationtrainer.darndestdabbler.org/), on a phone, a tablet or a computer | [Using the four tools with an AI](ai.md) |

\* The tools are for the kinds of notation shown in the
[Music Notation Project's gallery](https://musicnotation.org/systems/), on a
horizontal staff whose lines repeat in every octave. They do not make
notations read from top to bottom, as Klavar is, or ones where a note's width
shows its length, as in Dodeka. [Background](background.md) sets these kinds
side by side. The trainer opens fewer notations than the
Configurator can design: [step 2](#2-design-the-notation) says which.

\*\* If you only want a score you have turned into an alternative notation, an
online service is easier. [ScaleShift](https://scaleshift.app/notations) is
free and converts a PDF or a MusicXML file into Clairnote, TwinNote, MUTO or
Chromatic Lyre. It does not convert into a notation you have designed.

You need not start at the first, or use them all:

- **To teach from a notation the trainer already has**, go to
  [step 4](#4-make-a-lesson) and write a program.
- **To design a notation from ready-made noteheads**, start at
  [step 2](#2-design-the-notation), then go to step 4.
- **Only to print music**, stop at [step 3](#3-engrave-a-score).
- **Only for lessons**, leave step 3 out: the trainer does not need it.

## What you need

Two of the steps need nothing but a web browser: designing a notation in the
Configurator, and practising in the trainer with a notation and a program
opened from files.

| Step | By hand | With an AI that runs commands |
| --- | --- | --- |
| 1. Draw | [Inkscape](https://inkscape.org/) 1.x and the toolkit's three files | Python 3 and the toolkit's repository |
| 2. Design | A web browser on a computer | Node.js 18 or later and the Configurator's repository |
| 3. Engrave | [LilyPond](https://lilypond.org/download.html) 2.24 or 2.26 and the engine's repository | The same, and Python 3.8 or later |
| 4. Learn and teach | A web browser, and any text editor to write a program | Node.js 24 and the trainer's repository |

An AI in a chat window runs no commands and needs nothing installed. It can
still write the notation and the program, and the Configurator and the trainer
check them when you open them:
[Using the four tools with an AI](ai.md#an-ai-with-no-terminal) says how.

## 1. Draw a notehead

The [Music Glyph Toolkit](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit)
adds two commands to Inkscape, a free drawing program. They centre your
drawing, scale it to a height in semitones and mark where the stems go.

- **What goes in:** a drawing, its outline named `notehead`, and a smaller
  shape inside it named `hollow`, for the notes drawn hollow.
- **What comes out:** an `.svg` file.
- **Where it goes next:** into the Configurator, at step 5, *Noteheads*. A
  clef goes in at step 10.

| By hand | With an AI |
| --- | --- |
| Draw in Inkscape, then choose **Extensions → Music Typography → Notehead Formatter…** and click **Apply**. | The AI writes the drawing as text, and the toolkit's command formats and checks it. |
| Start with [the toolkit's tutorial](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/tutorial.md): your first notehead, in about fifteen minutes. | Give it [the toolkit's guide for an AI](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/using-with-ai.md) and [the file's format](https://github.com/darndestdabbler/inkscape-music-glyph-toolkit/blob/main/docs/glyph-svg-format.md). |

Draw the `hollow` shape and keep the stems even if your notation will not use
them: the trainer opens only noteheads that have both.

## 2. Design the notation

The [Chromatic Notation Configurator](https://configurator.darndestdabbler.org/)
is a web page where you choose everything that makes a notation: the staff's
lines, the noteheads with their colours and fills, the key signature and the
clef. It draws the notes as you go, in twelve steps.

- **What goes in:** your `.svg` files, or the noteheads it already has.
- **What comes out:** **Save** gives a `.json` file, which is the whole
  notation. **Export for LilyPond** gives an `.ly` file.
- **Where they go next:** the `.json` opens in the trainer, and the `.ly` goes
  with the score you engrave.

| By hand | With an AI |
| --- | --- |
| Open [the page](https://configurator.darndestdabbler.org/) and work through its steps. To use your drawing, choose **Import from SVG…** at step 5. | The AI writes the `.json` file, and the Configurator's command checks it, draws it and exports it. |
| Start with [its tutorial](https://configurator.darndestdabbler.org/tutorial/): one notation, from a drawn notehead to an engraved score. | Give it [the Configurator's guide for an AI](https://configurator.darndestdabbler.org/guide/ai-assisted-workflow.md) and [the schemas](https://configurator.darndestdabbler.org/schemas/), which list every setting. |

**If the notation is for the trainer**, four choices matter, because the
trainer draws less than the engraver does:

- At step 5, choose **Your own notehead**. A new design starts with
  *Conventional noteheads*, and the trainer does not open those.
- Use noteheads that have a hollow shape and stems.
- Use the *dozenal* clef, or none. The trainer draws no other.
- Give each note a height of its own. The trainer does not open a notation in
  which two notes share a place on the staff.

If it cannot open a file, it says which part of the notation is the reason.

## 3. Engrave a score

[ChromaticNotationBase](https://github.com/darndestdabbler/lilypond-chromatic-notation-base)
is an addition to LilyPond, a free program that engraves music from a text
file. With it, any LilyPond score comes out in your notation, to print or to
share.

- **What goes in:** the `.ly` file the Configurator exported, and a score. The
  score can also come from MuseScore, Sibelius or another program, as
  MusicXML.
- **What comes out:** a PDF, or a picture.
- **Where it goes next:** to a printer, or to your students.

| By hand | With an AI |
| --- | --- |
| Add one line to the score, naming your `.ly` file, and run LilyPond. | The AI writes the score, engraves it, reads what LilyPond says and looks at the picture. |
| Start with [the Quick Start](https://github.com/darndestdabbler/lilypond-chromatic-notation-base#quick-start), which also makes a sample sheet of any notation. | Give it [the engine's guide for an AI](https://github.com/darndestdabbler/lilypond-chromatic-notation-base/blob/main/docs/using-with-ai.md). |

## 4. Make a lesson

[The trainer](https://notationtrainer.darndestdabbler.org/) plays a bar, and
then you play it. It opens your notation, and it opens a **program**: your own
exercises and songs, in the order you teach them. Either works without the
other.

- **What goes in:** the `.json` file the Configurator saved, and a program, an
  `.abc` file.
- **What comes out:** a lesson, in the browser of a phone, a tablet or a
  computer.
- **Where it goes next:** send a student the same two files, and they open them
  in the same way. A program can also be opened from a link.

| By hand | With an AI |
| --- | --- |
| For the notation: in the settings, **General → Notation pack → Open a file**. [Notation packs](packs.md#opening-a-notation-from-a-file) has the steps. | The AI needs to do nothing more: you open the file it made. |
| For the program: copy [the starter](https://notationtrainer.darndestdabbler.org/programs/starter.abc) and change it in a text editor, as [Writing a program](../program-files.md) shows. Then, in the settings, **Series → Teacher's program → Open a file**. | The AI writes the program, and the trainer's command checks it. Give it [Writing a program](https://notationtrainer.darndestdabbler.org/guide/program-files.html) and [the trainer's part of the guide for an AI](ai.md#writing-a-program). |

To put a notation on the web, for anyone to load by its address, make it into
[a pack](packs.md#making-a-notation-of-your-own).

## See it done once

[Using the four tools with an AI](ai.md#one-example-from-end-to-end) takes one
notation through all four, from a lens-shaped notehead to a tune in the
trainer, with every file to open and compare.
