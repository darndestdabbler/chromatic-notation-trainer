import {
  barGroups,
  generateExercise,
  mandolin,
  midiNumber,
  piano,
  seriesGroups,
  type ExerciseParams,
  type Instrument,
} from '@cnt/core';

import {
  groups,
  initialState,
  PASS_COUNTS,
  practice,
  RANGE,
  reached,
  reduce,
  soundAt,
  timeline,
  type Action,
  type Entry,
  type PlayerState,
} from '../src/player/exercisePlayer';

const run = (state: PlayerState, ...actions: Action[]) => actions.reduce(reduce, state);

/** Ticks every entry of the current pass, in order, on the instrument (the mandolin unless given): to its end. */
function tickPass(state: PlayerState, instrument: Instrument = mandolin): PlayerState {
  for (const entry of timeline(state, instrument, RANGE)) state = reduce(state, { type: 'tick', entry });
  return state;
}

/** Ticks the current pass's entries before `seconds` into it. */
function tickUntil(state: PlayerState, seconds: number, instrument: Instrument = mandolin): PlayerState {
  for (const entry of timeline(state, instrument, RANGE)) if (entry.at < seconds) state = reduce(state, { type: 'tick', entry });
  return state;
}

/** The phase and speed of each of the next `count` passes, each played to its end. */
function passesOf(state: PlayerState, count: number, instrument: Instrument = mandolin) {
  const played: [string, number][] = [];
  for (let i = 0; i < count; i++) {
    const group = groups(state, RANGE)[state.group];
    const { phase, speed } = practice(state, group, instrument);
    played.push([phase, speed]);
    state = tickPass(state, instrument);
  }
  return played;
}

/** Series 1's first group, a whole note. */
const WHOLE = 0;
/** Series 14's first group, the chromatic scale's first eight notes as two bars of quarters; its second is the rest. */
const QUARTERS = { series: 14, group: 0 };

const MANDOLIN = ['listen-beats', 'listen-notes', 'try-fingering', 'try-fingering', 'try-playing'];
const PIANO = ['listen-beats', 'listen-notes', 'try-playing', 'try-playing', 'try-playing'];
const at = (speed: number, phases: string[]) => phases.map((phase) => [phase, speed]);

const kinds = (entries: Entry[]) => ({
  clicks: entries.filter((e) => e.sound?.kind === 'click').map((e) => e.at),
  beats: entries.filter((e) => e.beat !== null).map((e) => [e.at, e.beat]),
  notes: entries.filter((e) => e.sound?.kind === 'note').map((e) => e.at),
  heads: entries.filter((e) => e.head).map((e) => [e.at, e.head]),
  end: entries.at(-1),
});

test('the player starts stopped on series 1, its first group, looping until Next, at 1x with half speed first', () => {
  const state = initialState(5);
  expect(state).toMatchObject({
    status: 'stopped',
    mode: 'program',
    series: 1,
    group: 0,
    played: 0,
    passes: null,
    speed: 1,
    halfSpeedFirst: true,
    beat: null,
    head: null,
  });
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
});

test('the player starts on the series, group, speed and half speed first given', () => {
  expect(initialState(5, { series: 2, group: 3, speed: 0.5, halfSpeedFirst: false })).toMatchObject({
    series: 2,
    group: 3,
    speed: 0.5,
    halfSpeedFirst: false,
  });
});

test("the program's groups are the series' run for the seed, in its own scale", () => {
  expect(groups(initialState(5), RANGE)).toEqual(seriesGroups(1, 5, RANGE));
  const span = { lowest: 60, highest: 83 };
  expect(groups(initialState(5, { series: 8 }), span)).toEqual(seriesGroups(8, 5, span));
});

test("a quarter group's passes on the mandolin: the five phases at half speed, then again at 1x, then round again", () => {
  const state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(passesOf(state, 12)).toEqual([...at(0.5, MANDOLIN), ...at(1, MANDOLIN), ...at(0.5, MANDOLIN.slice(0, 2))]);
});

