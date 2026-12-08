import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import { bankSample } from '../src/audio/soundBank';
import { guianoTouches } from '../src/player/touches';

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

// The two rows' sides: C C# D and B A# A on the left, D# E F and G# G F# on the right; the strings mirrored, the
// highest, C6, in the middle on neither.
const C = { pitchClass: 0, side: 'left' } as const;
const B = { pitchClass: 11, side: 'left' } as const;
const A = { pitchClass: 9, side: 'left' } as const;
const E = { pitchClass: 4, side: 'right' } as const;
const G = { pitchClass: 7, side: 'right' } as const;
const C3Left = { string: 48, side: 'left' } as const;
const C3Right = { string: 48, side: 'right' } as const;
const C5Left = { string: 72, side: 'left' } as const;
const C5Right = { string: 72, side: 'right' } as const;
const C6 = { string: 84 };

test('a button alone strikes its note at once in C4, from the piano bank, through hold and with no delayed play', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  expect(held).toEqual([note('piano', 64)]);
  expect(port.play).not.toHaveBeenCalled();
});

test('a string then a button sounds in the string\'s octave, and the octave stays set after the string lifts', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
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
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.down(2, C3Left);
  expect(held).toEqual([note('piano', 64)]);
  touches.up(1);
  touches.down(3, G);
  expect(held).toEqual([note('piano', 64, true), note('piano', 55)]);
});

test('lifting the button ends its note', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.up(1);
  expect(held).toEqual([note('piano', 64, true)]);
});

test('a button touched while another on its side is held is ignored, its lift too', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C);
  touches.down(2, A);
  expect(held).toEqual([note('piano', 60)]);
  touches.up(2);
  expect(held).toEqual([note('piano', 60)]);
  expect(touches.pressed().pitchClasses).toEqual([0]);
});

test("while a string on one side is held that side's buttons are ignored, and the other side's sound", () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C5Left);
  touches.down(2, C);
  expect(held).toEqual([]);
  touches.down(3, E);
  expect(held).toEqual([note('piano', 76)]);
});

test('a string touched while another on its side is held is ignored; one on the other side takes over', () => {
  const { port } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C3Left);
  touches.down(2, C5Left);
  expect(touches.pressed()).toMatchObject({ strings: [48], octave: 48 });
  touches.down(3, C5Right);
  expect(touches.pressed()).toMatchObject({ strings: [72], octave: 72 });
  // A button on the side of the string that gave way is free again.
  touches.down(4, C);
  expect(touches.pressed().pitchClasses).toEqual([0]);
});

test('a string touched while a button on its side is held is ignored', () => {
  const { port } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.down(2, C3Right);
  expect(touches.pressed()).toMatchObject({ strings: [], octave: 60 });
});

test('the middle string belongs to neither side and locks nothing', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  // Touched while the right thumb holds E, and held while the left thumb strikes C (which ends E, as ever).
  touches.down(1, E);
  touches.down(2, C6);
  expect(touches.pressed()).toMatchObject({ strings: [84], octave: 84 });
  expect(held).toEqual([note('piano', 64)]);
  touches.down(3, C);
  expect(held).toEqual([note('piano', 64, true), note('piano', 84)]);
  expect(touches.pressed()).toMatchObject({ pitchClasses: [0], strings: [84] });
});

test('a run passing from one thumb to the other drops no note: D held by the left, D# touched by the right before D lifts, D# sounds and D ends', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  // In the two rows B and C are both left of the gap, so the thumbs meet at D and D#, and at A and G#.
  const D = { pitchClass: 2, side: 'left' } as const;
  const DSharp = { pitchClass: 3, side: 'right' } as const;
  touches.down(1, D);
  touches.down(2, DSharp);
  expect(held).toEqual([note('piano', 62, true), note('piano', 63)]);
  expect(touches.pressed().pitchClasses).toEqual([3]);
  // D's lift, after, ends nothing more.
  touches.up(1);
  expect(held).toEqual([note('piano', 62, true), note('piano', 63)]);
});

test('B held and C touched, both left of the gap, is one thumb: C is ignored', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, B);
  touches.down(2, C);
  expect(held).toEqual([note('piano', 71)]);
});

test('pressed lists the held pitch classes and strings and the octave set, C4 at first, and nothing once lifted', () => {
  const { port } = fakePort();
  const touches = guianoTouches(port);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 60 });
  touches.down(1, C5Left);
  touches.down(2, E);
  expect(touches.pressed()).toEqual({ pitchClasses: [4], strings: [72], octave: 72 });
  touches.up(1);
  touches.up(2);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [], octave: 72 });
});
