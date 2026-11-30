import { generateExercise, midiNumber, roundExercise, type ExerciseParams } from '@cnt/core';

import {
  exercise,
  initialState,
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

/** Ticks every entry of the current pass, in order, until the pass changes. */
function tickPass(state: PlayerState): PlayerState {
  for (const entry of timeline(state, RANGE)) state = reduce(state, { type: 'tick', entry });
  return state;
}

/** Ticks the current pass's entries up to and including the first that moves the cursor to `bar`. */
function tickTo(state: PlayerState, bar: number): PlayerState {
  for (const entry of timeline(state, RANGE)) {
    state = reduce(state, { type: 'tick', entry });
    if (entry.cursor?.bar === bar) break;
  }
  return state;
}

const sounds = (entries: Entry[]) => entries.map((e) => [e.at, e.sound]);

test('the player starts stopped on series 1, round whole, at 1x, at the start', () => {
  const state = initialState(5);
  expect(state).toMatchObject({
    status: 'stopped',
    mode: 'program',
    series: 1,
    round: 'whole',
    speed: 1,
    metronome: true,
    cursor: { bar: 0, note: 0 },
  });
  expect(timeline(state, RANGE)).toEqual([]);
});

test('play counts in one bar of clicks, then plays from the first note', () => {
  const state = run(initialState(5), { type: 'play' });
  expect(state.status).toBe('count-in');
  const entries = timeline(state, RANGE);
  expect(sounds(entries.slice(0, 4))).toEqual([
    [0, { kind: 'click', accent: true }],
    [1, { kind: 'click', accent: false }],
    [2, { kind: 'click', accent: false }],
    [3, { kind: 'click', accent: false }],
  ]);
  const first = entries.find((e) => e.sound?.kind === 'note')!;
  expect(first).toMatchObject({ at: 4, cursor: { bar: 0, note: 0 }, sound: { midi: soundAt(state, RANGE, { bar: 0, note: 0 }) } });
  const afterCountIn = reduce(state, { type: 'tick', entry: entries[0] });
  expect(afterCountIn.status).toBe('count-in');
  expect(reduce(state, { type: 'tick', entry: first }).status).toBe('playing');
});

test('the play-along clicks every beat under the notes', () => {
  const state = run(initialState(5), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'play' });
  const bar = timeline(state, RANGE).filter((e) => e.at >= 4 && e.at < 8);
  expect(bar.filter((e) => e.sound?.kind === 'click').map((e) => e.at)).toEqual([4, 5, 6, 7]);
  expect(bar.filter((e) => e.sound?.kind === 'note').map((e) => [e.at, e.cursor])).toEqual([
    [4, { bar: 0, note: 0 }],
    [5, { bar: 0, note: 1 }],
    [6, { bar: 0, note: 2 }],
    [7, { bar: 0, note: 3 }],
  ]);
});

test('the player starts at a given speed and with the metronome as given', () => {
  expect(initialState(5, { speed: 0.5, metronome: false })).toMatchObject({ speed: 0.5, metronome: false });
});

test('with the metronome off the count-in still clicks and the play-along does not', () => {
  const state = run(initialState(5, { metronome: false }), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'play' });
  const clicks = timeline(state, RANGE).filter((e) => e.sound?.kind === 'click').map((e) => e.at);
  expect(clicks).toEqual([0, 1, 2, 3]);
  const notes = timeline(state, RANGE).filter((e) => e.sound?.kind === 'note');
  expect(notes.map((e) => e.at)).toEqual(timeline(run(state, { type: 'setMetronome', metronome: true }), RANGE)
    .filter((e) => e.sound?.kind === 'note')
    .map((e) => e.at));
});

test('setting the metronome while playing starts a new pass, and while stopped does not', () => {
  const playing = run(initialState(5), { type: 'play' });
  const off = reduce(playing, { type: 'setMetronome', metronome: false });
  expect(off).toMatchObject({ metronome: false, pass: playing.pass + 1 });
  const stopped = reduce(initialState(5), { type: 'setMetronome', metronome: false });
  expect(stopped).toMatchObject({ metronome: false, pass: 0 });
});

