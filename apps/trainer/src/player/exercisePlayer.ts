import {
  clickEvents,
  curriculum,
  generateExercise,
  midiNumber,
  nextRound,
  phraseEvents,
  piano,
  roundExercise,
  soundingPitch,
  type ExerciseParams,
  type Phrase,
  type PitchRange,
} from '@cnt/core';

import type { Mode } from '@/settings/settingsStore';

// The exercise player as a plain state machine. `reduce` is pure; the screen
// sounds each entry of a pass's `timeline` on the audio clock and, as that
// clock reaches it (`reached`), dispatches it back as a `tick`. Every play, loop and change of speed or loop starts a
// new pass, so a tick from an earlier pass is ignored.

export type Status = 'stopped' | 'count-in' | 'playing' | 'paused';
/** Where play goes at the end: stop at the sequence's end (off), or loop the bar or the sequence. */
export type Loop = 'off' | 'bar' | 'sequence';
export type Cursor = { bar: number; note: number };

/** The speeds the learner picks from; 1 plays at `BASE_BPM`. */
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Quarter-note beats a minute at 1x. */
export const BASE_BPM = 60;

export interface PlayerState {
  status: Status;
  cursor: Cursor;
  loop: Loop;
  speed: Speed;
  /** Whether the metronome clicks under the play-along; the count-in clicks either way. */
  metronome: boolean;
  /** The training program's round, or the learner's own parameters (à la carte). */
  mode: Mode;
  /** The parameters the exercise is generated from in à la carte. */
  params: ExerciseParams;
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
  | { type: 'replayNote'; cursor: Cursor }
  | { type: 'back' }
  | { type: 'toStart' }
  | { type: 'next' }
  | { type: 'tick'; entry: Entry }
  | { type: 'setLoop'; loop: Loop }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'setMetronome'; metronome: boolean }
  | { type: 'newSeed'; seed: number }
  | { type: 'nextRound' }
  /** To a round of the program: of the given series, else of the current one. */
  | { type: 'setRound'; round: string; series?: number }
  | { type: 'setMode'; mode: Mode }
  | { type: 'setParams'; params: ExerciseParams };

/**
 * The written range exercises are drawn from: C4 to C6, two octaves centred
 * on the Kite staff's midpoint (C5), as the operator chose for series 1.
 */
export const RANGE: PitchRange = { lowest: 60, highest: 84 };

const START: Cursor = { bar: 0, note: 0 };

/** Seconds below which two times computed different ways are the same time. */
const EPSILON = 1e-9;

/**
 * Stopped, the loop off, in the given mode (the program unless given) on
 * the given series (1 unless given) and round (its first unless given), with the given à la carte
 * parameters (the first round's unless given), at the given speed (1x unless
 * given) and with the metronome on unless turned off.
 */
