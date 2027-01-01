import {
  add,
  barGroups,
  curriculum,
  duration,
  generateExercise,
  leadInBeats,
  midiNumber,
  nextGroup,
  noteDuration,
  passEvents,
  piano,
  practicePass,
  programGroups,
  seriesGroups,
  songIn,
  songs,
  soundingPitch,
  type BarGroup,
  type ExerciseParams,
  type Instrument,
  type LeadIn,
  type Pass,
  type Phase,
  type Phrase,
  type PitchRange,
  type Program,
  type ProgramSeries,
} from '@cnt/core';

import type { Mode } from '@/settings/settingsStore';

// The exercise player as a plain state machine: it plays a bar group pass
// after pass, Listen then Your turn, as the core's practice recipe gives them. `reduce` is
// pure; the screen sounds each entry of a pass's `timeline` on the audio
// clock and, as that clock reaches it (`reached`), dispatches it back as a
// `tick`. Every play, move and change of speed starts a new pass, so a tick
// from an earlier pass is ignored. A touched note leaves playing for Manual
// Touch, where any note is touched in any order, until Play. The program's
// place may be a song after its series, played whole as one group: its melody
// alone, sounding in Listen and played by the student in Your turn, its heads
// lit in both. A pass of a song is a run from
// its first bar to its last after its count-in, or after Back from two bars
// before the bar heard; a series and à la carte are played in groups. A rest lights nothing
// through its time; a tied note's heads are lit once, at its attack, and stay
// lit through the note it is tied to.
//
// The rhythm is fixed, as above, or adaptive (the operator's choice of
// 2026-12-07): an adaptive Your turn has no clock and nothing in its timeline,
// no count-in and no click. It stands on the pass's first note,
// lit, and each note played that is exactly that note's pitch, alone, moves it
// to the next, rests and a tied note's continuation passed over; after the last
// the pass ends as a fixed one does. Listen is always fixed.
//
// A teacher's program (session 130) is played as the training program is, by
// its own series: a Bars series a bar a group, a Score series two bars a group,
// each moved by whole octaves into the range played, with the series' own
// passes; Next and Back pass over a series that fits no octave of the
// instrument.

/** Stopped, playing (Play mode), paused, or in Manual Touch (`touch`): no pass played, the touched note lit. */
export type Status = 'stopped' | 'playing' | 'paused' | 'touch';
/** A note of the group's bars. */
export type Cursor = { bar: number; note: number };

/** A group the player plays: an exercise's bars, or a song's whole melody. */
export type Group = BarGroup;

/** The counts of Listen-and-Your-turn pairs the loop button steps through: null loops until Next. */
export const PASS_COUNTS = [null, 1, 2, 5, 10] as const;
export type PassCount = (typeof PASS_COUNTS)[number];

/** The speeds the learner picks from, each scaling the tempo: 1 plays at BASE_BPM. */
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Quarter-note beats a minute for a pass at 1x. */
export const BASE_BPM = 60;

/** Your turn on the clock, or waiting on each note in turn. */
export type Rhythm = 'fixed' | 'adaptive';

export interface PlayerState {
  status: Status;
  /** The training program's series, the learner's own parameters (à la carte), or the teacher's program's series. */
  mode: Mode;
  /** The teacher's program open, or none: its series are played in the teacher's mode, `series` its X: number. */
  program: Program | null;
  /** The parameters the exercise is generated from in à la carte. */
  params: ExerciseParams;
  series: number;
  /** In the program, the song played after the series, or none. */
  song: string | null;
  /** The group played, from 0: of the series' run in the program (a song is one group), of the exercise's à la carte. */
  group: number;
  /** The bar, from 0, a pass of a song starts from: its first unless Back has moved it; always 0 in a group. */
  from: number;
  /** The song's key, by tonic: the instrument's first beginner key when the instrument does not offer it. */
  songKey: string;
  /** The instrument a song is moved for: its range and keys decide the song's octave and keys. */
  instrument: Instrument;
  /** The range the student plays in, apart from the instrument's own (Touch's), else none: the exercises and a song lie in it. */
  partRange?: PitchRange;
  /** The pack's staff, its outer lines' pitches: a song is placed with the most notes on it. None places it nearest its written octave. */
  staff?: PitchRange;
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
  /** How Your turn keeps time: on the clock, or waiting on each note in turn. */
  rhythm: Rhythm;
  /** The note whose heads are lit, or none; in an adaptive Your turn the note waited for. */
  head: Cursor | null;
  /** Counts the passes started, so the screen knows when to run a new timeline. */
  pass: number;
}

