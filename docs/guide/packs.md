# Notation packs

A notation pack is one chromatic notation: its staff, its noteheads, their
colors and its clef. The trainer comes with nine, and can open others.
Everything in the trainer, the exercises, the songs and Touch, is drawn in the
one you choose.

To choose, open the settings, and at the foot of the *General* tab tap
**Notation pack**.

![The Notation pack page: the current pack, the nine bundled packs, a notation opened from a file under Your packs, blue because it is in use, the Open a file button, and a field for a pack's URL](images/packs.png)

Under **Bundled packs**, tap the one you want: *Use Oval-3-369*, say. The pack
in use is blue. The arrow at the top takes you back to the settings, where you
can set the pack's [**Stem**](settings.md#general): it starts at the *Side* of
the head, and can stand at the *Middle*.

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
| **Oval-4-369** | ![Oval-4-369](images/pack-oval-4-369.png) | The one the trainer starts with. Large, round heads. |
| **Oval-3-369** | ![Oval-3-369](images/pack-oval-3-369.png) | The same with smaller heads. |
| **Oval-2-3579** | ![Oval-2-3579](images/pack-oval-2-3579.png) | The smallest heads, on a staff with more lines. |
| **Oval-3-3579** | ![Oval-3-3579](images/pack-oval-3-3579.png) | Larger heads on that staff. |
| **Oval-3-48** | ![Oval-3-48](images/pack-oval-3-48.png) | The staff with the fewest lines. |
| **Oval-4-48** | ![Oval-4-48](images/pack-oval-4-48.png) | The same with larger heads. |
| **Kite 4-369** | ![Kite 4-369](images/pack-kite-4-369.png) | On the same staff as Oval-4-369. Three colors, solid and hollow by turns; the kites point up and down. |
| **Heart-4-369** | ![Heart-4-369](images/pack-heart-4-369.png) | Hearts: solid, or with one half hollow. |
| **Para-3-3579** | ![Para-3-3579](images/pack-para-3-3579.png) | Parallelograms, on the staff with more lines. |

All but Kite 4-369 use four colors, which come round every four semitones,
and three ways of filling a head, which come round every three. Together they
give each of the twelve pitches a look of its own.

If you do not know which to choose, stay with the first until you have
practiced a few series, or use the one your teacher uses. Your progress is
the same whichever you choose.

## Opening a notation from a file

A notation of your own, or one somebody sent you, opens from a file. On the
same page, under **From a file**, tap **Open a file** and choose one of these:

- the `.json` file that **Save** gives in the
  [Configurator](#making-a-notation-of-your-own);
- a pack's `manifest.json` and the config it names, chosen together.

The trainer uses it at once, and lists it under **Your packs**, by the name the
design has in the Configurator, or else by the file's name. It is kept on your
device, so it opens again without the file and without the network. When you
have changed the design and saved it again, open the new file: under the same
name, it takes the old one's place.

**Remove**, beside a pack of yours, takes it off the list. Your file is not
touched, and if that pack was in use, Oval-4-369 takes its place.

If a file cannot be opened, the page says why, and the pack you had stays.

On an Android phone you can also start from the file: tap it in the phone's
file manager and choose the trainer to open it with. *Share* does not offer the
trainer.

## Loading a pack by its URL

A pack can also come from a website. On the same page, type or paste its
address under **Pack URL** and tap **Load**. It joins **Your packs**, and is
kept on your device in the same way. Load the address again to get a newer
version of it.

If the pack cannot be loaded, the page says why, and the one you had stays.
The buttons under the field fill in the addresses of the trainer's own packs;
*Local Kite* is for the people who build the trainer.

## Making a notation of your own

The [Chromatic Notation Configurator](https://configurator.darndestdabbler.org/)
is a free web page where you design a chromatic notation: you choose the
staff's lines, the noteheads' shapes, colors and fills, the clef and the key
signature, and see the notes drawn as you go. Its tutorial builds a notation
step by step.

To practice from your notation in the trainer:

1. In the Configurator, **Save** your design. That gives you a `.json` file,
   which is the whole notation: its staff, noteheads, colors, clef and key
   signature, and its name.
2. In the trainer, [open that file](#opening-a-notation-from-a-file).

To share it, send somebody the same file, and they open it in the same way.

Not every design opens in the trainer.
[Make your own notation and lessons](make-your-own.md#2-design-the-notation)
says which choices to keep to, and also how to draw your own noteheads and
print music in your notation.

### Putting it on the web

With many students, an address is easier to give than a file. For that, make a
pack of your notation: a folder with your notation and a file that says what
it is. A command makes the folder. This part asks for a little care with a
terminal, and for somewhere on the web to put the folder.

1. In the Configurator, **Save** your design, and then **Export for
   LilyPond**, which gives you a `.ly` file, for printing music in it.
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
   | `--description "Ovals in three colors"` | What the notation looks like. |
   | `--author "Your name"` | Who designed it. |
   | `--license CC0-1.0` | The license you share it under. The manifest keeps it in its field `licence`. |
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
