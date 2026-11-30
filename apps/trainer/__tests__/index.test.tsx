import {
  appTitle,
  fingeringSvg,
  generateExercise,
  KEY_COLOURS,
  mandolin,
  midiNumber,
  piano,
  PRESSED_STROKE,
  roundExercise,
  type ExerciseParams,
} from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import { LEAD } from '../src/audio/AudioPort';
import { audioApiPort } from '../src/audio/audioApiPort';
import { ACCENT_RATE, BANKS, bankSample, CLICK_SAMPLE } from '../src/audio/soundBank';
import { initialState, reduce, timeline, type Speed } from '../src/player/exercisePlayer';
import PracticeScreen, { COLUMN_PIXELS } from '../src/app/index';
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

test('the screen draws the title, the banner, the strip, the measure, the keyboard and the transport', async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText(appTitle)).toBeTruthy();
  expect(button('Menu')).toBeTruthy();
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 1 whole note')).toBeTruthy();
  expect(button('Instrument: Piano')).toBeTruthy();
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(button('Next round')).toBeTruthy();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByTestId('fingering')).toBeTruthy();
  for (const name of ['Loop: off', 'Back', 'Play', 'Next', 'Speed 1x']) expect(button(name)).toBeTruthy();
  for (const caption of ['Off', 'Back', 'Play', 'Next', 'Speed']) expect(screen.getByText(caption)).toBeTruthy();
});

test('the screen, drawn with no native header, keeps clear of the status bar, a notch and the home indicator', async () => {
  await render(<PracticeScreen />);
  const root = screen.toJSON() as unknown as { type: string; props: { edges: Record<string, string> } };
  expect(root.type).toBe('RNCSafeAreaView');
  for (const edge of ['top', 'left', 'right', 'bottom']) expect(root.props.edges[edge]).toBe('additive');
});

test('the measure draws no clef: the first bar is four Kite heads, all in the cursor band', async () => {
  await render(<PracticeScreen />);
  const first = measure();
  expect(first.heads).toHaveLength(4);
  expect(first.highlighted).toEqual(first.heads);
});