test("the piano's fingering passes are its playing passes", () => {
  const state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(passesOf(state, 10, piano)).toEqual([...at(0.5, PIANO), ...at(1, PIANO)]);
});

test('a whole-note group plays its passes at 1x only', () => {
  const state = run(initialState(5, { group: WHOLE }), { type: 'play' });
  expect(passesOf(state, 7)).toEqual([...at(1, MANDOLIN), ...at(1, MANDOLIN.slice(0, 2))]);
});

test('with half speed first off, only the full-speed passes play', () => {
  const state = run(initialState(5, { ...QUARTERS, halfSpeedFirst: false }), { type: 'play' });
  expect(passesOf(state, 7)).toEqual([...at(1, MANDOLIN), ...at(1, MANDOLIN.slice(0, 2))]);
  const turned = run(initialState(5, { ...QUARTERS }), { type: 'play' }, { type: 'setHalfSpeedFirst', halfSpeedFirst: false });
  expect(passesOf(turned, 1)).toEqual([['listen-beats', 1]]);
});

test('turning half speed first while playing starts a new pass, and while stopped does not', () => {
  const playing = run(initialState(5), { type: 'play' });
  expect(reduce(playing, { type: 'setHalfSpeedFirst', halfSpeedFirst: false })).toMatchObject({ pass: playing.pass + 1 });
  expect(reduce(initialState(5), { type: 'setHalfSpeedFirst', halfSpeedFirst: false })).toMatchObject({ pass: 0 });
});

test('listening to the beats clicks every beat and lights its marker, sounding no note and lighting no head', () => {
  // Two bars of quarters at half speed: a beat every two seconds.
  const state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const { clicks, beats, notes, heads, end } = kinds(timeline(state, mandolin, RANGE));
  const times = [0, 2, 4, 6, 8, 10, 12, 14];
  expect(clicks).toEqual(times);
  expect(beats).toEqual(times.map((t, beat) => [t, beat]));
  expect(notes).toEqual([]);
  expect(heads).toEqual([]);
  expect(end).toMatchObject({ at: 16, end: true });
  const accents = timeline(state, mandolin, RANGE).filter((e) => e.sound?.kind === 'click').map((e) => e.sound);
  expect(accents.map((s) => s?.kind === 'click' && s.accent)).toEqual([true, false, false, false, true, false, false, false]);
});

test('listening to the notes sounds them and lights their heads with the beats', () => {
  let state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  expect(state.played).toBe(1);
  const entries = timeline(state, mandolin, RANGE);
  const { clicks, notes, heads } = kinds(entries);
  expect(clicks).toHaveLength(8);
  expect(notes).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
  expect(heads.map(([, head]) => head)).toEqual([0, 1].flatMap((bar) => [0, 1, 2, 3].map((note) => ({ bar, note }))));
  const group = groups(state, RANGE)[0];
  const midis = entries.flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : []));
  expect(midis).toEqual(group.phrase.bars.flat().map((n) => midiNumber(n.pitch!)));
  state = tickUntil(state, 5);
  expect(state).toMatchObject({ beat: 2, head: { bar: 0, note: 2 } });
});

test('trying leaves the notes silent and lights the heads and markers in time', () => {
  const state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const trying = tickPass(tickPass(state));
  expect(practice(trying, groups(trying, RANGE)[0], mandolin).phase).toBe('try-fingering');
  const { clicks, notes, heads } = kinds(timeline(trying, mandolin, RANGE));
  expect(clicks).toHaveLength(8);
  expect(notes).toEqual([]);
  expect(heads).toHaveLength(8);
});