/**
 * What an entry sounds: a note, with its written length in seconds at the pace played (which holds a sustained
 * instrument's note, the recorder's, session 122), or a metronome click.
 */
export type Sound = { kind: 'note'; midi: number; length: number } | { kind: 'click'; accent: boolean };

/** One thing due in a pass: what to sound, the head lit from then, a rest that unlights it, or the pass's end. */
export interface Entry {
  /** Seconds from the start of the pass. */
  at: number;
  pass: number;
  sound: Sound | null;
  head: Cursor | null;
  /** A rest of the group starts: its head is unlit until the next note. */
  rest?: true;
  end: boolean;
}

export type Action =
  | { type: 'play' }
  | { type: 'pause' }
  /** A tap on the pass's words: stopped, from any status, on the group's other pass, Listen or Your turn. */
  | { type: 'togglePass' }
  /** A note touched: into Manual Touch, from any status, the note lit. */
  | { type: 'replayNote'; cursor: Cursor }
  /** Back a group, or in a song two bars before `bar`, the bar the playhead is in (from 0), while one is heard. */
  | { type: 'back'; bar?: number }
  | { type: 'toStart' }
  | { type: 'next' }
  | { type: 'tick'; entry: Entry }
  | { type: 'setPasses'; passes: PassCount }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'setClick'; click: boolean }
  | { type: 'setLeadIn'; leadIn: LeadIn }
  | { type: 'setRhythm'; rhythm: Rhythm }
  /** The sounding pitches of one strike or pluck of the instrument played: in an adaptive Your turn, the note waited for or not. */
  | { type: 'played'; midis: number[] }
  | { type: 'newSeed'; seed: number }
  /** To a group of a series of the program, or with `song` of the song after it; in the teacher's program by X: number. */
  | { type: 'goTo'; series: number; group: number; song?: string | null }
  | { type: 'setMode'; mode: Mode }
  /** Another teacher's program, or none, on the given series (by X: number) and group. */
  | { type: 'setProgram'; program: Program | null; series: number; group: number }
  | { type: 'setParams'; params: ExerciseParams }
  | { type: 'setSongKey'; key: string }
  | { type: 'setInstrument'; instrument: Instrument; partRange?: PitchRange }
  /** Another pack's staff, by its outer lines' pitches. */
  | { type: 'setStaff'; staff?: PitchRange };

/**
 * The written range exercises are drawn from: C4 to C6, two octaves centred
 * on the Kite staff's midpoint (C5), as the operator chose for series 1.
 */
export const RANGE: PitchRange = { lowest: 60, highest: 84 };

/**
 * The exercises' range on an instrument: RANGE kept to what it plays, so every note has a fingering, and to the
 * range the student plays in where one is given.
 */
export function spanOf(instrument: Instrument, partRange: PitchRange = instrument.range): PitchRange {
  return {
    lowest: Math.max(RANGE.lowest, instrument.range.lowest, partRange.lowest),
    highest: Math.min(RANGE.highest, instrument.range.highest, partRange.highest),
  };
}

/** Seconds below which two times computed different ways are the same time. */
const EPSILON = 1e-9;

/**
 * Stopped on the group's first pass, looping until Next, in the given mode
 * (the program unless given) on the given series (1 unless given) and group
 * (its first unless given), or the given song after it, with the given à la
 * carte parameters (series 1's preset unless given), at the given speed (1x
 * unless given), with the click off unless turned on and a full bar's
 * count-in unless given, in the given rhythm (fixed unless given); a song in
 * the given key (the instrument's first unless given) on the given instrument
 * (the piano unless given), the student playing in the given range (the
 * instrument's unless given), placed on the given staff (none unless given);
 * the given teacher's program open (none unless given).
 */
export function initialState(
  seed: number,
  {
    speed = 1,
    click = false,
    leadIn = 'full',
    rhythm = 'fixed',
    mode = 'program',
    params,
    series = 1,
    song = null,
    group = 0,
    instrument = piano,
    partRange,
    songKey = instrument.keys[0],
    staff,
    program = null,
  }: {
    speed?: Speed;
    click?: boolean;
    leadIn?: LeadIn;
    rhythm?: Rhythm;
    mode?: Mode;
    params?: ExerciseParams;
    series?: number;
    song?: string | null;
    group?: number;
    instrument?: Instrument;
    partRange?: PitchRange;
    songKey?: string;
    staff?: PitchRange;
    program?: Program | null;
  } = {},
): PlayerState {
  return {
    status: 'stopped',
    mode,
    program,
    params: params ?? curriculum.series[0].params,
    series,
    song,
    group,
    from: 0,
    songKey,
    instrument,
    partRange,
    staff,
    seed,
    played: 0,
    passes: null,
    speed,
    click,
    leadIn,
    rhythm,
    head: null,
    pass: 0,
  };
}

