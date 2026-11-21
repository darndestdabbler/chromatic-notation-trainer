import {
  clickEvents,
  curriculum,
  midiNumber,
  phraseEvents,
  piano,
  roundExercise,
  soundingPitch,
  type Phrase,
  type PitchRange,
} from '@cnt/core';

// The exercise player as a plain state machine. `reduce` is pure; the screen
// runs a pass's `timeline` with timers, sounds each entry and dispatches it
// back as a `tick`. Every play, loop and change of speed or cycle starts a
// new pass, so a tick from an earlier pass is ignored.

export type Status = 'stopped' | 'count-in' | 'playing' | 'paused';
export type Cycle = 'measure' | 'sequence';
export type Cursor = { bar: number; note: number };

/** The speeds the learner picks from; 1 plays at `BASE_BPM`. */
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Quarter-note beats a minute at 1x. */
export const BASE_BPM = 60;

export interface PlayerState {
  status: Status;
  cursor: Cursor;
  cycle: Cycle;
  speed: Speed;
  /** Whether the metronome clicks under the play-along; the count-in clicks either way. */
  metronome: boolean;
  series: number;
  round: string;
  seed: number;
  /** Counts the passes started, so the screen knows when to run a new timeline. */
  pass: number;
}

export type Sound = { kind: 'note'; midi: number } | { kind: 'click'; accent: boolean };

/** One thing due in a pass: what to sound, where the cursor moves, or the pass's end. */
export interface Entry {
  /** Seconds from the start of the pass. */
  at: number;
  pass: number;
  sound: Sound | null;
  cursor: Cursor | null;
  end: boolean;
}

export type Action =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'replayMeasure' }
  | { type: 'replayNote'; cursor: Cursor }
  | { type: 'previousMeasure' }
  | { type: 'nextMeasure' }
  | { type: 'tick'; entry: Entry }
  | { type: 'setCycle'; cycle: Cycle }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'setMetronome'; metronome: boolean }
  | { type: 'newSeed'; seed: number }
  | { type: 'nextRound' };

/** The written range exercises are drawn from: the piano's C3 to C5 until instruments arrive. */
export const RANGE: PitchRange = { lowest: 48, highest: 72 };

const START: Cursor = { bar: 0, note: 0 };

/** Seconds below which two times computed different ways are the same time. */
const EPSILON = 1e-9;

/**
 * Series 1's first round, stopped, cycling the measure sequence, at the
 * given speed (1x unless given) and with the metronome on unless turned off.
 */
export function initialState(
  seed: number,
  { speed = 1, metronome = true }: { speed?: Speed; metronome?: boolean } = {},
): PlayerState {
  const series = curriculum.series[0];
  return {
    status: 'stopped',
    cursor: START,
    cycle: 'sequence',
    speed,
    metronome,
    series: series.id,
    round: series.rounds[0].id,
    seed,
    pass: 0,
  };
}

const active = (state: PlayerState) => state.status === 'count-in' || state.status === 'playing';