test("the speed scales the pass's speed: at 2x a half-speed pass plays at 1x, its sounds unchanged", () => {
  const half = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  expect(practice(half, groups(half, RANGE)[0], mandolin)).toMatchObject({ phase: 'listen-notes', speed: 0.5 });
  const fast = reduce(half, { type: 'setSpeed', speed: 2 });
  expect(fast.pass).toBe(half.pass + 1);
  const a = timeline(half, mandolin, RANGE);
  const b = timeline(fast, mandolin, RANGE);
  expect(b.map((e) => e.at * 2)).toEqual(a.map((e) => e.at));
  expect(b.map((e) => e.sound)).toEqual(a.map((e) => e.sound));
});

test('the loop button steps through ∞ and the set counts', () => {
  expect(PASS_COUNTS).toEqual([null, 1, 2, 5, 10]);
  expect(reduce(initialState(5), { type: 'setPasses', passes: 5 }).passes).toBe(5);
});

test('with a count set the player stops on the same group when it has played that many passes', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'setPasses', passes: 2 }, { type: 'play' });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', group: 0, played: 1 });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'stopped', group: 0, played: 0, beat: null, head: null });
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
  // Play starts the group again from its first pass.
  state = reduce(state, { type: 'play' });
  expect(passesOf(state, 1)).toEqual([['listen-beats', 0.5]]);
});

test('looping until Next plays the group pass after pass and never stops', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (let i = 0; i < 25; i++) state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', group: 0, played: 25 });
});

test("a pass's end lights nothing until the next pass lights its own", () => {
  let state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  state = tickUntil(state, 3);
  expect(state.head).not.toBeNull();
  state = tickPass(state);
  expect(state).toMatchObject({ beat: null, head: null });
});

