import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import { ACCENT_RATE, CLICK_SAMPLE, PIANO_SAMPLES, pianoSample, playClick, playPiano } from '../src/audio/pianoBank';

const SEMITONE = 2 ** (1 / 12);

function fakePort() {
  const calls: [SampleAsset, number][] = [];
  const port: AudioPort = { play: (sample, rate) => calls.push([sample, rate]), preload: () => {} };
  return { port, calls };
}

test('playClick plays the click at rate 1, and higher on an accent', () => {
  const { port, calls } = fakePort();
  playClick(port, false);
  playClick(port, true);
  expect(calls).toEqual([
    [CLICK_SAMPLE, 1],
    [CLICK_SAMPLE, ACCENT_RATE],
  ]);
  expect(ACCENT_RATE).toBeGreaterThan(1);
});

test('the bank has sixteen samples, one every three semitones from 39 to 84', () => {
  expect(Object.keys(PIANO_SAMPLES).map(Number)).toEqual([39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84]);
});

test('every pitch of series 1, C4 to C6, has a sample within a semitone', () => {
  for (let midi = 60; midi <= 84; midi++) expect(() => pianoSample(midi)).not.toThrow();
});

test('playPiano plays each sample at its own pitch at rate 1', () => {
  for (const key of Object.keys(PIANO_SAMPLES).map(Number)) {
    const { port, calls } = fakePort();
    playPiano(port, key);
    expect(calls).toEqual([[PIANO_SAMPLES[key], 1]]);
  }
});

test('pianoSample shifts the nearest sample up or down a semitone', () => {
  const up = pianoSample(61);
  expect(up.sample).toBe(PIANO_SAMPLES[60]);
  expect(up.rate).toBeCloseTo(SEMITONE, 10);
  const down = pianoSample(62);
  expect(down.sample).toBe(PIANO_SAMPLES[63]);
  expect(down.rate).toBeCloseTo(1 / SEMITONE, 10);
});

test('pianoSample covers a semitone beyond each end of the bank and no further', () => {
  expect(pianoSample(38).sample).toBe(PIANO_SAMPLES[39]);
  expect(pianoSample(38).rate).toBeCloseTo(1 / SEMITONE, 10);
  expect(pianoSample(85).sample).toBe(PIANO_SAMPLES[84]);
  expect(pianoSample(85).rate).toBeCloseTo(SEMITONE, 10);
  expect(() => pianoSample(37)).toThrow(RangeError);
  expect(() => pianoSample(86)).toThrow(RangeError);
});
