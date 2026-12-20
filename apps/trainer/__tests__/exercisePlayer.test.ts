import {
  barGroups,
  curriculum,
  generateExercise,
  mandolin,
  midiNumber,
  NOTE_COMB_LOWEST,
  parseProgram,
  piano,
  programGroups,
  recorder,
  seriesGroups,
  songIn,
  songs,
  type ExerciseParams,
  type Instrument,
  type Phrase,
  type PitchRange,
} from '@cnt/core';

import {
  adaptive,
  countIn,
  DIGIT_FADE,
  groups,
  initialState,
  PASS_COUNTS,
  playhead,
  practice,
  programFit,
  RANGE,
  reached,
  reduce,
  songKeyOf,
  songKeys,
  soundAt,
  spanOf,
  SPEEDS,
  timeline,
  type Action,
  type Entry,
  type Group,
  type PlayerState,
} from '../src/player/exercisePlayer';
import type { AudioPort, Sustain } from '../src/audio/AudioPort';
import { bankSample, playNote } from '../src/audio/soundBank';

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
/** The count-in before every pass of a 4/4 group at 1x: a full bar, four beats of a second. */
const IN = 4;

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
    leadIn: 'full',
    head: null,
  });
  expect(state).not.toHaveProperty('halfSpeedFirst');
  expect(timeline(state, mandolin, RANGE)).toEqual([]);
});

test("the player starts on no song, in the piano's first key, and on the song, key, instrument and staff given", () => {
  expect(initialState(5)).toMatchObject({ song: null, songKey: 'C', instrument: piano, staff: undefined });
  expect(initialState(5)).not.toHaveProperty('songPart');
  expect(
    initialState(5, { series: 3, song: SONG, group: 2, instrument: mandolin, songKey: 'D', staff: STAFF }),
  ).toMatchObject({ series: 3, song: SONG, group: 2, instrument: mandolin, songKey: 'D', staff: STAFF });
  // A mandolin's song starts in its own first key.
  expect(initialState(5, { instrument: mandolin }).songKey).toBe('G');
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

test("togglePass stops on the group's other pass, from Listen and from Your turn, stopped and playing, and the loop carries on from it", () => {
  const stopped = initialState(5, { ...QUARTERS });
  // Stopped on Listen: to Your turn, still stopped, a new pass; and back.
  const toYourTurn = run(stopped, { type: 'togglePass' });
  expect(toYourTurn).toMatchObject({ status: 'stopped', group: 0, head: null, pass: stopped.pass + 1 });
  expect(practice(toYourTurn).phase).toBe('your-turn');
  expect(practice(run(toYourTurn, { type: 'togglePass' })).phase).toBe('listen');
  // Playing Listen, a head lit: stopped on Your turn, nothing lit, the pass playing ended; Play plays Your turn, then Listen.
  const listening = tickUntil(run(stopped, { type: 'play' }), IN + 1.5);
  expect(listening.head).not.toBeNull();
  const fromListen = run(listening, { type: 'togglePass' });
  expect(fromListen).toMatchObject({ status: 'stopped', head: null, pass: listening.pass + 1 });
  expect(practice(fromListen).phase).toBe('your-turn');
  expect(timeline(fromListen, mandolin, RANGE)).toEqual([]);
  expect(passesOf(run(fromListen, { type: 'play' }), 3)).toEqual(['your-turn', 'listen', 'your-turn']);
  // Playing Your turn: stopped on Listen; Play plays Listen, then Your turn.
  const yourTurn = tickPass(run(stopped, { type: 'play' }));
  expect(practice(yourTurn).phase).toBe('your-turn');
  const fromYourTurn = run(yourTurn, { type: 'togglePass' });
  expect(fromYourTurn.status).toBe('stopped');
  expect(practice(fromYourTurn).phase).toBe('listen');
  expect(passesOf(run(fromYourTurn, { type: 'play' }), 3)).toEqual(['listen', 'your-turn', 'listen']);
  // Paused and in Manual Touch it stops too.
  expect(run(listening, { type: 'pause' }, { type: 'togglePass' }).status).toBe('stopped');
  expect(run(stopped, { type: 'replayNote', cursor: { bar: 0, note: 1 } }, { type: 'togglePass' })).toMatchObject({
    status: 'stopped',
    head: null,
  });
});

test('Listen sounds the notes and lights their heads in time, at full speed, with no beat markers', () => {
  // Two bars of quarters at 1x: a beat a second.
  let state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const entries = timeline(state, mandolin, RANGE);
  const { notes, heads, end } = kinds(entries);
  const times = [0, 1, 2, 3, 4, 5, 6, 7].map((t) => t + IN);
  // No entry is a beat marker's: the beats are counted in and clicked with the Metronome on.
  expect(entries.every((e) => !('beat' in e))).toBe(true);
  expect(notes).toEqual(times);
  expect(heads.map(([, head]) => head)).toEqual([0, 1].flatMap((bar) => [0, 1, 2, 3].map((note) => ({ bar, note }))));
  expect(end).toMatchObject({ at: 8 + IN, end: true });
  const group = groups(state, RANGE)[0];
  const midis = entries.flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : []));
  expect(midis).toEqual(group.phrase.bars.flat().map((n) => midiNumber(n.pitch!)));
  state = tickUntil(state, 2.5 + IN);
  expect(state).toMatchObject({ head: { bar: 0, note: 2 } });
  expect(state).not.toHaveProperty('beat');
});

test('Your turn leaves the notes silent for the same time and lights the heads in time', () => {
  const state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  expect(state.played).toBe(1);
  const { notes, heads, end } = kinds(timeline(state, mandolin, RANGE));
  expect(notes).toEqual([]);
  expect(heads.map(([at]) => at)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((t) => t + IN));
  expect(end).toMatchObject({ at: 8 + IN, end: true });
});

/** The accents of a pass's clicks, in order. */
const accents = (entries: Entry[]) => entries.flatMap((e) => (e.sound?.kind === 'click' ? [e.sound.accent] : []));
const BAR_ACCENTS = [true, false, false, false];

test('with the click off neither pass clicks at all; with it on, both click the count-in and every beat of the bars, the downbeats accented', () => {
  const off = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (const state of [off, tickPass(off)]) {
    const { clicks, notes, heads, end } = kinds(timeline(state, mandolin, RANGE));
    expect(clicks).toEqual([]);
    // The silent count-in still comes before the bars.
    expect(Math.min(...heads.map(([at]) => at as number), ...notes)).toBe(IN);
    expect(end).toMatchObject({ at: 8 + IN, end: true });
  }
  const on = run(initialState(5, { ...QUARTERS, click: true }), { type: 'play' });
  for (const state of [on, tickPass(on)]) {
    const entries = timeline(state, mandolin, RANGE);
    expect(kinds(entries).clicks).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(accents(entries)).toEqual([...BAR_ACCENTS, ...BAR_ACCENTS, ...BAR_ACCENTS]);
  }
});

test('every pass, Listen and Your turn, opens with a silent count-in of four beats the digit counts, the click off, and no head lit until the bars begin', () => {
  let state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (const phase of ['listen', 'your-turn', 'listen']) {
    expect(practice(state).phase).toBe(phase);
    const { clicks, notes, heads } = kinds(timeline(state, mandolin, RANGE));
    expect(clicks).toEqual([]);
    expect(Math.min(...heads.map(([at]) => at as number), ...notes)).toBe(IN);
    // The digit counts 1 to 4 on the beats, with no click heard.
    expect([0, 1, 2, 3].map((t) => countIn(state, RANGE, t)?.count)).toEqual([1, 2, 3, 4]);
    expect(tickUntil(state, IN).head).toBeNull();
    expect(tickUntil(state, IN + 0.001).head).toEqual({ bar: 0, note: 0 });
    state = tickPass(state);
  }
});

