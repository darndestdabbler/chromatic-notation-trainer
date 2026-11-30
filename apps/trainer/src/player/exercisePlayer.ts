import {
  barGroups,
  curriculum,
  generateExercise,
  midiNumber,
  nextGroup,
  passEvents,
  piano,
  practicePass,
  seriesGroups,
  soundingPitch,
  type BarGroup,
  type ExerciseParams,
  type Instrument,
  type Pass,
  type PitchRange,
} from '@cnt/core';

import type { Mode } from '@/settings/settingsStore';

// The exercise player as a plain state machine: it plays a bar group pass
// after pass, each pass as the core's practice recipe gives it. `reduce` is
// pure; the screen sounds each entry of a pass's `timeline` on the audio
// clock and, as that clock reaches it (`reached`), dispatches it back as a
// `tick`. Every play, move and change of speed starts a new pass, so a tick
// from an earlier pass is ignored.

export type Status = 'stopped' | 'playing' | 'paused';
export type Cursor = { bar: number; note: number };

/** The pass counts the loop button steps through: null loops until Next. */
export const PASS_COUNTS = [null, 1, 2, 5, 10] as const;
export type PassCount = (typeof PASS_COUNTS)[number];

/** The speeds the learner picks from, each scaling the recipe's: 1 plays its passes as it gives them. */
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Quarter-note beats a minute for a pass at full speed and 1x. */
export const BASE_BPM = 60;

export interface PlayerState {
  status: Status;
  /** The training program's series, or the learner's own parameters (à la carte). */
  mode: Mode;
  /** The parameters the exercise is generated from in à la carte. */
  params: ExerciseParams;
  series: number;
  /** The group played, from 0: of the series' run in the program, of the exercise's à la carte. */
  group: number;
  seed: number;
  /** The passes of the group played so far: so the pass being played, from 0. */
  played: number;
  /** How many passes the group plays before stopping on it; null loops until Next. */
  passes: PassCount;
  /** Scales the recipe's speeds. */
  speed: Speed;
  /** Whether the recipe's half-speed passes are played; off, only its full-speed ones are. */
  halfSpeedFirst: boolean;
  /** The beat marker lit, numbered from 0 across the group's bars, or none. */
  beat: number | null;
  /** The note whose heads are lit, or none. */
  head: Cursor | null;
  /** Counts the passes started, so the screen knows when to run a new timeline. */
  pass: number;
}

export type Sound = { kind: 'note'; midi: number } | { kind: 'click'; accent: boolean };

/** One thing due in a pass: what to sound, the beat marker or head lit from then, or the pass's end. */
export interface Entry {
  /** Seconds from the start of the pass. */
  at: number;
  pass: number;
  sound: Sound | null;
  beat: number | null;
  head: Cursor | null;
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
  | { type: 'setPasses'; passes: PassCount }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'setHalfSpeedFirst'; halfSpeedFirst: boolean }
  | { type: 'newSeed'; seed: number }
  /** To a group of a series of the program. */
  | { type: 'goTo'; series: number; group: number }
  | { type: 'setMode'; mode: Mode }
  | { type: 'setParams'; params: ExerciseParams };

/**
 * The written range exercises are drawn from: C4 to C6, two octaves centred
 * on the Kite staff's midpoint (C5), as the operator chose for series 1.
 */
export const RANGE: PitchRange = { lowest: 60, highest: 84 };

/** Seconds below which two times computed different ways are the same time. */
const EPSILON = 1e-9;

/**
 * Stopped on the group's first pass, looping until Next, in the given mode
 * (the program unless given) on the given series (1 unless given) and group
 * (its first unless given), with the given à la carte parameters (series 1's
 * first round's unless given), at the given speed (1x unless given) and with
 * half speed first unless turned off.
 */
export function initialState(
  seed: number,
  {
    speed = 1,
    halfSpeedFirst = true,
    mode = 'program',
    params,
    series = 1,
    group = 0,
  }: {
    speed?: Speed;
    halfSpeedFirst?: boolean;
    mode?: Mode;
    params?: ExerciseParams;
    series?: number;
    group?: number;
  } = {},
): PlayerState {
  return {
    status: 'stopped',
    mode,
    params: params ?? curriculum.series[0].rounds[0].params,
    series,
    group,
    seed,
    played: 0,
    passes: null,
    speed,
    halfSpeedFirst,
    beat: null,
    head: null,
    pass: 0,
  };
}

const playing = (state: PlayerState) => state.status === 'playing';

