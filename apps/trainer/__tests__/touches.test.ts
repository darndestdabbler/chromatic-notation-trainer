import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import { bankSample } from '../src/audio/soundBank';
import { pitchOctAt, pitchOctLayout } from '@cnt/core';
import { pitchOctTouches, type PitchOctTarget } from '../src/player/touches';

/** A port that records each held note, whether it was stopped, and that nothing is played with a delay. */
function fakePort() {
  const held: { sample: SampleAsset; rate: number; stopped: boolean }[] = [];
  const port: AudioPort = {
    play: jest.fn(() => () => {}),
    hold: (sample, rate) => {
      const note = { sample, rate, stopped: false };
      held.push(note);
      return () => {
        note.stopped = true;
      };
    },
    preload: () => {},
    prime: () => {},
    now: () => 0,
    latency: () => 0,
  };
  return { port, held };
}

/** A note as the port would hold it: the instrument's sample of the pitch, not stopped. */
const note = (instrument: string, midi: number, stopped = false) => ({ ...bankSample(instrument, midi), stopped });

// The hexagons' halves (session 98), as pitchOctAt gives them at each hexagon's centre: G# A A# and D D# E on the
// left, B C C# and F F# G on the right; the strings mirrored, the highest, C6, in the middle on neither.
const LAYOUT = pitchOctLayout(360);
const at = (pc: number) => pitchOctAt(LAYOUT, LAYOUT.buttons.find((b) => b.pitchClass === pc)!) as PitchOctTarget;
const C = at(0);
const B = at(11);
const A = at(9);
const D = at(2);
const E = at(4);
const F = at(5);
const G = at(7);

test('the targets are the hexagons\' halves: A, D and E the left thumb\'s, B, C, F and G the right\'s', () => {
  expect([A, D, E].map((t) => t.side)).toEqual(['left', 'left', 'left']);
  expect([B, C, F, G].map((t) => t.side)).toEqual(['right', 'right', 'right', 'right']);
});

const C3Left = { string: 48, side: 'left' } as const;
const C3Right = { string: 48, side: 'right' } as const;
const C5Left = { string: 72, side: 'left' } as const;
const C5Right = { string: 72, side: 'right' } as const;
const C6 = { string: 84 };

test('a button alone strikes its note at once in C4, from the piano bank, through hold and with no delayed play', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, E);
  expect(held).toEqual([note('piano', 64)]);
  expect(port.play).not.toHaveBeenCalled();
});

test('a string then a button sounds in the string\'s octave, and the octave stays set after the string lifts', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, C3Left);
  expect(held).toEqual([]);
  touches.up(1);
  touches.down(2, G);
  touches.up(2);
  touches.down(3, C);
  expect(held).toEqual([note('piano', 55, true), note('piano', 48)]);
  expect(touches.pressed().octave).toBe(48);
});

test('a string touched while a button is held changes no sounding note, and sets the octave for the next', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, E);
  touches.down(2, C3Right);
  expect(held).toEqual([note('piano', 64)]);
  touches.up(1);
  touches.down(3, A);
  expect(held).toEqual([note('piano', 64, true), note('piano', 57)]);
});

test('lifting the button ends its note', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, E);
  touches.up(1);
  expect(held).toEqual([note('piano', 64, true)]);
});

test('a button touched while another on its side is held is ignored, its lift too', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, C);
  touches.down(2, G);
  expect(held).toEqual([note('piano', 60)]);
  touches.up(2);
  expect(held).toEqual([note('piano', 60)]);
  expect(touches.pressed().pitchClasses).toEqual([0]);
});

test("while a string on one side is held that side's buttons are ignored, and the other side's sound", () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, C5Right);
  touches.down(2, C);
  expect(held).toEqual([]);
  touches.down(3, E);
  expect(held).toEqual([note('piano', 76)]);
});

test('a string touched while another on its side is held is ignored; one on the other side takes over', () => {
  const { port } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, C3Left);
  touches.down(2, C5Left);
  expect(touches.pressed()).toMatchObject({ strings: [48], octave: 48 });
  touches.down(3, C5Right);
  expect(touches.pressed()).toMatchObject({ strings: [72], octave: 72 });
  // A button on the side of the string that gave way is free again.
  touches.down(4, E);
  expect(touches.pressed().pitchClasses).toEqual([4]);
});

test('a string touched while a button on its side is held is ignored', () => {
  const { port } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, E);
  touches.down(2, C3Left);
  expect(touches.pressed()).toMatchObject({ strings: [], octave: 60 });
});