test('ticks move the cursor along the timeline', () => {
  let state = run(initialState(5), { type: 'play' });
  state = tickTo(state, 3);
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 3, note: 0 } });
});

test('pause stops the pass, and play resumes where the cursor was after a count-in', () => {
  let state = tickTo(run(initialState(5), { type: 'play' }), 2);
  const stale = timeline(state, RANGE).at(-1)!;
  state = reduce(state, { type: 'pause' });
  expect(state).toMatchObject({ status: 'paused', cursor: { bar: 2, note: 0 } });
  expect(timeline(state, RANGE)).toEqual([]);
  expect(reduce(state, { type: 'tick', entry: stale })).toBe(state);
  state = reduce(state, { type: 'play' });
  const entries = timeline(state, RANGE);
  expect(entries[0].sound).toEqual({ kind: 'click', accent: true });
  expect(entries.find((e) => e.cursor)).toMatchObject({ at: 4, cursor: { bar: 2, note: 0 } });
});

/** The bars a pass's notes move the cursor through, in order. */
const barsOf = (state: PlayerState) => timeline(state, RANGE).flatMap((e) => (e.cursor ? [e.cursor.bar] : []));

test('the loop starts off and setting it while playing starts a new pass, while stopped does not', () => {
  expect(initialState(5).loop).toBe('off');
  const playing = run(initialState(5), { type: 'play' });
  expect(reduce(playing, { type: 'setLoop', loop: 'bar' })).toMatchObject({ loop: 'bar', pass: playing.pass + 1 });
  expect(reduce(initialState(5), { type: 'setLoop', loop: 'bar' })).toMatchObject({ loop: 'bar', pass: 0 });
});

test('with the loop off, play goes to the end of the sequence, stops and puts the cursor on the first bar', () => {
  let state = run(initialState(5), { type: 'play' });
  expect(barsOf(state)).toEqual([...Array(12).keys()]);
  state = tickPass(tickTo(state, 3));
  expect(state).toMatchObject({ status: 'stopped', cursor: { bar: 0, note: 0 } });
  expect(timeline(state, RANGE)).toEqual([]);
});

test('looping the sequence plays every bar, then loops back to the first without a count-in', () => {
  let state = run(initialState(5), { type: 'setLoop', loop: 'sequence' }, { type: 'play' });
  expect(barsOf(state)).toEqual([...Array(12).keys()]);
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 0, note: 0 } });
  const again = timeline(state, RANGE);
  expect(again[0]).toMatchObject({ at: 0, cursor: { bar: 0, note: 0 } });
  expect(again.at(-1)!.end).toBe(true);
  expect(barsOf(state)).toEqual([...Array(12).keys()]);
});

test("looping the bar plays the cursor's bar to its end, then loops back to its start", () => {
  let state = tickTo(run(initialState(5), { type: 'nextRound' }, { type: 'play' }), 4);
  state = reduce(state, { type: 'setLoop', loop: 'bar' });
  const cursors = timeline(state, RANGE).flatMap((e) => (e.cursor ? [e.cursor] : []));
  expect(cursors).toEqual([
    { bar: 4, note: 0 },
    { bar: 4, note: 1 },
  ]);
  // A whole bar at 1x is four seconds: the pass ends at the bar line.
  expect(timeline(state, RANGE).at(-1)).toMatchObject({ at: 4, end: true });
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 4, note: 0 } });
});

test('replaying a note moves the cursor to it and stops the pass', () => {
  const playing = tickTo(run(initialState(5), { type: 'play' }), 1);
  const state = reduce(playing, { type: 'replayNote', cursor: { bar: 6, note: 0 } });
  expect(state).toMatchObject({ status: 'paused', cursor: { bar: 6, note: 0 } });
  expect(state.pass).toBeGreaterThan(playing.pass);
  expect(soundAt(state, RANGE, state.cursor)).toBe(soundAt(state, RANGE, { bar: 0, note: 0 }) + 6);
});

