import { appTitle, KEY_COLOURS, midiNumber, PRESSED_STROKE, roundExercise } from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import { expoAudioPort } from '../src/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES, pianoSample } from '../src/audio/pianoBank';
import PracticeScreen, { COLUMN_PIXELS } from '../src/app/index';
import PackScreen from '../src/app/pack';
import { BUNDLED_PACKS, packs } from '../src/pack/packStore';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('../src/audio/expoAudioPort', () => ({ expoAudioPort: { play: jest.fn(), preload: jest.fn() } }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
// A host element standing in for SvgXml, so a test can read the SVG it draws.
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string; width: number; height: number }) =>
    require('react').createElement('SvgXml', props),
}));

const play = expoAudioPort.play as jest.Mock;
const preload = expoAudioPort.preload as jest.Mock;

let random: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  play.mockClear();
  preload.mockClear();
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
const fixedExercise = (round = 'whole') => roundExercise(1, round, SEED, { lowest: 48, highest: 72 });

/** The drawn measure: its SVG, its viewBox's left, its pixels per unit, its heads' x and those in the cursor band. */
function measure() {
  const { xml, width } = screen.getByTestId('measure').props as { xml: string; width: number };
  const [left, , boxWidth] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const heads = [...xml.matchAll(/<path [^>]*transform="translate\(([-\d.]+) /g)].map((m) => Number(m[1]));
  const band = xml.match(/<rect x="([-\d.e]+)" y="[^"]+" width="([-\d.e]+)"[^>]*fill="#ffd54f"[^>]*stroke="[^"]+"/);
  const highlighted = band ? heads.filter((x) => x >= Number(band[1]) && x <= Number(band[1]) + Number(band[2])) : [];
  return { xml, heads, highlighted, left, scale: width / boxWidth };
}

/** The keys the keyboard draws pressed: the pressed fill and the heavier outline. */
function pressedKeys() {
  const { xml } = screen.getByTestId('keyboard').props as { xml: string };
  return [...xml.matchAll(/<rect data-midi="(\d+)"[^>]*fill="([^"]+)"[^>]*stroke-width="([\d.]+)"/g)]
    .filter((m) => m[2] === KEY_COLOURS.pressed && Number(m[3]) === PRESSED_STROKE)
    .map((m) => Number(m[1]));
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

test('the screen draws the title, the banner, the strip, the measure, the keyboard and the transport', async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText(appTitle)).toBeTruthy();
  expect(button('Menu')).toBeTruthy();
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('Chromatic sequence · 1 note a bar · whole notes')).toBeTruthy();
  expect(button('Instrument: Piano')).toBeTruthy();
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  expect(button('Next round')).toBeTruthy();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByTestId('keyboard')).toBeTruthy();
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

test('the banner follows next round', async () => {
  await render(<PracticeScreen />);
  await press('Next round');
  expect(screen.getByText('Series 1 · Half notes')).toBeTruthy();
  expect(screen.getByText('Chromatic sequence · 2 notes a bar · half notes')).toBeTruthy();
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
  await advance(1000);
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(measure().xml).not.toEqual(first);
  await press('Pause');
  expect(button('Play')).toBeTruthy();
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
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
  await advance(8000);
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
  const { sample, rate } = pianoSample(pitch);
  expect(play.mock.calls).toEqual([[sample, rate]]);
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

test("the keyboard draws C3 to C5 and presses the cursor's note, following it to the next bar", async () => {
  await render(<PracticeScreen />);
  const { xml } = screen.getByTestId('keyboard').props as { xml: string };
  expect([...xml.matchAll(/>(C\d)</g)].map((m) => m[1])).toEqual(['C3', 'C4', 'C5']);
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

test('the menu reaches the settings and the pack screen', async () => {
  await render(<PracticeScreen />);
  expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  await press('Menu');
  await press('Settings');
  expect(router.push).toHaveBeenCalledWith('/settings');
  await press('Menu');
  await press('Notation pack');
  expect(router.push).toHaveBeenCalledWith('/pack');
});

test('opening the screen preloads every piano sample and the click', async () => {
  await render(<PracticeScreen />);
  expect(preload).toHaveBeenCalledTimes(1);
  expect(preload.mock.calls[0][0]).toEqual([...Object.values(PIANO_SAMPLES), CLICK_SAMPLE]);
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
  expect((screen.getByTestId('keyboard').props as { width: number }).width).toBeLessThanOrEqual(COLUMN_PIXELS);
  await act(() => Dimensions.set(before));
});

test('with the metronome off, the count-in clicks and then only the notes sound; on, the clicks go on', async () => {
  /** The seconds after play at which anything sounds, over the first eight at 1x. */
  async function soundTimes() {
    await press('Play');
    const times: number[] = [];
    for (let t = 0; t < 8; t++) {
      play.mockClear();
      await advance(t === 0 ? 0 : 1000);
      if (play.mock.calls.length > 0) times.push(t);
    }
    await press('Pause');
    return times;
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

test("choosing 45deg-369 on the pack screen draws the measure's heads in the 45deg shape", async () => {
  const [kite, deg45] = BUNDLED_PACKS;
  await render(<PackScreen />);
  await press('Use 45deg-369');
  await render(<PracticeScreen />);
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => d.startsWith(deg45.notation.shapes['ellipse-45deg'].svgPath))).toBe(true);
  const kitePaths = Object.values(kite.notation.shapes).map((s) => s.svgPath);
  expect(paths.some((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(false);
  await act(() => packs.choose(kite));
});
