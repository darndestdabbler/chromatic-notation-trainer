import { KEY_COLOURS, midiNumber, roundExercise } from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { expoAudioPort } from '../src/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES, pianoSample } from '../src/audio/pianoBank';
import ExerciseScreen from '../src/app/exercise';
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

/** A drawn line: its SVG, its width in pixels, its viewBox, its heads' x and the cursor band. */
function line(i: number) {
  const { xml, width } = screen.getByTestId(`staff-line-${i}`).props as { xml: string; width: number };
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

test('the exercise screen draws the staff and shows series 1, whole notes, at 1x', async () => {
  await render(<ExerciseScreen />);
  expect(screen.getByTestId('staff')).toBeTruthy();
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('1x')).toBeTruthy();
});

test('the first whole note is drawn as four Kite heads, and the cursor highlights those four', async () => {
  await render(<ExerciseScreen />);
  const first = line(0);
  expect(first.heads.length).toBeGreaterThanOrEqual(8);
  expect(first.highlighted).toEqual(first.heads.slice(0, 4));
});

test('tapping a note moves the cursor to it and sounds that note\'s pitch once', async () => {
  // The screen seeds from Math.random: fix it, so the test knows the exercise.
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(<ExerciseScreen />);
  const seed = Math.floor(0.5 * 2 ** 31);
  const secondBar = midiNumber(roundExercise(1, 'whole', seed, { lowest: 48, highest: 72 }).bars[1][0].pitch!);
  const before = line(0);
  const target = before.heads[5];
  await fireEvent.press(screen.getByRole('button', { name: /^Staff line 1/ }), {
    nativeEvent: { locationX: (target - before.left) * before.scale },
  });
  const { sample, rate } = pianoSample(secondBar);
  expect(play.mock.calls).toEqual([[sample, rate]]);
  expect(line(0).highlighted).toEqual(before.heads.slice(4, 8));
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

test("the fingering picture presses the first note's key, then the tapped note's key", async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(<ExerciseScreen />);
  const phrase = roundExercise(1, 'whole', Math.floor(0.5 * 2 ** 31), { lowest: 48, highest: 72 });
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[0][0].pitch!)]);
  const before = line(0);
  await fireEvent.press(screen.getByRole('button', { name: /^Staff line 1/ }), {
    nativeEvent: { locationX: (before.heads[5] - before.left) * before.scale },
  });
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

test('the colourblind-safe setting redraws the staff in the safe colours', async () => {
  await render(<ExerciseScreen />);
  const colours = () => new Set([...line(0).xml.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  const before = [...colours()];
  expect(before.some((c) => c === '#50b4e9' || c === '#cc79a7')).toBe(true);
  await act(() => settings.update({ colourblindSafe: true }));
  // Kite's sky blue becomes Okabe-Ito's; its rose and black already are.
  expect(colours()).toEqual(new Set(before.map((c) => (c === '#50b4e9' ? '#56b4e9' : c))));
});