export function reduce(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'play':
      return active(state) ? state : { ...state, status: 'count-in', pass: state.pass + 1 };
    case 'pause':
      return active(state) ? { ...state, status: 'paused', pass: state.pass + 1 } : state;
    case 'replayMeasure':
      return { ...state, status: 'playing', cursor: { bar: state.cursor.bar, note: 0 }, pass: state.pass + 1 };
    case 'replayNote':
      return { ...state, status: 'paused', cursor: action.cursor, pass: state.pass + 1 };
    case 'previousMeasure':
    case 'nextMeasure': {
      // The bar count does not depend on the range, so the player's own range gives it.
      const bar = state.cursor.bar + (action.type === 'nextMeasure' ? 1 : -1);
      if (bar < 0 || bar >= exercise(state, RANGE).bars.length) return state;
      return { ...state, cursor: { bar, note: 0 }, pass: active(state) ? state.pass + 1 : state.pass };
    }
    case 'tick': {
      const { entry } = action;
      if (entry.pass !== state.pass || !active(state)) return state;
      if (entry.end) {
        const cursor = state.cycle === 'measure' ? { bar: state.cursor.bar, note: 0 } : START;
        return { ...state, status: 'playing', cursor, pass: state.pass + 1 };
      }
      return entry.cursor ? { ...state, status: 'playing', cursor: entry.cursor } : state;
    }
    case 'setCycle':
      return { ...state, cycle: action.cycle, pass: active(state) ? state.pass + 1 : state.pass };
    case 'setSpeed':
      return { ...state, speed: action.speed, pass: active(state) ? state.pass + 1 : state.pass };
    case 'setMetronome':
      return { ...state, metronome: action.metronome, pass: active(state) ? state.pass + 1 : state.pass };
    case 'newSeed':
      return { ...state, seed: action.seed, status: 'stopped', cursor: START, pass: state.pass + 1 };
    case 'nextRound': {
      const rounds = curriculum.series.find((s) => s.id === state.series)!.rounds;
      const next = rounds[rounds.findIndex((r) => r.id === state.round) + 1];
      if (!next) return state;
      return { ...state, round: next.id, status: 'stopped', cursor: START, pass: state.pass + 1 };
    }
  }
}

/** The exercise the state shows. */
export function exercise(state: PlayerState, range: PitchRange): Phrase {
  return roundExercise(state.series, state.round, state.seed, range);
}

/** The sounding pitch of the note at a cursor. */
export function soundAt(state: PlayerState, range: PitchRange, cursor: Cursor): number {
  const note = exercise(state, range).bars[cursor.bar][cursor.note];
  return soundingPitch(midiNumber(note.pitch!), piano.transposition);
}

/**
 * The current pass, in time order: a bar of count-in clicks when counting
 * in, then the notes and clicks from the cursor to the end of the measure or
 * the sequence, then the end. Only the bpm changes with the speed. With the
 * metronome off the play-along has no clicks; the count-in keeps its own.
 */
export function timeline(state: PlayerState, range: PitchRange): Entry[] {
  if (!active(state)) return [];
  const phrase = exercise(state, range);
  const bpm = BASE_BPM * state.speed;
  const beat = 60 / bpm;
  const barSeconds = phrase.time.beats * beat;
  const { pass } = state;
  const entry = (at: number, sound: Sound | null, cursor: Cursor | null = null, end = false): Entry => ({
    at,
    pass,
    sound,
    cursor,
    end,
  });

  const countIn =
    state.status === 'count-in'
      ? clickEvents(phrase.time, 1, bpm).map((c) => entry(c.start, { kind: 'click', accent: c.accent }))
      : [];
  const offset = countIn.length > 0 ? barSeconds : 0;

  const firstBar = state.cycle === 'measure' ? state.cursor.bar : 0;
  const lastBar = state.cycle === 'measure' ? state.cursor.bar : phrase.bars.length - 1;
  const events = phraseEvents(phrase, piano.transposition, bpm);
  const from = events.find((e) => e.bar === state.cursor.bar && e.note === state.cursor.note)!.start;
  const spanEnd = (lastBar + 1) * barSeconds;

  const notes = events
    .filter((e) => e.bar >= firstBar && e.bar <= lastBar && e.start >= from)
    .map((e) => entry(offset + e.start - from, { kind: 'note', midi: e.midi }, { bar: e.bar, note: e.note }));
  const clicks = (state.metronome ? clickEvents(phrase.time, lastBar - firstBar + 1, bpm) : [])
    .map((c) => ({ ...c, start: c.start + firstBar * barSeconds }))
    .filter((c) => c.start >= from - EPSILON)
    .map((c) => entry(offset + c.start - from, { kind: 'click', accent: c.accent }));
  const playAlong = [...notes, ...clicks].sort((a, b) => a.at - b.at);

  return [...countIn, ...playAlong, entry(offset + spanEnd - from, null, null, true)];
}