test('the count-in digit is the count heard, timed from its click, kept fading into the bars, and none outside the count-in', () => {
  const state = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(countIn(state, RANGE, 0)).toEqual({ count: 1, since: 0 });
  expect(countIn(state, RANGE, 2.5)).toEqual({ count: 3, since: 0.5 });
  expect(countIn(state, RANGE, 3.999)!.count).toBe(4);
  // Into the bars, the last count fades for DIGIT_FADE beats, then is gone.
  expect(countIn(state, RANGE, IN)).toEqual({ count: 4, since: 1 });
  expect(countIn(state, RANGE, IN + DIGIT_FADE - 0.01)).toEqual({ count: 4, since: expect.closeTo(1 + DIGIT_FADE - 0.01) });
  expect(countIn(state, RANGE, IN + DIGIT_FADE + 0.01)).toBeNull();
  expect(countIn(state, RANGE, IN + 2)).toBeNull();
  expect(countIn(state, RANGE, -0.01)).toBeNull();
  expect(countIn(initialState(5, { ...QUARTERS }), RANGE, 1)).toBeNull();
  expect(countIn(run(state, { type: 'pause' }), RANGE, 1)).toBeNull();
  // At 2x the count-in takes half the time.
  const fast = run(initialState(5, { ...QUARTERS, speed: 2 }), { type: 'play' });
  expect([0, 0.5, 1, 1.5].map((t) => countIn(fast, RANGE, t)?.count)).toEqual([1, 2, 3, 4]);
});

test('with Two beats chosen every pass opens with two counted beats, 3 and 4, clicked only with the click on, and the bars two beats in', () => {
  for (const click of [false, true]) {
    let state = run(initialState(5, { ...QUARTERS, leadIn: 'two', click }), { type: 'play' });
    expect(state.leadIn).toBe('two');
    for (const phase of ['listen', 'your-turn']) {
      expect(practice(state).phase).toBe(phase);
      const entries = timeline(state, mandolin, RANGE);
      const { clicks, heads, end } = kinds(entries);
      if (click) {
        expect(clicks.slice(0, 2)).toEqual([0, 1]);
        // The bar's last two beats: neither a downbeat.
        expect(accents(entries).slice(0, 2)).toEqual([false, false]);
      } else {
        expect(clicks).toEqual([]);
      }
      expect([0, 1].map((t) => countIn(state, RANGE, t)?.count)).toEqual([3, 4]);
      expect(heads[0][0]).toBe(2);
      expect(end).toMatchObject({ at: 2 + 8, end: true });
      state = tickPass(state);
    }
  }
  // In 3/4, two beats count 2 and 3, clicked only with the click on.
  const waltz = run(initialState(5, { mode: 'a-la-carte', params: THREE_QUARTERS, leadIn: 'two' }), { type: 'play' });
  expect([0, 1].map((t) => countIn(waltz, RANGE, t)?.count)).toEqual([2, 3]);
  expect(kinds(timeline(waltz, mandolin, RANGE)).clicks).toEqual([]);
  expect(kinds(timeline(reduce(waltz, { type: 'setClick', click: true }), mandolin, RANGE)).clicks.slice(0, 2)).toEqual([0, 1]);
});

test('a change of speed, click or lead-in while playing starts the pass again with nothing lit through its count-in', () => {
  const lit = tickUntil(run(initialState(5, { ...QUARTERS }), { type: 'play' }), IN + 2.5);
  expect(lit.head).toEqual({ bar: 0, note: 2 });
  const changes: Action[] = [
    { type: 'setSpeed', speed: 2 },
    { type: 'setClick', click: true },
    { type: 'setLeadIn', leadIn: 'two' },
  ];
  for (const change of changes) {
    const again = reduce(lit, change);
    expect(again).toMatchObject({ status: 'playing', head: null, pass: lit.pass + 1 });
    const { heads } = kinds(timeline(again, mandolin, RANGE));
    expect(tickUntil(again, heads[0][0] as number).head).toBeNull();
  }
  // In Manual Touch, a touched note stays lit through a change.
  const replayed = reduce(lit, { type: 'replayNote', cursor: { bar: 1, note: 0 } });
  for (const change of changes) expect(reduce(replayed, change).head).toEqual({ bar: 1, note: 0 });
});

test('setLeadIn while playing starts a new pass with its count-in, and while stopped does not', () => {
  const playing = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const two = reduce(playing, { type: 'setLeadIn', leadIn: 'two' });
  expect(two).toMatchObject({ leadIn: 'two', pass: playing.pass + 1, played: 0 });
  expect(kinds(timeline(two, mandolin, RANGE)).heads[0][0]).toBe(2);
  expect(reduce(initialState(5), { type: 'setLeadIn', leadIn: 'two' })).toMatchObject({ leadIn: 'two', pass: 0 });
});

test("next mid-count-in goes to the next group's Listen, from its own count-in", () => {
  const counting = tickUntil(run(initialState(5, { ...QUARTERS }), { type: 'play' }), 2.5);
  expect(counting.head).toBeNull();
  const next = reduce(counting, { type: 'next' });
  expect(next).toMatchObject({ status: 'playing', group: 1, played: 0, head: null, pass: counting.pass + 1 });
  expect(kinds(timeline(next, mandolin, RANGE)).heads[0][0]).toBe(IN);
  expect(reduce(next, { type: 'tick', entry: timeline(counting, mandolin, RANGE)[3] })).toBe(next);
});

test('turning the click while playing starts a new pass with or without clicks, and while stopped does not', () => {
  const playing = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const on = reduce(playing, { type: 'setClick', click: true });
  expect(on).toMatchObject({ click: true, pass: playing.pass + 1, played: 0 });
  expect(kinds(timeline(on, mandolin, RANGE)).clicks).toHaveLength(IN + 8);
  expect(kinds(timeline(reduce(on, { type: 'setClick', click: false }), mandolin, RANGE)).clicks).toEqual([]);
  expect(reduce(initialState(5), { type: 'setClick', click: true })).toMatchObject({ click: true, pass: 0 });
});

test("the speed scales the tempo: at 2x a pass takes half the time, its sounds unchanged but each note's length halved", () => {
  const normal = run(initialState(5, { ...QUARTERS, click: true }), { type: 'play' });
  const fast = reduce(normal, { type: 'setSpeed', speed: 2 });
  expect(fast.pass).toBe(normal.pass + 1);
  const a = timeline(normal, mandolin, RANGE);
  const b = timeline(fast, mandolin, RANGE);
  expect(b.map((e) => e.at * 2)).toEqual(a.map((e) => e.at));
  const halved = (sound: Entry['sound']) => (sound?.kind === 'note' ? { ...sound, length: sound.length / 2 } : sound);
  expect(b.map((e) => e.sound)).toEqual(a.map((e) => halved(e.sound)));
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
  state = tickUntil(state, 3 + IN);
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
  // Its first entry is its first note, after the silent count-in.
  expect(timeline(next, mandolin, RANGE)[0]).toMatchObject({ at: IN, pass: next.pass });
  // A tick of the pass before is ignored.
  expect(reduce(next, { type: 'tick', entry: timeline(mid, mandolin, RANGE).at(-1)! })).toBe(next);
});

