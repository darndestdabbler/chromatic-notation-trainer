import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { expoAudioPort } from '../src/audio/expoAudioPort';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  createAudioPlayer: jest.fn(() => ({
    shouldCorrectPitch: true,
    setPlaybackRate: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    play: jest.fn(),
  })),
}));

const create = createAudioPlayer as jest.Mock;

// The port keeps its players for the app's life, so each test uses samples
// no other test has used.

test('the first preload sets the audio mode to sound in silent mode, before any play', () => {
  expect(setAudioModeAsync).not.toHaveBeenCalled();
  expoAudioPort.preload([11]);
  expect(setAudioModeAsync).toHaveBeenCalledWith({ playsInSilentMode: true });
  expoAudioPort.preload([12]);
  expoAudioPort.play(11, 1);
  expect(setAudioModeAsync).toHaveBeenCalledTimes(1);
});

test('preload creates one player per sample, with pitch correction off', () => {
  create.mockClear();
  expoAudioPort.preload([101, 102, 103]);
  expect(create.mock.calls).toEqual([[101], [102], [103]]);
  for (const { value } of create.mock.results) expect(value.shouldCorrectPitch).toBe(false);
});

test('play after preload creates no player and plays the preloaded one', () => {
  expoAudioPort.preload([201]);
  const player = create.mock.results.at(-1)!.value;
  create.mockClear();
  expoAudioPort.play(201, 1);
  expect(create).not.toHaveBeenCalled();
  expect(player.play).toHaveBeenCalledTimes(1);
});

test('preloading a sample twice keeps the one player', () => {
  create.mockClear();
  expoAudioPort.preload([301]);
  expoAudioPort.preload([301]);
  expect(create).toHaveBeenCalledTimes(1);
});

test('play keeps the rate it is given and restarts the sample', () => {
  create.mockClear();
  expoAudioPort.play(401, 1.5);
  expect(create).toHaveBeenCalledTimes(1);
  const player = create.mock.results[0].value;
  expect(player.setPlaybackRate).toHaveBeenCalledWith(1.5);
  expect(player.seekTo).toHaveBeenCalledWith(0);
  expect(player.play).toHaveBeenCalledTimes(1);
});
