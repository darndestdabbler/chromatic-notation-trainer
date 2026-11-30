import {
  appTitle,
  fingeringSvg,
  generateExercise,
  KEY_COLOURS,
  keyScale,
  mandolin,
  midiNumber,
  phraseEvents,
  piano,
  PRESSED_STROKE,
  roundExercise,
  type ExerciseParams,
} from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import { LEAD } from '../src/audio/AudioPort';
import { audioApiPort } from '../src/audio/audioApiPort';
import { ACCENT_RATE, BANKS, bankSample, CLICK_SAMPLE } from '../src/audio/soundBank';
import { initialState, reduce, timeline, type PlayerState, type Speed } from '../src/player/exercisePlayer';
import PracticeScreen, { COLUMN_PIXELS, MARKER_LIT, MARKER_UNLIT } from '../src/app/index';
import PackScreen from '../src/app/pack';
import SettingsScreen from '../src/app/settings';
import { BUNDLED_PACKS, packs } from '../src/pack/packStore';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('../src/audio/audioApiPort', () => ({
  // The fake audio clock is the fake timers' clock, in seconds: advancing the timers moves it.
  audioApiPort: {
    play: jest.fn(),
    preload: jest.fn(),
    prime: jest.fn(),
    now: jest.fn(() => Date.now() / 1000),
    latency: jest.fn(() => 0),
  },
}));
/** Leaves the practice screen for another, as opening one over it does: the cleanup of its focus effect. */
let mockBlur: (() => void) | undefined;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  // The screen is focused while mounted; a test blurs it through mockBlur.
  useFocusEffect: (effect: () => (() => void) | undefined) =>
    require('react').useEffect(() => {
      mockBlur = effect();
      return mockBlur;
    }, [effect]),
}));
// A host element standing in for SvgXml, so a test can read the SVG it draws.
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string; width: number; height: number }) =>
    require('react').createElement('SvgXml', props),
}));

const play = audioApiPort.play as jest.Mock;
const preload = audioApiPort.preload as jest.Mock;
const prime = audioApiPort.prime as jest.Mock;
const latency = audioApiPort.latency as jest.Mock;
/** The cancel each play returned, in the order of the plays. */
let cancels: jest.Mock[];

let random: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  play.mockClear();
  cancels = [];
  play.mockImplementation(() => {
    const cancel = jest.fn();
    cancels.push(cancel);
    return cancel;
  });
  preload.mockClear();
  prime.mockClear();
  latency.mockReturnValue(0);
  (router.push as jest.Mock).mockClear();
  // The screen seeds from Math.random: fix it, so a test knows the exercise.
  random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
});

afterEach(async () => {
  random.mockRestore();
  jest.useRealTimers();
  await act(() => settings.update(DEFAULT_SETTINGS));
});

const SEED = Math.floor(0.5 * 2 ** 31);
/** The exercise the screen shows once Math.random is fixed at 0.5. */
const RANGE = { lowest: 60, highest: 84 };
const fixedExercise = (round = 'whole') => roundExercise(1, round, SEED, RANGE);

/** A drawn measure (the practice one unless named): its SVG, its viewBox's left, its pixels per unit, its heads' x and those in the cursor band. */
function measure(testID = 'measure') {
  const { xml, width } = screen.getByTestId(testID).props as { xml: string; width: number };
  const [left, , boxWidth] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const heads = [...xml.matchAll(/<path [^>]*transform="translate\(([-\d.]+) /g)].map((m) => Number(m[1]));
  const band = xml.match(/<rect x="([-\d.e]+)" y="[^"]+" width="([-\d.e]+)"[^>]*fill="#ffd54f"[^>]*stroke="[^"]+"/);
  const highlighted = band ? heads.filter((x) => x >= Number(band[1]) && x <= Number(band[1]) + Number(band[2])) : [];
  return { xml, heads, highlighted, left, scale: width / boxWidth };
}

/** The keys the keyboard draws pressed: the pressed fill and the heavier outline. */
function pressedKeys() {
  const { xml } = screen.getByTestId('fingering').props as { xml: string };
  // Keys carry their pitch in their id: a data- attribute warns on the web.
  expect(xml).not.toMatch(/data-midi/);
  return [...xml.matchAll(/<rect id="key-(\d+)"[^>]*fill="([^"]+)"[^>]*stroke-width="([\d.]+)"/g)]
    .filter((m) => m[2] === KEY_COLOURS.pressed && Number(m[3]) === PRESSED_STROKE)
    .map((m) => Number(m[1]));
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });
/** Milliseconds past a time in a pass by which its entry has been ticked: the pass's lead, then a frame. */
const LATE = LEAD * 1000 + 16;
/** Presses Next this many times. */
async function pressNext(times: number) {
  for (let i = 0; i < times; i++) await press('Next');
}
/** Series 1's groups: twelve of whole notes, twelve of half notes, six of two bars of quarters, then twelve of eighths. */
const HALF = 12;
const QUARTER = 24;
const LAST = 41;

test('the screen draws the title, the banner, the strip, the measure, the keyboard and the transport', async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText(appTitle)).toBeTruthy();
  expect(button('Menu')).toBeTruthy();
  expect(screen.getByText('Series 1 · One pitch')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 1 whole note')).toBeTruthy();
  expect(button('Instrument: Piano')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByTestId('fingering')).toBeTruthy();
  for (const name of ['Passes: ∞', 'Back', 'Play', 'Next', 'Speed 1x']) expect(button(name)).toBeTruthy();
  for (const caption of ['∞', 'Back', 'Play', 'Next', 'Speed']) expect(screen.getByText(caption)).toBeTruthy();
});

test('the screen, drawn with no native header, keeps clear of the status bar, a notch and the home indicator', async () => {
  await render(<PracticeScreen />);
  const root = screen.toJSON() as unknown as { type: string; props: { edges: Record<string, string> } };
  expect(root.type).toBe('RNCSafeAreaView');
  for (const edge of ['top', 'left', 'right', 'bottom']) expect(root.props.edges[edge]).toBe('additive');
});