export function reduce(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'play':
      return playing(state) ? state : { ...state, status: 'playing', beat: null, head: null, pass: state.pass + 1 };
    case 'pause':
      return playing(state) ? { ...state, status: 'paused', pass: state.pass + 1 } : state;
    case 'replayNote':
      return { ...state, status: 'paused', beat: null, head: action.cursor, pass: state.pass + 1 };
    case 'back': {
      if (state.group > 0) return moveTo(state, state.series, state.group - 1);
      // In the program, back from a series' first group into the series before's last.
      const before = curriculum.series[curriculum.series.findIndex((s) => s.id === state.series) - 1];
      if (state.mode === 'a-la-carte' || !before) return state;
      return moveTo(state, before.id, groups({ ...state, series: before.id }, RANGE).length - 1);
    }
    case 'toStart':
      return state.group > 0 ? moveTo(state, state.series, 0) : state;
    case 'next': {
      // The group count does not depend on the range, so the player's own range gives it.
      const count = groups(state, RANGE).length;
      if (state.mode === 'a-la-carte') {
        return state.group + 1 < count ? moveTo(state, state.series, state.group + 1) : state;
      }
      // On through the series, then into the next series' first group.
      const next = nextGroup(state.series, state.group, count);
      return next ? moveTo(state, next.series, next.group) : state;
    }
    case 'tick': {
      const { entry } = action;
      if (entry.pass !== state.pass || !playing(state)) return state;
      if (entry.end) {
        // On to the group's next pass, or with a count set, stopped on the group once it has played them.
        const played = state.played + 1;
        const done = state.passes !== null && played >= state.passes;
        return done
          ? { ...state, status: 'stopped', played: 0, beat: null, head: null, pass: state.pass + 1 }
          : { ...state, played, beat: null, head: null, pass: state.pass + 1 };
      }
      if (entry.beat === null && entry.head === null) return state;
      return { ...state, beat: entry.beat ?? state.beat, head: entry.head ?? state.head };
    }
    case 'setPasses':
      return { ...state, passes: action.passes };
    case 'setSpeed':
      return { ...state, speed: action.speed, pass: playing(state) ? state.pass + 1 : state.pass };
    case 'setHalfSpeedFirst':
      return { ...state, halfSpeedFirst: action.halfSpeedFirst, pass: playing(state) ? state.pass + 1 : state.pass };
    case 'newSeed':
      return restart({ ...state, seed: action.seed, group: 0 });
    case 'goTo':
      return restart({ ...state, series: action.series, group: action.group });
    case 'setMode':
      return restart({ ...state, mode: action.mode, group: 0 });
    case 'setParams':
      return restart({ ...state, params: action.params, group: 0 });
  }
}

/** The state stopped on its (new) group's first pass, with a new pass. */
function restart(state: PlayerState): PlayerState {
  return { ...state, status: 'stopped', played: 0, beat: null, head: null, pass: state.pass + 1 };
}

/** The state moved to a group, from its first pass: started there when playing. */
function moveTo(state: PlayerState, series: number, group: number): PlayerState {
  return { ...state, series, group, played: 0, beat: null, head: null, pass: playing(state) ? state.pass + 1 : state.pass };
}

/**
 * The run of groups the state plays: in the program its series' (the rounds
 * played in key, C unless given), à la carte the parameters' exercise's,
 * which carry their own key.
 */
export function groups(state: PlayerState, range: PitchRange, key = 'C'): BarGroup[] {
  return state.mode === 'a-la-carte'
    ? barGroups(generateExercise(state.params, state.seed, range))
    : seriesGroups(state.series, state.seed, range, key);
}

/**
 * The pass being played of a group on an instrument: the recipe's pass, or
 * with half speed first off, the recipe's full-speed passes only, in order.
 */
export function practice(state: PlayerState, group: BarGroup, instrument: Instrument): Pass {
  if (state.halfSpeedFirst) return practicePass(group, state.played, instrument);
  // The recipe's passes at full speed, counted until the one played.
  for (let k = 0, seen = -1; ; k++) {
    const pass = practicePass(group, k, instrument);
    if (pass.speed === 1 && ++seen === state.played) return pass;
  }
}

/** The sounding pitch of the note at a cursor in the state's group, the program's played in key (C unless given). */
export function soundAt(state: PlayerState, range: PitchRange, cursor: Cursor, key = 'C'): number {
  const note = groups(state, range, key)[state.group].phrase.bars[cursor.bar][cursor.note];
  return soundingPitch(midiNumber(note.pitch!), piano.transposition);
}

/** How many of a pass's entries, in time order, are due `position` seconds into the pass: each is due from its time on. */
export function reached(entries: Entry[], position: number): number {
  const next = entries.findIndex((e) => e.at > position + EPSILON);
  return next === -1 ? entries.length : next;
}

/**
 * The current pass, in time order, as the core's `passEvents` gives it for
 * the pass's phase: a click on every beat, each beat's marker lit, the
 * notes sounding only while the learner listens to them, the heads lit in
 * every phase but listening to the beats, then the end. Played at the pass's
 * speed times the state's; the program's group in key (C unless given).
 */
export function timeline(state: PlayerState, instrument: Instrument, range: PitchRange, key = 'C'): Entry[] {
  if (!playing(state)) return [];
  const group = groups(state, range, key)[state.group];
  const { phase, speed } = practice(state, group, instrument);
  // The core counts beats of the time signature's beat unit; the speed is in quarters, so an eighth beat is twice as fast.
  const bpm = BASE_BPM * speed * state.speed * (group.phrase.time.beatUnit / 4);
  const events = passEvents(group.phrase, phase, instrument.transposition, bpm);
  const { pass } = state;
  const entry = (at: number, fields: Partial<Entry>): Entry => ({
    at,
    pass,
    sound: null,
    beat: null,
    head: null,
    end: false,
    ...fields,
  });
  return [
    ...events.clicks.map((c) => entry(c.start, { sound: { kind: 'click', accent: c.accent } })),
    ...events.markers.map((m) => entry(m.start, { beat: m.beat })),
    ...events.notes.map((n) => entry(n.start, { sound: { kind: 'note', midi: n.midi } })),
    ...events.heads.map((h) => entry(h.start, { head: { bar: h.bar, note: h.note } })),
  ]
    .sort((a, b) => a.at - b.at)
    .concat(entry(events.end, { end: true }));
}
