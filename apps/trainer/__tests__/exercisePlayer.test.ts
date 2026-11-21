import {
  exercise,
  initialState,
  RANGE,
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

test('cycling the sequence plays every bar, then loops back to the first without a count-in', () => {
  let state = run(initialState(5), { type: 'play' });
  const bars = timeline(state, RANGE).flatMap((e) => (e.cursor ? [e.cursor.bar] : []));
  expect(bars).toEqual([...Array(12).keys()]);
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 0, note: 0 } });
  const again = timeline(state, RANGE);
  expect(again[0]).toMatchObject({ at: 0, cursor: { bar: 0, note: 0 } });
});

test('cycling the measure plays the cursor\'s bar, then loops back to its start', () => {
  let state = tickTo(run(initialState(5), { type: 'nextRound' }, { type: 'play' }), 4);
  state = reduce(state, { type: 'setCycle', cycle: 'measure' });
  const cursors = timeline(state, RANGE).flatMap((e) => (e.cursor ? [e.cursor] : []));
  expect(cursors).toEqual([
    { bar: 4, note: 0 },
    { bar: 4, note: 1 },
  ]);
  state = tickPass(state);
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 4, note: 0 } });
});

test('replaying the measure moves the cursor to its start and plays at once', () => {
  let state = run(initialState(5), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'play' });
  state = tickTo(state, 1);
  const entries = timeline(state, RANGE);
  state = reduce(state, { type: 'tick', entry: entries.find((e) => e.cursor?.note === 2)! });
  expect(state.cursor).toEqual({ bar: 1, note: 2 });
  state = reduce(state, { type: 'replayMeasure' });
  expect(state).toMatchObject({ status: 'playing', cursor: { bar: 1, note: 0 } });
  expect(timeline(state, RANGE)[0]).toMatchObject({ at: 0, cursor: { bar: 1, note: 0 } });
});

test('replaying a note moves the cursor to it and stops the pass', () => {
  const playing = tickTo(run(initialState(5), { type: 'play' }), 1);
  const state = reduce(playing, { type: 'replayNote', cursor: { bar: 6, note: 0 } });
  expect(state).toMatchObject({ status: 'paused', cursor: { bar: 6, note: 0 } });
  expect(state.pass).toBeGreaterThan(playing.pass);
  expect(soundAt(state, RANGE, state.cursor)).toBe(soundAt(state, RANGE, { bar: 0, note: 0 }) + 6);
});

test('the player draws from C3 to C5', () => {
  expect(RANGE).toEqual({ lowest: 48, highest: 72 });
});

test('next and previous measure move from mid-measure to the start of the adjacent measure', () => {
  const paused = run(initialState(5), { type: 'nextRound' }, { type: 'nextRound' }, { type: 'replayNote', cursor: { bar: 3, note: 2 } });
  expect(reduce(paused, { type: 'nextMeasure' }).cursor).toEqual({ bar: 4, note: 0 });
  expect(reduce(paused, { type: 'previousMeasure' }).cursor).toEqual({ bar: 2, note: 0 });
});

test('previous measure stays put at the first measure, and next measure at the last', () => {
  const first = run(initialState(5), { type: 'replayNote', cursor: { bar: 0, note: 0 } });
  expect(reduce(first, { type: 'previousMeasure' })).toBe(first);
  const lastBar = exercise(first, RANGE).bars.length - 1;
  const last = reduce(first, { type: 'replayNote', cursor: { bar: lastBar, note: 0 } });
  expect(reduce(last, { type: 'nextMeasure' })).toBe(last);
});

test('moving a measure while playing starts a new pass from there, and while stopped or paused does not', () => {
  const playing = tickTo(run(initialState(5), { type: 'play' }), 2);
  const moved = reduce(playing, { type: 'nextMeasure' });
  expect(moved).toMatchObject({ status: 'playing', cursor: { bar: 3, note: 0 }, pass: playing.pass + 1 });
  expect(timeline(moved, RANGE)[0]).toMatchObject({ at: 0, cursor: { bar: 3, note: 0 } });

  const countingIn = run(initialState(5), { type: 'play' });
  expect(reduce(countingIn, { type: 'nextMeasure' })).toMatchObject({ status: 'count-in', pass: countingIn.pass + 1 });

  const stopped = reduce(initialState(5), { type: 'nextMeasure' });
  expect(stopped).toMatchObject({ status: 'stopped', cursor: { bar: 1, note: 0 }, pass: 0 });
  const paused = reduce(playing, { type: 'pause' });
  expect(reduce(paused, { type: 'previousMeasure' })).toMatchObject({ status: 'paused', cursor: { bar: 1, note: 0 }, pass: paused.pass });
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

test('next round moves whole to half to quarter to eighth, and stays on the last', () => {
  let state = run(initialState(5), { type: 'play' });
  const rounds = [state.round];
  for (let i = 0; i < 4; i++) {
    state = reduce(state, { type: 'nextRound' });
    rounds.push(state.round);
  }
  expect(rounds).toEqual(['whole', 'half', 'quarter', 'eighth', 'eighth']);
  expect(state.status).toBe('stopped');
  expect(exercise(state, RANGE).bars[0]).toHaveLength(8);
});