test('the measure draws no clef: the first bar is four Kite heads, none lit before play', async () => {
  await render(<PracticeScreen />);
  const first = measure();
  expect(first.heads).toHaveLength(4);
  expect(first.highlighted).toEqual([]);
});

test("the banner names the series and its bars in words, following Next from one round's bars into the next's", async () => {
  await render(<PracticeScreen />);
  await pressNext(HALF);
  expect(screen.getByText('Series 1 · bar 13 of 48')).toBeTruthy();
  expect(screen.getByText('Series 1 · One pitch')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 2 half notes')).toBeTruthy();
  expect(screen.queryByText(/round/i)).toBeNull();
});

/** The beat markers drawn, above the staff and below it: each `beat row`, and those lit. */
function markers() {
  const drawn = [...measure().xml.matchAll(/<circle id="beat-(\d+)-(above|below)"[^>]*fill="([^"]+)"/g)];
  expect(drawn.every((m) => m[3] === MARKER_LIT || m[3] === MARKER_UNLIT)).toBe(true);
  return {
    all: drawn.map((m) => `${m[1]} ${m[2]}`),
    lit: drawn.filter((m) => m[3] === MARKER_LIT).map((m) => `${m[1]} ${m[2]}`),
  };
}
const row = (beats: number) => [...Array(beats).keys()].flatMap((b) => [`${b} above`, `${b} below`]);

test('a whole-note group is one bar with a marker above and below for each of its four beats', async () => {
  await render(<PracticeScreen />);
  expect(measure().heads).toHaveLength(4);
  expect(markers()).toEqual({ all: row(4), lit: [] });
});

test("a quarter group is two bars side by side, its eight beats marked; a tap reaches the second bar's notes", async () => {
  await render(<PracticeScreen />);
  await pressNext(QUARTER);
  const drawn = measure();
  expect(drawn.heads).toHaveLength(8);
  expect(markers().all).toEqual(row(8));
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  await fireEvent.press(button(/^Series 1 · bars 25–26 of 48:/), {
    nativeEvent: { locationX: (drawn.heads.at(-1)! - drawn.left) * drawn.scale },
  });
  expect(measure().highlighted).toEqual([drawn.heads.at(-1)]);
  expect(pressedKeys()).toEqual([midiNumber(fixedExercise('quarter').bars[1][3].pitch!)]);
});

test("the markers are lit in time, each on its beat as its click is heard, through every pass", async () => {
  await render(<PracticeScreen />);
  await press('Play');
  await advance(LATE);
  expect(markers().lit).toEqual(['0 above', '0 below']);
  // A whole-note group at 1x: a beat a second, the pass four seconds long.
  for (const beat of [1, 2, 3]) {
    await advance(1000);
    expect(markers().lit).toEqual([`${beat} above`, `${beat} below`]);
  }
  // Into the next pass: its first beat, once the screen has rendered the pass.
  await advance(1000);
  await advance(LATE);
  expect(markers().lit).toEqual(['0 above', '0 below']);
  await press('Pause');
  expect(markers().lit).toEqual(['0 above', '0 below']);
});

/** The instruction shown under the measure. */
const instruction = () => screen.getByText(/^(Listen|Now you try)/);

/** The instruction shown in each of the first `count` passes of a whole-note group at 1x, four seconds each. */
async function instructions(count: number) {
  const shown: string[] = [];
  await press('Play');
  for (let i = 0; i < count; i++) {
    shown.push(instruction().props.children);
    await advance(i === 0 ? 4000 + LATE : 4000);
  }
  return shown;
}

test('the instruction is in italics under the measure, and on the piano its fingering passes are playing passes', async () => {
  await render(<PracticeScreen />);
  expect(StyleSheet.flatten(instruction().props.style)).toMatchObject({ fontStyle: 'italic' });
  expect(await instructions(6)).toEqual([
    'Listen (to beats)',
    'Listen (to notes)',
    'Now you try (playing)',
    'Now you try (playing)',
    'Now you try (playing)',
    'Listen (to beats)',
  ]);
});

test('on the mandolin the fingering passes come before the playing pass', async () => {
  await act(() => settings.update({ instrument: 'mandolin' }));
  await render(<PracticeScreen />);
  expect(await instructions(5)).toEqual([
    'Listen (to beats)',
    'Listen (to notes)',
    'Now you try (fingering only)',
    'Now you try (fingering only)',
    'Now you try (playing)',
  ]);
});

test('a try pass sounds only its clicks and lights its heads in time', async () => {
  await render(<PracticeScreen />);
  const { heads } = measure();
  await press('Play');
  play.mockClear();
  // The second pass begins, listening to the note, and sets the third, a try pass, ahead: its four clicks and no note.
  await advance(4000 + LATE);
  expect(instruction().props.children).toBe('Listen (to notes)');
  expect(play).toHaveBeenCalledTimes(4);
  await advance(4000);
  expect(instruction().props.children).toBe('Now you try (playing)');
  await advance(LATE);
  expect(measure().highlighted).toEqual(heads);
});

test('a pass at half speed is marked "½ speed", and the passes at 1x are not', async () => {
  await render(<PracticeScreen />);
  // Whole notes play at 1x only.
  expect(screen.queryByText('½ speed')).toBeNull();
  await pressNext(HALF);
  expect(instruction().props.children).toBe('Listen (to beats)');
  expect(screen.getByText('½ speed')).toBeTruthy();
  await press('Play');
  // Five passes of a bar of half notes at half speed, eight seconds each, then the same at 1x; the screen renders
  // each pass before the next.
  await advance(8000 + LATE);
  expect(instruction().props.children).toBe('Listen (to notes)');
  expect(screen.getByText('½ speed')).toBeTruthy();
  for (let i = 0; i < 4; i++) await advance(8000);
  expect(instruction().props.children).toBe('Listen (to beats)');
  expect(screen.queryByText('½ speed')).toBeNull();
});

test('the screen starts on the kept series and bars, and keeps each move by Next and back', async () => {
  await act(() => settings.update({ series: 2, group: 4 }));
  await render(<PracticeScreen />);
  expect(screen.getByText('Series 2 · bars 5–6 of 12')).toBeTruthy();
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 2, group: 5 });
  expect(screen.getByText('Series 2 · bars 7–8 of 12')).toBeTruthy();
  await press('Back');
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 2, group: 3 });
  await fireEvent(button('Back'), 'longPress');
  expect(settings.get()).toMatchObject({ series: 2, group: 0 });
});

