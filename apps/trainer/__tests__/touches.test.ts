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

const C4 = { string: 60 };
const C3 = { string: 48 };
const E = { pitchClass: 4 };
const G = { pitchClass: 7 };

test('a button then a string plucks the note at once, from the guitar bank, through hold and with no delayed play', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  expect(held).toEqual([]);
  touches.down(2, C4);
  expect(held).toEqual([note('guitar', 64)]);
  expect(port.play).not.toHaveBeenCalled();
});

test('a string then a button strikes the note at once, from the piano bank', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C3);
  expect(held).toEqual([]);
  touches.down(2, G);
  expect(held).toEqual([note('piano', 55)]);
});

test("lifting the button stops a struck note", () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C4);
  touches.down(2, E);
  touches.up(2);
  expect(held).toEqual([note('piano', 64, true)]);
});

test("lifting the string leaves a plucked note ringing, and the button's later lift stops it", () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.down(2, C4);
  touches.up(2);
  expect(held).toEqual([note('guitar', 64)]);
  touches.up(1);
  expect(held).toEqual([note('guitar', 64, true)]);
});

test('with a string held, each button pressed strikes a note in its octave', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, C3);
  touches.down(2, E);
  touches.up(2);
  touches.down(3, G);
  expect(held).toEqual([note('piano', 52, true), note('piano', 55)]);
});

test('with a button held, each string touched plucks a note', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, G);
  touches.down(2, C3);
  touches.up(2);
  touches.down(3, C4);
  expect(held).toEqual([note('guitar', 55), note('guitar', 67)]);
});

test('every held button sounds with every held string', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.down(2, G);
  touches.down(3, C3);
  touches.down(4, C4);
  expect(held).toEqual([note('guitar', 52), note('guitar', 55), note('guitar', 64), note('guitar', 67)]);
  // Lifting one button stops only its own notes.
  touches.up(1);
  expect(held.map((n) => n.stopped)).toEqual([true, false, true, false]);
});

test('a lone button or a lone string sounds nothing', () => {
  const { port, held } = fakePort();
  const touches = guianoTouches(port);
  touches.down(1, E);
  touches.up(1);
  touches.down(2, C4);
  touches.up(2);
  expect(held).toEqual([]);
});

test('pressed lists the held pitch classes and strings, and nothing once lifted', () => {
  const { port } = fakePort();
  const touches = guianoTouches(port);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [] });
  touches.down(1, E);
  touches.down(2, C4);
  touches.down(3, G);
  expect(touches.pressed()).toEqual({ pitchClasses: [4, 7], strings: [60] });
  touches.up(1);
  touches.up(2);
  touches.up(3);
  expect(touches.pressed()).toEqual({ pitchClasses: [], strings: [] });
});