test("back from a series' first group goes into the series before's last, and stays on the curriculum's first", () => {
  const playing = run(initialState(5, { series: 5 }), { type: 'play' });
  expect(reduce(playing, { type: 'back' })).toMatchObject({ series: 4, group: 3, played: 0, pass: playing.pass + 1 });
  expect(reduce(initialState(5, { series: 2 }), { type: 'back' })).toMatchObject({ series: 1, group: 7 });
  expect(reduce(initialState(5, { series: 9 }), { type: 'back' })).toMatchObject({ series: 8, group: 12 });
  // A series after a song goes back into the song, its one group, from its first bar.
  expect(reduce(initialState(5, { series: 8 }), { type: 'back' })).toMatchObject({
    series: 7,
    song: 'mary-had-a-little-lamb',
    group: 0,
    from: 0,
  });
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
  expect(reduce(initialState(5, { series: 8, group: 12 }), { type: 'next' })).toMatchObject({ series: 9, group: 0 });
  // A series a song follows goes on into the song's first group.
  expect(reduce(initialState(5, { series: 7 }), { type: 'next' })).toMatchObject({
    series: 7,
    song: 'mary-had-a-little-lamb',
    group: 0,
  });
  const end = initialState(5, { series: 19, group: 3 });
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

test('touching a note lights it and goes into Manual Touch; its sound is the note in the group', () => {
  const playing = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  const state = reduce(playing, { type: 'replayNote', cursor: { bar: 1, note: 2 } });
  expect(state).toMatchObject({ status: 'touch', head: { bar: 1, note: 2 } });
  expect(state.pass).toBeGreaterThan(playing.pass);
  const note = groups(state, RANGE)[0].phrase.bars[1][2];
  expect(soundAt(state, RANGE, { bar: 1, note: 2 })).toBe(midiNumber(note.pitch!));
});

test('a touch while playing, paused or stopped goes into Manual Touch on that note, and nothing of the pass is heard', () => {
  const stopped = initialState(5, { ...QUARTERS });
  const playing = tickUntil(run(stopped, { type: 'play' }), IN + 1);
  const stale = timeline(playing, mandolin, RANGE).at(-1)!;
  const paused = reduce(playing, { type: 'pause' });
  for (const from of [playing, paused, stopped]) {
    const touched = reduce(from, { type: 'replayNote', cursor: { bar: 0, note: 3 } });
    expect(touched).toMatchObject({ status: 'touch', head: { bar: 0, note: 3 } });
    expect(timeline(touched, mandolin, RANGE)).toEqual([]);
    expect(playhead(touched, RANGE, IN + 1)).toBeNull();
    expect(reduce(touched, { type: 'tick', entry: stale })).toBe(touched);
  }
});

test('in Manual Touch any note may be touched in any order, each lit', () => {
  let state = reduce(initialState(5, { ...QUARTERS }), { type: 'replayNote', cursor: { bar: 1, note: 3 } });
  for (const cursor of [{ bar: 0, note: 0 }, { bar: 1, note: 1 }, { bar: 0, note: 2 }, { bar: 0, note: 2 }]) {
    state = reduce(state, { type: 'replayNote', cursor });
    expect(state).toMatchObject({ status: 'touch', head: cursor });
  }
});

test('Play from Manual Touch plays the pass it left again from its count-in, nothing lit', () => {
  let state = tickPass(run(initialState(5, { ...QUARTERS }), { type: 'play' }));
  state = reduce(tickUntil(state, IN + 1), { type: 'replayNote', cursor: { bar: 1, note: 0 } });
  state = reduce(state, { type: 'play' });
  expect(state).toMatchObject({ status: 'playing', played: 1, head: null });
  const { heads } = kinds(timeline(state, mandolin, RANGE));
  expect(heads[0][0]).toBe(IN);
  expect(passesOf(state, 1)).toEqual(['your-turn']);
});

test('Pause does nothing in Manual Touch, and Next, Back and held Back keep it with nothing lit', () => {
  const touched = reduce(initialState(5, { group: 3 }), { type: 'replayNote', cursor: { bar: 0, note: 0 } });
  expect(reduce(touched, { type: 'pause' })).toBe(touched);
  expect(reduce(touched, { type: 'next' })).toMatchObject({ status: 'touch', group: 4, head: null });
  expect(reduce(touched, { type: 'back' })).toMatchObject({ status: 'touch', group: 2, head: null });
  expect(reduce(touched, { type: 'toStart' })).toMatchObject({ status: 'touch', group: 0, head: null });
});

test('the player draws from C4 to C6', () => {
  expect(RANGE).toEqual({ lowest: 60, highest: 84 });
});

test('goTo moves to a group of a series, stopped on its first pass', () => {
  const state = reduce(run(initialState(5), { type: 'play' }), { type: 'goTo', series: 3, group: 4 });
  expect(state).toMatchObject({ series: 3, group: 4, status: 'stopped', played: 0 });
  expect(groups(state, RANGE)[4]).toEqual(seriesGroups(3, 5, RANGE)[4]);
});

/** Frère Jacques, the song after series 3: eight 4/4 bars, played whole. */
const SONG = 'frere-jacques';
/** The song, stopped, in C on the piano. */
const SONG_START = () => initialState(5, { series: 3, song: SONG });
/** The song's beats: eight bars of four. */
const SONG_BEATS = 32;
/** A staff's outer lines, E-flat 4 to A5: Kite 4-369's. */
const STAFF = { lowest: 63, highest: 81 };

/** A song as the player plays it: one group, its whole melody, as songIn moves it. */
function wholeSong(id: string, key: string, instrument: Instrument, staff?: PitchRange, range?: PitchRange): Group[] {
  return [{ phrase: songIn(id, key, instrument, staff, range), bar: 1 }];
}

/** The entries before the song's third bar: its first two bars' and the count-in's. */
const firstTwoBars = (times: number[]) => times.filter((t) => t < IN + 8);

test("next from series 3's last group goes into Frère Jacques, one group of all its bars, and on into series 4; back stays in it", () => {
  let state = reduce(initialState(5, { series: 3, group: 7 }), { type: 'next' });
  expect(state).toMatchObject({ series: 3, song: SONG, group: 0, from: 0 });
  expect(groups(state, RANGE)).toEqual(wholeSong(SONG, 'C', piano));
  const [song] = groups(state, RANGE);
  expect(song.phrase.bars).toHaveLength(8);
  // Next goes on from the song.
  state = reduce(state, { type: 'next' });
  expect(state).toMatchObject({ series: 4, song: null, group: 0 });
  // Back from series 4's first group into the song, from its first bar; Back in it never leaves it.
  state = reduce(state, { type: 'back' });
  expect(state).toMatchObject({ series: 3, song: SONG, group: 0, from: 0 });
  expect(reduce(state, { type: 'back' })).toBe(state);
  // Other series go on and back as before.
  expect(reduce(initialState(5, { series: 2, group: 7 }), { type: 'next' })).toMatchObject({ series: 3, song: null, group: 0 });
  expect(reduce(initialState(5, { series: 5 }), { type: 'back' })).toMatchObject({ series: 4, song: null });
});

test("Back in a song starts its pass again two bars before the bar heard, held to its first bar, never leaving it", () => {
  const listen = run(SONG_START(), { type: 'play' });
  // Bar 6 (5 from 0) heard: the same pass, Listen, from bar 4 (3 from 0), nothing lit.
  const lit = tickUntil(listen, IN + 5 * 4 + 1, piano);
  expect(lit.head).toMatchObject({ bar: 5 });
  const back = reduce(lit, { type: 'back', bar: 5 });
  expect(back).toMatchObject({ status: 'playing', series: 3, song: SONG, from: 3, played: 0, head: null });
  expect(back.pass).toBe(lit.pass + 1);
  expect(practice(back).phase).toBe('listen');
  // In Your turn it stays Your turn.
  const turn = tickUntil(tickPass(listen, piano), IN + 9, piano);
  expect(reduce(turn, { type: 'back', bar: 2 })).toMatchObject({ from: 0, played: 1, pass: turn.pass + 1 });
  // Held to the song's first bar.
  for (const bar of [0, 1, 2]) expect(reduce(lit, { type: 'back', bar })).toMatchObject({ from: 0, pass: lit.pass + 1 });
  // Stopped: two bars before the bar it starts from, held to its first.
  const paused = reduce(back, { type: 'pause' });
  expect(reduce(paused, { type: 'back' })).toMatchObject({ status: 'paused', series: 3, song: SONG, from: 1, pass: paused.pass });
  expect(run(paused, { type: 'back' }, { type: 'back' })).toMatchObject({ song: SONG, from: 0 });
  const first = SONG_START();
  expect(reduce(first, { type: 'back' })).toBe(first);
});

test("held Back starts a song from its first bar; Next goes on from it; moving while playing starts the new group's Listen", () => {
  const back = reduce(tickUntil(run(SONG_START(), { type: 'play' }), IN + 21, piano), { type: 'back', bar: 5 });
  expect(reduce(back, { type: 'toStart' })).toMatchObject({ status: 'playing', from: 0, pass: back.pass + 1 });
  const paused = reduce(back, { type: 'pause' });
  expect(reduce(paused, { type: 'toStart' })).toMatchObject({ status: 'paused', from: 0 });
  expect(reduce(SONG_START(), { type: 'toStart' })).toEqual(SONG_START());
  // Even while playing from its first bar, held Back starts the pass again.
  const playingSong = run(SONG_START(), { type: 'play' });
  expect(reduce(playingSong, { type: 'toStart' })).toMatchObject({ from: 0, pass: playingSong.pass + 1 });
  expect(reduce(back, { type: 'next' })).toMatchObject({ status: 'playing', series: 4, song: null, group: 0, from: 0 });
  const playing = run(initialState(5, { series: 3, group: 7 }), { type: 'play' });
  expect(reduce(playing, { type: 'next' })).toMatchObject({ status: 'playing', song: SONG, group: 0, from: 0, played: 0, pass: playing.pass + 1 });
});

test("a song's pass from a later bar sounds and lights from it after its count-in, its heads and playhead the song's", () => {
  const listen = run(SONG_START(), { type: 'play' });
  const whole = timeline(listen, piano, RANGE);
  const back = reduce(tickUntil(listen, IN + 17, piano), { type: 'back', bar: 4 });
  expect(back.from).toBe(2);
  const entries = timeline(back, piano, RANGE);
  // The whole pass's entries from bar 3 on, two bars (eight beats) sooner, after the same count-in.
  const later = whole.slice(0, -1).filter((e) => e.at >= IN + 8);
  expect(entries.slice(0, -1)).toEqual(later.map((e) => ({ ...e, at: e.at - 8, pass: back.pass })));
  expect(kinds(entries).end).toMatchObject({ at: IN + SONG_BEATS - 8, end: true });
  // The heads name the song's bars: bar 3 (2 from 0) first.
  expect(tickUntil(back, IN + 0.5, piano)).toMatchObject({ head: { bar: 2, note: 0 } });
  // The playhead counts from the song's start: the count-in the bar before, then on to the song's end.
  expect(playhead(back, RANGE, 0)).toBe(4);
  expect(playhead(back, RANGE, IN)).toBe(8);
  expect(playhead(back, RANGE, IN + 24)).toBe(SONG_BEATS);
  expect(playhead(back, RANGE, IN + 30)).toBe(SONG_BEATS);
  expect([0, 1, 2, 3].map((t) => countIn(back, RANGE, t)?.count)).toEqual([1, 2, 3, 4]);
  // The pass's end: the next pass, Your turn, from the song's first bar.
  const next = tickPass(back, piano);
  expect(next).toMatchObject({ status: 'playing', from: 0, played: 1 });
  expect(practice(next).phase).toBe('your-turn');
  expect(kinds(timeline(next, piano, RANGE)).end).toMatchObject({ at: IN + SONG_BEATS });
});

test("a change that starts the pass again, or a move, starts a song from its first bar", () => {
  const back = reduce(tickUntil(run(SONG_START(), { type: 'play' }), IN + 21, piano), { type: 'back', bar: 5 });
  const changes: Action[] = [
    { type: 'setSpeed', speed: 0.5 },
    { type: 'setClick', click: true },
    { type: 'setLeadIn', leadIn: 'two' },
    { type: 'setSongKey', key: 'G' },
    { type: 'setInstrument', instrument: mandolin },
    { type: 'setStaff', staff: STAFF },
    { type: 'goTo', series: 3, group: 0, song: SONG },
  ];
  for (const change of changes) expect(reduce(back, change).from).toBe(0);
  // Pause and Play keep it: the pass plays again from the bar it starts from.
  expect(run(back, { type: 'pause' }, { type: 'play' }).from).toBe(3);
});

test('goTo moves to the song after a series, and without one to the series', () => {
  const state = reduce(initialState(5), { type: 'goTo', series: 3, group: 0, song: SONG });
  expect(state).toMatchObject({ series: 3, song: SONG, group: 0, status: 'stopped' });
  expect(reduce(state, { type: 'goTo', series: 3, group: 5 })).toMatchObject({ series: 3, song: null, group: 5 });
});

test("a song's Listen sounds its melody alone and lights its heads; its Your turn sounds nothing and lights them in their time", () => {
  const listen = run(SONG_START(), { type: 'play' });
  const group = groups(listen, RANGE)[0];
  const sounded = (entries: Entry[]) => entries.flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : [])).sort();
  // The first two bars: the melody in eight quarters.
  expect(group.phrase.bars.slice(0, 2).flat()).toHaveLength(8);
  const quarters = [0, 1, 2, 3, 4, 5, 6, 7].map((t) => t + IN);
  const entries = timeline(listen, piano, RANGE);
  // The whole melody, and nothing under it, to its last bar.
  expect(sounded(entries)).toEqual(pitchesOf(group.phrase.bars).sort());
  expect(firstTwoBars(kinds(entries).notes)).toEqual(quarters);
  const heads = entries.filter((e) => e.head).map((e) => e.at);
  expect(firstTwoBars(heads)).toEqual(quarters);
  expect(heads).toHaveLength(group.phrase.bars.flat().length);
  expect(kinds(entries).end).toMatchObject({ at: SONG_BEATS + IN, end: true });

  const yourTurn = tickPass(listen, piano);
  expect(practice(yourTurn).phase).toBe('your-turn');
  const turn = timeline(yourTurn, piano, RANGE);
  expect(sounded(turn)).toEqual([]);
  expect(turn.filter((e) => e.head).map((e) => e.at)).toEqual(heads);
  expect(kinds(turn).end).toMatchObject({ at: SONG_BEATS + IN, end: true });

  // Each head is lit in its own note's time, and nothing through the count-in.
  for (const state of [listen, yourTurn]) {
    expect(tickUntil(state, IN, piano)).toMatchObject({ head: null });
    expect(tickUntil(state, IN + 2.5, piano)).toMatchObject({ head: { bar: 0, note: 2 } });
    expect(tickUntil(state, IN + 4.5, piano)).toMatchObject({ head: { bar: 1, note: 0 } });
  }
  // The pass's end lights nothing.
  expect(tickPass(listen, piano)).toMatchObject({ head: null });
});