test('a la carte keeps the program\'s place, and the program comes back to it', async () => {
  await act(() => settings.update({ group: 13 }));
  await render(<PracticeScreen />);
  await act(() => settings.update({ mode: 'a-la-carte' }));
  await press('Next');
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 1, group: 13 });
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByText('Series 1 · bar 14 of 48')).toBeTruthy();
});

test('with half speed first off in Settings, the passes play at 1x only', async () => {
  await render(<PracticeScreen />);
  await pressNext(HALF);
  expect(screen.getByText('½ speed')).toBeTruthy();
  await act(() => settings.update({ halfSpeedFirst: false }));
  expect(screen.queryByText('½ speed')).toBeNull();
  // A bar of half notes at 1x: four seconds a pass.
  await press('Play');
  await advance(4000 + LATE);
  expect(instruction().props.children).toBe('Listen (to notes)');
  expect(screen.queryByText('½ speed')).toBeNull();
});

test('the screen primes the audio when it opens, and again on a touch, which a browser needs to start it', async () => {
  await render(<PracticeScreen />);
  expect(prime).toHaveBeenCalledTimes(1);
  fireEvent(screen.root!, 'pointerUp');
  expect(prime).toHaveBeenCalledTimes(2);
});

test('with a fake audio clock and an output latency, no head is lit before its note is heard and each is lit from then', async () => {
  latency.mockReturnValue(0.1);
  await render(<PracticeScreen />);
  await pressNext(QUARTER);
  const { heads, highlighted } = measure();
  expect(heads).toHaveLength(8);
  expect(highlighted).toEqual([]);
  await press('Play');
  // Two bars of quarters at half speed: the first pass listens to sixteen seconds of beats, the second to the notes,
  // a note every two seconds; a note is heard the lead and the latency after its time.
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  // Through the beats no head is lit, the first not until its note is heard.
  await to(heard(8));
  expect(measure().highlighted).toEqual([]);
  for (const note of [0, 1, 2, 3, 4, 5, 6, 7]) {
    await to(heard(16 + 2 * note) - 10);
    expect(measure().highlighted).toEqual(note === 0 ? [] : [heads[note - 1]]);
    // A pass's first head is lit in the frame after the one that ends the pass before, once the screen has rendered it.
    await to(heard(16 + 2 * note) + 20);
    await to(heard(16 + 2 * note) + 40);
    expect(measure().highlighted).toEqual([heads[note]]);
  }
});

/** The plays a pass of a state makes on the piano: each sound at its time in the timeline plus `shift`, at the rate that sets its pitch. */
function passCalls(state: PlayerState, shift = 0) {
  return timeline(state, piano, RANGE).flatMap(({ sound, at }) =>
    sound?.kind === 'note'
      ? [[...Object.values(bankSample('piano', sound.midi)), at + shift]]
      : sound?.kind === 'click'
        ? [[CLICK_SAMPLE, sound.accent ? ACCENT_RATE : 1, at + shift]]
        : [],
  );
}
/** The pass after a state's, as its end leads to. */
const after = (state: PlayerState) => reduce(state, { type: 'tick', entry: timeline(state, piano, RANGE).at(-1)! });
/** Rounds a play's time to the microsecond, as the fake clock's sums come back. */
const rounded = (calls: unknown[][]) => calls.map(([sample, rate, at]) => [sample, rate, Math.round((at as number) * 1e6) / 1e6]);

test('play starts the pass and the one after it on the audio clock, each sound delayed to its time at the speed', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  // A whole-note group at 1x: four beats listened to, then the next pass from where it ends, its note with its beats.
  const first = reduce(initialState(SEED), { type: 'play' });
  const atOne = [...passCalls(first), ...passCalls(after(first), 4)];
  expect(rounded(play.mock.calls)).toEqual(atOne);
  expect(timeline(after(first), piano, RANGE).filter((e) => e.sound?.kind === 'note')).toHaveLength(1);
  // The heads follow the audio clock, and following them within a pass starts no sound.
  play.mockClear();
  await advance(3000);
  expect(play).not.toHaveBeenCalled();

  await press('Pause');
  await act(() => settings.update({ speed: 0.5 }));
  play.mockClear();
  await press('Play');
  const slow = reduce(initialState(SEED, { speed: 0.5 }), { type: 'play' });
  const atHalf = [...passCalls(slow), ...passCalls(after(slow), 8)];
  expect(rounded(play.mock.calls)).toEqual(atHalf);
  // Twice as long at half the speed, each sound at the same rate.
  expect(atHalf.map(([sample, rate, at]) => [sample, rate, (at as number) / 2])).toEqual(atOne);
});

