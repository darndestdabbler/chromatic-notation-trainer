import { KEY_COLOURS, midiNumber, roundExercise } from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { expoAudioPort } from '../src/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES, pianoSample } from '../src/audio/pianoBank';
import ExerciseScreen from '../src/app/exercise';
import PackScreen from '../src/app/pack';
import { STAFF_PIXELS } from '../src/layout/fitMeasure';
import { BUNDLED_PACKS, packs } from '../src/pack/packStore';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('../src/audio/expoAudioPort', () => ({ expoAudioPort: { play: jest.fn(), preload: jest.fn() } }));
// A host element standing in for SvgXml, so a test can read the SVG a line draws.
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string; width: number; height: number }) =>
    require('react').createElement('SvgXml', props),
}));

const play = expoAudioPort.play as jest.Mock;
const preload = expoAudioPort.preload as jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  play.mockClear();
  preload.mockClear();
});

afterEach(async () => {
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
  const band = xml.match(/<rect x="([-\d.e]+)" y="[^"]+" width="([-\d.e]+)"[^>]*fill="#ffd54f"/);
  const highlighted = band ? heads.filter((x) => x >= Number(band[1]) && x <= Number(band[1]) + Number(band[2])) : [];
  return { xml, heads, highlighted, left, scale: width / boxWidth };
}

/** The pitches of the keys the fingering picture draws pressed. */
function pressedKeys() {
  const { xml } = screen.getByTestId('fingering').props as { xml: string };
  return [...xml.matchAll(/<rect data-midi="(\d+)"[^>]*fill="([^"]+)"/g)]
    .filter((m) => m[2] === KEY_COLOURS.pressed)
    .map((m) => Number(m[1]));
}

/** The label of the drawn measure, which says which measure it is. */
const measureLabel = () => screen.getByRole('button', { name: /^Measure \d+ of \d+/ }).props.accessibilityLabel as string;

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('the exercise screen draws one measure and shows series 1, whole notes, at 1x', async () => {
  await render(<ExerciseScreen />);
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(measureLabel()).toMatch(/^Measure 1 of 12:/);
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('1x')).toBeTruthy();
});

test('the first measure is one whole note drawn as four Kite heads, all highlighted', async () => {
  await render(<ExerciseScreen />);
  const first = measure();
  expect(first.heads).toHaveLength(4);
  expect(first.highlighted).toEqual(first.heads);
});

/** Lay the screen out in a wide desktop browser window; returns a function putting the old window back. */
function wideWindow() {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const wide = { width: 1600, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: wide, screen: wide });
  return () => Dimensions.set(before);
}

test('at a wide window the measure is drawn at the 320-pixel cap with its aspect kept, and a tap on a head plays its note', async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  const restore = wideWindow();
  await render(<ExerciseScreen />);
  const { xml, width, height } = screen.getByTestId('measure').props as { xml: string; width: number; height: number };
  const [, , boxWidth, boxHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(height).toBeCloseTo(STAFF_PIXELS);
  expect(width).toBeLessThan(1600);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  await press('Next round');
  const pitch = midiNumber(fixedExercise('half').bars[0][1].pitch!);
  const before = measure();
  await fireEvent.press(screen.getByRole('button', { name: /^Measure 1/ }), {
    nativeEvent: { locationX: (before.heads.at(-1)! - before.left) * before.scale },
  });
  const { sample, rate } = pianoSample(pitch);
  expect(play.mock.calls).toEqual([[sample, rate]]);
  restore();
  random.mockRestore();
});

test('the next- and previous-measure buttons turn the measure, staying on the first', async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(<ExerciseScreen />);
  const first = measure().xml;
  await press('Next measure');
  expect(measureLabel()).toMatch(/^Measure 2 of 12:/);
  expect(measure().xml).not.toEqual(first);
  await press('Previous measure');
  expect(measureLabel()).toMatch(/^Measure 1 of 12:/);
  expect(measure().xml).toEqual(first);
  await press('Previous measure');
  expect(measureLabel()).toMatch(/^Measure 1 of 12:/);
  random.mockRestore();
});

test('playback turns to the next measure as it reaches it', async () => {
  await render(<ExerciseScreen />);
  const first = measure().xml;
  await press('Play');
  // The count-in takes the first four seconds and the first whole note the next four.
  await act(async () => {
    jest.advanceTimersByTime(7000);
  });
  expect(measureLabel()).toMatch(/^Measure 1 of 12:/);
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(measureLabel()).toMatch(/^Measure 2 of 12:/);
  expect(measure().xml).not.toEqual(first);
  await press('Pause');
});

