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
  playhead,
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

/** The phase of each of the next `count` passes, each played to its end. */
function passesOf(state: PlayerState, count: number, instrument: Instrument = mandolin) {
  const played: string[] = [];
  for (let i = 0; i < count; i++) {
    played.push(practice(state).phase);
    state = tickPass(state, instrument);
  }
  return played;
}

/** Series 1's first group, a whole note. */
const WHOLE = 0;
/** Series 14's first group, the chromatic scale's first eight notes as two bars of quarters; its second is the rest. */
const QUARTERS = { series: 14, group: 0 };

const PAIR = ['listen', 'your-turn'];

const kinds = (entries: Entry[]) => ({
  clicks: entries.filter((e) => e.sound?.kind === 'click').map((e) => e.at),
  notes: entries.filter((e) => e.sound?.kind === 'note').map((e) => e.at),
  heads: entries.filter((e) => e.head).map((e) => [e.at, e.head]),
  end: entries.at(-1),
});

test('the player starts stopped on series 1, its first group, looping until Next, at 1x with the click off', () => {
  const state = initialState(5);
  expect(state).toMatchObject({
    status: 'stopped',
    mode: 'program',
    series: 1,
    group: 0,
    played: 0,
    passes: null,
    speed: 1,
    click: false,
    head: null,
  });
  expect(state).not.toHaveProperty('halfSpeedFirst');
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
});

test('the player starts on the series, group, speed and click given', () => {
  expect(initialState(5, { series: 2, group: 3, speed: 0.5, click: true })).toMatchObject({
    series: 2,
    group: 3,
    speed: 0.5,
    click: true,
  });
});

test("the program's groups are the series' run for the seed, in its own scale", () => {
  expect(groups(initialState(5), RANGE)).toEqual(seriesGroups(1, 5, RANGE));
  const span = { lowest: 60, highest: 83 };
  expect(groups(initialState(5, { series: 8 }), span)).toEqual(seriesGroups(8, 5, span));
});

test('a group plays Listen, then Your turn, in turn, on every instrument and rhythm', () => {
  const quarters = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(passesOf(quarters, 6)).toEqual([...PAIR, ...PAIR, ...PAIR]);
  expect(passesOf(quarters, 4, piano)).toEqual([...PAIR, ...PAIR]);
  const whole = run(initialState(5, { group: WHOLE }), { type: 'play' });
  expect(passesOf(whole, 4)).toEqual([...PAIR, ...PAIR]);
  expect(practice(quarters)).toEqual({ phase: 'listen', words: 'Listen' });
  expect(practice(tickPass(quarters))).toEqual({ phase: 'your-turn', words: 'Your turn' });
});

test('Listen sounds the notes and lights their heads in time, at full speed, with no beat markers', () => {
  // Two bars of quarters at 1x: a beat a second.
  let state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const entries = timeline(state, mandolin, RANGE);
  const { notes, heads, end } = kinds(entries);
  const times = [0, 1, 2, 3, 4, 5, 6, 7];
  // The rhythm graph shows the beats: no entry is a beat marker's.
  expect(entries.every((e) => !('beat' in e))).toBe(true);
  expect(notes).toEqual(times);
  expect(heads.map(([, head]) => head)).toEqual([0, 1].flatMap((bar) => [0, 1, 2, 3].map((note) => ({ bar, note }))));
  expect(end).toMatchObject({ at: 8, end: true });
  const group = groups(state, RANGE)[0];
  const midis = entries.flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : []));
  expect(midis).toEqual(group.phrase.bars.flat().map((n) => midiNumber(n.pitch!)));
  state = tickUntil(state, 2.5);
  expect(state).toMatchObject({ head: { bar: 0, note: 2 } });
  expect(state).not.toHaveProperty('beat');
});

test('Your turn leaves the notes silent for the same time and lights the heads in time', () => {
  const state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  expect(state.played).toBe(1);
  const { notes, heads, end } = kinds(timeline(state, mandolin, RANGE));
  expect(notes).toEqual([]);
  expect(heads.map(([at]) => at)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(end).toMatchObject({ at: 8, end: true });
});

test('with the click off no pass clicks; with it on both passes click every beat, the downbeats accented', () => {
  const off = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(kinds(timeline(off, mandolin, RANGE)).clicks).toEqual([]);
  expect(kinds(timeline(tickPass(off), mandolin, RANGE)).clicks).toEqual([]);
  const on = run(initialState(5, { ...QUARTERS, click: true }), { type: 'play' });
  for (const state of [on, tickPass(on)]) {
    const entries = timeline(state, mandolin, RANGE);
    expect(kinds(entries).clicks).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const accents = entries.flatMap((e) => (e.sound?.kind === 'click' ? [e.sound.accent] : []));
    expect(accents).toEqual([true, false, false, false, true, false, false, false]);
  }
});

test('turning the click while playing starts a new pass with or without clicks, and while stopped does not', () => {
  const playing = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const on = reduce(playing, { type: 'setClick', click: true });
  expect(on).toMatchObject({ click: true, pass: playing.pass + 1, played: 0 });
  expect(kinds(timeline(on, mandolin, RANGE)).clicks).toHaveLength(8);
  expect(kinds(timeline(reduce(on, { type: 'setClick', click: false }), mandolin, RANGE)).clicks).toEqual([]);
  expect(reduce(initialState(5), { type: 'setClick', click: true })).toMatchObject({ click: true, pass: 0 });
});

test('the speed scales the tempo: at 2x a pass takes half the time, its sounds unchanged', () => {
  const normal = run(initialState(5, { ...QUARTERS, click: true }), { type: 'play' });
  const fast = reduce(normal, { type: 'setSpeed', speed: 2 });
  expect(fast.pass).toBe(normal.pass + 1);
  const a = timeline(normal, mandolin, RANGE);
  const b = timeline(fast, mandolin, RANGE);
  expect(b.map((e) => e.at * 2)).toEqual(a.map((e) => e.at));
  expect(b.map((e) => e.sound)).toEqual(a.map((e) => e.sound));
});

test('the loop button steps through ∞ and the set counts of pairs', () => {
  expect(PASS_COUNTS).toEqual([null, 1, 2, 5, 10]);
  expect(reduce(initialState(5), { type: 'setPasses', passes: 5 }).passes).toBe(5);
});

test('a count of one pair stops on the same group after Listen and Your turn', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'setPasses', passes: 1 }, { type: 'play' });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', group: 0, played: 1 });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'stopped', group: 0, played: 0, head: null });
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
  // Play starts the group again from Listen.
  state = reduce(state, { type: 'play' });
  expect(passesOf(state, 1)).toEqual(['listen']);
});