test("each pass's next sounds from where it ends, and the next pass's head is lit when its note is heard", async () => {
  latency.mockReturnValue(0.1);
  /** The time on the fake audio clock each sound is set to sound at: the port's now, the lead and the delay. */
  const times: number[] = [];
  play.mockImplementation((_sample: number, _rate: number, delay: number) => {
    times.push(Date.now() / 1000 + LEAD + delay);
    return jest.fn();
  });
  await render(<PracticeScreen />);
  const { heads } = measure();
  const opened = Date.now() / 1000;
  // Rounded to the microsecond; adding 0 makes a rounded -0 a 0.
  const beats = () => [...new Set(times.map((t) => Math.round((t - opened - LEAD) * 1e6) / 1e6 + 0))];
  await press('Play');
  // The beats from 0 to 3, then the next pass's from 4 to 7 with its note: set to sound as Play is pressed.
  expect(beats()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  await advance(heard(4) - 10);
  expect(measure().highlighted).toEqual([]);
  // The frame that ends the first pass, then, once the screen has rendered it, the second pass's first.
  await advance(30);
  await advance(20);
  expect(measure().highlighted).toEqual(heads);
  // The second pass, now playing, sets the third to sound from 8, where it ends.
  expect(beats()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('pausing cancels every sound set for the pass and for the next one started ahead', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  // The first pass's four clicks, and the next's four clicks and its note.
  const set = [...cancels];
  expect(set).toHaveLength(9);
  await advance(2000);
  await press('Pause');
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('play loops the group pass after pass until Next; pause stops it', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByText('Pause')).toBeTruthy();
  await advance(30_000);
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
  await press('Pause');
  expect(button('Play')).toBeTruthy();
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('leaving the screen for another pauses and cancels every sound of the pass', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  const pass = [...cancels];
  expect(pass.length).toBeGreaterThan(0);
  await act(async () => mockBlur!());
  expect(button('Play')).toBeTruthy();
  for (const cancel of pass) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('pause cancels every sound of the pass', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  const pass = [...cancels];
  expect(pass.length).toBeGreaterThan(0);
  expect(pass.some((cancel) => cancel.mock.calls.length > 0)).toBe(false);
  await press('Pause');
  for (const cancel of pass) expect(cancel).toHaveBeenCalledTimes(1);
});

test('next moves to the next group; back to the group before, and stays on the first', async () => {
  await render(<PracticeScreen />);
  const first = measure().xml;
  await press('Next');
  expect(screen.getByText('Series 1 · bar 2 of 48')).toBeTruthy();
  expect(measure().xml).not.toEqual(first);
  await press('Back');
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
  expect(measure().xml).toEqual(first);
  await press('Back');
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
});

test("the strip counts a quarter group's two bars", async () => {
  await render(<PracticeScreen />);
  await pressNext(QUARTER + 1);
  expect(screen.getByText('Series 1 · bars 27–28 of 48')).toBeTruthy();
});

test('holding back goes to the first group', async () => {
  await render(<PracticeScreen />);
  await pressNext(3);
  expect(screen.getByText('Series 1 · bar 4 of 48')).toBeTruthy();
  await fireEvent(button('Back'), 'longPress');
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
});

test("next mid-pass plays the next group from its first pass, silencing the group before", async () => {
  await render(<PracticeScreen />);
  await press('Play');
  await advance(5500); // into the second pass, which sounds the note
  const set = [...cancels];
  play.mockClear();
  await press('Next');
  expect(screen.getByText('Series 1 · bar 2 of 48')).toBeTruthy();
  expect(button('Pause')).toBeTruthy();
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  // Its first pass listens to the beats: the clicks alone, its note only in the pass after.
  const first = reduce({ ...initialState(SEED), group: 1 }, { type: 'play' });
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), 4)]);
});

test('the loop button steps through ∞ and the pass counts, its caption and name following', async () => {
  await render(<PracticeScreen />);
  expect(button('Passes: ∞').props.accessibilityState).toMatchObject({ selected: false });
  for (const count of ['1', '2', '5', '10']) {
    await press(/^Passes: /);
    expect(screen.getByText(count)).toBeTruthy();
    expect(button(`Passes: ${count}`).props.accessibilityState).toMatchObject({ selected: true });
  }
  await press('Passes: 10');
  expect(screen.getByText('∞')).toBeTruthy();
  expect(button('Passes: ∞')).toBeTruthy();
});

test('a pass count set mid-pass that makes it the last silences the next pass, started ahead, before it sounds', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  // The first pass's four clicks, then the second pass's four clicks and its note, started ahead.
  const [first, next] = [cancels.slice(0, 4), cancels.slice(4)];
  expect(next).toHaveLength(5);
  await advance(1000);
  await press('Passes: ∞');
  expect(button('Passes: 1')).toBeTruthy();
  for (const cancel of next) expect(cancel).toHaveBeenCalledTimes(1);
  for (const cancel of first) expect(cancel).not.toHaveBeenCalled();
  // The first pass plays on to its end, and stops there.
  await advance(3000 + LATE);
  expect(button('Play')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
});

test('with a pass count set, play stops on the same group when the passes are done', async () => {
  await render(<PracticeScreen />);
  await pressNext(2);
  await press('Passes: ∞');
  await press('Passes: 1');
  expect(button('Passes: 2')).toBeTruthy();
  await press('Play');
  // Two passes of a whole note at 1x.
  await advance(4000 + LATE);
  expect(button('Pause')).toBeTruthy();
  await advance(4000);
  expect(button('Play')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 3 of 48')).toBeTruthy();
  play.mockClear();
  await advance(20_000);
  expect(play).not.toHaveBeenCalled();
});

test("a tap on a head lights it and plays its note once", async () => {
  await render(<PracticeScreen />);
  await pressNext(HALF);
  const pitch = midiNumber(fixedExercise('half').bars[0][1].pitch!);
  const before = measure();
  play.mockClear();
  await fireEvent.press(button(/^Series 1 · bar 13 of 48:/), {
    nativeEvent: { locationX: (before.heads.at(-1)! - before.left) * before.scale },
  });
  expect(measure().highlighted).toEqual(before.heads.slice(before.heads.length / 2));
  const { sample, rate } = bankSample('piano', pitch);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test('a tap on the speed steps it to the next speed and keeps it, wrapping at the fastest', async () => {
  await render(<PracticeScreen />);
  await press('Speed 1x');
  expect(button('Speed 1.25x')).toBeTruthy();
  expect(screen.getByText('1.25x')).toBeTruthy();
  expect(settings.get().speed).toBe(1.25);
  await act(() => settings.update({ speed: 2 }));
  await press('Speed 2x');
  expect(settings.get().speed).toBe(0.25);
});

test("the keyboard draws C4 to C6 and presses the cursor's note, following it to the next bar", async () => {
  await render(<PracticeScreen />);
  const { xml } = screen.getByTestId('fingering').props as { xml: string };
  expect([...xml.matchAll(/>(C\d)</g)].map((m) => m[1])).toEqual(['C4', 'C5', 'C6']);
  const phrase = fixedExercise();
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[0][0].pitch!)]);
  await press('Next');
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[1][0].pitch!)]);
});