test('tapping a note moves the cursor to it and sounds that note\'s pitch once', async () => {
  // The screen seeds from Math.random: fix it, so the test knows the exercise.
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(<ExerciseScreen />);
  await press('Next round');
  const pitch = midiNumber(fixedExercise('half').bars[0][1].pitch!);
  const before = measure();
  const half = before.heads.length / 2;
  expect(before.highlighted).toEqual(before.heads.slice(0, half));
  await fireEvent.press(screen.getByRole('button', { name: /^Measure 1/ }), {
    nativeEvent: { locationX: (before.heads.at(-1)! - before.left) * before.scale },
  });
  const { sample, rate } = pianoSample(pitch);
  expect(play.mock.calls).toEqual([[sample, rate]]);
  expect(measure().highlighted).toEqual(before.heads.slice(half));
  random.mockRestore();
});

test('opening the screen preloads every piano sample and the click', async () => {
  await render(<ExerciseScreen />);
  expect(preload).toHaveBeenCalledTimes(1);
  expect(preload.mock.calls[0][0]).toEqual([...Object.values(PIANO_SAMPLES), CLICK_SAMPLE]);
});

test('play counts in with clicks and turns the button to pause; pause turns it back', async () => {
  await render(<ExerciseScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  await act(async () => {
    jest.advanceTimersByTime(0);
  });
  expect(play).toHaveBeenCalledWith(CLICK_SAMPLE, expect.any(Number));
  await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  play.mockClear();
  await act(async () => {
    jest.advanceTimersByTime(60_000);
  });
  expect(play).not.toHaveBeenCalled();
});

test('next round shows half notes', async () => {
  await render(<ExerciseScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Next round' }));
  expect(screen.getByText('Series 1 · Half notes')).toBeTruthy();
});

test("the fingering picture presses the first note's key, then the next measure's", async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(<ExerciseScreen />);
  const phrase = fixedExercise();
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[0][0].pitch!)]);
  await press('Next measure');
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[1][0].pitch!)]);
  random.mockRestore();
});

test('the exercise screen starts at the stored speed, and its slider keeps the speed it sets', async () => {
  await act(() => settings.update({ speed: 1.5 }));
  await render(<ExerciseScreen />);
  expect(screen.getByText('1.5x')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Speed'), 'valueChange', 1);
  expect(screen.getByText('0.5x')).toBeTruthy();
  expect(settings.get().speed).toBe(0.5);
});

/**
 * The seconds after play at which anything sounds, over the first eight at
 * 1x: the count-in, then whole notes at 4 and 8. (Under jest every asset is
 * the same number, so a click is told from a note by its time, not its sample.)
 */
async function soundTimes() {
  await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
  const times: number[] = [];
  for (let t = 0; t < 8; t++) {
    play.mockClear();
    await act(async () => {
      jest.advanceTimersByTime(t === 0 ? 0 : 1000);
    });
    if (play.mock.calls.length > 0) times.push(t);
  }
  return times;
}

test('with the metronome on, the clicks go on under the play-along', async () => {
  await render(<ExerciseScreen />);
  expect(await soundTimes()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

test('with the metronome off, the count-in clicks and then only the notes sound', async () => {
  await act(() => settings.update({ metronome: false }));
  await render(<ExerciseScreen />);
  expect(await soundTimes()).toEqual([0, 1, 2, 3, 4]);
});

test('the colourblind-safe setting redraws the measure in the safe colours', async () => {
  await render(<ExerciseScreen />);
  const colours = () => new Set([...measure().xml.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  // The twelve measures climb through every pitch class: turn to one drawn in Kite's sky blue.
  for (let i = 0; i < 12 && !colours().has('#50b4e9'); i++) await press('Next measure');
  const before = [...colours()];
  expect(before).toContain('#50b4e9');
  await act(() => settings.update({ colourblindSafe: true }));
  // Kite's sky blue becomes Okabe-Ito's; its rose and black already are.
  expect(colours()).toEqual(new Set(before.map((c) => (c === '#50b4e9' ? '#56b4e9' : c))));
});

test('choosing 45deg-369 on the pack screen draws the measure\'s heads in the 45deg shape', async () => {
  const [kite, deg45] = BUNDLED_PACKS;
  await render(<PackScreen />);
  await press('Use 45deg-369');
  await render(<ExerciseScreen />);
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => d.startsWith(deg45.notation.shapes['ellipse-45deg'].svgPath))).toBe(true);
  const kitePaths = Object.values(kite.notation.shapes).map((s) => s.svgPath);
  expect(paths.some((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(false);
  await act(() => packs.choose(kite));
});