test("a song's pass has the count-in, the Metronome's clicks, the speed and the pair count as an exercise's, counting whole songs", () => {
  const clicking = run(initialState(5, { series: 3, song: SONG, click: true }), { type: 'play' });
  const entries = timeline(clicking, piano, RANGE);
  // The count-in's bar and the song's eight.
  expect(kinds(entries).clicks).toEqual(Array.from({ length: IN + SONG_BEATS }, (_, beat) => beat));
  expect(accents(entries)).toEqual(Array.from({ length: 9 }, () => BAR_ACCENTS).flat());
  expect([0, 1, 2, 3].map((t) => countIn(clicking, RANGE, t)?.count)).toEqual([1, 2, 3, 4]);
  expect(playhead(clicking, RANGE, IN + 8)).toBe(8);
  expect(playhead(clicking, RANGE, IN + SONG_BEATS)).toBe(SONG_BEATS);
  const fast = reduce(clicking, { type: 'setSpeed', speed: 2 });
  expect(timeline(fast, piano, RANGE).map((e) => e.at * 2)).toEqual(entries.map((e) => e.at));
  // Two pairs: Listen and Your turn twice, each the whole song, then stopped on it.
  let twice = run(SONG_START(), { type: 'setPasses', passes: 2 }, { type: 'play' });
  expect(passesOf(twice, 4, piano)).toEqual([...PAIR, ...PAIR]);
  for (let i = 0; i < 4; i++) {
    expect(kinds(timeline(twice, piano, RANGE)).end).toMatchObject({ at: IN + SONG_BEATS });
    twice = tickPass(twice, piano);
  }
  expect(twice).toMatchObject({ status: 'stopped', series: 3, song: SONG, group: 0, from: 0, played: 0 });
});

