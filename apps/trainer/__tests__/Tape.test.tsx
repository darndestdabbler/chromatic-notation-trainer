import { loadNotation, parsePhrase, tape, type Phrase } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/packs/kite-4-369/kite-4-369-config.json';
import { act, render, screen } from '@testing-library/react-native';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { PLAYHEAD_SHARE, Tape } from '../src/layout/Tape';

// A host element standing in for SvgXml, counting each render of each SVG it draws.
const mockRenders = new Map<string, number>();
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string }) => {
    mockRenders.set(props.xml, (mockRenders.get(props.xml) ?? 0) + 1);
    return require('react').createElement('SvgXml', props);
  },
}));

const notation = loadNotation(kiteConfig);
/** Bars with a rest, a dotted note and widened sixteenths, so the tape's x is not even in time. */
const phrase: Phrase = parsePhrase("c'4 r4 d'8 e'8 f'4 | g'4. a'8 b'2 | c''16 d''16 e''16 f''16 g''4 a''2 | r1");
const SCALE = 3;
const WIDTH = 400;
/** The tempo the fake audio clock plays the pass at, and the clock's frame. */
const SECONDS_PER_BEAT = 0.5;
const FRAME_MS = 50;

/** The note sounding at `beat`, as the screen's cursor names it: its bar and its note in the bar; none at a rest. */
function cursorAt(beat: number): { bar: number; note: number } | null {
  const onsets = tape(notation, phrase).line.onsets;
  const onset = onsets.filter((o) => o.beat <= beat).at(-1);
  if (!onset || beat >= phrase.bars.length * phrase.time.beats) return null;
  const inBar = onsets.filter((o) => o.bar === onset.bar);
  const note = inBar.indexOf(onset);
  return phrase.bars[onset.bar][note].pitch ? { bar: onset.bar, note } : null;
}

/** The tape driven as the screen drives it: each frame reads the fake audio clock (the fake timers' clock) for the playhead. */
function Pass({ start }: { start: number }) {
  const [playhead, setPlayhead] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setPlayhead((Date.now() / 1000 - start) / SECONDS_PER_BEAT), FRAME_MS);
    return () => clearInterval(id);
  }, [start]);
  return (
    <Tape
      notation={notation}
      phrase={phrase}
      scale={SCALE}
      width={WIDTH}
      playhead={playhead}
      cursor={playhead === null ? null : cursorAt(playhead)}
    />
  );
}

const translateX = () => {
  const style = StyleSheet.flatten(screen.getByTestId('tape-strip').props.style);
  return (style.transform as { translateX: number }[])[0].translateX;
};

beforeEach(() => {
  jest.useFakeTimers();
  mockRenders.clear();
});

afterEach(() => jest.useRealTimers());

test("with the fake audio clock, the tape's offset at each beat is the playhead's x less the core's x for it", async () => {
  const core = tape(notation, phrase);
  const left = Number(core.svg.match(/viewBox="([^"]+)"/)![1].split(' ')[0]);
  const start = Date.now() / 1000;
  await render(<Pass start={start} />);
  for (let frame = 1; frame * FRAME_MS <= core.beats * SECONDS_PER_BEAT * 1000; frame++) {
    await act(() => jest.advanceTimersByTime(FRAME_MS));
    const beat = (Date.now() / 1000 - start) / SECONDS_PER_BEAT;
    expect(translateX()).toBeCloseTo(PLAYHEAD_SHARE * WIDTH - (core.x(beat) - left) * SCALE, 6);
  }
});

test("across a pass the line's SVG is rendered once", async () => {
  const core = tape(notation, phrase);
  await render(<Pass start={Date.now() / 1000} />);
  await act(() => jest.advanceTimersByTime((core.beats + 1) * SECONDS_PER_BEAT * 1000));
  expect(mockRenders.get(core.svg)).toBe(1);
  expect(mockRenders.size).toBe(1);
});

// The rhythm graph went in session 115: the tape is its line alone, the band lit over it.
test('the tape draws the line alone, its height the line\'s: no graph and no ball across a pass, the band at the playhead while a note sounds', async () => {
  const core = tape(notation, phrase);
  const start = Date.now() / 1000;
  await render(<Pass start={start} />);
  const lineHeight = Number(core.svg.match(/viewBox="([^"]+)"/)![1].split(' ')[3]) * SCALE;
  expect(StyleSheet.flatten(screen.getByTestId('tape').props.style).height).toBeCloseTo(lineHeight, 6);
  expect(screen.queryByTestId('tape-band')).toBeNull();
  for (let frame = 1; frame * FRAME_MS <= core.beats * SECONDS_PER_BEAT * 1000 - FRAME_MS; frame++) {
    await act(() => jest.advanceTimersByTime(FRAME_MS));
    const beat = (Date.now() / 1000 - start) / SECONDS_PER_BEAT;
    expect(screen.queryByTestId('tape-graph')).toBeNull();
    expect(screen.queryByTestId('tape-ball')).toBeNull();
    expect(screen.queryByTestId('tape-band') !== null).toBe(cursorAt(beat) !== null);
  }
});

test('the band starts a staff space before the playhead, as wide as the lit heads and a staff space either side', async () => {
  const core = tape(notation, phrase);
  const pad = notation.staff.semitonesPerStaffSpace;
  const start = Date.now() / 1000;
  await render(<Pass start={start} />);
  // The half note b' in bar 2, at beat 6: its heads' cluster under the band.
  await act(() => jest.advanceTimersByTime(6 * SECONDS_PER_BEAT * 1000 + FRAME_MS));
  const heads = core.line.heads.filter((h) => h.bar === 1 && h.note === 2);
  const band = StyleSheet.flatten(screen.getByTestId('tape-band').props.style);
  expect(band.left).toBeCloseTo(PLAYHEAD_SHARE * WIDTH - pad * SCALE, 6);
  expect(band.width).toBeCloseTo((heads.at(-1)!.x - heads[0].x + 2 * pad) * SCALE, 6);
});
