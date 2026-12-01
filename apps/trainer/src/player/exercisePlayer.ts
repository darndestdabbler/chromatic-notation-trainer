import {
  barGroups,
  curriculum,
  generateExercise,
  leadInBeats,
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
  type LeadIn,
  type Pass,
  type PitchRange,
} from '@cnt/core';

import type { Mode } from '@/settings/settingsStore';

// The exercise player as a plain state machine: it plays a bar group pass
// after pass, Listen then Your turn, as the core's practice recipe gives them. `reduce` is
// pure; the screen sounds each entry of a pass's `timeline` on the audio
// clock and, as that clock reaches it (`reached`), dispatches it back as a
// `tick`. Every play, move and change of speed starts a new pass, so a tick
// from an earlier pass is ignored. A touched note leaves playing for Manual
// Touch, where any note is touched in any order, until Play.

/** Stopped, playing (Play mode), paused, or in Manual Touch (`touch`): no pass played, the touched note lit. */
export type Status = 'stopped' | 'playing' | 'paused' | 'touch';
export type Cursor = { bar: number; note: number };

/** The counts of Listen-and-Your-turn pairs the loop button steps through: null loops until Next. */
export const PASS_COUNTS = [null, 1, 2, 5, 10] as const;
export type PassCount = (typeof PASS_COUNTS)[number];

/** The speeds the learner picks from, each scaling the tempo: 1 plays at BASE_BPM. */
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Quarter-note beats a minute for a pass at 1x. */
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
  /** How many Listen-and-Your-turn pairs the group plays before stopping on it; null loops until Next. */
  passes: PassCount;
  /** Scales the tempo. */
  speed: Speed;
  /** Whether the metronome clicks, in both passes: every beat of the count-in and the bars while on, nothing while off. */
  click: boolean;
  /** How long the count-in before every pass is: a full bar, or the bar's last two beats. */
  leadIn: LeadIn;
  /** The note whose heads are lit, or none. */
  head: Cursor | null;
  /** Counts the passes started, so the screen knows when to run a new timeline. */
  pass: number;
}

export type Sound = { kind: 'note'; midi: number } | { kind: 'click'; accent: boolean };

/** One thing due in a pass: what to sound, the head lit from then, or the pass's end. */
export interface Entry {
  /** Seconds from the start of the pass. */
  at: number;
  pass: number;
  sound: Sound | null;
  head: Cursor | null;
  end: boolean;
}

export type Action =
  | { type: 'play' }
  | { type: 'pause' }
  /** A note touched: into Manual Touch, from any status, the note lit. */
  | { type: 'replayNote'; cursor: Cursor }
  | { type: 'back' }
  | { type: 'toStart' }
  | { type: 'next' }
  | { type: 'tick'; entry: Entry }
  | { type: 'setPasses'; passes: PassCount }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'setClick'; click: boolean }
  | { type: 'setLeadIn'; leadIn: LeadIn }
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
 * preset unless given), at the given speed (1x unless given), with the
 * click off unless turned on and a full bar's count-in unless given.
 */
export function initialState(
  seed: number,
  {
    speed = 1,
    click = false,
    leadIn = 'full',
    mode = 'program',
    params,
    series = 1,
    group = 0,
  }: {
    speed?: Speed;
    click?: boolean;
    leadIn?: LeadIn;
    mode?: Mode;
    params?: ExerciseParams;
    series?: number;
    group?: number;
  } = {},
): PlayerState {
  return {
    status: 'stopped',
    mode,
    params: params ?? curriculum.series[0].params,
    series,
    group,
    seed,
    played: 0,
    passes: null,
    speed,
    click,
    leadIn,
    head: null,
    pass: 0,
  };
}

const playing = (state: PlayerState) => state.status === 'playing';

export function reduce(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'play':
      return playing(state) ? state : { ...state, status: 'playing', head: null, pass: state.pass + 1 };
    case 'pause':
      return playing(state) ? { ...state, status: 'paused', pass: state.pass + 1 } : state;
    case 'replayNote':
      // A new pass, so nothing more of the one playing is heard or lit; Play plays it again from its count-in.
      return { ...state, status: 'touch', head: action.cursor, pass: state.pass + 1 };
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
        // On to the group's next pass, or with a count set, stopped on the group once it has played its pairs.
        const played = state.played + 1;
        const done = state.passes !== null && played >= 2 * state.passes;
        return done
          ? { ...state, status: 'stopped', played: 0, head: null, pass: state.pass + 1 }
          : { ...state, played, head: null, pass: state.pass + 1 };
      }
      return entry.head === null ? state : { ...state, head: entry.head };
    }
    case 'setPasses':
      return { ...state, passes: action.passes };
    case 'setSpeed':
      return { ...state, speed: action.speed, ...again(state) };
    case 'setClick':
      return { ...state, click: action.click, ...again(state) };
    case 'setLeadIn':
      return { ...state, leadIn: action.leadIn, ...again(state) };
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