test('a touch on a note of the song goes into Manual Touch on it, lit, its sound its pitch', () => {
  const playing = tickUntil(run(SONG_START(), { type: 'play' }), IN + 2.5, piano);
  const group = groups(playing, RANGE)[0];
  const touched = reduce(playing, { type: 'replayNote', cursor: { bar: 1, note: 2 } });
  expect(touched).toMatchObject({ status: 'touch', head: { bar: 1, note: 2 } });
  expect(timeline(touched, piano, RANGE)).toEqual([]);
  expect(soundAt(touched, RANGE, { bar: 1, note: 2 })).toBe(midiNumber(group.phrase.bars[1][2].pitch!));
  // Play plays the pass it left again, nothing lit.
  expect(reduce(touched, { type: 'play' })).toMatchObject({ status: 'playing', head: null });
});

test("a change of the song's key, instrument or staff moves the song and, while playing, starts its pass again", () => {
  const lit = tickUntil(run(SONG_START(), { type: 'play' }), IN + 2.5, piano);
  const changes: [Action, unknown][] = [
    [{ type: 'setSongKey', key: 'G' }, wholeSong(SONG, 'G', piano)],
    [{ type: 'setInstrument', instrument: mandolin }, wholeSong(SONG, 'G', mandolin)],
    [{ type: 'setStaff', staff: STAFF }, wholeSong(SONG, 'C', piano, STAFF)],
  ];
  for (const [change, moved] of changes) {
    const again = reduce(lit, change);
    expect(again).toMatchObject({ status: 'playing', head: null, pass: lit.pass + 1, played: 0 });
    expect(groups(again, RANGE)).toEqual(moved);
  }
  // The staff moves Frère Jacques up an octave, onto it.
  expect(wholeSong(SONG, 'C', piano, STAFF)).not.toEqual(wholeSong(SONG, 'C', piano));
  // Stopped, a change moves the song without a pass.
  expect(reduce(SONG_START(), { type: 'setStaff', staff: STAFF })).toMatchObject({ staff: STAFF, pass: 0 });
});

test("a change of the song's key, instrument or staff clears the lit note, stopped, in Manual Touch and playing", () => {
  const start = initialState(5, { series: 7, song: MARY });
  const head = { ...start, head: { bar: 1, note: 2 } };
  const lit: PlayerState[] = [head, reduce(start, { type: 'replayNote', cursor: { bar: 1, note: 2 } }), { ...head, status: 'playing' }];
  const changes: Action[] = [
    { type: 'setSongKey', key: 'G' },
    { type: 'setInstrument', instrument: mandolin },
    { type: 'setStaff', staff: STAFF },
  ];
  for (const state of lit) {
    for (const change of changes) {
      // Nothing lit, the status kept: a pass playing starts again, one stopped or touched starts no pass.
      const pass = state.status === 'playing' ? state.pass + 1 : state.pass;
      expect(reduce(state, change)).toMatchObject({ status: state.status, head: null, pass });
    }
  }
});

test("a song key the instrument does not offer is the instrument's first", () => {
  const state = initialState(5, { series: 3, song: SONG, instrument: mandolin, songKey: 'C' });
  expect(songKeyOf(state)).toBe('G');
  expect(groups(state, RANGE)).toEqual(wholeSong(SONG, 'G', mandolin));
  expect(songKeyOf(reduce(state, { type: 'setSongKey', key: 'A' }))).toBe('A');
  expect(songKeyOf(reduce(state, { type: 'setInstrument', instrument: piano }))).toBe('C');
});

const MARY = 'mary-had-a-little-lamb';

test('a song is placed on the staff given: Mary Had a Little Lamb with Touch lies wholly on it', () => {
  for (const songKey of piano.keys) {
    const state = initialState(5, { series: 7, song: MARY, songKey, partRange: COMB, staff: STAFF });
    const [group] = groups(state, spanOf(piano, COMB));
    expect(group).toEqual(wholeSong(MARY, songKey, piano, STAFF, COMB)[0]);
    for (const midi of pitchesOf(group.phrase.bars)) {
      expect(midi).toBeGreaterThanOrEqual(STAFF.lowest);
      expect(midi).toBeLessThanOrEqual(STAFF.highest);
    }
  }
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
  // A 4/4 bar: its count-in's four clicks, then the bar's.
  expect(clicks).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(notes).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t) => t + IN));
});

test('a 3/8 bar a la carte counts in three eighth beats, then clicks its three in 1.5 seconds with the click on', () => {
  const threeEighths: ExerciseParams = { ...THREE_QUARTERS, rhythm: 'eighth' };
  const state = run(initialState(5, { mode: 'a-la-carte', params: threeEighths, click: true }), { type: 'play' });
  const entries = timeline(state, mandolin, RANGE);
  const { clicks, end } = kinds(entries);
  expect(clicks).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
  expect(accents(entries)).toEqual([true, false, false, true, false, false]);
  expect(end!.at).toBe(3);
  expect([0, 0.5, 1].map((t) => countIn(state, RANGE, t)?.count)).toEqual([1, 2, 3]);
});

test('the playhead is at each beat on its time at 1x, in both passes, and at a beat a half second at 2x', () => {
  // Two bars of quarters: eight beats.
  const listen = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  for (const state of [listen, tickPass(listen)]) {
    for (const beat of [0, 1, 2, 3, 4, 5, 6, 7, 8]) expect(playhead(state, RANGE, beat + IN)).toBe(beat);
    expect(playhead(state, RANGE, 2.5 + IN)).toBe(2.5);
  }
  const fast = run(initialState(5, { ...QUARTERS, speed: 2 }), { type: 'play' });
  for (const beat of [0, 1, 2, 3, 4, 5, 6, 7, 8]) expect(playhead(fast, RANGE, (beat + IN) / 2)).toBe(beat);
});

test('the playhead is none stopped, paused or before the pass is heard, negative through the count-in, and stops at the end of the bars', () => {
  const stopped = initialState(5, { group: WHOLE });
  expect(playhead(stopped, RANGE, 1)).toBeNull();
  const state = run(stopped, { type: 'play' });
  expect(playhead(run(state, { type: 'pause' }), RANGE, 1)).toBeNull();
  expect(playhead(state, RANGE, -0.01)).toBeNull();
  // The count-in: the beats before the bar's start.
  expect(playhead(state, RANGE, 0)).toBe(-IN);
  expect(playhead(state, RANGE, 2.5)).toBe(2.5 - IN);
  expect(playhead(state, RANGE, IN)).toBe(0);
  // A whole-note group is one bar of four beats.
  expect(playhead(state, RANGE, IN + 4)).toBe(4);
  expect(playhead(state, RANGE, IN + 4.5)).toBe(4);
});

type Note = ReturnType<typeof seriesGroups>[number]['phrase']['bars'][number][number];

/** A seed and a group of a later series whose bar `has` what is looked for, playing. */
function playingWhere(series: number, has: (bar: Note[]) => boolean): PlayerState {
  for (let seed = 0; seed < 200; seed++) {
    const group = seriesGroups(series, seed, RANGE).findIndex((g) => has(g.phrase.bars[0]));
    if (group >= 0) return run(initialState(seed, { series, group }), { type: 'play' });
  }
  throw new Error(`no group of series ${series} has it`);
}

/** Each note's onset in quarter beats, from the bar's start. */
function onsets(bar: Note[]): number[] {
  let beat = 0;
  return bar.map((n) => {
    const at = beat;
    beat += (4 / n.base) * (2 - 0.5 ** n.dots);
    return at;
  });
}

