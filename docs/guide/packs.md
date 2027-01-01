# Notation packs

A notation pack is one chromatic notation: its staff, its noteheads, their
colours and its clef. The trainer comes with nine, and can load others.
Everything in the trainer, the exercises, the songs and Touch, is drawn in the
one you choose.

To choose, open the settings, and at the foot of the *General* tab tap
**Notation pack**.

![The Notation pack page: the current pack, the nine bundled packs, and a field for a pack's URL with the Load button](images/packs.png)

Under **Bundled packs**, tap the one you want: *Use Oval-4-369*, say. The
arrow at the top takes you back.

## The nine packs

Each picture shows the clef, which stacks the notes from C to C, and then C,
C♯, D and D♯.

A pack's name says what it looks like. **Kite**, **Oval**, **Heart** and
**Para** (parallelogram) are the shapes of the heads. The first number is
roughly how tall a head is, in semitones. The last digits are where the staff's
lines are: *369* has lines 3, 6 and 9 semitones above each C, *3579* has them
at 3, 5, 7 and 9, and *48* at 4 and 8, the staff of the notation called Clairnote.

| Pack | How it looks | What to know |
| --- | --- | --- |
| **Kite 4-369** | ![Kite 4-369](images/pack-kite-4-369.png) | The one the trainer starts with. Three colours, solid and hollow by turns; the kites point up and down. |
| **Oval-4-369** | ![Oval-4-369](images/pack-oval-4-369.png) | Large, round heads on the same staff. |
| **Oval-3-369** | ![Oval-3-369](images/pack-oval-3-369.png) | The same with smaller heads. |
| **Oval-2-3579** | ![Oval-2-3579](images/pack-oval-2-3579.png) | The smallest heads, on a staff with more lines. |
| **Oval-3-3579** | ![Oval-3-3579](images/pack-oval-3-3579.png) | Larger heads on that staff. |
| **Oval-3-48** | ![Oval-3-48](images/pack-oval-3-48.png) | The staff with the fewest lines. |
| **Oval-4-48** | ![Oval-4-48](images/pack-oval-4-48.png) | The same with larger heads. |
| **Heart-4-369** | ![Heart-4-369](images/pack-heart-4-369.png) | Hearts: solid, or with one half hollow. |
| **Para-3-3579** | ![Para-3-3579](images/pack-para-3-3579.png) | Parallelograms, on the staff with more lines. |

All but Kite 4-369 use four colours, which come round every four semitones,
and three ways of filling a head, which come round every three. Together they
give each of the twelve pitches a look of its own.

If you do not know which to choose, stay with the first until you have
practised a few series, or use the one your teacher uses. Your progress is
the same whichever you choose.

## Loading a pack by its URL

A pack can also come from a website. On the same page, type or paste its
address under **Pack URL** and tap **Load**. The trainer keeps the pack on
your device, so it opens again without the network.

If the pack cannot be loaded, the page says why, and the one you had stays.
The buttons under the field fill in the addresses of the trainer's own packs;
*Local Kite* is for the people who build the trainer.

## Making a notation of your own

The [Chromatic Notation Configurator](https://configurator.darndestdabbler.org/)
is a free web page where you design a chromatic notation: you choose the
staff's lines, the noteheads' shapes, colours and fills, the clef and the key
signature, and see the notes drawn as you go. Its tutorial builds a notation
step by step.

To practise from your notation in the trainer, make a pack of it: a folder
with your notation and a file that says what it is. A command makes the
folder. This part asks for a little care with a terminal, and for somewhere on
the web to put the folder.

1. In the Configurator, **Save** your design. That gives you a `.json` file,
   the notation itself. Then **Export for LilyPond**, which gives you a `.ly`
   file, for printing music in it.
2. Get the trainer's commands, once: install [Node.js](https://nodejs.org/)
   and [Git](https://git-scm.com/), and then, in a terminal:

   ```sh
   git clone https://github.com/darndestdabbler/chromatic-notation-trainer
   cd chromatic-notation-trainer
   npm install
   ```

3. Make the pack from your two files:

   ```sh
   npm run make-pack -- my-notation.json my-notation.ly --out my-notation
   ```

   The folder `my-notation` now holds the two files and a third,
   `manifest.json`, that describes them. The command checks the pack as the
   trainer will, and prints its name, its staff lines and its heads, or what is
   wrong. You can add any of these to the line:

   | Option | What it says |
   | --- | --- |
   | `--name "My notation"` | The name the trainer shows. Left out, it is the one your design has in the Configurator. |
   | `--id my-notation` | A short name without spaces, which the files are named after. Left out, it is made from the name. |
   | `--description "Ovals in three colours"` | What the notation looks like. |
   | `--author "Your name"` | Who designed it. |
   | `--licence CC0-1.0` | The licence you share it under. |
   | `--homepage https://example.org/my-notation/` | Where it is on the web. |

4. Put the folder on the web, where other pages may read its files.
   [GitHub Pages](https://pages.github.com/) is free and allows it.
5. In the trainer, load the folder's address, `https://example.org/my-notation/`
   in this example. Send the same address to anyone you want to share your
   notation with.

To check a pack at any time, in its folder or on the web, give its place to
`check-pack`. It names the file, and the part of the
manifest or the config that is wrong:

```sh
npm run check-pack -- https://example.org/my-notation/
```

What a manifest may hold is written down for programs, and for an AI helping
you, in [its schema](https://notationtrainer.darndestdabbler.org/schemas/).