test('the player draws from C4 to C6', () => {
  expect(RANGE).toEqual({ lowest: 60, highest: 84 });
});

/** Series 1's quarter-note round, paused on a cursor. */
const quarterAt = (bar: number, note: number) =>
  run(initialState(5), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'replayNote', cursor: { bar, note } });

test('back from inside a bar goes to the start of that bar', () => {
  expect(reduce(quarterAt(3, 2), { type: 'back' }).cursor).toEqual({ bar: 3, note: 0 });
});

test("back from a bar's start goes to the start of the bar before", () => {
  expect(reduce(quarterAt(3, 0), { type: 'back' }).cursor).toEqual({ bar: 2, note: 0 });
});

test("back from the first bar's start stays put", () => {
  const first = quarterAt(0, 0);
  expect(reduce(first, { type: 'back' })).toBe(first);
  expect(reduce(quarterAt(0, 3), { type: 'back' }).cursor).toEqual({ bar: 0, note: 0 });
});

test('toStart goes to the first note of the first bar', () => {
  expect(reduce(quarterAt(5, 2), { type: 'toStart' }).cursor).toEqual({ bar: 0, note: 0 });
});

test('next goes from mid-bar to the start of the next bar, and stays put at the last', () => {
  expect(reduce(quarterAt(3, 2), { type: 'next' }).cursor).toEqual({ bar: 4, note: 0 });
  const lastBar = exercise(quarterAt(0, 0), RANGE).bars.length - 1;
  const last = quarterAt(lastBar, 0);
  expect(reduce(last, { type: 'next' })).toBe(last);
});

test('moving the cursor while playing starts a new pass from there, and while stopped or paused does not', () => {
  const playing = tickTo(run(initialState(5), { type: 'play' }), 2);
  const moved = reduce(playing, { type: 'next' });
  expect(moved).toMatchObject({ status: 'playing', cursor: { bar: 3, note: 0 }, pass: playing.pass + 1 });
  expect(timeline(moved, RANGE)[0]).toMatchObject({ at: 0, cursor: { bar: 3, note: 0 } });
  const back = reduce(playing, { type: 'back' });
  expect(back).toMatchObject({ status: 'playing', cursor: { bar: 1, note: 0 }, pass: playing.pass + 1 });
  expect(reduce(playing, { type: 'toStart' })).toMatchObject({ cursor: { bar: 0, note: 0 }, pass: playing.pass + 1 });

  const countingIn = run(initialState(5), { type: 'play' });
  expect(reduce(countingIn, { type: 'next' })).toMatchObject({ status: 'count-in', pass: countingIn.pass + 1 });

  const stopped = reduce(initialState(5), { type: 'next' });
  expect(stopped).toMatchObject({ status: 'stopped', cursor: { bar: 1, note: 0 }, pass: 0 });
  const paused = reduce(playing, { type: 'pause' });
  expect(reduce(paused, { type: 'back' })).toMatchObject({ status: 'paused', cursor: { bar: 1, note: 0 }, pass: paused.pass });
  expect(reduce(paused, { type: 'toStart' })).toMatchObject({ status: 'paused', cursor: { bar: 0, note: 0 }, pass: paused.pass });
});

test('at 0.5x every time doubles and the sounded pitches are unchanged', () => {
  const normal = run(initialState(5), { type: 'nextRound' }, { type: 'play' });
  const slow = reduce(normal, { type: 'setSpeed', speed: 0.5 });
  const a = timeline(normal, RANGE);
  const b = timeline(slow, RANGE);
  expect(b.map((e) => e.at)).toEqual(a.map((e) => e.at * 2));
  expect(b.map((e) => e.sound)).toEqual(a.map((e) => e.sound));
  expect(slow.pass).toBe(normal.pass + 1);
});