test('next mid-pass goes to the next group from its first pass, starting a new pass', () => {
  const mid = tickUntil(tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' })), 5);
  const next = reduce(mid, { type: 'next' });
  expect(next).toMatchObject({ status: 'playing', series: 14, group: 1, played: 0, beat: null, head: null, pass: mid.pass + 1 });
  expect(timeline(next, mandolin, RANGE)[0]).toMatchObject({ at: 0, pass: next.pass });
  // A tick of the pass before is ignored.
  expect(reduce(next, { type: 'tick', entry: timeline(mid, mandolin, RANGE).at(-1)! })).toBe(next);
});

test("back from a series' first group goes into the series before's last, and stays on the curriculum's first", () => {
  const playing = run(initialState(5, { series: 5 }), { type: 'play' });
  expect(reduce(playing, { type: 'back' })).toMatchObject({ series: 4, group: 3, played: 0, pass: playing.pass + 1 });
  expect(reduce(initialState(5, { series: 2 }), { type: 'back' })).toMatchObject({ series: 1, group: 7 });
  expect(reduce(initialState(5, { series: 8 }), { type: 'back' })).toMatchObject({ series: 7, group: 0 });
  expect(reduce(initialState(5, { series: 2, group: 4 }), { type: 'toStart' })).toMatchObject({ series: 2, group: 0 });
});

test('back mid-pass goes to the group before from its first pass, and stays on the first', () => {
  const mid = tickUntil(tickPass(run(initialState(5, { series: 14, group: 1 }), { type: 'play' })), 5);
  expect(reduce(mid, { type: 'back' })).toMatchObject({ status: 'playing', series: 14, group: 0, played: 0, pass: mid.pass + 1 });
  const first = run(initialState(5), { type: 'play' });
  expect(reduce(first, { type: 'back' })).toBe(first);
  expect(reduce(mid, { type: 'toStart' })).toMatchObject({ group: 0, played: 0, pass: mid.pass + 1 });
});

test('moving while stopped or paused moves without starting a pass', () => {
  expect(reduce(initialState(5), { type: 'next' })).toMatchObject({ status: 'stopped', group: 1, pass: 0 });
  const paused = run(initialState(5, { group: 3 }), { type: 'play' }, { type: 'pause' });
  expect(reduce(paused, { type: 'back' })).toMatchObject({ status: 'paused', group: 2, pass: paused.pass });
});

test("next from a series' last group goes into the next series' first, and stays on the curriculum's last", () => {
  const last = initialState(5, { group: 7 });
  expect(reduce(last, { type: 'next' })).toMatchObject({ series: 2, group: 0 });
  expect(reduce(initialState(5, { series: 7 }), { type: 'next' })).toMatchObject({ series: 8, group: 0 });
  const end = initialState(5, { series: 14, group: 1 });
  expect(reduce(end, { type: 'next' })).toBe(end);
});

test('pause ends the pass, and play plays the same pass again from its start', () => {
  let state = tickUntil(tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' })), 5);
  const stale = timeline(state, mandolin, RANGE).at(-1)!;
  state = reduce(state, { type: 'pause' });
  expect(state).toMatchObject({ status: 'paused', played: 1 });
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
  expect(reduce(state, { type: 'tick', entry: stale })).toBe(state);
  state = reduce(state, { type: 'play' });
  expect(state).toMatchObject({ status: 'playing', played: 1, beat: null, head: null });
  expect(passesOf(state, 1)).toEqual([['listen-notes', 0.5]]);
});

test('replaying a note lights it and pauses the pass; its sound is the note in the group', () => {
  const playing = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const state = reduce(playing, { type: 'replayNote', cursor: { bar: 1, note: 2 } });
  expect(state).toMatchObject({ status: 'paused', head: { bar: 1, note: 2 } });
  expect(state.pass).toBeGreaterThan(playing.pass);
  const note = groups(state, RANGE)[0].phrase.bars[1][2];
  expect(soundAt(state, RANGE, { bar: 1, note: 2 })).toBe(midiNumber(note.pitch!));
});

test('the player draws from C4 to C6', () => {
  expect(RANGE).toEqual({ lowest: 60, highest: 84 });
});

test('goTo moves to a group of a series, stopped on its first pass', () => {
  const state = reduce(run(initialState(5), { type: 'play' }), { type: 'goTo', series: 3, group: 4 });
  expect(state).toMatchObject({ series: 3, group: 4, status: 'stopped', played: 0 });
  expect(groups(state, RANGE)[4]).toEqual(seriesGroups(3, 5, RANGE)[4]);
});

const THREE_QUARTERS: ExerciseParams = {
  notesPerMeasure: 3,
  rhythm: 'quarter',
  pitchDomain: 'chromatic',
  sequenceType: 'one-pitch',
  rhythmType: 'uniform',
};
const FOUR_EIGHTHS: ExerciseParams = { ...THREE_QUARTERS, notesPerMeasure: 4, rhythm: 'eighth', sequenceType: 'chromatic' };

test("a la carte the groups are the parameters' exercise's, in its own key, a bar a group, and loop the same way", () => {
  const gScale: ExerciseParams = { ...THREE_QUARTERS, notesPerMeasure: 1, rhythm: 'whole', pitchDomain: 'scale', sequenceType: 'scale', key: 'G' };
  const state = initialState(5, { mode: 'a-la-carte', params: gScale });
  expect(groups(state, RANGE)).toEqual(barGroups(generateExercise(gScale, 5, RANGE)));
  const quarters = run(initialState(5, { mode: 'a-la-carte', params: THREE_QUARTERS }), { type: 'play' });
  expect(groups(quarters, RANGE)[0].phrase.bars).toHaveLength(1);
  expect(passesOf(quarters, 6)).toEqual([...at(0.5, MANDOLIN), ['listen-beats', 1]]);
});

test('a la carte next stays on the last group and back on the first', () => {
  const state = initialState(5, { mode: 'a-la-carte', params: FOUR_EIGHTHS });
  const count = groups(state, RANGE).length;
  expect(count).toBe(12);
  const last = run(state, ...Array.from({ length: count - 1 }, (): Action => ({ type: 'next' })));
  expect(last.group).toBe(count - 1);
  expect(reduce(last, { type: 'next' })).toBe(last);
  expect(reduce(state, { type: 'back' })).toBe(state);
});

test('New, a new seed, gives another exercise of the same parameters from its first group, stopped', () => {
  const state = run(initialState(5, { mode: 'a-la-carte', params: FOUR_EIGHTHS }), { type: 'next' }, { type: 'play' });
  const shape = (s: PlayerState) => groups(s, RANGE).map((g) => g.phrase.bars.map((bar) => bar.map((note) => note.base)));
  const start = (s: PlayerState) => midiNumber(groups(s, RANGE)[0].phrase.bars[0][0].pitch!);
  const others = Array.from({ length: 10 }, (_, i) => reduce(state, { type: 'newSeed', seed: 100 + i }));
  for (const other of others) {
    expect(other).toMatchObject({ status: 'stopped', group: 0, played: 0, params: FOUR_EIGHTHS });
    expect(shape(other)).toEqual(shape(state));
  }
  expect(others.some((other) => start(other) !== start(state))).toBe(true);
});

test("setMode and setParams switch the exercise, stopped on its first group", () => {
  const program = run(initialState(5, { params: THREE_QUARTERS, group: 7 }), { type: 'play' });
  const alaCarte = reduce(program, { type: 'setMode', mode: 'a-la-carte' });
  expect(alaCarte).toMatchObject({ mode: 'a-la-carte', status: 'stopped', group: 0 });
  expect(groups(alaCarte, RANGE)).toEqual(barGroups(generateExercise(THREE_QUARTERS, 5, RANGE)));
  const changed = reduce(run(alaCarte, { type: 'next' }), { type: 'setParams', params: FOUR_EIGHTHS });
  expect(changed).toMatchObject({ status: 'stopped', group: 0, params: FOUR_EIGHTHS });
});

test("an eighth group a la carte clicks the quarter beat, a pair of eighths a click, at 1x on its full-speed passes", () => {
  const eighths: ExerciseParams = { ...THREE_QUARTERS, notesPerMeasure: 8, rhythm: 'eighth', sequenceType: 'chromatic' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: eighths, halfSpeedFirst: false }), { type: 'play' });
  const listening = tickPass(state);
  const { clicks, notes } = kinds(timeline(listening, mandolin, RANGE));
  expect(clicks).toEqual([0, 1, 2, 3]);
  expect(notes).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
});