/** Nothing lit. */
const UNLIT = { head: null };

/**
 * The instrument's keys in which the song with its id fits, in `partRange` where one is given: all of them with no
 * song.
 */
export function songKeys(song: string | null, instrument: Instrument, partRange?: PitchRange): string[] {
  return song ? [...fittingKeys(song, instrument, partRange)] : [...instrument.keys];
}

/** A function keeping its last answer for the same arguments, by identity: a song's are asked for on every frame. */
function lastOf<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  let last: { args: A; answer: R } | undefined;
  return (...args) => {
    if (!last || args.length !== last.args.length || args.some((a, i) => a !== last!.args[i])) {
      last = { args, answer: fn(...args) };
    }
    return last.answer;
  };
}

const fittingKeys = lastOf((song: string, instrument: Instrument, partRange?: PitchRange) =>
  instrument.keys.filter((key) => {
    try {
      songIn(song, key, instrument, undefined, partRange);
      return true;
    } catch {
      return false;
    }
  }),
);

/** songIn, its last song kept. */
const movedSong = lastOf(songIn);

/** The song's key on the state's instrument: the kept key if the song fits in it, else the first that does. */
export function songKeyOf(state: PlayerState): string {
  const keys = songKeys(state.song, state.instrument, state.partRange);
  return keys.includes(state.songKey) ? state.songKey : keys[0];
}

const playing = (state: PlayerState) => state.status === 'playing';

/** Whether the state's pass is an adaptive Your turn: no clock, waiting on each note in turn. */
export function adaptive(state: PlayerState): boolean {
  return state.rhythm === 'adaptive' && practice(state).phase === 'your-turn';
}

export function reduce(state: PlayerState, action: Action): PlayerState {
  const next = act(state, action);
  // An adaptive Your turn being played stands on its first note, lit, from its start.
  if (!playing(next) || !adaptive(next) || next.head !== null) return next;
  return { ...next, head: struck(next)[0]?.cursor ?? null };
}