test('a new seed changes the exercise and stops at the start', () => {
  const playing = tickTo(run(initialState(5), { type: 'play' }), 3);
  const state = reduce(playing, { type: 'newSeed', seed: 6 });
  expect(state).toMatchObject({ status: 'stopped', seed: 6, cursor: { bar: 0, note: 0 } });
  const seeds = Array.from({ length: 20 }, (_, i) => soundAt({ ...state, seed: i }, RANGE, { bar: 0, note: 0 }));
  expect(new Set(seeds).size).toBeGreaterThan(1);
  expect(exercise(state, RANGE)).not.toEqual(exercise(playing, RANGE));
});

test('next round moves whole to half to quarter to eighth, on into series 2 and 3, and stays on the last', () => {
  let state = run(initialState(5), { type: 'play' });
  const rounds = [`${state.series} ${state.round}`];
  for (let i = 0; i < 10; i++) {
    state = reduce(state, { type: 'nextRound' });
    rounds.push(`${state.series} ${state.round}`);
  }
  expect(rounds).toEqual([
    '1 whole',
    '1 half',
    '1 quarter',
    '1 eighth',
    '2 half',
    '2 quarter',
    '2 eighth',
    '3 half',
    '3 quarter',
    '3 eighth',
    '3 eighth',
  ]);
  expect(state.status).toBe('stopped');
  expect(exercise(state, RANGE).bars[0]).toHaveLength(8);
});

test("from series 1's last round, next round moves into series 2's first, stopped at the start", () => {
  const playing = tickTo(run(initialState(5, { round: 'eighth' }), { type: 'play' }), 1);
  const state = reduce(playing, { type: 'nextRound' });
  expect(state).toMatchObject({ series: 2, round: 'half', status: 'stopped', cursor: { bar: 0, note: 0 }, pass: playing.pass + 1 });
  expect(exercise(state, RANGE)).toEqual(roundExercise(2, 'half', 5, RANGE));
});

/** The mandolin's starting range, D4 to E5. */
const MANDOLIN_START = { lowest: 62, highest: 76 };

test("a series 2 round's exercise, timeline and sounds are the round's in the key given, C unless given", () => {
  const state = initialState(5, { series: 2, round: 'quarter' });
  expect(state).toMatchObject({ series: 2, round: 'quarter' });
  const inG = roundExercise(2, 'quarter', 5, MANDOLIN_START, 'G');
  expect(exercise(state, MANDOLIN_START, 'G')).toEqual(inG);
  expect(exercise(state, MANDOLIN_START)).toEqual(roundExercise(2, 'quarter', 5, MANDOLIN_START, 'C'));
  const cursor = { bar: 1, note: 2 };
  expect(soundAt(state, MANDOLIN_START, cursor, 'G')).toBe(midiNumber(inG.bars[1][2].pitch!));
  const played = timeline(reduce(state, { type: 'play' }), MANDOLIN_START, 'G')
    .flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : []));
  expect(played).toEqual(inG.bars.flat().map((note) => midiNumber(note.pitch!)));
});

test('a la carte the key is the parameters\' own, whatever key the program would take', () => {
  const gScale: ExerciseParams = { notesPerMeasure: 1, rhythm: 'whole', pitchDomain: 'scale', sequenceType: 'scale', rhythmType: 'uniform', key: 'G' };
  const state = initialState(5, { mode: 'a-la-carte', params: gScale });
  expect(exercise(state, RANGE, 'F')).toEqual(generateExercise(gScale, 5, RANGE));
  expect(exercise(state, RANGE, 'F').bars).toHaveLength(8);
});

const THREE_QUARTERS: ExerciseParams = {
  notesPerMeasure: 3,
  rhythm: 'quarter',
  pitchDomain: 'chromatic',
  sequenceType: 'one-pitch',
  rhythmType: 'uniform',
};
const FOUR_EIGHTHS: ExerciseParams = { ...THREE_QUARTERS, notesPerMeasure: 4, rhythm: 'eighth', sequenceType: 'chromatic' };