test('the instrument button opens the instrument choice', async () => {
  await render(<PracticeScreen />);
  expect(screen.queryByRole('button', { name: 'Piano' })).toBeNull();
  await press('Instrument: Piano');
  await press('Piano');
  expect(settings.get().instrument).toBe('piano');
  expect(screen.queryByRole('button', { name: 'Piano' })).toBeNull();
});

test('choosing the mandolin draws the fretboard at the cursor\'s note and plays and preloads from the mandolin bank', async () => {
  await render(<PracticeScreen />);
  await press('Instrument: Piano');
  await press('Mandolin');
  expect(settings.get().instrument).toBe('mandolin');
  expect(button('Instrument: Mandolin')).toBeTruthy();

  // The mandolin's range ends at B5, so its exercises are drawn from C4 to B5.
  const phrase = roundExercise(1, 'whole', SEED, { lowest: 60, highest: 83 });
  const written = midiNumber(phrase.bars[0][0].pitch!);
  const fingering = screen.getByTestId('fingering').props as { xml: string; accessibilityLabel: string };
  expect(fingering.accessibilityLabel).toMatch(/^Mandolin fretboard/);
  expect(fingering.xml).toBe(fingeringSvg(mandolin, written));
  expect(fingering.xml).toMatch(/<circle data-string="\d" data-fret="\d+"/);
  expect(fingering.xml).not.toMatch(/id="key-/);

  expect(preload.mock.calls.at(-1)![0]).toEqual([...Object.values(BANKS.mandolin), CLICK_SAMPLE]);
  await press('Play');
  // The first note, in the pass after the four beats listened to at 60 bpm.
  // The banks' samples fall between each other's, so the rate tells which bank sounded.
  const { sample, rate } = bankSample('mandolin', written);
  expect(rate).not.toBeCloseTo(bankSample('piano', written).rate, 10);
  expect(rounded(play.mock.calls)).toContainEqual([sample, rate, 4]);
});

test('choosing another instrument while playing pauses, so nothing scheduled with the old one sounds', async () => {
  await render(<PracticeScreen />);
  await press('Play');
  await advance(4500); // through the count-in and into the first note
  expect(button('Pause')).toBeTruthy();
  const pass = [...cancels];
  await press('Instrument: Piano');
  await press('Mandolin');
  expect(button('Play')).toBeTruthy();
  for (const cancel of pass) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(20000);
  expect(play).not.toHaveBeenCalled();
});

test('the menu opens Settings, Progress and About, closing as it goes', async () => {
  await render(<PracticeScreen />);
  expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  for (const [name, path] of [
    ['Settings', '/settings'],
    ['Progress', '/progress'],
    ['About', '/about'],
  ]) {
    await press('Menu');
    expect(button('Menu').props.accessibilityState).toMatchObject({ expanded: true });
    await press(name);
    expect(router.push).toHaveBeenLastCalledWith(path);
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
});

test('choosing a la carte in Settings shows the rows, folded, and New on the practice screen', async () => {
  await render(<SettingsScreen />);
  await press('À la carte');
  await render(<PracticeScreen />);
  expect(button(/^Exercise: Kite 4-369, /)).toBeTruthy();
  expect(button('New')).toBeTruthy();
  expect(screen.queryByText(/^Series 1/)).toBeNull();
});

test('opening the screen preloads every piano sample and the click', async () => {
  await render(<PracticeScreen />);
  expect(preload).toHaveBeenCalledTimes(1);
  expect(preload.mock.calls[0][0]).toEqual([...Object.values(BANKS.piano), CLICK_SAMPLE]);
});

test('on a wide window the measure is no wider than the column, its aspect kept', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const wide = { width: 1600, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: wide, screen: wide });
  await render(<PracticeScreen />);
  const { xml, width, height } = screen.getByTestId('measure').props as { xml: string; width: number; height: number };
  const [, , boxWidth, boxHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(width).toBeGreaterThan(0);
  expect(width).toBeLessThanOrEqual(COLUMN_PIXELS);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  expect((screen.getByTestId('fingering').props as { width: number }).width).toBeLessThanOrEqual(COLUMN_PIXELS);
  await act(() => Dimensions.set(before));
});

test('the colourblind-safe setting redraws the measure in the safe colours', async () => {
  await render(<PracticeScreen />);
  const colours = () => new Set([...measure().xml.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  // The twelve bars climb through every pitch class: turn to one drawn in Kite's sky blue.
  for (let i = 0; i < 12 && !colours().has('#50b4e9'); i++) await press('Next');
  const before = [...colours()];
  expect(before).toContain('#50b4e9');
  await act(() => settings.update({ colourblindSafe: true }));
  // Kite's sky blue becomes Okabe-Ito's; its rose and black already are.
  expect(colours()).toEqual(new Set(before.map((c) => (c === '#50b4e9' ? '#56b4e9' : c))));
});

test("choosing Oval-4-369 on the pack screen draws the measure's heads in the ellipse-45deg shape", async () => {
  const [kite, oval4] = BUNDLED_PACKS;
  await render(<PackScreen />);
  await press('Use Oval-4-369');
  await render(<PracticeScreen />);
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => d.startsWith(oval4.notation.shapes['ellipse-45deg'].svgPath))).toBe(true);
  const kitePaths = Object.values(kite.notation.shapes).map((s) => s.svgPath);
  expect(paths.some((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(false);
  await act(() => packs.choose(kite));
});

const FOUR_EIGHTHS: ExerciseParams = {
  notesPerMeasure: 4,
  rhythm: 'eighth',
  pitchDomain: 'chromatic',
  sequenceType: 'chromatic',
  rhythmType: 'uniform',
};
const THREE_QUARTERS: ExerciseParams = { ...FOUR_EIGHTHS, notesPerMeasure: 3, rhythm: 'quarter', sequenceType: 'one-pitch' };

/** Renders the practice screen in à la carte with these parameters. */
async function renderAlaCarte(params = FOUR_EIGHTHS) {
  await act(() => settings.update({ mode: 'a-la-carte', alaCarte: params }));
  await render(<PracticeScreen />);
}

test('a la carte the rows are folded to the notation and the words, and a tap opens them; Done folds them', async () => {
  await renderAlaCarte();
  expect(screen.queryByText(/^Series 1/)).toBeNull();
  expect(screen.getByText('Kite 4-369')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 4 beamed eighths')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await press('Exercise: Kite 4-369, chromatic sequence · 4 beamed eighths');
  for (const name of ['Kite 4-369', 'Oval-4-369', 'Load from URL', 'One pitch', 'Chromatic sequence', 'Whole', 'Half', 'Quarter', 'Beamed eighths', 'Fewer notes', 'More notes']) {
    expect(button(name)).toBeTruthy();
  }
  expect(button('Beamed eighths').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText('= one 2/4 bar')).toBeTruthy();
  await press('Fold the rows');
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  expect(button(/^Exercise: /)).toBeTruthy();
});

test('changing a row changes the measure drawn and keeps the parameters; the note count shows its bar', async () => {
  await renderAlaCarte();
  await press(/^Exercise: /);
  let before = measure().xml;
  await press('Half');
  expect(measure().xml).not.toEqual(before);
  expect(settings.get().alaCarte).toEqual({ ...FOUR_EIGHTHS, rhythm: 'half' });
  expect(screen.getByText('= one 8/4 bar')).toBeTruthy();

  before = measure().xml;
  await press('Fewer notes');
  expect(measure().xml).not.toEqual(before);
  expect(screen.getByText('= one 6/4 bar')).toBeTruthy();
  await press('Beamed eighths');
  expect(screen.getByText('= one 3/8 bar')).toBeTruthy();
  await press('More notes');
  expect(screen.getByText('= one 2/4 bar')).toBeTruthy();

  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  await press('One pitch');
  expect(screen.getByText('Bar 1 of 4')).toBeTruthy();
  expect(settings.get().alaCarte).toEqual({ ...FOUR_EIGHTHS, sequenceType: 'one-pitch' });
});

test('the note count steps from 1 to 8 and no further', async () => {
  await renderAlaCarte({ ...FOUR_EIGHTHS, notesPerMeasure: 1 });
  await press(/^Exercise: /);
  expect(button('Fewer notes').props.accessibilityState).toMatchObject({ disabled: true });
  for (let i = 0; i < 7; i++) await press('More notes');
  expect(settings.get().alaCarte.notesPerMeasure).toBe(8);
  expect(button('More notes').props.accessibilityState).toMatchObject({ disabled: true });
  expect(screen.getByText('= one 4/4 bar')).toBeTruthy();
});

test("choosing Oval-4-369 in the notation row draws the heads in the ellipse-45deg shape; Load from URL opens the pack screen", async () => {
  const [kite, oval4] = BUNDLED_PACKS;
  await renderAlaCarte();
  await press(/^Exercise: /);
  await press('Oval-4-369');
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => d.startsWith(oval4.notation.shapes['ellipse-45deg'].svgPath))).toBe(true);
  expect(button('Oval-4-369').props.accessibilityState).toMatchObject({ selected: true });
  await press('Load from URL');
  expect(router.push).toHaveBeenCalledWith('/pack');
  await act(() => packs.choose(kite));
});

test('a la carte New gives another exercise of the same parameters', async () => {
  await renderAlaCarte();
  const first = (seed: number) => midiNumber(generateExercise(FOUR_EIGHTHS, seed, RANGE).bars[0][0].pitch!);
  const before = measure();
  expect(pressedKeys()).toEqual([first(SEED)]);
  // A seed that draws the same exercise (the same first pitch, so the same chromatic sequence) is passed over.
  expect(first(Math.floor(0.25 * 2 ** 31))).toBe(first(SEED));
  await press('Next');
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  random.mockReturnValueOnce(0.25).mockReturnValue(0.75);
  await press('New');
  const after = measure();
  // The next seed's exercise from its first bar, its first pitch another than the first seed's.
  expect(pressedKeys()).toEqual([first(Math.floor(0.75 * 2 ** 31))]);
  expect(first(Math.floor(0.75 * 2 ** 31))).not.toBe(first(SEED));
  expect(after.heads).toHaveLength(before.heads.length);
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(settings.get().alaCarte).toEqual(FOUR_EIGHTHS);
});

test('a la carte Next stays on the last bar', async () => {
  await renderAlaCarte({ ...FOUR_EIGHTHS, sequenceType: 'one-pitch' });
  await pressNext(5);
  expect(screen.getByText('Bar 4 of 4')).toBeTruthy();
});

test('the mode and the parameters kept before a render are what the screen starts from', async () => {
  await renderAlaCarte(THREE_QUARTERS);
  expect(screen.getByText('one pitch · 3 quarter notes')).toBeTruthy();
  expect(screen.getByText('Bars 1–2 of 4')).toBeTruthy();
  expect(button('New')).toBeTruthy();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByText('Series 1 · One pitch')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
});

/** The written MIDI numbers of a phrase's notes, in order. */
const midis = (phrase: { bars: { pitch: Parameters<typeof midiNumber>[0] | null }[][] }) =>
  phrase.bars.flat().map((note) => midiNumber(note.pitch!));
/** The play calls a run of quarter notes on the piano at 60 bpm makes: each at once, delayed to its beat. */
const pianoCalls = (notes: number[]) => notes.map((midi, beat) => [...Object.values(bankSample('piano', midi)), beat]);

test("next from series 1's last bar shows the key card: the scale drawn with its tonic marked, played, the tonic named", async () => {
  await render(<PracticeScreen />);
  await pressNext(LAST);
  expect(screen.getByText('Series 1 · bar 48 of 48')).toBeTruthy();
  play.mockClear();
  await press('Next');
  // The card comes first: nothing moves on until the learner starts series 2.
  expect(settings.get()).toMatchObject({ series: 1, group: LAST });
  expect(screen.getByText('The key of C major')).toBeTruthy();
  expect(screen.getByText('The tonic of C major is C')).toBeTruthy();
  expect(screen.queryByTestId('measure')).toBeNull();

  expect(keyScaleBars().flatMap((bar) => bar.heads)).toHaveLength(8);
  expect(keyLit()).toEqual([[0, 0]]);

  const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72];
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));
  play.mockClear();
  await press('Hear the scale');
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));
});