function act(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'play':
      return playing(state) ? state : { ...state, status: 'playing', ...UNLIT, pass: state.pass + 1 };
    case 'pause':
      return playing(state) ? { ...state, status: 'paused', pass: state.pass + 1 } : state;
    case 'togglePass': {
      // The round's next pass, after its last its first (of the pair, Listen and Your turn, the other): Play plays
      // it, and the loop carries on from it.
      const round = phases(state).length;
      const at = state.played % round;
      return {
        ...state,
        status: 'stopped',
        played: at < round - 1 ? state.played + 1 : state.played - at,
        ...UNLIT,
        pass: state.pass + 1,
      };
    }
    case 'replayNote':
      // A new pass, so nothing more of the one playing is heard or lit; Play plays it again from its count-in.
      return { ...state, status: 'touch', head: action.cursor, pass: state.pass + 1 };
    case 'back': {
      // In a song, two bars before the bar heard (or stopped, the bar it starts from), never before its first.
      if (inSong(state)) return startFrom(state, Math.max(0, (action.bar ?? state.from) - 2));
      if (state.group > 0) return moveTo(state, state.series, state.group - 1, state.song);
      if (state.mode === 'a-la-carte') return state;
      if (state.mode === 'teacher') {
        // Back into the last group of the series before that fits.
        const before = fitsAround(state, -1);
        return before ? moveTo(state, before.number, count({ ...state, series: before.number }) - 1, null) : state;
      }
      // Back from a song's first group into its series' last.
      if (state.song) return moveTo(state, state.series, count({ ...state, song: null }) - 1, null);
      // Back from a series' first group into the song after the series before, else that series' last.
      const before = curriculum.series[curriculum.series.findIndex((s) => s.id === state.series) - 1];
      if (!before) return state;
      const song = songs.find((s) => s.after === before.id)?.id ?? null;
      return moveTo(state, before.id, count({ ...state, series: before.id, song }) - 1, song);
    }
    case 'toStart':
      if (inSong(state)) return startFrom(state, 0);
      return state.group > 0 ? moveTo(state, state.series, 0, state.song) : state;
    case 'next': {
      if (state.mode === 'a-la-carte') {
        return state.group + 1 < count(state) ? moveTo(state, state.series, state.group + 1, state.song) : state;
      }
      if (state.mode === 'teacher') {
        // On through the series, then into the next series that fits.
        if (state.group + 1 < count(state)) return moveTo(state, state.series, state.group + 1, null);
        const after = fitsAround(state, 1);
        return after ? moveTo(state, after.number, 0, null) : state;
      }
      // On through the series, into the song after it if one is, then into the next series' first group.
      const next = nextGroup(state.series, state.group, count(state), state.song ?? undefined);
      return next ? moveTo(state, next.series, next.group, next.song ?? null) : state;
    }
    case 'tick': {
      const { entry } = action;
      if (entry.pass !== state.pass || !playing(state)) return state;
      if (entry.end) return ended(state);
      if (entry.rest) return { ...state, head: null };
      return entry.head === null ? state : { ...state, head: entry.head };
    }
    case 'played': {
      // The note waited for, alone, moves it on; anything else changes nothing.
      const { head } = state;
      if (!playing(state) || !adaptive(state) || head === null) return state;
      if (action.midis.length !== 1 || action.midis[0] !== soundAt(state, spanOf(state.instrument, state.partRange), head)) return state;
      const notes = struck(state);
      const at = notes.findIndex((n) => n.cursor.bar === head.bar && n.cursor.note === head.note);
      const next = notes[at + 1];
      return next ? { ...state, head: next.cursor } : ended(state);
    }
    case 'setPasses':
      return { ...state, passes: action.passes };
    case 'setSpeed':
      return { ...state, speed: action.speed, ...again(state) };
    case 'setClick':
      return { ...state, click: action.click, ...again(state) };
    case 'setLeadIn':
      return { ...state, leadIn: action.leadIn, ...again(state) };
    case 'setRhythm':
      return { ...state, rhythm: action.rhythm, ...again(state) };
    case 'newSeed':
      return restart({ ...state, seed: action.seed, group: 0 });
    case 'goTo':
      return restart({ ...state, series: action.series, song: action.song ?? null, group: action.group });
    case 'setMode':
      return restart({ ...state, mode: action.mode, group: 0 });
    case 'setProgram':
      return restart({ ...state, program: action.program, series: action.series, song: null, group: action.group });
    case 'setParams':
      return restart({ ...state, params: action.params, group: 0 });
    // A new key, instrument or staff can mean other notes: the lit note, of the old ones, is cleared, playing or not.
    case 'setSongKey':
      return { ...state, songKey: action.key, ...UNLIT, ...again(state) };
    case 'setInstrument':
      return { ...state, instrument: action.instrument, partRange: action.partRange, ...UNLIT, ...again(state) };
    case 'setStaff':
      return { ...state, staff: action.staff, ...UNLIT, ...again(state) };
  }
}

/**
 * The pass played to its end: on to the group's next pass, or with a count
 * set, stopped on the group once it has played its pairs; a song's next pass
 * from its first bar.
 */
function ended(state: PlayerState): PlayerState {
  const played = state.played + 1;
  const done = state.passes !== null && played >= phases(state).length * state.passes;
  return done
    ? { ...state, status: 'stopped', played: 0, from: 0, ...UNLIT, pass: state.pass + 1 }
    : { ...state, played, from: 0, ...UNLIT, pass: state.pass + 1 };
}

/**
 * The notes struck in the pass heard, in order, rests and a tied note's
 * continuation passed over: each its cursor, naming a song's whole bars, and
 * its start in beats from the group's first bar.
 */
function struck(state: PlayerState): { cursor: Cursor; beat: number }[] {
  const { time, bars } = heard(state, spanOf(state.instrument, state.partRange)).phrase;
  const notes: { cursor: Cursor; beat: number }[] = [];
  let elapsed = duration(0, 1);
  let tied = false;
  bars.forEach((bar, b) =>
    bar.forEach((n, note) => {
      if (n.pitch !== null && !tied) {
        const beat = state.from * time.beats + (elapsed.num * time.beatUnit) / elapsed.den;
        notes.push({ cursor: { bar: state.from + b, note }, beat });
      }
      tied = n.tie;
      elapsed = add(elapsed, noteDuration(n));
    }),
  );
  return notes;
}