test('the middle string belongs to neither side and locks nothing', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  // Touched while the left thumb holds E, and held while the right thumb strikes C (which ends E, as ever).
  touches.down(1, E);
  touches.down(2, C6);
  expect(touches.pressed()).toMatchObject({ strings: [84], octave: 84 });
  expect(held).toEqual([note('piano', 64)]);
  touches.down(3, C);
  expect(held).toEqual([note('piano', 64, true), note('piano', 84)]);
  expect(touches.pressed()).toMatchObject({ pitchClasses: [0], strings: [84] });
});

test('a run passing from one thumb to the other drops no note: E held by the left, F touched by the right before E lifts, F sounds and E ends', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  // On the hexagons B and C are both right of the seam, so the thumbs meet at E and F, at A# and B, and at G and G#.
  touches.down(1, E);
  touches.down(2, F);
  expect(held).toEqual([note('piano', 64, true), note('piano', 65)]);
  expect(touches.pressed().pitchClasses).toEqual([5]);
  // E's lift, after, ends nothing more.
  touches.up(1);
  expect(held).toEqual([note('piano', 64, true), note('piano', 65)]);
});

test('B held and C touched, both right of the seam, is one thumb: C is ignored', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port);
  touches.down(1, B);
  touches.down(2, C);
  expect(held).toEqual([note('piano', 71)]);
});

test('pressed lists the held pitch classes and strings and the octave set, C4 at first, and nothing once lifted', () => {
  const { port } = fakePort();
  const touches = pitchOctTouches(port);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 60 });
  touches.down(1, C5Right);
  touches.down(2, E);
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [72], octave: 72 });
  touches.up(1);
  touches.up(2);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 72 });
});

// Guitar: a held button frets, a string plucks.

test('in guitar a button alone frets and sounds nothing', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, E);
  expect(held).toEqual([]);
  expect(port.play).not.toHaveBeenCalled();
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [], octave: 60 });
});

test("in guitar a string plucks the fretted note in its octave from the guitar's bank, at once and through hold", () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, E);
  touches.down(2, C3Right);
  expect(held).toEqual([note('guitar', 52)]);
  expect(port.play).not.toHaveBeenCalled();
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [48], octave: 48 });
});

test('in guitar a string with nothing fretted plucks nothing', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, C5Left);
  expect(held).toEqual([]);
});

test('in guitar the plucked note rings on after the string lifts, until its button lifts', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, G);
  touches.down(2, C5Left);
  touches.up(2);
  expect(held).toEqual([note('guitar', 79)]);
  touches.up(1);
  expect(held).toEqual([note('guitar', 79, true)]);
});

test('in guitar a second pluck of the same fret ends the first note and sounds it again, in the new string\'s octave', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, G);
  touches.down(2, C5Left);
  touches.up(2);
  touches.down(3, C3Left);
  expect(held).toEqual([note('guitar', 79, true), note('guitar', 55)]);
});

test('in guitar the middle string plucks too and locks nothing', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, C);
  touches.down(2, C6);
  expect(held).toEqual([note('guitar', 84)]);
});

test("in guitar, while a button on one side is held, that side's strings are ignored: the string is the other thumb's", () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, E);
  touches.down(2, C3Left);
  expect(held).toEqual([]);
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [], octave: 60 });
  touches.down(3, C3Right);
  expect(held).toEqual([note('guitar', 52)]);
});

test('in guitar a button touched while another on its side is held is ignored, and one on the other side takes over the fret, ending the held note', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar');
  touches.down(1, C);
  touches.down(2, G);
  expect(touches.pressed().pitchClasses).toEqual([0]);
  touches.down(3, C5Left);
  expect(held).toEqual([note('guitar', 72)]);
  touches.up(3);
  touches.down(4, E);
  expect(held).toEqual([note('guitar', 72, true)]);
  expect(touches.pressed().pitchClasses).toEqual([4]);
  touches.down(5, C5Right);
  expect(held).toEqual([note('guitar', 72, true), note('guitar', 76)]);
});

// Guitar chords: frets toggled, a string strums them and clears them.

test('in guitar chords a button toggles its fret and sounds nothing, any number fretted at once, with no lockout', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords');
  // A and E on the same side, C on the other: all fretted.
  touches.down(1, C);
  touches.down(2, A);
  touches.up(1);
  touches.up(2);
  touches.down(3, E);
  expect(held).toEqual([]);
  expect(touches.pressed().pitchClasses).toEqual([0, 9, 4]);
});

test('in guitar chords a chord of three is plucked together in the string\'s octave, and the frets clear', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords');
  for (const [id, button] of [C, E, G].entries()) {
    touches.down(id, button);
    touches.up(id);
  }
  touches.down(9, C3Left);
  expect(held).toEqual([note('guitar', 48), note('guitar', 52), note('guitar', 55)]);
  expect(port.play).not.toHaveBeenCalled();
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [48], octave: 48 });
  touches.up(9);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 48 });
});