/** The key card's scale: each bar's drawing, one above the other. */
const keyScaleBars = () => screen.getAllByTestId(/^key-scale-/).map((_, b) => measure(`key-scale-${b + 1}`));
/** The key card's lit note: each [bar, head] in the band. */
const keyLit = () =>
  keyScaleBars().flatMap((bar, b) => bar.highlighted.map((x) => [b, bar.heads.indexOf(x)]));
/** The bar lines a drawing has: its vertical lines. */
const barLines = (xml: string) => [...xml.matchAll(/<line x1="([-\d.]+)" y1="[^"]+" x2="\1"/g)].length;
/** Opens the key card from series 1's last bar, and gives the practice measure's pixels per unit there. */
async function openKeyCard() {
  await render(<PracticeScreen />);
  await pressNext(LAST);
  const { scale } = measure();
  await press('Next');
  return scale;
}

test('the key card draws the scale no smaller than the practice measure, as two bars of four where eight do not fit', async () => {
  const practice = await openKeyCard();
  const bars = keyScaleBars();
  expect(bars).toHaveLength(2);
  for (const bar of bars) {
    expect(bar.heads).toHaveLength(4);
    expect(barLines(bar.xml)).toBe(1);
    expect(bar.scale).toBeGreaterThanOrEqual(practice - 1e-9);
  }
});

test('on a short window, where the practice measure is drawn small, the key card draws the scale as one bar of eight', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const short = { width: 480, height: 100, scale: 1, fontScale: 1 };
  Dimensions.set({ window: short, screen: short });
  const practice = await openKeyCard();
  const bars = keyScaleBars();
  expect(bars).toHaveLength(1);
  expect(bars[0].heads).toHaveLength(8);
  expect(barLines(bars[0].xml)).toBe(1);
  expect(bars[0].scale).toBeCloseTo(practice);
  await act(() => Dimensions.set(before));
});