test('the player starts in the mode, on the round and with the parameters given', () => {
  const state = initialState(5, { mode: 'a-la-carte', params: THREE_QUARTERS, round: 'quarter' });
  expect(state).toMatchObject({ mode: 'a-la-carte', params: THREE_QUARTERS, round: 'quarter' });
});

test("a la carte the exercise is the generator's for the state's parameters and seed", () => {
  const state = initialState(5, { mode: 'a-la-carte', params: FOUR_EIGHTHS });
  expect(exercise(state, RANGE)).toEqual(generateExercise(FOUR_EIGHTHS, 5, RANGE));
  expect(exercise(state, RANGE).time).toEqual({ beats: 2, beatUnit: 4 });
});

test('setParams changes the exercise and stops at the start', () => {
  const playing = tickTo(run(initialState(5, { mode: 'a-la-carte', params: FOUR_EIGHTHS }), { type: 'play' }), 2);
  const state = reduce(playing, { type: 'setParams', params: THREE_QUARTERS });
  expect(state).toMatchObject({ status: 'stopped', params: THREE_QUARTERS, cursor: { bar: 0, note: 0 }, pass: playing.pass + 1 });
  expect(exercise(state, RANGE)).toEqual(generateExercise(THREE_QUARTERS, 5, RANGE));
});

test('a new seed a la carte gives another exercise of the same parameters', () => {
  const state = initialState(5, { mode: 'a-la-carte', params: FOUR_EIGHTHS });
  const shape = (s: PlayerState) => exercise(s, RANGE).bars.map((bar) => bar.map((note) => note.base));
  const start = (s: PlayerState) => midiNumber(exercise(s, RANGE).bars[0][0].pitch!);
  const others = Array.from({ length: 10 }, (_, i) => reduce(state, { type: 'newSeed', seed: 100 + i }));
  for (const other of others) {
    expect(other.params).toEqual(FOUR_EIGHTHS);
    expect(exercise(other, RANGE).time).toEqual(exercise(state, RANGE).time);
    expect(shape(other)).toEqual(shape(state));
  }
  expect(others.some((other) => start(other) !== start(state))).toBe(true);
});

test("setMode switches between the round's exercise and the parameters', stopping at the start", () => {
  const program = initialState(5, { params: THREE_QUARTERS, round: 'half' });
  expect(exercise(program, RANGE)).toEqual(roundExercise(1, 'half', 5, RANGE));
  const alaCarte = reduce(tickTo(run(program, { type: 'play' }), 1), { type: 'setMode', mode: 'a-la-carte' });
  expect(alaCarte).toMatchObject({ mode: 'a-la-carte', status: 'stopped', cursor: { bar: 0, note: 0 } });
  expect(exercise(alaCarte, RANGE)).toEqual(generateExercise(THREE_QUARTERS, 5, RANGE));
  expect(exercise(reduce(alaCarte, { type: 'setMode', mode: 'program' }), RANGE)).toEqual(roundExercise(1, 'half', 5, RANGE));
});

test('setRound goes to that round, stopped at the start', () => {
  const state = reduce(run(initialState(5), { type: 'play' }), { type: 'setRound', round: 'quarter' });
  expect(state).toMatchObject({ round: 'quarter', status: 'stopped', cursor: { bar: 0, note: 0 } });
  expect(exercise(state, RANGE)).toEqual(roundExercise(1, 'quarter', 5, RANGE));
});
test("setRound with a series goes to that series' round, and without one stays in the series", () => {
  const state = reduce(run(initialState(5), { type: 'play' }), { type: 'setRound', series: 3, round: 'eighth' });
  expect(state).toMatchObject({ series: 3, round: 'eighth', status: 'stopped', cursor: { bar: 0, note: 0 } });
  expect(exercise(state, RANGE)).toEqual(roundExercise(3, 'eighth', 5, RANGE));
  expect(reduce(state, { type: 'setRound', round: 'half' })).toMatchObject({ series: 3, round: 'half' });
});