/**
 * While playing, the current pass started again: a new pass, lit nothing
 * until its first note is heard after its count-in. Otherwise no change.
 */
function again(state: PlayerState): Partial<PlayerState> {
  return playing(state) ? { head: null, pass: state.pass + 1 } : {};
}

/** The state stopped on its (new) group's first pass, with a new pass. */
function restart(state: PlayerState): PlayerState {
  return { ...state, status: 'stopped', played: 0, head: null, pass: state.pass + 1 };
}

/** The state moved to a group, from its first pass: started there when playing. */
function moveTo(state: PlayerState, series: number, group: number): PlayerState {
  return { ...state, series, group, played: 0, head: null, pass: playing(state) ? state.pass + 1 : state.pass };
}

/**
 * The run of groups the state plays: in the program its series', à la carte
 * the parameters' exercise's, a bar a group; each carries its own key.
 */
export function groups(state: PlayerState, range: PitchRange): BarGroup[] {
  return state.mode === 'a-la-carte'
    ? barGroups(generateExercise(state.params, state.seed, range))
    : seriesGroups(state.series, state.seed, range);
}

/** The pass being played of the group: Listen or Your turn, in turn. */
export function practice(state: PlayerState): Pass {
  return practicePass(state.played);
}

/** The sounding pitch of the note at a cursor in the state's group. */
export function soundAt(state: PlayerState, range: PitchRange, cursor: Cursor): number {
  const note = groups(state, range)[state.group].phrase.bars[cursor.bar][cursor.note];
  return soundingPitch(midiNumber(note.pitch!), piano.transposition);
}

/** How many of a pass's entries, in time order, are due `position` seconds into the pass: each is due from its time on. */
export function reached(entries: Entry[], position: number): number {
  const next = entries.findIndex((e) => e.at > position + EPSILON);
  return next === -1 ? entries.length : next;
}

/** The beats a minute of a group's time signature's beat unit at the state's speed. */
function bpm(state: PlayerState, group: BarGroup): number {
  // The core counts beats of the time signature's beat unit; the speed is in quarters, so an eighth beat is twice as fast.
  return BASE_BPM * state.speed * (group.phrase.time.beatUnit / 4);
}

/** The beats of the count-in before each pass of a group, for the state's lead-in. */
function leadIn(state: PlayerState, group: BarGroup): number {
  return leadInBeats(group.phrase.time, state.leadIn);
}

/**
 * The beats of the group's bars elapsed `position` seconds into the current
 * pass, up to the group's beats: where the rhythm graph is played to. Negative
 * through the count-in, which comes before the bars. None when not playing, or
 * before the pass is heard.
 */
export function playhead(state: PlayerState, range: PitchRange, position: number): number | null {
  if (!playing(state) || position < 0) return null;
  const group = groups(state, range)[state.group];
  const { time, bars } = group.phrase;
  return Math.min((position * bpm(state, group)) / 60 - leadIn(state, group), bars.length * time.beats);
}

/** Beats into the bars the count-in digit takes to fade, once the bars begin. */
export const DIGIT_FADE = 0.35;

/**
 * The count-in digit `position` seconds into the current pass: the count whose
 * click has been heard (in 4/4, 1 2 3 4, or 3 4) and the beats `since` it,
 * the last count kept DIGIT_FADE beats into the bars as it fades. None outside
 * the count-in.
 */
export function countIn(
  state: PlayerState,
  range: PitchRange,
  position: number,
): { count: number; since: number } | null {
  const beat = playhead(state, range, position);
  if (beat === null || beat >= DIGIT_FADE) return null;
  const { beats } = groups(state, range)[state.group].phrase.time;
  const heard = Math.min(Math.floor(beat), -1);
  return { count: beats + 1 + heard, since: beat - heard };
}

/**
 * The current pass, in time order, as the core's `passEvents` gives it for
 * the pass's phase: only with the click on, the count-in's clicks and a click
 * on every beat of the bars, the count-in otherwise silent; the notes sounding
 * only in Listen, the heads lit in both passes, then the end. Played at the
 * state's speed.
 */
export function timeline(state: PlayerState, instrument: Instrument, range: PitchRange): Entry[] {
  if (!playing(state)) return [];
  const group = groups(state, range)[state.group];
  const { phase } = practice(state);
  const events = passEvents(group.phrase, phase, state.click, instrument.transposition, bpm(state, group), leadIn(state, group));
  const { pass } = state;
  const entry = (at: number, fields: Partial<Entry>): Entry => ({
    at,
    pass,
    sound: null,
    head: null,
    end: false,
    ...fields,
  });
  return [
    ...events.clicks.map((c) => entry(c.start, { sound: { kind: 'click', accent: c.accent } })),
    ...events.notes.map((n) => entry(n.start, { sound: { kind: 'note', midi: n.midi } })),
    ...events.heads.map((h) => entry(h.start, { head: { bar: h.bar, note: h.note } })),
  ]
    .sort((a, b) => a.at - b.at)
    .concat(entry(events.end, { end: true }));
}
