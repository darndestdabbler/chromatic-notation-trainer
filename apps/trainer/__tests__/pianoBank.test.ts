import type { AudioPort, SampleAsset } from '../src/audio/AudioPort';
import { PIANO_SAMPLES, pianoSample, playPiano } from '../src/audio/pianoBank';

const SEMITONE = 2 ** (1 / 12);

function fakePort() {
  const calls: [SampleAsset, number][] = [];
  const port: AudioPort = { play: (sample, rate) => calls.push([sample, rate]) };
  return { port, calls };
}

test('the bank has twelve samples, one every three semitones from 39 to 72', () => {
  expect(Object.keys(PIANO_SAMPLES).map(Number)).toEqual([39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72]);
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
  expect(pianoSample(73).sample).toBe(PIANO_SAMPLES[72]);
  expect(pianoSample(73).rate).toBeCloseTo(SEMITONE, 10);
  expect(() => pianoSample(37)).toThrow(RangeError);
  expect(() => pianoSample(74)).toThrow(RangeError);
});