test('the timeline of a 3/4 bar counts in three clicks, then plays a note a beat', () => {
  const state = run(initialState(5, { mode: 'a-la-carte', params: THREE_QUARTERS }), { type: 'play' });
  const entries = timeline(state, RANGE);
  expect(sounds(entries.slice(0, 3))).toEqual([
    [0, { kind: 'click', accent: true }],
    [1, { kind: 'click', accent: false }],
    [2, { kind: 'click', accent: false }],
  ]);
  const notes = entries.filter((e) => e.sound?.kind === 'note').slice(0, 4);
  expect(notes.map((e) => e.at)).toEqual([3, 4, 5, 6]);
  expect(notes.map((e) => e.cursor)).toEqual([
    { bar: 0, note: 0 },
    { bar: 0, note: 1 },
    { bar: 0, note: 2 },
    { bar: 1, note: 0 },
  ]);
});

test('at 1x a 3/8 bar counts in three eighth clicks in 1.5 seconds, its eighths half a second each, while 3/4 keeps three seconds', () => {
  const threeEighths: ExerciseParams = { ...THREE_QUARTERS, rhythm: 'eighth' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: threeEighths }), { type: 'play' });
  expect(exercise(state, RANGE).time).toEqual({ beats: 3, beatUnit: 8 });
  const entries = timeline(state, RANGE);
  expect(sounds(entries.slice(0, 3))).toEqual([
    [0, { kind: 'click', accent: true }],
    [0.5, { kind: 'click', accent: false }],
    [1, { kind: 'click', accent: false }],
  ]);
  const notes = entries.filter((e) => e.sound?.kind === 'note').slice(0, 4);
  expect(notes.map((e) => e.at)).toEqual([1.5, 2, 2.5, 3]);
  // Four eighths (2/4) play their eighths at the same half second.
  const twoFour = run(initialState(5, { mode: 'a-la-carte', params: { ...threeEighths, notesPerMeasure: 4 } }), { type: 'play' });
  const twoFourNotes = timeline(twoFour, RANGE).filter((e) => e.sound?.kind === 'note').slice(0, 2);
  expect(twoFourNotes.map((e) => e.at)).toEqual([2, 2.5]);
  const threeFour = run(initialState(5, { mode: 'a-la-carte', params: THREE_QUARTERS }), { type: 'play' });
  expect(timeline(threeFour, RANGE).find((e) => e.sound?.kind === 'note')!.at).toBe(3);
});

test('reached counts the entries a fake audio clock has come to: none before its time, each from it', () => {
  const state = run(initialState(5), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'play' });
  const entries = timeline(state, RANGE);
  // The clock as the screen reads it: its time less the output latency, against the pass's start.
  const start = 10.05;
  const latency = 0.1;
  const position = (clock: number) => clock - latency - start;
  expect(reached(entries, position(start))).toBe(0);
  for (const [i, entry] of entries.entries()) {
    const heard = start + latency + entry.at;
    const before = reached(entries, position(heard - 0.001));
    const from = reached(entries, position(heard));
    expect(entries.slice(0, before).every((e) => e.at < entry.at)).toBe(true);
    expect(from).toBeGreaterThan(i);
  }
  expect(reached(entries, position(1000))).toBe(entries.length);
  // The head the cursor is on at a moment is the last note reached by then.
  const lit = (clock: number) => entries.slice(0, reached(entries, position(clock))).filter((e) => e.cursor).at(-1)?.cursor;
  expect(lit(start + latency + 3.999)).toBeUndefined();
  expect(lit(start + latency + 4)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + 4.999)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + 5)).toEqual({ bar: 0, note: 1 });
  expect(lit(start + latency + 5.999)).toEqual({ bar: 0, note: 1 });
  expect(lit(start + latency + 6)).toEqual({ bar: 0, note: 2 });
});