test('in guitar chords a fret toggled on and off again is not plucked', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords');
  touches.down(1, C);
  touches.down(2, E);
  touches.down(3, E);
  expect(touches.pressed().pitchClasses).toEqual([0]);
  touches.down(4, C6);
  expect(held).toEqual([note('guitar', 84)]);
});

test('in guitar chords the notes ring after the string and the buttons lift, and a second pluck ends the first chord', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords');
  touches.down(1, C);
  touches.down(2, E);
  touches.down(3, C5Left);
  for (const id of [1, 2, 3]) touches.up(id);
  expect(held).toEqual([note('guitar', 72), note('guitar', 76)]);
  // A new chord, G alone, strummed on C3-B3.
  touches.down(4, G);
  touches.down(5, C3Right);
  expect(held).toEqual([note('guitar', 72, true), note('guitar', 76, true), note('guitar', 55)]);
});

test('in guitar chords a pluck with nothing fretted ends the chord ringing and sounds nothing', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords');
  touches.down(1, E);
  touches.down(2, C5Left);
  touches.down(3, C5Right);
  expect(held).toEqual([note('guitar', 76, true)]);
});

// ---- Assistance (session 91) ------------------------------------------------

test('a silenced button strikes nothing in piano, is not held, and moves no touch to another button', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'piano', { silent: (pc) => pc !== 4 });
  touches.down(1, D);
  expect(held).toEqual([]);
  expect(touches.pressed().pitchClasses).toEqual([]);
  // Ignored, it locks nothing: E on the same side still strikes.
  touches.down(2, E);
  expect(held).toEqual([note('piano', 64)]);
});

test('a silenced button frets nothing in guitar: the string plucks only the button that sounds', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar', { silent: (pc) => pc === 0 });
  touches.down(1, C);
  touches.down(2, C5Right);
  expect(held).toEqual([]);
  touches.up(2);
  touches.down(3, A);
  touches.down(4, C5Right);
  expect(held).toEqual([note('guitar', 81)]);
});

test('a silenced button frets nothing in guitar chords: the strum sounds the others alone', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords', { silent: (pc) => pc === 7 });
  touches.down(1, C);
  touches.down(2, G);
  expect(touches.pressed().pitchClasses).toEqual([0]);
  touches.down(3, C6);
  expect(held).toEqual([note('guitar', 84)]);
});

test('the silencing is asked as each touch lands, so it follows the next note', () => {
  const { port, held } = fakePort();
  let next = 4;
  const touches = pitchOctTouches(port, 'piano', { silent: (pc) => pc !== next });
  touches.down(1, B);
  expect(held).toEqual([]);
  next = 11;
  touches.down(2, B);
  expect(held).toEqual([note('piano', 71)]);
});

test('with the octave given, a button strikes in it in piano, and a string changes nothing and is reported refused', () => {
  const { port, held } = fakePort();
  const refused = jest.fn();
  let given: number | undefined = 72;
  const touches = pitchOctTouches(port, 'piano', { octave: () => given, refused });
  touches.down(1, E);
  expect(held).toEqual([note('piano', 76)]);
  touches.up(1);
  touches.down(2, C3Left);
  expect(refused).toHaveBeenCalledWith(48);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 72 });
  // The string set nothing: with the octave no longer given, C4-B4 is still the one set.
  given = undefined;
  touches.down(3, E);
  expect(held.at(-1)).toEqual(note('piano', 64));
  expect(refused).toHaveBeenCalledTimes(1);
});

/** The strum line as pitchOctAt gives it: the lowest string, with no side. */
const LINE = { string: 48 };

test('with the octave given, the strum line plucks the fretted note in it in guitar, and locks nothing', () => {
  const { port, held } = fakePort();
  const refused = jest.fn();
  const touches = pitchOctTouches(port, 'guitar', { octave: () => 72, refused });
  // The line has no side: held first, it locks neither side, and a button on either is taken.
  touches.down(1, LINE);
  touches.down(2, E);
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [48], octave: 72 });
  touches.up(1);
  touches.down(3, LINE);
  expect(held).toEqual([note('guitar', 76)]);
  // Plucked again, E's note restarts in C5-B5.
  touches.up(3);
  touches.down(4, LINE);
  expect(held).toEqual([note('guitar', 76, true), note('guitar', 76)]);
  expect(refused).not.toHaveBeenCalled();
});

test('with the octave given, the strum line plucks the fretted chord in it in guitar chords', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords', { octave: () => 72 });
  touches.down(1, C);
  touches.down(2, G);
  touches.down(3, LINE);
  expect(held).toEqual([note('guitar', 72), note('guitar', 79)]);
});