test('a rest lights no head: the note before it stays lit to its start, nothing through it, and the next note lights again', () => {
  const state = playingWhere(16, (bar) => bar.some((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null && i < bar.length - 1));
  const bar = groups(state, RANGE)[state.group].phrase.bars[0];
  const rest = bar.findIndex((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null);
  const at = onsets(bar);
  const entries = timeline(state, mandolin, RANGE);
  // No head entry is a rest's; a rest entry at its start.
  expect(entries.filter((e) => e.head).map((e) => e.head!.note)).toEqual(bar.flatMap((n, i) => (n.pitch ? [i] : [])));
  expect(entries.filter((e) => e.rest).map((e) => e.at)).toEqual(bar.flatMap((n, i) => (n.pitch ? [] : [IN + at[i]])));
  expect(tickUntil(state, IN + at[rest] - 0.001).head).toEqual({ bar: 0, note: rest - 1 });
  expect(tickUntil(state, IN + at[rest] + 0.001).head).toBeNull();
  const next = bar.findIndex((n, i) => i > rest && n.pitch !== null);
  expect(tickUntil(state, IN + at[next] + 0.001).head).toEqual({ bar: 0, note: next });
  // The playhead runs on through the rest's beats.
  const end = rest + 1 < bar.length ? at[rest + 1] : 4;
  const through = [0, 0.25, 0.5, 0.75, 1].map((f) => at[rest] + f * (end - at[rest]));
  expect(through.map((beat) => playhead(state, RANGE, IN + beat))).toEqual(through);
  // In Your turn too.
  expect(tickUntil(tickPass(state), IN + at[rest] + 0.001).head).toBeNull();
});

// The piano as it was (session 118): a piano note sounds its sample alone, its length (session 122) unused.
test('a whole note in Listen on the piano sounds its sample alone, once, at its time', () => {
  const plays: unknown[][] = [];
  const port: AudioPort = {
    play: (sample, rate, delay) => {
      plays.push([sample, rate, delay]);
      return () => {};
    },
    hold: () => () => {},
    preload: () => {},
    prime: () => {},
    now: () => 0,
    latency: () => 0,
  };
  const state = run(initialState(5, { series: 1, group: WHOLE }), { type: 'play' });
  expect(practice(state).phase).toBe('listen');
  const midi = soundAt(state, RANGE, { bar: 0, note: 0 });
  const entries = timeline(state, piano, RANGE);
  expect(entries.filter((e) => e.sound?.kind === 'note').map((e) => e.sound)).toEqual([{ kind: 'note', midi, length: 4 }]);
  for (const { sound, at } of entries) {
    if (sound?.kind === 'note') playNote(port, 'piano', sound.midi, at, sound.length);
  }
  const { sample, rate } = bankSample('piano', midi);
  expect(plays).toEqual([[sample, rate, IN]]);
});

test('a tied note is lit once at its attack and stays lit through the note it is tied to, sounding once for both', () => {
  const state = playingWhere(19, (bar) => bar.some((n) => n.tie));
  const bar = groups(state, RANGE)[state.group].phrase.bars[0];
  const tied = bar.findIndex((n) => n.tie);
  const at = onsets(bar);
  const entries = timeline(state, mandolin, RANGE);
  const heads = entries.filter((e) => e.head).map((e) => e.head!.note);
  expect(heads).toContain(tied);
  expect(heads).not.toContain(tied + 1);
  expect(heads).toHaveLength(bar.length - 1);
  // One note sounds for the tied note, none at the note it is tied to.
  expect(kinds(entries).notes).toEqual(at.filter((_, i) => i !== tied + 1).map((t) => t + IN));
  const sounded = entries.find((e) => e.sound?.kind === 'note' && e.at === IN + at[tied])!;
  // Its length both notes' (a quarter beat is a second at 1x), so a recorder's note is held through the tie.
  expect(sounded.sound).toEqual({ kind: 'note', midi: midiNumber(bar[tied].pitch!), length: at[tied + 2] - at[tied] });
  // Lit from its attack until the next attack, through the tie.
  for (const t of [at[tied], at[tied + 1], at[tied + 2] - 0.001]) {
    expect(tickUntil(state, IN + t + 0.0001).head).toEqual({ bar: 0, note: tied });
  }
  expect(tickUntil(state, IN + at[tied + 2] + 0.0001).head).toEqual({ bar: 0, note: tied + 2 });
});

test("a dotted and a sixteenths group's heads are lit at each note's onset, at the speed", () => {
  for (const series of [17, 18]) {
    const state = playingWhere(series, () => true);
    for (const speed of [1, 2] as const) {
      const at = reduce(state, { type: 'setSpeed', speed });
      const bar = groups(at, RANGE)[at.group].phrase.bars[0];
      const heads = kinds(timeline(at, mandolin, RANGE)).heads;
      expect(heads.map(([t]) => (t as number) * speed)).toEqual(onsets(bar).map((t) => t + IN));
      expect(heads.map(([, head]) => head)).toEqual(bar.map((_, note) => ({ bar: 0, note })));
    }
  }
  // The sixteenths and dotted rhythms do come up.
  expect(playingWhere(18, (bar) => bar.some((n) => n.base === 16))).toBeTruthy();
  expect(playingWhere(17, (bar) => bar.some((n) => n.dots === 1))).toBeTruthy();
});

test("a touch on any pitched note of series 15 to 19 sounds that note's pitch", () => {
  for (const series of [15, 16, 17, 18, 19]) {
    for (const [group, g] of seriesGroups(series, 5, RANGE).entries()) {
      const state = initialState(5, { series, group });
      g.phrase.bars[0].forEach((n, note) => {
        if (n.pitch) expect(soundAt(state, RANGE, { bar: 0, note })).toBe(midiNumber(n.pitch));
      });
    }
  }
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
  // Nothing through the count-in; then each head from its note.
  expect(lit(start + latency + IN - 0.001)).toBeUndefined();
  expect(lit(start + latency + IN)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + IN + 0.999)).toEqual({ bar: 0, note: 0 });
  expect(lit(start + latency + IN + 1)).toEqual({ bar: 0, note: 1 });
  expect(lit(start + latency + IN + 4)).toEqual({ bar: 1, note: 0 });
});

/** The state's Your turn, adaptive: its Listen played to its end on the piano. */
const adaptiveTurn = (state: PlayerState) =>
  tickPass(run(state, { type: 'setRhythm', rhythm: 'adaptive' }, { type: 'play' }), piano);

/** Plays one strike of the pitches given, or of the note waited for. */
const strike = (state: PlayerState, midis = [soundAt(state, RANGE, state.head!)]) =>
  reduce(state, { type: 'played', midis });

test('the rhythm is fixed unless given, and set by setRhythm', () => {
  expect(initialState(5).rhythm).toBe('fixed');
  expect(initialState(5, { rhythm: 'adaptive' }).rhythm).toBe('adaptive');
  expect(reduce(initialState(5), { type: 'setRhythm', rhythm: 'adaptive' }).rhythm).toBe('adaptive');
});

test("the exercises' span on an instrument is RANGE kept to its range", () => {
  expect(spanOf(piano)).toEqual(RANGE);
  expect(spanOf({ ...piano, range: { lowest: 55, highest: 76 } })).toEqual({ lowest: 60, highest: 76 });
});

/** Touch's range, F#3 to B5. */
const COMB = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };
const pitchesOf = (bars: Phrase['bars']) => bars.flat().flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));

test("with the student's range F#3 to B5 the span is C4 to B5, and every note of each series' groups lies in it", () => {
  expect(spanOf(piano, COMB)).toEqual({ lowest: 60, highest: 83 });
  expect(spanOf(piano, undefined)).toEqual(spanOf(piano));
  for (const series of curriculum.series) {
    const state = initialState(5, { series: series.id, partRange: COMB });
    for (const group of groups(state, spanOf(piano, COMB))) {
      for (const midi of pitchesOf(group.phrase.bars)) {
        expect(midi).toBeGreaterThanOrEqual(COMB.lowest);
        expect(midi).toBeLessThanOrEqual(COMB.highest);
      }
    }
  }
});