test('a scale of eight exactly as wide as the card is one bar; a pixel wider, two', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  // The last practice bar is 70 units by 30 and the scale's one bar 134 wide: at a window 122 high the practice
  // measure is drawn at 3 pixels a unit, the scale's bar at 402 pixels, and a column of 434 makes a card 402 wide.
  for (const [width, bars] of [
    [434, 1],
    [433, 2],
  ]) {
    const size = { width, height: 122, scale: 1, fontScale: 1 };
    await act(() => Dimensions.set({ window: size, screen: size }));
    const practice = await openKeyCard();
    expect(practice).toBe(3);
    expect(keyScaleBars()).toHaveLength(bars);
    if (bars === 1) expect((screen.getByTestId('key-scale-1').props as { width: number }).width).toBe(402);
    await act(() => settings.update(DEFAULT_SETTINGS));
  }
  await act(() => Dimensions.set(before));
});

test("the key card's band follows each note on the audio clock as it is heard, and is back on the tonic at the end", async () => {
  latency.mockReturnValue(0.1);
  await openKeyCard();
  // At 1x a note a second, each heard the lead and the latency after its time.
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  const notes = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [Math.floor(n / 4), n % 4]);
  expect(keyLit()).toEqual([notes[0]]);
  for (const [n, note] of notes.entries()) {
    await to(heard(n) - 10);
    expect(keyLit()).toEqual([notes[Math.max(n - 1, 0)]]);
    await to(heard(n) + 20);
    expect(keyLit()).toEqual([note]);
  }
  await to(heard(8) + 20);
  expect(keyLit()).toEqual([notes[0]]);
});

test('hearing the scale again, or leaving the card, cancels the sounds the card set', async () => {
  await openKeyCard();
  const first = [...cancels];
  expect(first).toHaveLength(8);
  await press('Hear the scale');
  for (const cancel of first) expect(cancel).toHaveBeenCalledTimes(1);
  const second = cancels.slice(8);
  expect(second).toHaveLength(8);
  await press('Start series 2');
  for (const cancel of second) expect(cancel).toHaveBeenCalledTimes(1);
});