// ---- The octave relative (session 96) ---------------------------------------

/** B4 C5 D5 C5 B4: the run that crosses C, MIDI numbers and buttons. */
const RUN = [71, 72, 74, 72, 71];
const RUN_BUTTONS = [B, C, D, C, B];

test('with the octave relative, B4 C5 D5 C5 B4 struck in piano with no string touched sounds those pitches', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'piano', { octave: () => 'relative' });
  RUN_BUTTONS.forEach((button, i) => {
    touches.down(i, button);
    touches.up(i);
  });
  expect(held).toEqual(RUN.map((midi) => note('piano', midi, true)));
  expect(touches.pressed().octave).toBe(60);
});

test('with the octave relative, B4 C5 D5 C5 B4 plucked on the strum line in guitar sounds those pitches', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar', { octave: () => 'relative' });
  RUN_BUTTONS.forEach((button, i) => {
    touches.down(2 * i, button);
    touches.down(2 * i + 1, LINE);
    touches.up(2 * i + 1);
    touches.up(2 * i);
  });
  expect(held).toEqual(RUN.map((midi) => note('guitar', midi, true)));
});

test('with the octave relative, the first note is in the octave set, and pressed gives the last note\'s octave', () => {
  const { port, held } = fakePort();
  const refused = jest.fn();
  const touches = pitchOctTouches(port, 'piano', { octave: () => 'relative', refused });
  expect(touches.pressed().octave).toBe(60);
  touches.down(1, B);
  touches.up(1);
  touches.down(2, C);
  expect(held.at(-1)).toEqual(note('piano', 72));
  expect(touches.pressed().octave).toBe(72);
  // A string changes nothing, reported refused, as with any octave given.
  touches.down(3, C3Left);
  expect(refused).toHaveBeenCalledWith(48);
});

test('with the octave relative, a chord is placed note by note, and the next note from its first', () => {
  const { port, held } = fakePort();
  const touches = pitchOctTouches(port, 'guitar-chords', { octave: () => 'relative' });
  touches.down(1, B);
  touches.down(2, LINE);
  // From B4: C5, then E5 from C5, then G5 from E5.
  touches.down(3, C);
  touches.down(4, E);
  touches.down(5, G);
  touches.down(6, LINE);
  // From the chord's first, C5: A4.
  touches.down(7, A);
  touches.down(8, LINE);
  expect(held.map((h) => h.rate)).toEqual([71, 72, 76, 79, 69].map((midi) => bankSample('guitar', midi).rate));
  expect(held.at(-1)).toEqual(note('guitar', 69));
});

// ---- Adaptive rhythm (session 92) -------------------------------------------

test('in piano each strike is told to played, one note in the octave it sounds in', () => {
  const { port } = fakePort();
  const played = jest.fn();
  const touches = pitchOctTouches(port, 'piano', { played });
  touches.down(1, E);
  touches.up(1);
  touches.down(2, C3Left);
  expect(played.mock.calls).toEqual([[[64]]]);
  touches.up(2);
  touches.down(3, G);
  expect(played.mock.calls).toEqual([[[64]], [[55]]]);
});

test('in guitar a fret tells played nothing, and the string\'s pluck tells it the note plucked', () => {
  const { port } = fakePort();
  const played = jest.fn();
  const touches = pitchOctTouches(port, 'guitar', { played });
  touches.down(1, E);
  expect(played).not.toHaveBeenCalled();
  touches.down(2, C3Right);
  expect(played.mock.calls).toEqual([[[52]]]);
  // A string with nothing fretted sounds nothing and tells nothing.
  touches.up(1);
  touches.up(2);
  touches.down(3, C5Left);
  expect(played).toHaveBeenCalledTimes(1);
});

test('in guitar chords a pluck tells played its chord as one, and a toggled fret or an empty pluck nothing', () => {
  const { port } = fakePort();
  const played = jest.fn();
  const touches = pitchOctTouches(port, 'guitar-chords', { played });
  touches.down(1, C);
  touches.down(2, G);
  touches.down(3, G);
  expect(played).not.toHaveBeenCalled();
  touches.down(4, E);
  touches.down(5, C5Left);
  expect(played.mock.calls).toEqual([[[72, 76]]]);
  touches.down(6, C5Right);
  expect(played).toHaveBeenCalledTimes(1);
});

test('a silenced button and a refused string tell played nothing', () => {
  const { port } = fakePort();
  const played = jest.fn();
  const touches = pitchOctTouches(port, 'piano', { silent: (pc) => pc === 7, octave: () => 72, played });
  touches.down(1, G);
  touches.down(2, C3Left);
  expect(played).not.toHaveBeenCalled();
  touches.down(3, E);
  expect(played.mock.calls).toEqual([[[76]]]);
});
