# Change log

What each release of the Chromatic Notation Trainer brings, the newest first.

## 1.1.0

1 January 2027. Your own notation opens from a file, and there is a guide to
making one, with the lessons to go with it.

### What is new

- **A notation opened from a file**: *Open a file*, on the Notation pack page,
  takes the file the Configurator saves, or a pack's `manifest.json` with its
  config. What you open, or load from a web address, is listed under *Your
  packs*, kept on the device, and can be removed. On Android a `.json` file can
  be opened with the trainer from the phone's file manager.
- **Two new pages in the guide**:
  [Make your own notation and lessons](docs/guide/make-your-own.md), from the
  shape of a notehead to a lesson in the trainer, and
  [Using the four tools with an AI](docs/guide/ai.md), with a worked example.
  The site has an
  [`llms.txt`](https://notationtrainer.darndestdabbler.org/llms.txt) for an AI
  that visits it.
- **Three commands**, run from a clone of this repository: `check-program`
  checks a teacher's program, and `check-pack` a notation pack, each saying
  what is wrong and where; `make-pack` makes a pack from the Configurator's two
  files.
- **The formats written down** for other programs, at
  <https://notationtrainer.darndestdabbler.org/schemas/>: a JSON Schema for a
  pack's manifest, and the program files' format, now called format 1.
- **For contributors**: a [contributing guide](CONTRIBUTING.md), a code of
  conduct, a security policy, forms for a fault, an idea or an offer of help,
  and tests that run on every pull request.

### What has changed

- **The ovals come first.** A new student starts on Oval-4-369 instead of
  Kite 4-369, which is now seventh of the nine. A pack already chosen stays.
- **Stems stand at the side of the head** unless you choose the middle. A
  choice already made stays.
- **Oval-4-48 has narrower heads**, the 45° ovals of Oval-4-369, and
  Oval-3-369's heads sit half a semitone lower. The nine packs are built from
  Configurator 1.7.2; to engrave their LilyPond files you need version 1.14.0
  or later of the engine.
- **A song starts at the window's left edge**, so more of the next bar is in
  view.
- **The pack in use is shown in blue** on the Notation pack page, and Back
  returns to the settings you came from.

### What was put right

- **Touch in a browser**: every hexagon sounds its own note. On an iPhone,
  whichever was pressed, the lowest note sounded. *Strike*, *Pluck* and *Strum*
  now work with a mouse too.
- **The clef is whole at the start of a song.** In a narrow window, some
  notations had it cut off on the left.

### What it does not do yet

- **No chords.** The exercises, the songs and the teachers' programs are still
  melodies, one note at a time.
- **No store builds yet.** The builds for the App Store and Google Play are
  still not submitted. An iPhone runs the trainer in its browser.
- The rest of 1.0.0's list, below, still holds: Touch is in portrait only, and
  the trainer does not hear the student.

## 1.0.0

The first release. It runs in a web browser at
<https://notationtrainer.darndestdabbler.org/>.

### What it does

- **Practice**: *Listen*, then *Your turn*, each pass counted in, with a
  metronome and seven speeds from 0.25x to 2x.
- **The training program**: nineteen series, from one pitch to syncopation,
  and four songs, *Frère Jacques*, *Mary Had a Little Lamb*, *Yankee Doodle*
  and *Ode to Joy*, each in the keys that suit the instrument.
- **À la carte**: exercises put together by sequence, rhythm and note count.
- **Four instruments**, mandolin, piano, soprano recorder and ukulele, each
  with its sound and its fingering.
- **Touch**, thirty notes played on the screen, with *Strike*, *Pluck* and
  *Strum*, and a rhythm that can wait for the student.
- **Nine notation packs**, each with its stems at the middle or the side of
  the head, a colourblind-safe palette, and packs loaded from a web address.
- **Teachers' programs**, written in ABC notation and opened from a file or a
  link, with six examples.
- **A guide** for students and teachers, at
  <https://notationtrainer.darndestdabbler.org/guide/>.
- **Privacy**: no account and no tracking; settings and progress stay on the
  device.

### What it does not do yet

- **No chords.** The exercises, the songs and the teachers' programs are
  melodies, one note at a time. *Strum* sounds up to three notes together,
  for playing freely while the music is stopped.
- **Touch in portrait only.** With the phone on its side, the trainer asks for
  it to be turned back.
- **No store builds yet.** The builds for the App Store and Google Play are
  not yet submitted. The app has been tried on an Android phone, and not yet
  on an iPhone.
- **It does not hear the student.** Nothing played is recorded or marked;
  *Got it* is the student's own word.