export function initialState(
  seed: number,
  {
    speed = 1,
    metronome = true,
    mode = 'program',
    params,
    series: id = 1,
    round,
  }: { speed?: Speed; metronome?: boolean; mode?: Mode; params?: ExerciseParams; series?: number; round?: string } = {},
): PlayerState {
  const series = curriculum.series.find((s) => s.id === id)!;
  return {
    status: 'stopped',
    cursor: START,
    loop: 'off',
    speed,
    metronome,
    mode,
    params: params ?? curriculum.series[0].rounds[0].params,
    series: series.id,
    round: round ?? series.rounds[0].id,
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
    case 'replayNote':
      return { ...state, status: 'paused', cursor: action.cursor, pass: state.pass + 1 };
    case 'back': {
      // To the start of the cursor's bar, or from a bar's start to the bar before.
      const { bar, note } = state.cursor;
      if (bar === 0 && note === 0) return state;
      return moveTo(state, { bar: note > 0 ? bar : bar - 1, note: 0 });
    }
    case 'toStart':
      return moveTo(state, START);
    case 'next': {
      // The bar count does not depend on the range, so the player's own range gives it.
      const bar = state.cursor.bar + 1;
      if (bar >= exercise(state, RANGE).bars.length) return state;
      return moveTo(state, { bar, note: 0 });
    }
    case 'tick': {
      const { entry } = action;
      if (entry.pass !== state.pass || !active(state)) return state;
      if (entry.end) {
        if (state.loop === 'off') return { ...state, status: 'stopped', cursor: START, pass: state.pass + 1 };
        const cursor = state.loop === 'bar' ? { bar: state.cursor.bar, note: 0 } : START;
        return { ...state, status: 'playing', cursor, pass: state.pass + 1 };
      }
      return entry.cursor ? { ...state, status: 'playing', cursor: entry.cursor } : state;
    }
    case 'setLoop':
      return { ...state, loop: action.loop, pass: active(state) ? state.pass + 1 : state.pass };
    case 'setSpeed':
      return { ...state, speed: action.speed, pass: active(state) ? state.pass + 1 : state.pass };
    case 'setMetronome':
      return { ...state, metronome: action.metronome, pass: active(state) ? state.pass + 1 : state.pass };
    case 'newSeed':
      return { ...state, seed: action.seed, status: 'stopped', cursor: START, pass: state.pass + 1 };
    case 'nextRound': {
      // On through the series' rounds, then into the next series.
      const next = nextRound(state.series, state.round);
      return next ? restart({ ...state, ...next }) : state;
    }
    case 'setRound':
      return restart({ ...state, series: action.series ?? state.series, round: action.round });
    case 'setMode':
      return restart({ ...state, mode: action.mode });
    case 'setParams':
      return restart({ ...state, params: action.params });
  }
}

/** The state stopped at the start of its (new) exercise, with a new pass. */
function restart(state: PlayerState): PlayerState {
  return { ...state, status: 'stopped', cursor: START, pass: state.pass + 1 };
}

/** The state with the cursor moved, a new pass started from there when playing. */
function moveTo(state: PlayerState, cursor: Cursor): PlayerState {
  return { ...state, cursor, pass: active(state) ? state.pass + 1 : state.pass };
}

/**
 * The exercise the state shows: the round's in the program, played in key`n * (C unless given), or à la carte the parameters', which carry their own key.
 */
export function exercise(state: PlayerState, range: PitchRange, key = 'C'): Phrase {
  return state.mode === 'a-la-carte'
    ? generateExercise(state.params, state.seed, range)
    : roundExercise(state.series, state.round, state.seed, range, key);
}

/** The sounding pitch of the note at a cursor, the program's round played in key (C unless given). */
export function soundAt(state: PlayerState, range: PitchRange, cursor: Cursor, key = 'C'): number {
  const note = exercise(state, range, key).bars[cursor.bar][cursor.note];
  return soundingPitch(midiNumber(note.pitch!), piano.transposition);
}

/** How many of a pass's entries, in time order, are due `position` seconds into the pass: each is due from its time on. */
export function reached(entries: Entry[], position: number): number {
  const next = entries.findIndex((e) => e.at > position + EPSILON);
  return next === -1 ? entries.length : next;
}

/**
 * The current pass, in time order: a bar of count-in clicks when counting
 * in, then the notes and clicks from the cursor to the end of the bar (the
 * loop on the bar) or of the sequence, then the end. Only the bpm changes with the speed. With the
 * metronome off the play-along has no clicks; the count-in keeps its own.
 * The program's round is played in key (C unless given).
 */
export function timeline(state: PlayerState, range: PitchRange, key = 'C'): Entry[] {
  if (!active(state)) return [];
  const phrase = exercise(state, range, key);
  // The core counts beats of the time signature's beat unit; the speed is in quarters, so an eighth beat is twice as fast.
  const bpm = BASE_BPM * state.speed * (phrase.time.beatUnit / 4);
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

  const firstBar = state.loop === 'bar' ? state.cursor.bar : 0;
  const lastBar = state.loop === 'bar' ? state.cursor.bar : phrase.bars.length - 1;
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