/**
 * A song's pass from its first bar; while playing, the current pass started
 * again: a new pass, lit nothing until its first note is heard after its
 * count-in.
 */
function again(state: PlayerState): Partial<PlayerState> {
  return playing(state) ? { from: 0, ...UNLIT, pass: state.pass + 1 } : { from: 0 };
}

/** The state stopped on its (new) group's first pass, with a new pass. */
function restart(state: PlayerState): PlayerState {
  return { ...state, status: 'stopped', played: 0, from: 0, ...UNLIT, pass: state.pass + 1 };
}

/** The state moved to a group of a series or its song, from its first pass: started there when playing. */
function moveTo(state: PlayerState, series: number, group: number, song: string | null): PlayerState {
  return { ...state, series, song, group, played: 0, from: 0, ...UNLIT, pass: playing(state) ? state.pass + 1 : state.pass };
}

/** Whether the state plays a song of the program, whole. */
const inSong = (state: PlayerState) => state.mode === 'program' && state.song !== null;

/** The song's pass from bar `from`, the same pass: started there again when playing, nothing lit; else just moved. */
function startFrom(state: PlayerState, from: number): PlayerState {
  if (!playing(state)) return from === state.from ? state : { ...state, from, ...UNLIT };
  return { ...state, from, ...UNLIT, pass: state.pass + 1 };
}

/** How many groups the state's run has: it does not depend on the range, so the player's own range gives it. */
function count(state: PlayerState): number {
  return groups(state, RANGE).length;
}

/**
 * The run of groups the state plays: in the program its series', a bar a
 * group, or its song as one group, its whole melody in the song's key for the
 * instrument, placed on the staff; à la carte the parameters' exercise's, a
 * bar a group. Each carries its own key.
 */
export function groups(state: PlayerState, range: PitchRange): Group[] {
  if (state.mode === 'a-la-carte') return barGroups(generateExercise(state.params, state.seed, range));
  const series = teacherSeries(state);
  if (series) {
    try {
      return programGroups(series, state.instrument, state.staff, state.partRange);
    } catch {
      // A series no octave fits, which Next and Back pass over: in its written octave.
      return barGroups(series.phrase, series.kind === 'bars' ? 1 : 2);
    }
  }
  if (!state.song) return seriesGroups(state.series, state.seed, range);
  return [{ phrase: movedSong(state.song, songKeyOf(state), state.instrument, state.staff, state.partRange), bar: 1 }];
}

/** What a pass plays: the state's group, a song's from the bar the pass starts from. */
function heard(state: PlayerState, range: PitchRange): Group {
  const group = groups(state, range)[state.group];
  if (state.from === 0) return group;
  return { phrase: { ...group.phrase, bars: group.phrase.bars.slice(state.from) }, bar: group.bar + state.from };
}

/** Each phase's instruction, as the core's practice recipe words it. */
const PHASE_WORDS = new Map([0, 1].map((k) => [practicePass(k).phase, practicePass(k).words]));

/** The teacher's program's series played, in the teacher's mode, or none. */
function teacherSeries(state: PlayerState): ProgramSeries | undefined {
  return state.mode === 'teacher' ? state.program?.series.find((s) => s.number === state.series) : undefined;
}

/** The passes of a round of the group, in order: a teacher's series' own, else the core's recipe's. */
function phases(state: PlayerState): Phase[] {
  return teacherSeries(state)?.passes ?? [0, 1].map((k) => practicePass(k).phase);
}

/** The pass being played of the group: Listen or Your turn, in turn, or in a teacher's series its own passes'. */
export function practice(state: PlayerState): Pass {
  const series = teacherSeries(state);
  if (!series) return practicePass(state.played);
  const phase = series.passes[state.played % series.passes.length];
  return { phase, words: PHASE_WORDS.get(phase) ?? phase };
}

/**
 * Whether each series of a teacher's program fits the instrument, played in the given range (the instrument's unless
 * given): its X: number, and the reason it does not fit, in the core's words, or null.
 */
export function programFit(program: Program, instrument: Instrument, partRange?: PitchRange): { number: number; reason: string | null }[] {
  return program.series.map((series) => {
    try {
      programGroups(series, instrument, undefined, partRange);
      return { number: series.number, reason: null };
    } catch (error) {
      return { number: series.number, reason: error instanceof Error ? error.message : String(error) };
    }
  });
}