test('a count of two pairs stops on the same group after four passes', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'setPasses', passes: 2 }, { type: 'play' });
  for (let i = 0; i < 3; i++) state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', group: 0, played: 3 });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'stopped', series: 14, group: 0, played: 0 });
});

test('looping until Next plays the pairs over and over and never stops', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (let i = 0; i < 25; i++) state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', group: 0, played: 25 });
  expect(practice(state).phase).toBe('your-turn');
});

test("a pass's end lights nothing until the next pass lights its own", () => {
  let state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  state = tickUntil(state, 3);
  expect(state.head).not.toBeNull();
  state = tickPass(state);
  expect(state).toMatchObject({ head: null });
});

test("next mid-pass goes to the next group's Listen, starting a new pass", () => {
  const mid = tickUntil(tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' })), 5);
  expect(practice(mid).phase).toBe('your-turn');
  const next = reduce(mid, { type: 'next' });
  expect(next).toMatchObject({ status: 'playing', series: 14, group: 1, played: 0, head: null, pass: mid.pass + 1 });
  expect(practice(next).phase).toBe('listen');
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

test("back mid-pass goes to the group before's Listen, and stays on the first", () => {
  const mid = tickUntil(tickPass(run(initialState(5, { series: 14, group: 1 }), { type: 'play' })), 5);
  const back = reduce(mid, { type: 'back' });
  expect(back).toMatchObject({ status: 'playing', series: 14, group: 0, played: 0, pass: mid.pass + 1 });
  expect(practice(back).phase).toBe('listen');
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
  expect(state).toMatchObject({ status: 'playing', played: 1, head: null });
  expect(passesOf(state, 1)).toEqual(['your-turn']);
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
  expect(passesOf(quarters, 3)).toEqual([...PAIR, 'listen']);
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

test("an eighth group a la carte clicks the quarter beat with the click on, a pair of eighths a click", () => {
  const eighths: ExerciseParams = { ...THREE_QUARTERS, notesPerMeasure: 8, rhythm: 'eighth', sequenceType: 'chromatic' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: eighths, click: true }), { type: 'play' });
  const { clicks, notes } = kinds(timeline(state, mandolin, RANGE));
  expect(clicks).toEqual([0, 1, 2, 3]);
  expect(notes).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
});

test('a 3/8 bar a la carte clicks three eighth beats in 1.5 seconds with the click on', () => {
  const threeEighths: ExerciseParams = { ...THREE_QUARTERS, rhythm: 'eighth' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: threeEighths, click: true }), { type: 'play' });
  const { clicks, end } = kinds(timeline(state, mandolin, RANGE));
  expect(clicks).toEqual([0, 0.5, 1]);
  expect(end!.at).toBe(1.5);
});

test('the playhead is at each beat on its time at 1x, in both passes, and at a beat a half second at 2x', () => {
  // Two bars of quarters: eight beats.
  const listen = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (const state of [listen, tickPass(listen)]) {
    for (const beat of [0, 1, 2, 3, 4, 5, 6, 7, 8]) expect(playhead(state, RANGE, beat)).toBe(beat);
    expect(playhead(state, RANGE, 2.5)).toBe(2.5);
  }
  const fast = run(initialState(5, { ...QUARTERS, speed: 2 }), { type: 'play' });
  for (const beat of [0, 1, 2, 3, 4, 5, 6, 7, 8]) expect(playhead(fast, RANGE, beat / 2)).toBe(beat);
});

test('the playhead is none stopped, paused or before the pass is heard, and stops at the end of the bars', () => {
  const stopped = initialState(5, { group: WHOLE });
  expect(playhead(stopped, RANGE, 1)).toBeNull();
  const state = run(stopped, { type: 'play' });
  expect(playhead(run(state, { type: 'pause' }), RANGE, 1)).toBeNull();
  expect(playhead(state, RANGE, -0.01)).toBeNull();
  expect(playhead(state, RANGE, 0)).toBe(0);
  // A whole-note group is one bar of four beats.
  expect(playhead(state, RANGE, 4)).toBe(4);
  expect(playhead(state, RANGE, 4.5)).toBe(4);
});

test('reached counts the entries a fake audio clock has come to: none before its time, each from it', () => {
  const state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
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