test('the banner follows next round, which is kept', async () => {
  await render(<PracticeScreen />);
  await press('Next round');
  expect(settings.get().round).toBe('half');
  expect(screen.getByText('Series 1 · Half notes')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 2 half notes')).toBeTruthy();
});

test('the screen primes the audio when it opens, and again on a touch, which a browser needs to start it', async () => {
  await render(<PracticeScreen />);
  expect(prime).toHaveBeenCalledTimes(1);
  fireEvent(screen.root!, 'pointerUp');
  expect(prime).toHaveBeenCalledTimes(2);
});

test('with a fake audio clock and an output latency, no head is lit before its note is heard and each is lit from then', async () => {
  latency.mockReturnValue(0.1);
  await act(() => settings.update({ round: 'quarter' }));
  await render(<PracticeScreen />);
  const { heads, highlighted } = measure();
  expect(heads).toHaveLength(4);
  // Stopped, the cursor rests on the first head.
  expect(highlighted).toEqual([heads[0]]);
  await press('Play');
  // A quarter at 1x is a second, after four of count-in; a note is heard the lead and the latency after its time.
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  // Through the count-in no head is lit, the first not until its note is heard.
  expect(measure().highlighted).toEqual([]);
  for (const note of [0, 1, 2, 3]) {
    await to(heard(4 + note) - 10);
    expect(measure().highlighted).toEqual(note === 0 ? [] : [heads[note - 1]]);
    await to(heard(4 + note) + 20);
    expect(measure().highlighted).toEqual([heads[note]]);
  }
});

test("a loop's next pass sounds from where the one before ends, and its first head is lit when its note is heard", async () => {
  latency.mockReturnValue(0.1);
  /** The time on the fake audio clock each sound is set to sound at: the port's now, the lead and the delay. */
  const times: number[] = [];
  play.mockImplementation((_sample: number, _rate: number, delay: number) => {
    times.push(Date.now() / 1000 + LEAD + delay);
    return jest.fn();
  });
  await act(() => settings.update({ round: 'quarter', metronome: false }));
  await render(<PracticeScreen />);
  const { heads } = measure();
  await press('Loop: off');
  expect(button('Loop: bar')).toBeTruthy();
  const opened = Date.now() / 1000;
  // Rounded to the microsecond; adding 0 makes a rounded -0 a 0.
  const beats = () => times.map((t) => Math.round((t - opened - LEAD) * 1e6) / 1e6 + 0);
  await press('Play');
  // Four seconds of count-in, the bar's quarters from 4 to 7 and its end at 8; looped, they sound again from 8 to 11.
  // The looped bar is set to sound as Play is pressed, before any frame, so no late frame can delay it.
  expect(beats()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  await advance(heard(8) - 10);
  expect(measure().highlighted).toEqual([heads[3]]);
  await advance(30);
  expect(measure().highlighted).toEqual([heads[0]]);
  // The looped bar, now playing, sets the one after it to sound from 12, where it ends.
  expect(beats()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

test("pausing a loop cancels every sound set for the pass and for the next one started ahead", async () => {
  await act(() => settings.update({ round: 'quarter', metronome: false }));
  await render(<PracticeScreen />);
  await press('Loop: off');
  await press('Play');
  // The bar with its count-in, and the looped bar after it: four clicks and four notes, then four notes.
  const set = [...cancels];
  expect(set).toHaveLength(12);
  await advance(2000);
  await press('Pause');
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('play counts in, then moves the cursor bar by bar; pause stops it', async () => {
  await render(<PracticeScreen />);
  const first = measure().xml;
  await press('Play');
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByText('Pause')).toBeTruthy();
  // The count-in takes the first four seconds and the first whole note the next four.
  await advance(7000);
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  await advance(1000 + LATE);
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(measure().xml).not.toEqual(first);
  await press('Pause');
  expect(button('Play')).toBeTruthy();
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

/** The plays a pass of the screen's program exercise at a speed makes: each sound at its time in the timeline, at the rate that sets its pitch. */
function passCalls(speed: Speed) {
  const state = reduce(initialState(SEED, { speed, metronome: settings.get().metronome }), { type: 'play' });
  return timeline(state, RANGE).flatMap(({ sound, at }) =>
    sound?.kind === 'note'
      ? [[...Object.values(bankSample('piano', sound.midi)), at]]
      : sound?.kind === 'click'
        ? [[CLICK_SAMPLE, sound.accent ? ACCENT_RATE : 1, at]]
        : [],
  );
}

test('play starts every note and click of the pass at once on the audio clock, each delayed to its time at the speed', async () => {
  await act(() => settings.update({ metronome: true }));
  await render(<PracticeScreen />);
  await press('Play');
  const atOne = passCalls(1);
  expect(play.mock.calls).toEqual(atOne);
  // The cursor follows the audio clock, and following it starts no sound.
  play.mockClear();
  await advance(8000 + LATE);
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(play).not.toHaveBeenCalled();

  await press('Pause');
  await act(() => settings.update({ speed: 0.5 }));
  await press('Back');
  await press('Play');
  const atHalf = passCalls(0.5);
  expect(play.mock.calls).toEqual(atHalf);
  // Twice as long at half the speed, each sound at the same rate.
  expect(atHalf.map(([sample, rate, at]) => [sample, rate, at / 2])).toEqual(atOne);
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

test("next moves to the next bar; back goes to the bar before from a bar's start, and stays on the first", async () => {
  await render(<PracticeScreen />);
  const first = measure().xml;
  await press('Next');
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(measure().xml).not.toEqual(first);
  await press('Back');
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(measure().xml).toEqual(first);
  await press('Back');
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
});

test('holding back goes to the start of the sequence', async () => {
  await render(<PracticeScreen />);
  await press('Next');
  await press('Next');
  await press('Next');
  expect(screen.getByText('Bar 4 of 12')).toBeTruthy();
  await fireEvent(button('Back'), 'longPress');
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
});

test('back from inside a bar goes to its start', async () => {
  await render(<PracticeScreen />);
  await press('Next round');
  const before = measure();
  // Tap the bar's second half note, then go back to the first.
  await fireEvent.press(button(/^Bar 1 of 12:/), {
    nativeEvent: { locationX: (before.heads.at(-1)! - before.left) * before.scale },
  });
  expect(measure().highlighted).toEqual(before.heads.slice(before.heads.length / 2));
  await press('Back');
  expect(measure().highlighted).toEqual(before.heads.slice(0, before.heads.length / 2));
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
});

test('the loop steps through off, bar and sequence, its caption and name following', async () => {
  await render(<PracticeScreen />);
  expect(button('Loop: off').props.accessibilityState).toMatchObject({ selected: false });
  await press('Loop: off');
  expect(screen.getByText('Bar')).toBeTruthy();
  expect(button('Loop: bar').props.accessibilityState).toMatchObject({ selected: true });
  await press('Loop: bar');
  expect(screen.getByText('Sequence')).toBeTruthy();
  expect(button('Loop: sequence')).toBeTruthy();
  await press('Loop: sequence');
  expect(screen.getByText('Off')).toBeTruthy();
  expect(button('Loop: off')).toBeTruthy();
});

test('with the loop off, play stops at the end of the sequence and goes back to the first bar', async () => {
  await render(<PracticeScreen />);
  for (let i = 0; i < 11; i++) await press('Next');
  expect(screen.getByText('Bar 12 of 12')).toBeTruthy();
  await press('Play');
  // A bar of count-in and the last whole note.
  await advance(8000 + LATE);
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(button('Play')).toBeTruthy();
});

test("a tap on a head moves the cursor to it and plays its note once", async () => {
  await render(<PracticeScreen />);
  await press('Next round');
  const pitch = midiNumber(fixedExercise('half').bars[0][1].pitch!);
  const before = measure();
  await fireEvent.press(button(/^Bar 1 of 12:/), {
    nativeEvent: { locationX: (before.heads.at(-1)! - before.left) * before.scale },
  });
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
  // The first note, after the count-in's four clicks at 60 bpm.
  // The banks' samples fall between each other's, so the rate tells which bank sounded.
  const { sample, rate } = bankSample('mandolin', written);
  expect(rate).not.toBeCloseTo(bankSample('piano', written).rate, 10);
  expect(play.mock.calls.filter(([, , at]) => at === 4)).toEqual([[sample, rate, 4]]);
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

test('with the metronome off, the count-in clicks and then only the notes sound; on, the clicks go on', async () => {
  /** The seconds after play at which anything is set to sound, over the first eight at 1x. */
  async function soundTimes() {
    play.mockClear();
    await press('Play');
    await press('Pause');
    return [...new Set(play.mock.calls.map(([, , at]: number[]) => at))].filter((at) => at < 8);
  }
  await render(<PracticeScreen />);
  expect(await soundTimes()).toEqual([0, 1, 2, 3, 4]);
  await act(() => settings.update({ metronome: true }));
  expect(await soundTimes()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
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

test('a la carte New gives another exercise of the same parameters, where the program has Next round', async () => {
  await renderAlaCarte();
  expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
  const first = (seed: number) => midiNumber(generateExercise(FOUR_EIGHTHS, seed, RANGE).bars[0][0].pitch!);
  const before = measure();
  expect(pressedKeys()).toEqual([first(SEED)]);
  // A seed that draws the same exercise (the same first pitch, so the same chromatic sequence) is passed over.
  expect(first(Math.floor(0.25 * 2 ** 31))).toBe(first(SEED));
  random.mockReturnValueOnce(0.25).mockReturnValue(0.75);
  await press('New');
  const after = measure();
  // The next seed's exercise, its first pitch another than the first seed's.
  expect(pressedKeys()).toEqual([first(Math.floor(0.75 * 2 ** 31))]);
  expect(first(Math.floor(0.75 * 2 ** 31))).not.toBe(first(SEED));
  expect(after.heads).toHaveLength(before.heads.length);
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(settings.get().alaCarte).toEqual(FOUR_EIGHTHS);
});

test('the mode and the parameters kept before a render are what the screen starts from', async () => {
  await renderAlaCarte(THREE_QUARTERS);
  expect(screen.getByText('one pitch · 3 quarter notes')).toBeTruthy();
  expect(screen.getByText('Bar 1 of 4')).toBeTruthy();
  expect(button('New')).toBeTruthy();
  await act(() => settings.update({ mode: 'program', round: 'quarter' }));
  expect(screen.getByText('Series 1 · Quarter notes')).toBeTruthy();
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
});

/** The written MIDI numbers of a phrase's notes, in order. */
const midis = (phrase: { bars: { pitch: Parameters<typeof midiNumber>[0] | null }[][] }) =>
  phrase.bars.flat().map((note) => midiNumber(note.pitch!));
/** The play calls a run of quarter notes on the piano at 60 bpm makes: each at once, delayed to its beat. */
const pianoCalls = (notes: number[]) => notes.map((midi, beat) => [...Object.values(bankSample('piano', midi)), beat]);

test("next round from series 1's last round shows the key card: the scale drawn with its tonic marked, played, the tonic named", async () => {
  await act(() => settings.update({ round: 'eighth' }));
  await render(<PracticeScreen />);
  play.mockClear();
  await press('Next round');
  // The card comes first: nothing moves on until the learner starts series 2.
  expect(settings.get()).toMatchObject({ series: 1, round: 'eighth' });
  expect(screen.getByText('The key of C major')).toBeTruthy();
  expect(screen.getByText('The tonic of C major is C')).toBeTruthy();
  expect(screen.queryByTestId('measure')).toBeNull();

  const scale = measure('key-scale');
  expect(scale.heads).toHaveLength(8);
  expect(scale.highlighted).toEqual([scale.heads[0]]);

  const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72];
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));
  play.mockClear();
  await press('Hear the scale');
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));
});

test('starting series 2 from the key card plays its rounds in the first key inside the starting range; next round goes on to series 3', async () => {
  await act(() => settings.update({ round: 'eighth' }));
  await render(<PracticeScreen />);
  await press('Next round');
  await press('Start series 2');
  expect(settings.get()).toMatchObject({ series: 2, round: 'half' });
  expect(screen.queryByText('The key of C major')).toBeNull();
  expect(screen.getByText('Series 2 · Half notes')).toBeTruthy();
  expect(screen.getByText('tonic and fifth · 2 half notes · in C major')).toBeTruthy();
  expect(screen.getByText('Bar 1 of 4')).toBeTruthy();

  const phrase = roundExercise(2, 'half', SEED, piano.start, 'C');
  expect(new Set(midis(phrase))).toEqual(new Set([60, 67]));
  expect(pressedKeys()).toEqual([midis(phrase)[0]]);
  expect(measure().heads).toHaveLength(4); // two half notes, two Kite heads each

  await press('Next round');
  expect(settings.get()).toMatchObject({ series: 2, round: 'quarter' });
  expect(screen.queryByText(/^The key of/)).toBeNull();
  await press('Next round');
  await press('Next round');
  expect(settings.get()).toMatchObject({ series: 3, round: 'half' });
  expect(screen.getByText('Series 3 · Half notes')).toBeTruthy();
  expect(screen.getByText('two pitches · 2 half notes · in C major')).toBeTruthy();
});

test("on the mandolin series 2 is in G inside the mandolin's starting range, and its key card is G major's", async () => {
  await act(() => settings.update({ instrument: 'mandolin', series: 2, round: 'quarter' }));
  await render(<PracticeScreen />);
  expect(screen.getByText('tonic and fifth · 4 quarter notes · in G major')).toBeTruthy();
  const phrase = roundExercise(2, 'quarter', SEED, mandolin.start, 'G');
  expect(new Set(midis(phrase))).toEqual(new Set([67, 74]));
  const fingering = screen.getByTestId('fingering').props as { xml: string };
  expect(fingering.xml).toBe(fingeringSvg(mandolin, midis(phrase)[0]));

  await act(() => settings.update({ series: 1, round: 'eighth' }));
  await press('Next round');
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