/** The nearest series of the teacher's program after (1) or before (-1) the one played that fits the instrument. */
function fitsAround(state: PlayerState, way: 1 | -1): ProgramSeries | undefined {
  if (!state.program) return undefined;
  const all = state.program.series;
  const fit = programFit(state.program, state.instrument, state.partRange);
  const at = all.findIndex((s) => s.number === state.series);
  for (let i = at + way; i >= 0 && i < all.length; i += way) if (fit[i].reason === null) return all[i];
  return undefined;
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

/** The beats of the pass's bars elapsed `position` seconds into it, up to their end; negative through the count-in. */
function passBeat(state: PlayerState, range: PitchRange, position: number): number | null {
  if (!playing(state) || position < 0) return null;
  const group = heard(state, range);
  const { time, bars } = group.phrase;
  return Math.min((position * bpm(state, group)) / 60 - leadIn(state, group), bars.length * time.beats);
}

/**
 * The beats of the group's bars elapsed `position` seconds into the current
 * pass, up to the group's beats: where a song's tape is played to, counted
 * from a song's first bar when the pass starts from a later one. Before the
 * bars the pass starts from through the count-in. None when not playing, or
 * before the pass is heard. In an adaptive Your turn, whatever the clock, the
 * start of the note waited for.
 */
export function playhead(state: PlayerState, range: PitchRange, position: number): number | null {
  if (playing(state) && adaptive(state)) {
    const { head } = state;
    return struck(state).find((n) => n.cursor.bar === head?.bar && n.cursor.note === head.note)?.beat ?? null;
  }
  const beat = passBeat(state, range, position);
  if (beat === null) return null;
  return beat + state.from * groups(state, range)[state.group].phrase.time.beats;
}

/** Beats into the bars the count-in digit takes to fade, once the bars begin. */
export const DIGIT_FADE = 0.35;

/**
 * The count-in digit `position` seconds into the current pass: the count whose
 * click has been heard (in 4/4, 1 2 3 4, or 3 4) and the beats `since` it,
 * the last count kept DIGIT_FADE beats into the bars as it fades. None outside
 * the count-in, and none in an adaptive Your turn, which has none.
 */
export function countIn(
  state: PlayerState,
  range: PitchRange,
  position: number,
): { count: number; since: number } | null {
  if (adaptive(state)) return null;
  const beat = passBeat(state, range, position);
  if (beat === null || beat >= DIGIT_FADE) return null;
  const { beats } = groups(state, range)[state.group].phrase.time;
  const heard = Math.min(Math.floor(beat), -1);
  return { count: beats + 1 + heard, since: beat - heard };
}

/**
 * The current pass, in time order, as the core's `passEvents` gives it for
 * the pass's phase: only with the click on, the count-in's clicks and a click
 * on every beat of the bars, the count-in otherwise silent; the notes sounding
 * only in Listen, the heads lit in both passes, each rest unlighting its head
 * from the rest's start, then the end. Played at the
 * state's speed; a song's from the bar the pass starts from to its last, its
 * heads naming the whole song's bars. Nothing in an adaptive Your turn, which
 * has no clock.
 */
export function timeline(state: PlayerState, instrument: Instrument, range: PitchRange): Entry[] {
  if (!playing(state) || adaptive(state)) return [];
  const group = heard(state, range);
  const { from } = state;
  const { phase } = practice(state);
  const pace = [instrument.transposition, bpm(state, group), leadIn(state, group)] as const;
  const events = passEvents(group.phrase, phase, state.click, ...pace);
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
    ...events.notes.map((n) => entry(n.start, { sound: { kind: 'note', midi: n.midi, length: n.duration } })),
    ...events.heads.map((h) => entry(h.start, { head: { bar: from + h.bar, note: h.note } })),
    ...restStarts(group.phrase, pace[1], pace[2]).map((at) => entry(at, { rest: true })),
  ]
    .sort((a, b) => a.at - b.at)
    .concat(entry(events.end, { end: true }));
}

/**
 * When each rest of the phrase starts, in seconds from the start of a pass at
 * `bpm` beats of its beat unit with `leadIn` beats of count-in before its bars,
 * timed as the core's phraseEvents times the notes.
 */
function restStarts(phrase: Phrase, bpm: number, leadIn: number): number[] {
  const starts: number[] = [];
  let elapsed = duration(0, 1);
  for (const note of phrase.bars.flat()) {
    if (note.pitch === null) starts.push(((leadIn + (elapsed.num * phrase.time.beatUnit) / elapsed.den) * 60) / bpm);
    elapsed = add(elapsed, noteDuration(note));
  }
  return starts;
}
