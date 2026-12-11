import { noteCombAt, noteCombLayout } from '@cnt/core';
import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import { bankSample } from '../src/audio/soundBank';
import { noteCombTouches } from '../src/player/noteCombTouches';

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

/** A note as the port would hold it: the piano's sample of the pitch, stopped or not. */
const note = (midi: number, stopped = false) => ({ ...bankSample('piano', midi), stopped });

const COMB = noteCombLayout(360);
const cell = (pitch: number) => COMB.cells.find((c) => c.pitch === pitch)!;
/** The pitch a touch at a point gives, as the screen finds it. */
const at = (point: { x: number; y: number }) => noteCombAt(COMB, point);

test('a tap at each hexagon\'s centre strikes its own pitch at once, from the piano\'s bank, through hold and with no delayed play', () => {
  expect(COMB.cells).toHaveLength(30);
  for (const c of COMB.cells) {
    const { port, held } = fakePort();
    const played: number[][] = [];
    const touches = noteCombTouches(port, { played: (m) => played.push(m) });
    touches.down(1, at(c)!);
    expect(held).toEqual([note(c.pitch)]);
    expect(played).toEqual([[c.pitch]]);
    touches.up(1);
    expect(held).toEqual([note(c.pitch, true)]);
    expect(port.play).not.toHaveBeenCalled();
  }
});

test('B4 and C5 are two notes a semitone apart, and the same note an octave apart two', () => {
  const { port, held } = fakePort();
  const touches = noteCombTouches(port);
  for (const [i, pitch] of [71, 72, 60].entries()) {
    touches.down(i + 1, at(cell(pitch))!);
    touches.up(i + 1);
  }
  expect(held).toEqual([note(71, true), note(72, true), note(60, true)]);
});

test('two touches on the left half both sound and are both held; lifting one ends its own note alone', () => {
  const { port, held } = fakePort();
  const touches = noteCombTouches(port);
  const [g3, d4] = [cell(55), cell(62)];
  expect(Math.max(g3.x, d4.x)).toBeLessThan(COMB.width / 2);
  touches.down(1, at(g3)!);
  touches.down(2, at(d4)!);
  expect(held).toEqual([note(55), note(62)]);
  expect(touches.pressed()).toEqual([55, 62]);
  touches.up(1);
  expect(held).toEqual([note(55, true), note(62)]);
  expect(touches.pressed()).toEqual([62]);
  touches.up(2);
  expect(touches.pressed()).toEqual([]);
});

test('a touch in the seam strikes the nearer hexagon, and one beyond reach finds none', () => {
  const [a, b] = [cell(56), cell(57)];
  const along = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  const { port, held } = fakePort();
  const touches = noteCombTouches(port);
  touches.down(1, at(along(0.48))!);
  touches.down(2, at(along(0.52))!);
  expect(held).toEqual([note(56), note(57)]);
  expect(at({ x: -0.8 * COMB.hexWidth, y: COMB.cells[0].y })).toBeUndefined();
  expect(at({ x: COMB.width / 2, y: COMB.height + 0.3 * COMB.hexWidth })).toBeUndefined();
});

test('a silenced hexagon sounds nothing, holds nothing and tells played nothing, the same note an octave away still sounding', () => {
  const { port, held } = fakePort();
  const played: number[][] = [];
  const touches = noteCombTouches(port, { silent: (pitch) => pitch !== 67, played: (m) => played.push(m) });
  touches.down(1, 60);
  touches.down(2, 55);
  expect(held).toEqual([]);
  expect(played).toEqual([]);
  expect(touches.pressed()).toEqual([]);
  touches.up(1);
  touches.down(3, 67);
  expect(held).toEqual([note(67)]);
  expect(played).toEqual([[67]]);
});
