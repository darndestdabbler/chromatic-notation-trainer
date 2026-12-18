import { noteCombAt, noteCombLayout } from '@cnt/core';
import type { AudioPort, SampleAsset, Sustain } from '../src/audio/AudioPort';
import { bankSample, playNote } from '../src/audio/soundBank';
import { noteCombTouches, PULL_POINTS, STRUM_MS } from '../src/player/noteCombTouches';

/** A port's play as it was called: its sample, rate, delay and sustain, and whether its cancel was called. */
type Played = { sample: SampleAsset; rate: number; delay?: number; sustain?: Sustain; cancelled: boolean };

/** A port that records each play and each held note, and whether each was cancelled or stopped. */
function fakePort() {
  const held: { sample: SampleAsset; rate: number; stopped: boolean }[] = [];
  const plays: Played[] = [];
  const port: AudioPort = {
    play: jest.fn((sample: SampleAsset, rate: number, delay?: number, sustain?: Sustain) => {
      const note: Played = { sample, rate, delay, sustain, cancelled: false };
      plays.push(note);
      return () => {
        note.cancelled = true;
      };
    }),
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
  return { port, held, plays };
}

/** The Piano's note of a pitch as the port is given it: what playNote(port, 'piano', midi), a key of the Piano, plays. */
const note = (midi: number) => {
  const { port, plays } = fakePort();
  playNote(port, 'piano', midi);
  return plays[0];
};

const COMB = noteCombLayout(360);
const cell = (pitch: number) => COMB.cells.find((c) => c.pitch === pitch)!;
/** The pitch a touch at a point gives, as the screen finds it. */
const at = (point: { x: number; y: number }) => noteCombAt(COMB, point);

test('a tap at each hexagon\'s centre strikes its own pitch at once, as the Piano plays it, and lifting it stops nothing', () => {
  expect(COMB.cells).toHaveLength(30);
  for (const c of COMB.cells) {
    const { port, held, plays } = fakePort();
    const played: number[][] = [];
    const touches = noteCombTouches(port, { played: (m) => played.push(m) });
    touches.down(1, at(c)!);
    expect(plays).toEqual([note(c.pitch)]);
    expect(played).toEqual([[c.pitch]]);
    touches.up(1);
    expect(plays).toEqual([note(c.pitch)]);
    expect(held).toEqual([]);
  }
});

test('B4 and C5 are two notes a semitone apart, and the same note an octave apart two', () => {
  const { port, plays } = fakePort();
  const touches = noteCombTouches(port);
  for (const [i, pitch] of [71, 72, 60].entries()) {
    touches.down(i + 1, at(cell(pitch))!);
    touches.up(i + 1);
  }
  expect(plays).toEqual([note(71), note(72), note(60)]);
});

test('two touches on the left half both sound and are both pressed; lifting one unpresses its own hexagon alone, both notes ringing on', () => {
  const { port, plays } = fakePort();
  const touches = noteCombTouches(port);
  const [g3, d4] = [cell(55), cell(62)];
  expect(Math.max(g3.x, d4.x)).toBeLessThan(COMB.width / 2);
  touches.down(1, at(g3)!);
  touches.down(2, at(d4)!);
  expect(plays).toEqual([note(55), note(62)]);
  expect(touches.pressed()).toEqual([55, 62]);
  touches.up(1);
  expect(plays).toEqual([note(55), note(62)]);
  expect(touches.pressed()).toEqual([62]);
  touches.up(2);
  expect(touches.pressed()).toEqual([]);
});

test('a touch in the seam strikes the nearer hexagon, and one beyond reach finds none', () => {
  const [a, b] = [cell(56), cell(57)];
  const along = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  const { port, plays } = fakePort();
  const touches = noteCombTouches(port);
  touches.down(1, at(along(0.48))!);
  touches.down(2, at(along(0.52))!);
  expect(plays).toEqual([note(56), note(57)]);
  expect(at({ x: -0.8 * COMB.hexWidth, y: COMB.cells[0].y })).toBeUndefined();
  expect(at({ x: COMB.width / 2, y: COMB.height + 0.3 * COMB.hexWidth })).toBeUndefined();
});

// ---- Strum (Pluck/Strum from session 106 to 126) ------------------------------

/** A note as the port would hold it from the guitar's bank, stopped or not. */
const plucked = (midi: number, stopped = false) => ({ ...bankSample('guitar', midi), stopped });

/**
 * Touches in Strum, or in Pluck if `mode` says so, with the notes they told played, on fake timers so a strum's later
 * notes are stepped to; `plays` sets whether a passage plays, which the touches ask as each pull sounds.
 */
function strum(playing = false, mode: 'strum' | 'pluck' = 'strum') {
  jest.useFakeTimers();
  const { port, held } = fakePort();
  const played: number[][] = [];
  let passage = playing;
  const plays = (on: boolean) => (passage = on);
  const touches = noteCombTouches(port, { played: (m) => played.push(m) }, mode, () => passage);
  const O = { x: 100, y: 100 };
  /** A touch on a pitch lifted where it landed. */
  const tap = (id: number, pitch: number) => {
    touches.down(id, pitch, O);
    touches.up(id);
  };
  /** A touch on a pitch pulled PULL_POINTS to the right and lifted, its strum let ring out. */
  const pull = (id: number, pitch: number) => {
    touches.down(id, pitch, O);
    touches.move(id, { x: O.x + PULL_POINTS, y: O.y });
    jest.advanceTimersByTime(STRUM_MS * 3);
    touches.up(id);
  };
  return { port, held, played, touches, O, tap, pull, plays };
}

afterEach(() => jest.useRealTimers());

test('a touch moved 11 points sounds nothing; moved 12 it sounds its note once, from the guitar\'s bank, however far it then moves', () => {
  const { held, played, touches, O } = strum();
  expect(PULL_POINTS).toBe(12);
  touches.down(1, 64, O);
  expect(held).toEqual([]);
  touches.move(1, { x: O.x, y: O.y - 11 });
  expect(held).toEqual([]);
  expect(touches.pull()).toEqual({ from: O, to: { x: O.x, y: O.y - 11 } });
  touches.move(1, { x: O.x - 12, y: O.y });
  expect(held).toEqual([plucked(64)]);
  expect(played).toEqual([[64]]);
  expect(touches.pull()).toBeUndefined();
  for (const to of [{ x: O.x - 40, y: O.y }, { x: O.x + 80, y: O.y + 80 }, O]) touches.move(1, to);
  touches.up(1);
  expect(held).toEqual([plucked(64)]);
  expect(played).toEqual([[64]]);
});

test('a tap sounds nothing, tells played nothing and marks its note chosen', () => {
  const { held, played, touches, tap } = strum();
  tap(1, 60);
  expect(held).toEqual([]);
  expect(played).toEqual([]);
  expect(touches.chosen()).toEqual([60]);
});

test('two taps and a pull sound three notes lowest first, 30 ms apart, whatever the order tapped, told played as one', () => {
  const { held, played, touches, O, tap } = strum();
  tap(1, 67);
  tap(2, 60);
  touches.down(3, 64, O);
  touches.move(3, { x: O.x, y: O.y + PULL_POINTS });
  expect(held).toEqual([plucked(60)]);
  jest.advanceTimersByTime(STRUM_MS);
  expect(held).toEqual([plucked(60), plucked(64)]);
  jest.advanceTimersByTime(STRUM_MS);
  expect(held).toEqual([plucked(60), plucked(64), plucked(67)]);
  expect(played).toEqual([[60, 64, 67]]);
  expect(touches.chosen()).toEqual(expect.arrayContaining([60, 64, 67]));
});

test('a fourth tap is ignored, and a chosen note tapped again is taken out', () => {
  const { touches, tap } = strum();
  for (const [i, p] of [60, 64, 67, 71].entries()) tap(i + 1, p);
  expect(touches.chosen()).toEqual([60, 64, 67]);
  tap(5, 64);
  expect(touches.chosen()).toEqual([60, 67]);
});

test('after a strum, a pull on any of its notes sounds all three again, the last strum\'s notes stopped', () => {
  const { held, played, touches, tap, pull } = strum();
  tap(1, 60);
  tap(2, 64);
  pull(3, 67);
  pull(4, 60);
  expect(held).toEqual([plucked(60, true), plucked(64, true), plucked(67, true), plucked(60), plucked(64), plucked(67)]);
  expect(played).toEqual([[60, 64, 67], [60, 64, 67]]);
});

test('after a strum, a tap elsewhere starts a new set with that note', () => {
  const { held, played, touches, tap, pull } = strum();
  tap(1, 60);
  pull(2, 64);
  tap(3, 71);
  expect(touches.chosen()).toEqual([71]);
  pull(4, 74);
  expect(held.slice(2)).toEqual([plucked(71), plucked(74)]);
  expect(played).toEqual([[60, 64], [71, 74]]);
});

test('after a strum, a pull elsewhere sounds that note alone as a new set', () => {
  const { held, played, touches, tap, pull } = strum();
  tap(1, 60);
  pull(2, 64);
  pull(3, 72);
  expect(held).toEqual([plucked(60, true), plucked(64, true), plucked(72)]);
  expect(played).toEqual([[60, 64], [72]]);
  expect(touches.chosen()).toEqual([72]);
});

test('a touch that drifts over a neighbouring hexagon still sounds its own note when pulled', () => {
  const { held, touches } = strum();
  const [a, b] = [cell(60), cell(61)];
  touches.down(1, at(a)!, a);
  expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThanOrEqual(PULL_POINTS);
  expect(at(b)).toBe(61);
  touches.move(1, b);
  expect(held).toEqual([plucked(60)]);
});

test('while a passage plays, a tap marks nothing and a pull after it sounds its own note alone, told played as that note', () => {
  const { held, played, touches, tap, pull } = strum(true);
  tap(1, 60);
  tap(2, 67);
  expect(touches.chosen()).toEqual([]);
  expect(held).toEqual([]);
  expect(played).toEqual([]);
  pull(3, 64);
  expect(held).toEqual([plucked(64)]);
  expect(played).toEqual([[64]]);
  expect(touches.chosen()).toEqual([]);
  pull(4, 64);
  pull(5, 71);
  expect(held).toEqual([plucked(64, true), plucked(64, true), plucked(71)]);
  expect(played).toEqual([[64], [64], [71]]);
});

test('stopped, tapped notes still chord with a pull, as before', () => {
  const { held, played, touches, tap, pull } = strum(false);
  tap(1, 60);
  tap(2, 67);
  expect(touches.chosen()).toEqual([60, 67]);
  pull(3, 64);
  expect(held).toEqual([plucked(60), plucked(64), plucked(67)]);
  expect(played).toEqual([[60, 64, 67]]);
});

// Every pull plucks (session 118): the touches are made once, and whether a passage plays is asked as each pull sounds.
test('a pull begun while stopped and finished after the passage starts plucks its own note alone; one begun playing and finished stopped strums the chosen notes', () => {
  const { held, played, touches, O, tap, plays } = strum();
  tap(1, 60);
  tap(2, 67);
  touches.down(3, 64, O);
  plays(true);
  touches.move(3, { x: O.x, y: O.y + PULL_POINTS });
  jest.advanceTimersByTime(STRUM_MS * 3);
  touches.up(3);
  expect(held).toEqual([plucked(64)]);
  expect(played).toEqual([[64]]);
  touches.down(4, 64, O);
  plays(false);
  touches.move(4, { x: O.x, y: O.y + PULL_POINTS });
  jest.advanceTimersByTime(STRUM_MS * 3);
  expect(held).toEqual([plucked(64, true), plucked(60), plucked(64), plucked(67)]);
  expect(played).toEqual([[64], [60, 64, 67]]);
});

test('a lone note pulled down, up, left and right each sounds, stopped and while a passage plays', () => {
  for (const playing of [false, true]) {
    for (const to of [
      { x: 0, y: PULL_POINTS },
      { x: 0, y: -PULL_POINTS },
      { x: -PULL_POINTS, y: 0 },
      { x: PULL_POINTS, y: 0 },
    ]) {
      const { held, played, touches, O } = strum(playing);
      touches.down(1, 64, O);
      touches.move(1, { x: O.x + to.x, y: O.y + to.y });
      touches.up(1);
      expect(held).toEqual([plucked(64)]);
      expect(played).toEqual([[64]]);
      jest.useRealTimers();
    }
  }
});

test('three chosen notes pulled down sound low to high, pulled up high to low, pulled sideways low to high', () => {
  for (const [to, order] of [
    [{ x: 0, y: PULL_POINTS }, [60, 64, 67]],
    [{ x: 0, y: -PULL_POINTS }, [67, 64, 60]],
    [{ x: PULL_POINTS, y: 0 }, [60, 64, 67]],
    [{ x: -PULL_POINTS, y: 0 }, [60, 64, 67]],
    // More across than up: sideways.
    [{ x: PULL_POINTS, y: -PULL_POINTS / 2 }, [60, 64, 67]],
  ] as const) {
    const { held, played, touches, O, tap } = strum();
    tap(1, 67);
    tap(2, 60);
    touches.down(3, 64, O);
    touches.move(3, { x: O.x + to.x, y: O.y + to.y });
    expect(held).toEqual([plucked(order[0])]);
    jest.advanceTimersByTime(STRUM_MS);
    expect(held).toEqual([plucked(order[0]), plucked(order[1])]);
    jest.advanceTimersByTime(STRUM_MS);
    expect(held).toEqual(order.map((p) => plucked(p)));
    expect(played).toEqual([[...order]]);
    jest.useRealTimers();
  }
});

// ---- Pluck (session 127) ------------------------------------------------------

test('in Pluck a tap while stopped marks nothing, and a pull after it sounds its own note alone, once, from the guitar\'s bank', () => {
  const { held, played, touches, O, tap } = strum(false, 'pluck');
  tap(1, 60);
  tap(2, 67);
  expect(touches.chosen()).toEqual([]);
  expect(held).toEqual([]);
  expect(played).toEqual([]);
  touches.down(3, 64, O);
  touches.move(3, { x: O.x, y: O.y + PULL_POINTS });
  jest.advanceTimersByTime(STRUM_MS * 3);
  touches.move(3, { x: O.x, y: O.y + 4 * PULL_POINTS });
  touches.up(3);
  expect(held).toEqual([plucked(64)]);
  expect(played).toEqual([[64]]);
  expect(touches.chosen()).toEqual([]);
});

test('in Pluck each pull sounds its own note alone, the last one\'s ring stopped, and a pull on the same note again sounds it alone', () => {
  const { held, played, touches, pull } = strum(false, 'pluck');
  pull(1, 60);
  pull(2, 67);
  pull(3, 67);
  expect(held).toEqual([plucked(60, true), plucked(67, true), plucked(67)]);
  expect(played).toEqual([[60], [67], [67]]);
  expect(touches.chosen()).toEqual([]);
});

test('in Strike a moving touch still strikes on landing and pulls nothing', () => {
  const { port, plays } = fakePort();
  const played: number[][] = [];
  const touches = noteCombTouches(port, { played: (m) => played.push(m) }, 'strike');
  touches.down(1, 64, { x: 0, y: 0 });
  expect(plays).toEqual([note(64)]);
  touches.move(1, { x: 40, y: 0 });
  expect(plays).toEqual([note(64)]);
  expect(played).toEqual([[64]]);
  expect(touches.chosen()).toEqual([]);
  expect(touches.pull()).toBeUndefined();
  touches.up(1);
  expect(plays).toEqual([note(64)]);
});

// The piano as it was (session 118), the Piano's own note (session 126): Demo 15 heard Strike's note cut dead on the lift.
test("a struck hexagon plays the Piano's own note, its sample at its rate at once and unsustained, held nothing, and a lift early or late stops nothing", () => {
  const { port, held, plays } = fakePort();
  const touches = noteCombTouches(port);
  touches.down(1, at(cell(64))!);
  touches.down(2, at(cell(67))!);
  // The same call a key of the Piano makes: the piano's sample of the pitch and its rate, no delay and no sustain.
  const { sample, rate } = bankSample('piano', 64);
  expect(plays[0]).toEqual({ sample, rate, delay: undefined, sustain: undefined, cancelled: false });
  expect(plays).toEqual([note(64), note(67)]);
  expect(held).toEqual([]);
  // Lifted at once, or held while another is struck and lifted after: the notes ring on as the Piano's do.
  touches.up(1);
  touches.down(3, at(cell(71))!);
  touches.up(2);
  touches.up(3);
  expect(plays.map((p) => p.cancelled)).toEqual([false, false, false]);
  expect(touches.pressed()).toEqual([]);
});