test("with the student's range F#3 to B5 every song in each key lies in it, moved as songIn moves it onto the staff", () => {
  for (const s of songs) {
    expect(songKeys(s.id, piano, COMB)).toEqual(piano.keys);
    for (const songKey of piano.keys) {
      const state = initialState(5, { series: s.after, song: s.id, songKey, partRange: COMB, staff: STAFF });
      const [group] = groups(state, spanOf(piano, COMB));
      expect(group).toEqual({ phrase: songIn(s.id, songKey, piano, STAFF, COMB), bar: 1 });
      for (const midi of pitchesOf(group.phrase.bars)) {
        expect(midi).toBeGreaterThanOrEqual(COMB.lowest);
        expect(midi).toBeLessThanOrEqual(COMB.highest);
      }
    }
  }
});

test('setInstrument carries the range the student plays in, and leaves none where none is given', () => {
  const touch = reduce(initialState(5), { type: 'setInstrument', instrument: piano, partRange: COMB });
  expect(touch.partRange).toEqual(COMB);
  expect(reduce(touch, { type: 'setInstrument', instrument: mandolin }).partRange).toBeUndefined();
  expect(initialState(5).partRange).toBeUndefined();
});

test('setStaff carries the pack\'s staff, and leaves none where none is given', () => {
  const placed = reduce(initialState(5), { type: 'setStaff', staff: STAFF });
  expect(placed.staff).toEqual(STAFF);
  expect(reduce(placed, { type: 'setStaff' }).staff).toBeUndefined();
  expect(initialState(5).staff).toBeUndefined();
});

test("songKeys gives the instrument's keys in which the song fits: all of them with no song, none where nothing fits", () => {
  expect(songKeys(null, mandolin)).toEqual(mandolin.keys);
  for (const s of songs) {
    expect(songKeys(s.id, piano)).toEqual(piano.keys);
    expect(songKeys(s.id, mandolin)).toEqual(mandolin.keys);
  }
  // Frère Jacques spans fourteen semitones: thirteen refuse it in every key.
  expect(songKeys(SONG, piano, { lowest: 60, highest: 73 })).toEqual([]);
  // A key kept that does not fit falls to the first that does: G3 to A4 holds it in C alone.
  const narrow = { lowest: 55, highest: 69 };
  const fitting = songKeys(SONG, piano, narrow);
  expect(fitting).toEqual(['C']);
  expect(songKeyOf(initialState(5, { series: 3, song: SONG, songKey: 'G', partRange: narrow }))).toBe('C');
});

test('an adaptive Your turn has no clock: nothing in its timeline, no count-in, its first note lit and the playhead at it', () => {
  const turn = adaptiveTurn(initialState(5, { ...QUARTERS }));
  expect(practice(turn).phase).toBe('your-turn');
  expect(adaptive(turn)).toBe(true);
  expect(turn).toMatchObject({ status: 'playing', head: { bar: 0, note: 0 } });
  expect(timeline(turn, piano, RANGE)).toEqual([]);
  for (const position of [0, 2, IN, IN + 3]) {
    expect(countIn(turn, RANGE, position)).toBeNull();
    expect(playhead(turn, RANGE, position)).toBe(0);
  }
  // A song is not heard in it either, and waits on its first note.
  const song = adaptiveTurn(SONG_START());
  expect(timeline(song, piano, RANGE)).toEqual([]);
  expect(song.head).toEqual({ bar: 0, note: 0 });
});

test('in an adaptive Your turn the note waited for moves it on, and the playhead with it', () => {
  const turn = adaptiveTurn(initialState(5, { ...QUARTERS }));
  const on = strike(turn);
  expect(on.head).toEqual({ bar: 0, note: 1 });
  expect(playhead(on, RANGE, 0)).toBe(1);
  // On into the second bar.
  const second = [0, 1, 2, 3].reduce((s) => strike(s), turn);
  expect(second.head).toEqual({ bar: 1, note: 0 });
  expect(playhead(second, RANGE, 0)).toBe(4);
});

test('in an adaptive Your turn a wrong note, the right pitch class in another octave, and a chord holding it change nothing', () => {
  const turn = adaptiveTurn(initialState(5, { ...QUARTERS }));
  const midi = soundAt(turn, RANGE, turn.head!);
  for (const midis of [[midi + 1], [midi - 1], [midi + 12], [midi - 12], [midi, midi + 4], [midi + 4, midi], []]) {
    expect(strike(turn, midis)).toBe(turn);
  }
});

test('in an adaptive Your turn a rest is passed over, and a tied note is waited on once', () => {
  const withRest = playingWhere(16, (bar) => bar.some((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null && i < bar.length - 1));
  const bar = groups(withRest, RANGE)[withRest.group].phrase.bars[0];
  const rest = bar.findIndex((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null);
  const next = bar.findIndex((n, i) => i > rest && n.pitch !== null);
  let state = adaptiveTurn(withRest);
  while (state.head!.note < rest - 1) state = strike(state);
  expect(state.head).toEqual({ bar: 0, note: rest - 1 });
  expect(strike(state).head).toEqual({ bar: 0, note: next });

  const withTie = playingWhere(19, (bar) => bar.some((n) => n.tie));
  const tiedBar = groups(withTie, RANGE)[withTie.group].phrase.bars[0];
  const tied = tiedBar.findIndex((n) => n.tie);
  state = adaptiveTurn(withTie);
  while (state.head!.note < tied) state = strike(state);
  expect(state.head).toEqual({ bar: 0, note: tied });
  expect(strike(state).head).toEqual({ bar: 0, note: tied + 2 });
});

test('in an adaptive Your turn the last note ends the pass as a fixed one ends, and the loop carries on', () => {
  const turn = adaptiveTurn(initialState(5, { ...QUARTERS }));
  const last = [...Array(7)].reduce((s: PlayerState) => strike(s), turn);
  expect(last.head).toEqual({ bar: 1, note: 3 });
  const ended = strike(last);
  expect(ended).toMatchObject({ status: 'playing', played: 2, head: null, pass: last.pass + 1 });
  expect(practice(ended).phase).toBe('listen');
  expect(timeline(ended, piano, RANGE).length).toBeGreaterThan(0);
  // Its Listen played, the next Your turn waits on the first note again.
  expect(tickPass(ended, piano).head).toEqual({ bar: 0, note: 0 });
  // With one pair to play, stopped on the group.
  const once = adaptiveTurn(reduce(initialState(5, { ...QUARTERS }), { type: 'setPasses', passes: 1 }));
  const stopped = [...Array(8)].reduce((s: PlayerState) => strike(s), once);
  expect(stopped).toMatchObject({ status: 'stopped', played: 0, head: null });
});

test('Listen is always fixed, and a fixed pass is unchanged: played changes neither', () => {
  const adaptiveListen = run(initialState(5, { ...QUARTERS, rhythm: 'adaptive' }), { type: 'play' });
  const fixedListen = run(initialState(5, { ...QUARTERS }), { type: 'play' });
  expect(adaptive(adaptiveListen)).toBe(false);
  expect(adaptiveListen.head).toBeNull();
  expect(timeline(adaptiveListen, piano, RANGE)).toEqual(timeline(fixedListen, piano, RANGE));
  expect(playhead(adaptiveListen, RANGE, IN + 1)).toBe(1);
  const first = soundAt(fixedListen, RANGE, { bar: 0, note: 0 });
  expect(reduce(adaptiveListen, { type: 'played', midis: [first] })).toBe(adaptiveListen);

  const fixedTurn = tickPass(fixedListen, piano);
  expect(practice(fixedTurn).phase).toBe('your-turn');
  expect(adaptive(fixedTurn)).toBe(false);
  expect(fixedTurn.head).toBeNull();
  expect(kinds(timeline(fixedTurn, piano, RANGE)).heads).toHaveLength(8);
  expect(reduce(fixedTurn, { type: 'played', midis: [first] })).toBe(fixedTurn);
  // Not playing, nothing moves either.
  const paused = reduce(adaptiveTurn(initialState(5, { ...QUARTERS })), { type: 'pause' });
  expect(strike(paused)).toBe(paused);
});


// The recorder's notes held (session 122): a note's Sound carries its written length, which a recorder's note is held for.
const lengths = (entries: Entry[]) => entries.flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.length] : []));

