import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { expoAudioPort } from '../src/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES } from '../src/audio/pianoBank';
import ExerciseScreen from '../src/app/exercise';

jest.mock('../src/audio/expoAudioPort', () => ({ expoAudioPort: { play: jest.fn(), preload: jest.fn() } }));

const play = expoAudioPort.play as jest.Mock;
const preload = expoAudioPort.preload as jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  play.mockClear();
  preload.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

test('the exercise screen draws the staff and shows series 1, whole notes, at 1x', async () => {
  await render(<ExerciseScreen />);
  expect(screen.getByTestId('staff')).toBeTruthy();
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('1x')).toBeTruthy();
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
