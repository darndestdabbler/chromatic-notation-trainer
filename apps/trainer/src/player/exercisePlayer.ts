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
  seriesGroups,
  songIn,
  songParts,
  songs,
  soundingPitch,
  type BarGroup,
  type ExerciseParams,
  type Instrument,
  type LeadIn,
  type Part,
  type Pass,
  type Phrase,
  type PitchRange,
} from '@cnt/core';

import type { Mode } from '@/settings/settingsStore';

// The exercise player as a plain state machine: it plays a bar group pass
// after pass, Listen then Your turn, as the core's practice recipe gives them. `reduce` is
// pure; the screen sounds each entry of a pass's `timeline` on the audio
// clock and, as that clock reaches it (`reached`), dispatches it back as a
// `tick`. Every play, move and change of speed starts a new pass, so a tick
// from an earlier pass is ignored. A touched note leaves playing for Manual
// Touch, where any note is touched in any order, until Play. The program's
// place may be a song after its series, played whole as one group: the
// student's part with the app's voice (the melody, or for the Melody part the
// roots), the app's voice sounding in both passes and the student's part only
// in Listen, the student's heads lit in both. A pass of a song is a run from
// its first bar to its last after its count-in, or after Back from two bars
// before the bar heard; a series and à la carte are played in groups. A rest lights nothing
// through its time; a tied note's heads are lit once, at its attack, and stay
// lit through the note it is tied to.
//
// The rhythm is fixed, as above, or adaptive (the operator's choice of
// 2026-12-07): an adaptive Your turn has no clock and nothing in its timeline,
// no count-in, no click and no song melody. It stands on the pass's first note,
// lit, and each note played that is exactly that note's pitch, alone, moves it
// to the next, rests and a tied note's continuation passed over; after the last
// the pass ends as a fixed one does. Listen is always fixed.

/** Stopped, playing (Play mode), paused, or in Manual Touch (`touch`): no pass played, the touched note lit. */
export type Status = 'stopped' | 'playing' | 'paused' | 'touch';
/** A note of the group: of its bars, or with `melody` of a song's melody. */
export type Cursor = { bar: number; note: number; melody?: boolean };

/** A group the player plays: an exercise's bars, or a song's part with its melody's same bars. */
export type Group = BarGroup & { melody?: Phrase };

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
  /** The training program's series, or the learner's own parameters (à la carte). */
  mode: Mode;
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
  /** The student's part of the song. */
  songPart: Part;
  /** The instrument a song is moved for: its range and keys decide the song's octave and keys. */
  instrument: Instrument;
  /** The range the student plays in, apart from the instrument's own (Touch's), else none: the exercises and a song's part lie in it. */
  partRange?: PitchRange;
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
  /** The note whose heads are lit, or none: of the group's bars (a song's part), or the touched melody note; in an adaptive Your turn the note waited for. */
  head: Cursor | null;
  /** A song's melody note whose heads are lit in a pass, or none. */
  melodyHead: Cursor | null;
  /** Counts the passes started, so the screen knows when to run a new timeline. */
  pass: number;
}

export type Sound = { kind: 'note'; midi: number } | { kind: 'click'; accent: boolean };

/** One thing due in a pass: what to sound, the head lit from then, a rest of the part that unlights it, or the pass's end. */
export interface Entry {
  /** Seconds from the start of the pass. */
  at: number;
  pass: number;
  sound: Sound | null;
  head: Cursor | null;
  /** A rest of the group's part starts: its head is unlit until the next note. */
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
  /** To a group of a series of the program, or with `song` of the song after it. */
  | { type: 'goTo'; series: number; group: number; song?: string | null }
  | { type: 'setMode'; mode: Mode }
  | { type: 'setParams'; params: ExerciseParams }
  | { type: 'setSongKey'; key: string }
  | { type: 'setSongPart'; part: Part }
  | { type: 'setInstrument'; instrument: Instrument; partRange?: PitchRange };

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
 * the given key and part (the instrument's first key and the root unless
 * given) on the given instrument (the piano unless given), the student
 * playing in the given range (the instrument's unless given).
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
    songPart = 'root',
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
    songPart?: Part;
  } = {},
): PlayerState {
  return {
    status: 'stopped',
    mode,
    params: params ?? curriculum.series[0].params,
    series,
    song,
    group,
    from: 0,
    songKey,
    songPart,
    instrument,
    partRange,
    seed,
    played: 0,
    passes: null,
    speed,
    click,
    leadIn,
    rhythm,
    head: null,
    melodyHead: null,
    pass: 0,
  };
}

/** Nothing lit. */
const UNLIT = { head: null, melodyHead: null };

/**
 * The instrument's keys in which the song with its id and the part fit, the part in `partRange` where one is given:
 * all of them with no song.
 */
