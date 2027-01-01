# Writing a program for the trainer

A program is a teacher's own set of series for the Chromatic Notation
Trainer. It is one text file in [ABC notation](https://abcnotation.com/),
the plain-text way of writing tunes that many music programs read, and each
tune in it is a series, in the file's order. The trainer reads a part of ABC,
listed below. What ABC has no field for is written as a `%%` line, which other
ABC programs pass over, so the same file still opens in any ABC editor.

A program holds music and nothing else: no account and no student's name. A
student opens it in the trainer from a file or a link, and the trainer keeps
the student's progress through it on the student's own device.

## Start from an example

The easiest way to write a program is to copy one of these and change it.
Each is a plain text file: save it, open it in any text editor, and change
the names and the notes.

| Example | What it shows |
| --- | --- |
| [starter.abc](https://notationtrainer.darndestdabbler.org/programs/starter.abc) | A template, with a comment on every line saying what to change. Start here. |
| [octaves.abc](https://notationtrainer.darndestdabbler.org/programs/octaves.abc) | Notes crossing each C, where one octave ends and the next begins, going up and coming down; octave leaps; two octaves run through. |
| [durations.abc](https://notationtrainer.darndestdabbler.org/programs/durations.abc) | Lengths that change within a bar, a dot and a double dot, the same bar under `L:1/4` and `L:1/8`, rests, and ties inside a bar and across a bar line. |
| [keys.abc](https://notationtrainer.darndestdabbler.org/programs/keys.abc) | Sharps, flats and naturals, an accidental carried through its bar, and series in G, F, B♭ and A minor. |
| [songs.abc](https://notationtrainer.darndestdabbler.org/programs/songs.abc) | The trainer's four songs, each practised two bars at a time. |
| [first-term.abc](https://notationtrainer.darndestdabbler.org/programs/first-term.abc) | A program as a teacher might write one: exercises and songs mixed, with its passes set. |

The starter, shortened:

```abc
%%program-title My first program
%%program-passes listen your-turn

X:1
T:Steps up and down
%%series bars
M:4/4
L:1/4
K:C
C D E F | G A B c | c B A G | F E D C |]

X:2
T:A short tune
M:3/4
L:1/4
K:G
G A B | d2 B | A2 G | G3 |]
```

## How a program is laid out

- **Its title** comes first, on a `%%program-title` line before the first
  tune. A program must have one.
- **Its passes**, on a `%%program-passes` line before the first tune, say
  what the student does with each group of bars, in turn: `listen`,
  `your-turn`, or both, in any order and as often as you like
  (`listen your-turn your-turn` is heard once and played twice). Left out,
  it is the trainer's own: `listen your-turn`.
- **Each series** is one tune. It starts at its `X:` line and ends at the
  next empty line, so leave no empty line inside a tune: put a `%` on a line
  you want to keep apart.
  - `X:` is its number. Each series needs its own, and the trainer keeps the
    student's progress by it, so keep a series' number once students have
    started, even if you move the series or rename it.
  - `T:` is its name, as the student sees it, before `K:`.
  - `%%series bars` practises it a bar at a time, as the trainer's own
    exercises are; `%%series score` practises it two bars at a time, as a
    song is. Left out, a series is a score.
  - `%%program-passes` inside a tune gives that series its own passes, in
    place of the program's.
  - `M:`, `L:` and `K:` come next, `K:` last, and the music follows it.
- A `%` starts a comment, to the end of its line, on any line.

The trainer plays each series in the key it is written in. Where the
instrument cannot play it as written, the trainer moves it up or down by
whole octaves, never by anything else; a series that no octave fits (one
wider than the instrument's range) is refused for that instrument by name.

## Every symbol the trainer reads

Each bar here is written under `M:4/4`, `L:1/4` and `K:C` unless the
*Written under* column says otherwise.

| Symbol | What it means | Written under | A bar that uses it |
| --- | --- | --- | --- |
| `X:` | The series' number: `X:3`. | | `C D E F \|]` |
| `T:` | The series' name: `T:Steps up`. | | `C D E F \|]` |
| `M:` | The metre: a fraction, or `C` for 4/4 and `C\|` for 2/2. | `M:3/4` | `C D E \|]` |
| `M:C` | 4/4, common time. | `M:C` | `C D E F \|]` |
| `M:C\|` | 2/2, cut time. | `M:C\|` | `C2 E2 \|]` |
| `M:6/8` | Six eighths a bar. | `M:6/8` `L:1/8` | `C D E F G A \|]` |
| `L:` | The unit note: the length of a letter written alone. Left out, it is an eighth (a sixteenth in a metre shorter than 3/4). | `L:1/8` | `C2 D2 E2 F2 \|]` |
| `K:` | The key: a major key by its tonic, `K:G`, `K:Bb`, `K:F#`. Its sharps or flats apply to every note written without an accidental. | `K:G` | `G A B F \|]` |
| `K:` *m* | A minor key: `K:Am`, `K:Em`, `K:Dm`. | `K:Am` | `A, B, C D \|]` |
| `C` to `B` | The octave from middle C up. | | `C D E F \|]` |
| `c` to `b` | The octave above. | | `c d e f \|]` |
| `'` | An octave higher, once for each: `c'` is two octaves above middle C. | | `a b c' d' \|]` |
| `,` | An octave lower, once for each: `C,` is the C below middle C. | | `A, B, C D \|]` |
| `^` | Sharp. | | `C ^C D ^D \|]` |
| `_` | Flat. | | `E _E D _D \|]` |
| `=` | Natural: undoes the key's sharp or flat, or an earlier accidental in the bar. | `K:G` | `G =F G F \|]` |
| An accidental's bar | An accidental holds for that note to the end of its bar, in every octave. | | `^F G F f \|]` |
| A number after a note | The note's length, as so many units: under `L:1/4`, `C2` is a half note and `C4` a whole note. | | `C2 E2 \|]` |
| `/` | Half the unit: `C/` (or `C/2`) is an eighth under `L:1/4`. | | `C/ D/ E/ F/ G2 \|]` |
| `//` | A quarter of the unit: `C//` (or `C/4`) is a sixteenth under `L:1/4`. | | `C// D// E// F// G/4 A/4 B/4 c/4 d2 \|]` |
| `3/2` | A dotted note: one and a half units. | | `C3/2 D/ E2 \|]` |
| `7/4` | A double-dotted note: one and three quarter units. | | `C7/4 D// E2 \|]` |
| `z` | A rest, its length written as a note's is. | | `C z2 E \|]` |
| `-` | A tie to the next note, of the same pitch: inside a bar, or across a bar line. | | `C2- C D \|]` |
| `\|` | A bar line. Every bar fills its metre exactly. | | `C D E F \| G A B c \|]` |
| `\|\|` | A double bar line. | | `C D E F \|\| G A B c \|]` |
| `\|]` | The final bar line. | | `C4 \|]` |
| A space | Only groups notes for the eye; it changes nothing the trainer plays. | `L:1/8` | `CDEF GABc \|]` |
| `%` | A comment, to the end of its line. | | `C D E F \|] % the last bar` |
| `\` | At a line's end, joins the next line to it. Music lines join anyway, so it changes nothing. | | `C D E F \| \` |
| `%%program-title` | The program's title, before the first tune. | | `C D E F \|]` |
| `%%program-passes` | The passes, before the first tune for the program, or inside a tune for that series. | | `C D E F \|]` |
| `%%series` | `bars` or `score`, inside a tune. | | `C D E F \|]` |

The other fields an ABC tune may have in its header, such as `C:` for the
composer, `N:` for a note or `Q:` for the tempo, are read and passed over.

## What the trainer refuses, and what to write instead

The trainer names the line, and for the music the column and the text, of
the first thing it cannot read, and says why. These are not read yet:

| What you wrote | Write instead |
| --- | --- |
| A chord: `[CEG]` | One note at a time. See *Chords* below. |
| A repeat: `\|:` `:\|` `::` | The music written out, as many times as it is played. |
| An ending: `[1` `[2` `\|1` | The music written out. |
| A tuplet: `(3CDE` | A rhythm of whole, half, quarter, eighth and sixteenth notes, dotted or not. |
| A slur: `(CD)` | The notes alone. |
| A grace note: `{g}` | The note alone. |
| A decoration: `!trill!`, `~`, `.` | The note alone. |
| A chord symbol or an annotation: `"C"` | Nothing: leave it out. |
| Broken rhythm: `C>D` | Each note's length: `C3/2 D/`. |
| Lyrics: `w:` | Nothing: leave them out. |
| A second voice: `V:` or `&` | One voice; the other as a series of its own. |
| A field inside the music: `[K:G]`, `M:3/4` after `K:` | A new series in the new key or metre. |
| A double sharp or flat: `^^C`, `__E` | The note it sounds: `D` for `^^C`. |
| A length no single note has: `C5` | Tied notes: `C4- C`. |
| A bar too short or too long, a pickup bar | Bars that each fill the metre; a pickup bar filled out with rests before it. |
| No `M:` (free metre) | A metre: `M:4/4`. |
| A mode: `K:D dor` | A major or minor key. |

And for the program itself:

| What you wrote | Write instead |
| --- | --- |
| No `%%program-title` | `%%program-title` and the program's name, before the first tune. |
| No tune | A tune: `X:`, `T:`, `M:`, `K:` and its music. |
| Music before an `X:`, or an empty line inside a tune | `X:` and its number at the start of each tune, and no empty line until its end. |
| An `X:` that is not a whole number | `X:` and a whole number: `X:3`. |
| The same `X:` number twice | A number of its own for each series. |
| A tune with no `T:` | `T:` and the series' name, before `K:`. |
| A tune of rests alone | At least one note. |
| `%%program-` or `%%series` followed by a word the trainer does not know | `%%program-title`, `%%program-passes`, `%%series bars` or `%%series score`. |
| A pass the trainer does not know | `listen` or `your-turn`. |
| `%%program-title` inside a tune, or `%%series` outside one | The title before the first tune; `%%series` after its tune's `X:`. |

## See and hear it first

Before opening a program in the trainer, paste a tune into an online ABC
editor, such as the one at [editor.drawthedots.com](https://editor.drawthedots.com/):
it draws the tune in ordinary notation as you type and plays it, so a
wrong note or a bar that does not add up shows at once. Paste one tune at a
time, from its `X:` line to its last bar; the `%%` lines are passed over.
Then open the whole file in the trainer, which says on which line anything
it cannot read is.

## Chords

<!-- When chords come (Later slices), this section and the reader's refusal
of chords (packages/core/src/music/abc.ts) change together. -->

A program holds no chords yet: each series is a melody, one note at a
time, and the trainer refuses a chord such as `[CEG]` with its line. On an
instrument with *Strum*, strumming is for playing freely, not for a
program's series.