test("a note's Sound in a pass carries its written length in seconds at the pace played: a whole note four beats, sixteen at the slowest speed", () => {
  const whole = run(initialState(5, { series: 1, group: WHOLE }), { type: 'play' });
  expect(lengths(timeline(whole, piano, RANGE))).toEqual([4]);
  // At half speed a beat lasts two seconds; at a quarter, the slowest, four.
  const slow = run(initialState(5, { series: 1, group: WHOLE, speed: 0.5 }), { type: 'play' });
  expect(lengths(timeline(slow, piano, RANGE))).toEqual([8]);
  expect(Math.min(...SPEEDS)).toBe(0.25);
  const slowest = run(initialState(5, { series: 1, group: WHOLE, speed: 0.25 }), { type: 'play' });
  expect(lengths(timeline(slowest, recorder, RANGE))).toEqual([16]);
  const quarters = run(initialState(5, QUARTERS), { type: 'play' });
  expect(lengths(timeline(quarters, piano, RANGE))).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
});

test('a whole note in Listen on the recorder at the slowest speed is held its sixteen seconds, an octave above its written pitch', () => {
  const plays: [number, number, number | undefined, Sustain | undefined][] = [];
  const port: AudioPort = {
    play: (sample, rate, delay, sustain) => {
      plays.push([sample, rate, delay, sustain]);
      return () => {};
    },
    hold: () => () => {},
    preload: () => {},
    prime: () => {},
    now: () => 0,
    latency: () => 0,
  };
  const state = run(initialState(5, { series: 1, group: WHOLE, speed: 0.25 }), { type: 'play' });
  expect(practice(state).phase).toBe('listen');
  const entries = timeline(state, recorder, RANGE);
  for (const { sound, at } of entries) {
    if (sound?.kind === 'note') playNote(port, 'recorder', sound.midi, at, sound.length);
  }
  const written = soundAt(state, RANGE, { bar: 0, note: 0 });
  const notes = entries.filter((e) => e.sound?.kind === 'note');
  expect(notes.map((e) => e.sound)).toEqual([{ kind: 'note', midi: written + 12, length: 16 }]);
  const { sample, rate } = bankSample('recorder', written + 12);
  expect(plays).toEqual([[sample, rate, notes[0].at, { length: 16, loopStart: 1, loopEnd: 2 }]]);
});
// A teacher's program (session 130): its series by X: number, a Bars series a bar a group, a Score series two.

const PROGRAM = parseProgram(
  [
    '%%program-title Octaves',
    '',
    'X:1',
    'T:Over middle C',
    '%%series bars',
    'M:4/4',
    'L:1/4',
    'K:C',
    'A, B, C D | E F G A |]',
    '',
    'X:2',
    'T:Two octaves up and down',
    '%%series bars',
    'M:4/4',
    'L:1/8',
    'K:C',
    "C D E F G A B c | d e f g a b c'2 | c' b a g f e d c | B A G F E D C2 |]",
    '',
    'X:5',
    'T:A tune',
    '%%program-passes your-turn',
    'M:4/4',
    'L:1/4',
    'K:C',
    'C D E F | G A B c | c B A G | F E D C |]',
  ].join('\n'),
);

/** The program open in the teacher's mode, on a series and group, on the instrument (the piano unless given). */
const teacher = (series: number, group = 0, instrument: Instrument = piano) =>
  initialState(5, { mode: 'teacher', program: PROGRAM, series, group, instrument });

test('the player starts with no teacher\'s program, and with the one given', () => {
  expect(initialState(5).program).toBeNull();
  expect(teacher(1)).toMatchObject({ mode: 'teacher', program: PROGRAM, series: 1, group: 0 });
});

test("a Bars series' groups are a bar each, and a Score series' two bars each, as the core moves them for the instrument", () => {
  const bars = groups(teacher(1), RANGE);
  expect(bars).toEqual(programGroups(PROGRAM.series[0], piano));
  expect(bars.map((g) => [g.bar, g.phrase.bars.length])).toEqual([
    [1, 1],
    [2, 1],
  ]);
  const score = groups(teacher(5, 0, mandolin), RANGE);
  expect(score).toEqual(programGroups(PROGRAM.series[2], mandolin));
  expect(score.map((g) => [g.bar, g.phrase.bars.length])).toEqual([
    [1, 2],
    [3, 2],
  ]);
});

test('a series no octave of the instrument fits is drawn in its written octave rather than refused', () => {
  expect(groups(teacher(2, 0, mandolin), RANGE)).toHaveLength(4);
});

test("a teacher's series plays its own passes: the program's, or Your turn alone, which a count of one stops after", () => {
  expect(passesOf(run(teacher(1), { type: 'play' }), 3)).toEqual(['listen', 'your-turn', 'listen']);
  const yours = teacher(5);
  expect(practice(yours)).toEqual({ phase: 'your-turn', words: 'Your turn' });
  expect(passesOf(run(yours, { type: 'play' }), 3)).toEqual(['your-turn', 'your-turn', 'your-turn']);
  // With one pass of the round, togglePass stays on it.
  expect(practice(run(yours, { type: 'togglePass' })).phase).toBe('your-turn');
  const once = tickPass(run(yours, { type: 'setPasses', passes: 1 }, { type: 'play' }));
  expect(once).toMatchObject({ status: 'stopped', played: 0 });
});

test('Next and Back move through the series in order, passing over one too wide for the mandolin', () => {
  const at = (state: PlayerState) => [state.series, state.group];
  let state = teacher(1, 0, mandolin);
  state = run(state, { type: 'next' });
  expect(at(state)).toEqual([1, 1]);
  state = run(state, { type: 'next' });
  expect(at(state)).toEqual([5, 0]);
  state = run(state, { type: 'next' }, { type: 'next' });
  expect(at(state)).toEqual([5, 1]);
  state = run(state, { type: 'back' }, { type: 'back' });
  expect(at(state)).toEqual([1, 1]);
  expect(at(run(teacher(1, 0, mandolin), { type: 'back' }))).toEqual([1, 0]);
  // On the piano the wide series is an ordinary one.
  expect(at(run(teacher(1, 1), { type: 'next' }))).toEqual([2, 0]);
  expect(at(run(teacher(5), { type: 'back' }))).toEqual([2, 3]);
});

test('goTo opens a series by its number, and setProgram another program on its series and group, stopped', () => {
  expect(run(teacher(1), { type: 'goTo', series: 5, group: 1 })).toMatchObject({ series: 5, group: 1, song: null });
  const playing = run(initialState(5), { type: 'play' });
  const opened = run(playing, { type: 'setProgram', program: PROGRAM, series: 5, group: 1 });
  expect(opened).toMatchObject({ status: 'stopped', program: PROGRAM, series: 5, group: 1, played: 0 });
  expect(run(opened, { type: 'setProgram', program: null, series: 1, group: 0 }).program).toBeNull();
});

test("programFit says which series fit the instrument, with the core's reason for each that does not", () => {
  expect(programFit(PROGRAM, piano)).toEqual([
    { number: 1, reason: null },
    { number: 2, reason: null },
    { number: 5, reason: null },
  ]);
  const onMandolin = programFit(PROGRAM, mandolin);
  expect(onMandolin.map((f) => f.number)).toEqual([1, 2, 5]);
  expect(onMandolin[0].reason).toBeNull();
  expect(onMandolin[1].reason).toMatch(/^series 2, "Two octaves up and down", fits no octave of /);
  expect(onMandolin[2].reason).toBeNull();
});