export function songKeys(song: string | null, part: Part, instrument: Instrument, partRange?: PitchRange): string[] {
  return song ? [...fittingKeys(song, part, instrument, partRange)] : [...instrument.keys];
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

const fittingKeys = lastOf((song: string, part: Part, instrument: Instrument, partRange?: PitchRange) =>
  instrument.keys.filter((key) => {
    try {
      movedSong(song, key, part, instrument, partRange);
      return true;
    } catch {
      return false;
    }
  }),
);

/** songIn, its last song kept. */
const movedSong = lastOf(songIn);

/** The song's key on the state's instrument: the kept key if the song and part fit in it, else the first that does. */
export function songKeyOf(state: PlayerState): string {
  const keys = songKeys(state.song, songPartOf(state), state.instrument, state.partRange);
  return keys.includes(state.songKey) ? state.songKey : keys[0];
}

/** The student's part of the state's song: the kept part if the song offers it, else its root. */
export function songPartOf(state: PlayerState): Part {
  return state.song && songParts(state.song).includes(state.songPart) ? state.songPart : 'root';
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
    case 'togglePass':
      // The other pass of the pair, Listen and Your turn: Play plays it, and the loop carries on from it.
      return {
        ...state,
        status: 'stopped',
        played: state.played % 2 === 0 ? state.played + 1 : state.played - 1,
        ...UNLIT,
        pass: state.pass + 1,
      };
    case 'replayNote': {
      // A new pass, so nothing more of the one playing is heard or lit; Play plays it again from its count-in.
      const { melody, ...cursor } = action.cursor;
      const lit = melody ? { head: null, melodyHead: cursor } : { head: cursor, melodyHead: null };
      return { ...state, status: 'touch', ...lit, pass: state.pass + 1 };
    }
    case 'back': {
      // In a song, two bars before the bar heard (or stopped, the bar it starts from), never before its first.
      if (inSong(state)) return startFrom(state, Math.max(0, (action.bar ?? state.from) - 2));
      if (state.group > 0) return moveTo(state, state.series, state.group - 1, state.song);
      if (state.mode === 'a-la-carte') return state;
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
      // On through the series, into the song after it if one is, then into the next series' first group.
      const next = nextGroup(state.series, state.group, count(state), state.song ?? undefined);
      return next ? moveTo(state, next.series, next.group, next.song ?? null) : state;
    }
    case 'tick': {
      const { entry } = action;
      if (entry.pass !== state.pass || !playing(state)) return state;
      if (entry.end) return ended(state);
      if (entry.rest) return { ...state, head: null };
      if (entry.head === null) return state;
      const { melody, ...head } = entry.head;
      return melody ? { ...state, melodyHead: head } : { ...state, head };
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
    case 'setParams':
      return restart({ ...state, params: action.params, group: 0 });
    // A new key, part or instrument can mean other notes: the lit note, of the old ones, is cleared, playing or not.
    case 'setSongKey':
      return { ...state, songKey: action.key, ...UNLIT, ...again(state) };
    case 'setSongPart':
      return { ...state, songPart: action.part, ...UNLIT, ...again(state) };
    case 'setInstrument':
      return { ...state, instrument: action.instrument, partRange: action.partRange, ...UNLIT, ...again(state) };
  }
}

/**
 * The pass played to its end: on to the group's next pass, or with a count
 * set, stopped on the group once it has played its pairs; a song's next pass
 * from its first bar.
 */
function ended(state: PlayerState): PlayerState {
  const played = state.played + 1;
  const done = state.passes !== null && played >= 2 * state.passes;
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
 * group, or its song as one group, the whole part with the whole melody in
 * the song's key for the instrument; à la carte the parameters' exercise's,
 * a bar a group. Each carries its own key.
 */
export function groups(state: PlayerState, range: PitchRange): Group[] {
  if (state.mode === 'a-la-carte') return barGroups(generateExercise(state.params, state.seed, range));
  if (!state.song) return seriesGroups(state.series, state.seed, range);
  const { part, melody } = movedSong(state.song, songKeyOf(state), songPartOf(state), state.instrument, state.partRange);
  return [{ phrase: part, bar: 1, melody }];
}

/** What a pass plays: the state's group, a song's from the bar the pass starts from. */
function heard(state: PlayerState, range: PitchRange): Group {
  const group = groups(state, range)[state.group];
  if (state.from === 0) return group;
  const from = (phrase: Phrase) => ({ ...phrase, bars: phrase.bars.slice(state.from) });
  return { ...group, phrase: from(group.phrase), melody: group.melody && from(group.melody), bar: group.bar + state.from };
}

/** The pass being played of the group: Listen or Your turn, in turn. */
export function practice(state: PlayerState): Pass {
  return practicePass(state.played);
}

/** The sounding pitch of the note at a cursor in the state's group: of its bars, or of a song's melody. */
export function soundAt(state: PlayerState, range: PitchRange, cursor: Cursor): number {
  const group = groups(state, range)[state.group];
  const note = (cursor.melody ? group.melody! : group.phrase).bars[cursor.bar][cursor.note];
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
 * pass, up to the group's beats: where the rhythm graph is played to, counted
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
 * only in Listen, the heads lit in both passes, each rest of the part
 * unlighting its head from the rest's start, then the end. A song's melody
 * sounds in both passes, its heads lit in its own notes' time. Played at the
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
  const melody = group.melody ? passEvents(group.melody, 'listen', false, ...pace) : undefined;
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
    ...events.heads.map((h) => entry(h.start, { head: { bar: from + h.bar, note: h.note } })),
    ...restStarts(group.phrase, pace[1], pace[2]).map((at) => entry(at, { rest: true })),
    ...(melody?.notes ?? []).map((n) => entry(n.start, { sound: { kind: 'note', midi: n.midi } })),
    ...(melody?.heads ?? []).map((h) => entry(h.start, { head: { bar: from + h.bar, note: h.note, melody: true } })),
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