test("a tap on a note of the key card's scale lights it and plays it once", async () => {
  await openKeyCard();
  play.mockClear();
  const second = keyScaleBars()[1];
  await fireEvent.press(button('The C major scale, bar 2: tap a note to hear it'), {
    nativeEvent: { locationX: (second.heads[2] - second.left) * second.scale },
  });
  expect(keyLit()).toEqual([[1, 2]]);
  const { sample, rate } = bankSample('piano', 71);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test('a tap on a note while the scale plays stops the scale, and the tapped note stays lit', async () => {
  await openKeyCard();
  const scale = [...cancels];
  await advance((2 + LEAD) * 1000 + 20);
  expect(keyLit()).toEqual([[0, 2]]);
  play.mockClear();
  const second = keyScaleBars()[1];
  await fireEvent.press(button('The C major scale, bar 2: tap a note to hear it'), {
    nativeEvent: { locationX: (second.heads[2] - second.left) * second.scale },
  });
  for (const cancel of scale) expect(cancel).toHaveBeenCalledTimes(1);
  await advance(10_000);
  expect(keyLit()).toEqual([[1, 2]]);
  const { sample, rate } = bankSample('piano', 71);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test("choosing the mandolin while the key card plays stops the piano's scale and plays G major's on the mandolin", async () => {
  await openKeyCard();
  const piano = [...cancels];
  play.mockClear();
  await press('Instrument: Piano');
  await press('Mandolin');
  expect(screen.getByText('The key of G major')).toBeTruthy();
  for (const cancel of piano) expect(cancel).toHaveBeenCalledTimes(1);
  const events = phraseEvents(keyScale('G', mandolin), mandolin.transposition, 60);
  expect(play.mock.calls).toEqual(events.map((e) => [...Object.values(bankSample('mandolin', e.midi)), e.start]));
  expect(keyLit()).toEqual([[0, 0]]);
});

test("while the key card is open the strip leaves out the bar count, and its Next goes into series 2", async () => {
  await openKeyCard();
  expect(screen.getByText('The key of C major')).toBeTruthy();
  expect(screen.queryByText(/^Series 1 · bar/)).toBeNull();
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 2, group: 0 });
  expect(screen.queryByText('The key of C major')).toBeNull();
  expect(screen.getByText('Series 2 · bar 1 of 12')).toBeTruthy();
});

test('starting series 2 from the key card plays its bars in the first key inside the starting range; next goes on to series 3', async () => {
  await render(<PracticeScreen />);
  await pressNext(LAST + 1);
  await press('Start series 2');
  expect(settings.get()).toMatchObject({ series: 2, group: 0 });
  expect(screen.queryByText('The key of C major')).toBeNull();
  expect(screen.getByText('Series 2 · Two pitches, fixed')).toBeTruthy();
  expect(screen.getByText('tonic and fifth · 2 half notes · in C major')).toBeTruthy();
  expect(screen.getByText('Series 2 · bar 1 of 12')).toBeTruthy();

  const phrase = roundExercise(2, 'half', SEED, piano.start, 'C');
  expect(new Set(midis(phrase))).toEqual(new Set([60, 67]));
  expect(pressedKeys()).toEqual([midis(phrase)[0]]);
  expect(measure().heads).toHaveLength(4); // two half notes, two Kite heads each

  await pressNext(4);
  expect(screen.getByText('tonic and fifth · 4 quarter notes · in C major')).toBeTruthy();
  expect(screen.queryByText(/^The key of/)).toBeNull();
  await pressNext(6);
  expect(settings.get()).toMatchObject({ series: 3, group: 0 });
  expect(screen.getByText('Series 3 · Two pitches, varying')).toBeTruthy();
  expect(screen.getByText('two pitches · 2 half notes · in C major')).toBeTruthy();
  expect(screen.getByText('Series 3 · bar 1 of 12')).toBeTruthy();
});

test("on the mandolin series 2 is in G inside the mandolin's starting range, and its key card is G major's", async () => {
  await act(() => settings.update({ instrument: 'mandolin', series: 2, group: 0 }));
  await render(<PracticeScreen />);
  expect(screen.getByText('tonic and fifth · 2 half notes · in G major')).toBeTruthy();
  const phrase = roundExercise(2, 'half', SEED, mandolin.start, 'G');
  expect(new Set(midis(phrase))).toEqual(new Set([67, 74]));
  const fingering = screen.getByTestId('fingering').props as { xml: string };
  expect(fingering.xml).toBe(fingeringSvg(mandolin, midis(phrase)[0]));

  await act(() => settings.update({ series: 1, group: LAST }));
  await press('Next');
  expect(screen.getByText('The key of G major')).toBeTruthy();
  expect(screen.getByText('The tonic of G major is G')).toBeTruthy();
});

test("a la carte the sequence row offers each beginner key's scale and random notes; a choice is kept and draws that exercise", async () => {
  await renderAlaCarte();
  await press(/^Exercise: /);
  for (const key of ['C', 'G', 'F']) {
    expect(button(`${key} major scale`)).toBeTruthy();
    expect(button(`${key} major random`)).toBeTruthy();
  }
  expect(screen.queryByRole('button', { name: 'D major scale' })).toBeNull();

  await press('G major scale');
  const gScale = { ...FOUR_EIGHTHS, pitchDomain: 'scale' as const, sequenceType: 'scale' as const, key: 'G' };
  expect(settings.get().alaCarte).toEqual(gScale);
  expect(button('G major scale').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText('Bar 1 of 8')).toBeTruthy();
  // The first bar is the G major scale's first note, four eighths of it.
  const phrase = generateExercise(gScale, SEED, RANGE);
  expect(midis(phrase)[0] % 12).toBe(7);
  expect(pressedKeys()).toEqual([midis(phrase)[0]]);

  await press('F major random');
  expect(settings.get().alaCarte).toEqual({ ...gScale, sequenceType: 'random', key: 'F' });
  expect(screen.getByText('Bar 1 of 4')).toBeTruthy();
  await press('Chromatic sequence');
  expect(settings.get().alaCarte).toMatchObject({ pitchDomain: 'chromatic', sequenceType: 'chromatic' });
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  await press('F major random');
  await press('Fold the rows');
  expect(screen.getByText('F major random · 4 beamed eighths')).toBeTruthy();
});

test("the mandolin's sequence row offers G, D and A", async () => {
  await act(() => settings.update({ instrument: 'mandolin' }));
  await renderAlaCarte();
  await press(/^Exercise: /);
  for (const key of ['G', 'D', 'A']) {
    expect(button(`${key} major scale`)).toBeTruthy();
    expect(button(`${key} major random`)).toBeTruthy();
  }
  expect(screen.queryByRole('button', { name: 'C major scale' })).toBeNull();
  await press('D major random');
  expect(settings.get().alaCarte).toMatchObject({ pitchDomain: 'scale', sequenceType: 'random', key: 'D' });
});