test('a 3/8 bar a la carte clicks three eighth beats in 1.5 seconds at full speed', () => {
  const threeEighths: ExerciseParams = { ...THREE_QUARTERS, rhythm: 'eighth' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: threeEighths, halfSpeedFirst: false }), { type: 'play' });
  const { clicks, end } = kinds(timeline(state, mandolin, RANGE));
  expect(clicks).toEqual([0, 0.5, 1]);
  expect(end!.at).toBe(1.5);
});

test('reached counts the entries a fake audio clock has come to: none before its time, each from it', () => {
  const state = tickPass(run(initialState(5, { ...QUARTERS, halfSpeedFirst: false }), { type: 'play' }));
  const entries = timeline(state, mandolin, RANGE);
  // The clock as the screen reads it: its time less the output latency, against the pass's start.
  const start = 10.05;
  const latency = 0.1;
  const position = (clock: number) => clock - latency - start;
  expect(reached(entries, position(start - 0.001))).toBe(0);
  for (const [i, entry] of entries.entries()) {
    const heard = start + latency + entry.at;
    const before = reached(entries, position(heard - 0.001));
    const from = reached(entries, position(heard));
    expect(entries.slice(0, before).every((e) => e.at < entry.at)).toBe(true);
    expect(from).toBeGreaterThan(i);
  }
  expect(reached(entries, position(1000))).toBe(entries.length);
  // The head lit at a moment is the last reached by then.
  const lit = (clock: number) => entries.slice(0, reached(entries, position(clock))).filter((e) => e.head).at(-1)?.head;
  expect(lit(start + latency - 0.001)).toBeUndefined();
  expect(lit(start + latency)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + 0.999)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + 1)).toEqual({ bar: 0, note: 1 });
  expect(lit(start + latency + 4)).toEqual({ bar: 1, note: 0 });
});
