import {
  appTitle,
  curriculum,
  fingeringSvg,
  generateExercise,
  KEY_COLOURS,
  keyLesson,
  mandolin,
  midiNumber,
  paramsInWords,
  phraseEvents,
  phraseScene,
  phraseSceneToSvg,
  piano,
  pitchOctLayout,
  PRESSED_STROKE,
  programPlaces,
  rhythmGraph as graphOfPhrase,
  rhythmGraphSvg,
  scalePhrase,
  seriesGroups,
  songIn as songInCore,
  songParts,
  songs,
  tape as tapeOf,
  type ExerciseParams,
  type Part,
  type Phrase,
  type PitchRange,
} from '@cnt/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import { LEAD } from '../src/audio/AudioPort';
import { audioApiPort } from '../src/audio/audioApiPort';
import { ACCENT_RATE, BANKS, bankSample, bankSamples, CLICK_SAMPLE } from '../src/audio/soundBank';
import {
  groups as groupsOf,
  initialState,
  practice,
  reduce,
  spanOf,
  timeline,
  type PlayerState,
  type Speed,
} from '../src/player/exercisePlayer';
import PracticeScreen, {
  AUTOMATIC_TOAST,
  COLUMN_PIXELS,
  MANUAL_TOUCH,
  SHEET_SHARE,
  songSpacing,
  TWO_BAR_SPACING,
} from '../src/app/index';
import { PLAYHEAD_SHARE } from '../src/layout/Tape';
import { METRONOME_OFF, METRONOME_ON } from '../src/icons/metronome';
import {
  BEAT_NUMBER_PIXELS,
  GRAPH_SPACES,
  landscapeSemitonePixels,
  NUMBERS_ROW_PIXELS,
  semitonePixels,
  STAFF_SHARE,
} from '../src/layout/fitMeasure';
import { landscapeRegions } from '../src/layout/landscape';
import PackScreen from '../src/app/pack';
import SettingsScreen from '../src/app/settings';
import { BUNDLED_PACKS, packs } from '../src/pack/packStore';
import {
  DEFAULT_SETTINGS,
  placeLabel,
  settings,
  TOUCH_RANGE,
  type TouchButtons,
  type TouchOctave,
} from '../src/settings/settingsStore';
import type { TouchMode } from '../src/player/touches';

jest.mock('../src/audio/audioApiPort', () => ({
  // The fake audio clock is the fake timers' clock, in seconds: advancing the timers moves it.
  audioApiPort: {
    play: jest.fn(),
    hold: jest.fn(),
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
const hold = audioApiPort.hold as jest.Mock;
/** The cancel each play returned, in the order of the plays. */
let cancels: jest.Mock[];
/** The stop each held note returned, in the order of the holds. */
let stops: jest.Mock[];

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
  hold.mockClear();
  stops = [];
  hold.mockImplementation(() => {
    const stop = jest.fn();
    stops.push(stop);
    return stop;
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
/** The training program's places, in its order. */
const PLACES = programPlaces();
/** The exercise the screen shows once Math.random is fixed at 0.5. */
const RANGE = { lowest: 60, highest: 84 };
const fixedExercise = (series = 1) => generateExercise(curriculum.series[series - 1].params, SEED, RANGE);

/** The heads of a major key's signature: its scale from the tonic to the tonic above. */
const SIGNATURE_HEADS = 8;

/** A drawn measure (the practice one unless named): its SVG, its viewBox's left, its pixels per unit, its heads' x and those in the cursor band. */
function measure(testID = 'measure') {
  const { xml, width } = screen.getByTestId(testID).props as { xml: string; width: number };
  const [left, , boxWidth] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  // A hollow head is drawn over a white path of its outline: that path is no head, and nor is a rest. A key
  // signature's heads (a major scale's eight, tonic to tonic, over its separator) are drawn before the notes'.
  const heads = [...xml.matchAll(/<path (?![^>]*fill="#ffffff")(?![^>]*class="rest")[^>]*transform="translate\(([-\d.]+) /g)]
    .map((m) => Number(m[1]))
    .slice(xml.includes('class="separator"') ? SIGNATURE_HEADS : 0);
  const band = xml.match(/<rect x="([-\d.e]+)" y="[^"]+" width="([-\d.e]+)"[^>]*fill="#ffd54f"[^>]*stroke="[^"]+"/);
  const highlighted = band ? heads.filter((x) => x >= Number(band[1]) && x <= Number(band[1]) + Number(band[2])) : [];
  return { xml, heads, highlighted, left, scale: width / boxWidth };
}

/** Where a test puts the left of what a tap lands on, on the page. */
const TAP_LEFT = 37;
/**
 * A tap's press event this many pixels from the left of what it lands on, as the platform gives it: the page x, and
 * what it landed on, which measures its left on the page at TAP_LEFT.
 */
function tapAt(x: number) {
  return {
    nativeEvent: { pageX: TAP_LEFT + x },
    currentTarget: { measure: (done: (...at: number[]) => void) => done(0, 0, 0, 0, TAP_LEFT, 0) },
  };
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
/** Series 1's groups: eight bars of whole notes, C4 to C5; the Nexts that reach series 2's first, its halves. */
const HALF = 8;

/**
 * Renders the practice screen and, where it opens on a scale card (on series 1's or 8's first group), starts the
 * series from it, so the test begins on the series' bars with no sound played or set.
 */
async function renderPractice() {
  await render(<PracticeScreen />);
  if (screen.queryByRole('button', { name: /^Start series/ })) {
    await press(/^Start series/);
    play.mockClear();
    cancels = [];
  }
}

/** Renders the practice screen on series 7's group, the whole C major scale as two bars of quarters. */
async function renderQuarters() {
  await act(() => settings.update({ series: 7, group: 0 }));
  await renderPractice();
}

test("the screen draws the series' description and its gear, the chips, the measure, the keyboard and the transport, and no app title", async () => {
  await renderPractice();
  expect(screen.queryByText(appTitle)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  expect(button('Series settings')).toBeTruthy();
  expect(drawnSvg('gear')).toBeDefined();
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('C major scale · 1 whole note')).toBeTruthy();
  expect(button('Instrument: Piano')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByTestId('fingering')).toBeTruthy();
  for (const name of ['Passes: ∞', 'Back', 'Play', 'Next', 'Speed 1x']) expect(button(name)).toBeTruthy();
  for (const caption of ['∞', 'Back', 'Play', 'Next', 'Speed']) expect(screen.getByText(caption)).toBeTruthy();
  // The transport keeps the loop count, Back, Play, Next and Speed, and no Click button.
  expect(screen.queryByRole('button', { name: /^Click/ })).toBeNull();
  expect(screen.queryByText('Click')).toBeNull();
});

test('the Metronome sits beside the instrument in the strip, light grey and struck through, off by default', async () => {
  await renderPractice();
  const metronome = button('Metronome off');
  expect(metronome.props.accessibilityState).toMatchObject({ selected: false });
  // The button straight after the instrument's.
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
  expect(names.indexOf('Metronome off')).toBe(names.indexOf('Instrument: Piano') + 1);
  const { xml } = drawnSvg('metronome')!;
  expect(xml).toContain(`fill="${METRONOME_OFF}"`);
  expect(xml).toContain('class="slash"');
  await press('Metronome off');
  const on = drawnSvg('metronome')!.xml;
  expect(on).toContain(`fill="${METRONOME_ON}"`);
  expect(on).not.toContain('class="slash"');
});

test('the screen, drawn with no native header, keeps clear of the status bar, a notch and the home indicator', async () => {
  await renderPractice();
  const root = screen.toJSON() as unknown as { type: string; props: { edges: Record<string, string> } };
  expect(root.type).toBe('RNCSafeAreaView');
  for (const edge of ['top', 'left', 'right', 'bottom']) expect(root.props.edges[edge]).toBe('additive');
});

test('the measure draws no clef: the first bar is four Oval-4-369 heads, none lit before play', async () => {
  await renderPractice();
  const first = measure();
  expect(first.heads).toHaveLength(4);
  expect(first.highlighted).toEqual([]);
});

test("the banner names the series and its bars in words, following Next from one series' bars into the next's", async () => {
  await renderPractice();
  await pressNext(HALF - 1);
  expect(screen.getByText('Series 1 · bar 8 of 8')).toBeTruthy();
  await press('Next');
  // No scale card between two series in one scale.
  expect(screen.queryByRole('button', { name: /^Start series/ })).toBeNull();
  expect(screen.getByText('Series 2 · bar 1 of 8')).toBeTruthy();
  expect(screen.getByText('Series 2 · Two halves, one pitch')).toBeTruthy();
  expect(screen.getByText('C major scale · 2 half notes')).toBeTruthy();
  expect(screen.queryByText(/round/i)).toBeNull();
  await act(() => settings.update({ series: 5, group: 0 }));
  expect(screen.getByText('Series 5 · Quarter, quarter, half')).toBeTruthy();
  expect(screen.getByText('different pitches of the C major scale · quarter, quarter, half')).toBeTruthy();
  await act(() => settings.update({ series: 12, group: 0 }));
  expect(screen.getByText('different pitches of the chromatic scale · quarter, quarter, half')).toBeTruthy();
});

/** The units the pack's clef and key signature take before a phrase's first bar: Oval-4-369's unless named. */
const signatureRoom = (phrase: Phrase, notation = BUNDLED_PACKS[1].notation) =>
  phraseScene(notation, phrase, Infinity, 1, { signature: true }).lines[0].width -
  phraseScene(notation, phrase, Infinity).lines[0].width;

type Drawn = { xml: string; width: number; height: number; style: object };
/** The SVG drawn with a test ID, or none. */
const drawnSvg = (testID: string) => screen.queryByTestId(testID)?.props as Drawn | undefined;

/**
 * The rhythm graph under the measure: its box in pixels, its beat ticks' count, how many of its bars are lit,
 * whether its ball and a flash are drawn, and where its playhead is drawn in beats of its `beats` — the lit bars'
 * middle, or the ball — or none where neither is.
 */
function rhythmGraph(beats: number) {
  const { xml, width, height, style } = drawnSvg('rhythm-graph')!;
  const { left } = StyleSheet.flatten(style) as { left: number };
  const ticks = [...xml.matchAll(/class="tick"/g)].length;
  const lit = [...xml.matchAll(/<rect class="lit" x="([^"]+)" y="[^"]+" width="([^"]+)"/g)].map(
    (m) => Number(m[1]) + Number(m[2]) / 2,
  );
  const ball = xml.match(/<circle class="ball" cx="([^"]+)"/);
  const at = lit.length > 0 ? lit.reduce((a, b) => a + b) / lit.length : ball ? Number(ball[1]) : null;
  return {
    left,
    width,
    height,
    ticks,
    lit: lit.length,
    ball: ball !== null,
    flash: xml.includes('class="flash"'),
    playhead: at === null ? null : (at / width) * beats,
  };
}

/** The count-in before every pass of a 4/4 group at 1x, in seconds: a full bar, a beat a second. */
const IN = 4;
/** A whole-note group's pass at 1x, in seconds: its count-in, then its bar. */
const PASS = IN + 4;
/** Milliseconds from Play to when a beat of the bar is heard: the pass's lead, the count-in, then a second a beat at 1x. */
const heard = (beat: number) => LEAD * 1000 + (IN + beat) * 1000;

/** The count-in digit drawn over the rhythm graph, or none: its numeral, its opacity, and its box and alignment. */
function digit() {
  const drawn = screen.queryByTestId('count-in');
  if (!drawn) return null;
  const { opacity, left, width, fontSize, textAlign } = StyleSheet.flatten(drawn.props.style) as {
    opacity: number;
    left: number;
    width: number;
    fontSize: number;
    textAlign: string;
  };
  return { count: drawn.props.children as number, opacity, left, width, fontSize, textAlign };
}

/** The rhythm graph's dark beat number, from 1, or none. */
function darkNumber() {
  const { xml } = drawnSvg('rhythm-graph')!;
  const now = xml.match(/<text class="number-now"[^>]*>(\d+)<\/text>/);
  return now ? Number(now[1]) : null;
}

test('a whole-note group is one bar, its rhythm graph under it across the bar with a tick on each of its four beats and its end', async () => {
  await renderPractice();
  const drawn = measure();
  expect(drawn.heads).toHaveLength(4);
  // No beat markers above the staff or below it: the measure's drawing is the staff's alone.
  expect(drawn.xml).not.toMatch(/<circle/);
  const { width, height } = drawnSvg('measure')!;
  const [, , boxWidth, boxHeight] = drawn.xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  const graph = rhythmGraph(4);
  // Stopped: the grid and the waveform, nothing lit, no ball and no flash.
  expect(graph).toMatchObject({ ticks: 5, lit: 0, ball: false, flash: false, playhead: null });
  expect(drawnSvg('rhythm-graph')!.xml).toMatch(/class="bar"/);
  // The graph's box: GRAPH_SPACES staff spaces of waveform at the measure's scale over the beat numbers' row, the
  // numbers BEAT_NUMBER_PIXELS high whatever the scale; lower than the measure.
  const space = BUNDLED_PACKS[1].notation.staff.semitonesPerStaffSpace * drawn.scale;
  expect(graph.height).toBeCloseTo(GRAPH_SPACES * space + NUMBERS_ROW_PIXELS);
  expect(graph.height).toBeLessThan(height / 2);
  const sizes = [...drawnSvg('rhythm-graph')!.xml.matchAll(/<text [^>]*font-size="([^"]+)"/g)].map((m) => Number(m[1]));
  expect(sizes).toEqual([1, 2, 3, 4].map(() => BEAT_NUMBER_PIXELS));
  // The waveform's baseline at the middle of the height above the numbers' row.
  const baseline = Number(drawnSvg('rhythm-graph')!.xml.match(/<line class="baseline" [^>]*y1="([^"]+)"/)![1]);
  expect(2 * baseline).toBeCloseTo(graph.height - NUMBERS_ROW_PIXELS, 2);
  // Across the bar: every head over it, the graph within the measure's width.
  for (const x of drawn.heads) {
    const px = (x - drawn.left) * drawn.scale;
    expect(px).toBeGreaterThan(graph.left);
    expect(px).toBeLessThan(graph.left + graph.width);
  }
  expect(graph.left + graph.width).toBeLessThanOrEqual(width + 1e-6);
});

test("the whole scale's group is two bars of quarters side by side, its eight beats ticked; a tap reaches the second bar's notes", async () => {
  await renderQuarters();
  const drawn = measure();
  expect(drawn.heads).toHaveLength(8);
  expect(rhythmGraph(8).ticks).toBe(9);
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads.at(-1)! - drawn.left) * drawn.scale));
  expect(measure().highlighted).toEqual([drawn.heads.at(-1)]);
  expect(pressedKeys()).toEqual([midiNumber(fixedExercise(7).bars[1][3].pitch!)]);
  expect(pressedKeys()).toEqual([72]);
});

test('a group of four quarters of one pitch is one bar', async () => {
  await act(() => settings.update({ series: 3, group: 2 }));
  await renderPractice();
  expect(screen.getByText('Series 3 · bar 3 of 8')).toBeTruthy();
  expect(measure().heads).toHaveLength(4);
  expect(pressedKeys()).toEqual([64]);
});

test('with a fake audio clock, nothing is lit before the pass is heard, and the lit bars reach each beat on time', async () => {
  await renderPractice();
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: false, playhead: null });
  await press('Play');
  expect(rhythmGraph(4).playhead).toBeNull();
  // Within the pass's lead nothing is heard yet, so nothing is lit.
  await advance(LEAD * 1000 - 20);
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: false, flash: false, playhead: null });
  // Through the count-in the ball waits at the graph's start, nothing lit.
  await advance(heard(-1) - (LEAD * 1000 - 20));
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: true, flash: false, playhead: 0 });
  // A whole-note group at 1x: a beat a second, the lit bars at each beat within a frame and a bar of its time.
  let elapsed = heard(-1);
  for (const beat of [0, 1, 2, 3]) {
    await advance(heard(beat) + 20 - elapsed);
    elapsed = heard(beat) + 20;
    const graph = rhythmGraph(4);
    // The whole note sounds throughout: three bars lit, from its very start, and no ball.
    expect(graph.lit).toBe(3);
    expect(graph.ball).toBe(false);
    expect(graph.playhead).toBeGreaterThanOrEqual(beat - 0.03);
    expect(graph.playhead).toBeLessThan(beat + 0.07);
    // The flash at the note's start, faded a beat later.
    expect(graph.flash).toBe(beat === 0);
  }
});

test('the lit bars start again from the left at each pass, in Listen and in Your turn, and nothing is lit when paused', async () => {
  await renderPractice();
  await press('Play');
  await advance(heard(3.5));
  expect(rhythmGraph(4).playhead).toBeGreaterThan(3);
  expect(instruction().props.children).toBe('Listen');
  // Into Your turn: once the screen has rendered the pass, the ball waits at the start through its count-in.
  await advance(500);
  await advance(LATE);
  expect(instruction().props.children).toBe('Your turn');
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: true, playhead: 0 });
  // Then the lit bars from the bar's start, the note's start flashing.
  await advance(IN * 1000);
  expect(rhythmGraph(4).playhead).toBeLessThan(0.1);
  expect(rhythmGraph(4).flash).toBe(true);
  await advance(2000);
  expect(rhythmGraph(4).playhead).toBeGreaterThan(1.9);
  expect(rhythmGraph(4).playhead).toBeLessThan(2.2);
  expect(rhythmGraph(4).lit).toBe(3);
  // And again into the next Listen, a pass after Your turn began.
  await advance(2000 - LATE);
  await advance(LATE);
  expect(instruction().props.children).toBe('Listen');
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: true, playhead: 0 });
  await press('Pause');
  expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: false, flash: false, playhead: null });
});

test('the count-in digit counts 1 to 4 before each pass, silent with the Metronome off, the ball waiting, then the beat numbers count on', async () => {
  await renderPractice();
  const { heads } = measure();
  expect(digit()).toBeNull();
  await press('Play');
  // With the Metronome off no click is played in either pass: only Listen's note, after its count-in.
  const listen = reduce(initialState(SEED), { type: 'play' });
  expect(practice(listen).phase).toBe('listen');
  expect(rounded(play.mock.calls)).toEqual([...passCalls(listen), ...passCalls(after(listen), PASS)]);
  expect([listen, after(listen)].flatMap((state) => timeline(state, piano, RANGE).filter((e) => e.sound?.kind === 'click'))).toEqual([]);
  expect(rounded(play.mock.calls).map(([, , at]) => at)).toEqual([IN]);
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  for (const [pass, phase] of ['Listen', 'Your turn'].entries()) {
    const shift = pass * PASS * 1000;
    // Each count on its beat, popping, the ball at the graph's start, no head lit and no beat number dark.
    for (const count of [1, 2, 3, 4]) {
      // A pass begins in the frame after the one that ends the pass before, once the screen has rendered it.
      await to(shift + heard(count - 1 - IN) + 20);
      await to(shift + heard(count - 1 - IN) + 40);
      expect(instruction().props.children).toBe(phase);
      expect(digit()).toMatchObject({ count, opacity: 1 });
      // Centred over the rhythm graph, as high as it is.
      const graph = rhythmGraph(4);
      expect(digit()).toMatchObject({ left: graph.left, width: graph.width, fontSize: graph.height, textAlign: 'center' });
      expect(rhythmGraph(4)).toMatchObject({ lit: 0, ball: true, playhead: 0 });
      expect(darkNumber()).toBeNull();
      expect(measure().highlighted).toEqual([]);
    }
    // As the bar begins the digit fades, and the beat numbers take up the count from the bar's first beat.
    await to(shift + heard(0) + 100);
    expect(digit()!.count).toBe(4);
    expect(digit()!.opacity).toBeLessThan(1);
    expect(darkNumber()).toBe(1);
    expect(measure().highlighted).toEqual(heads);
    await to(shift + heard(1) + 40);
    expect(digit()).toBeNull();
    expect(darkNumber()).toBe(2);
    await to(shift + heard(3) + 20);
    expect(darkNumber()).toBe(4);
  }
});

test('Next mid-count-in moves to the next group, silencing the count-in, and counts in again', async () => {
  await renderPractice();
  await press('Play');
  await advance(heard(-2) + 20);
  expect(digit()!.count).toBe(3);
  const set = [...cancels];
  play.mockClear();
  await press('Next');
  expect(screen.getByText('Series 1 · bar 2 of 8')).toBeTruthy();
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  // The next group's pass starts from its own count-in.
  expect(digit()).toBeNull();
  const first = reduce({ ...initialState(SEED), group: 1 }, { type: 'play' });
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), PASS)]);
  await advance(heard(-IN) + 20);
  expect(digit()).toMatchObject({ count: 1 });
  expect(rhythmGraph(4)).toMatchObject({ ball: true, playhead: 0 });
});

/** The instruction shown under the measure. */
const instruction = () => screen.getByText(/^(Listen|Your turn)$/);

/** The instruction shown in each of the first `count` passes of a whole-note group at 1x, its count-in and its bar each. */
async function instructions(count: number) {
  const shown: string[] = [];
  await press('Play');
  for (let i = 0; i < count; i++) {
    shown.push(instruction().props.children);
    await advance(i === 0 ? PASS * 1000 + LATE : PASS * 1000);
  }
  return shown;
}

test('the instruction is in italics under the measure: Listen, then Your turn, in turn, on the piano', async () => {
  await renderPractice();
  expect(StyleSheet.flatten(instruction().props.style)).toMatchObject({ fontStyle: 'italic' });
  expect(await instructions(4)).toEqual(['Listen', 'Your turn', 'Listen', 'Your turn']);
});

test('on the mandolin too the passes are Listen, then Your turn, with no fingering-only pass', async () => {
  await act(() => settings.update({ instrument: 'mandolin' }));
  await renderPractice();
  expect(await instructions(4)).toEqual(['Listen', 'Your turn', 'Listen', 'Your turn']);
  expect(screen.queryByText(/fingering only/)).toBeNull();
});

test('Your turn sounds nothing for the same time as Listen and lights its heads in time', async () => {
  await renderPractice();
  const { heads } = measure();
  await press('Play');
  // With the Metronome off, Listen sounds the whole note after its silent count-in; Your turn, started ahead, nothing.
  expect(play).toHaveBeenCalledTimes(1);
  play.mockClear();
  // Your turn begins after Listen's pass and sets the next Listen ahead: its note.
  await advance(PASS * 1000 + LATE);
  expect(instruction().props.children).toBe('Your turn');
  expect(play).toHaveBeenCalledTimes(1);
  // No head lit through its count-in; its head lit in time, once the screen has rendered the pass.
  expect(measure().highlighted).toEqual([]);
  await advance(IN * 1000);
  expect(measure().highlighted).toEqual(heads);
  await advance(4000);
  expect(instruction().props.children).toBe('Listen');
});

test('no pass is marked "½ speed": every pass plays at full speed', async () => {
  await renderPractice();
  await pressNext(HALF);
  expect(instruction().props.children).toBe('Listen');
  expect(screen.queryByText('½ speed')).toBeNull();
  await press('Play');
  // A bar of half notes at 1x: its count-in and its bar, eight seconds a pass.
  await advance(PASS * 1000 + LATE);
  expect(instruction().props.children).toBe('Your turn');
  expect(screen.queryByText('½ speed')).toBeNull();
});

test('the Metronome is off by default, and turning it on keeps it and clicks every beat of both passes', async () => {
  await renderPractice();
  expect(button('Metronome off').props.accessibilityState).toMatchObject({ selected: false });
  await press('Play');
  // With the Metronome off nothing clicks: Listen sounds only its note, after the count-in, and Your turn nothing.
  const silent = reduce(initialState(SEED), { type: 'play' });
  expect(rounded(play.mock.calls)).toEqual([...passCalls(silent), ...passCalls(after(silent), PASS)]);
  expect([silent, after(silent)].flatMap((state) => timeline(state, piano, RANGE).filter((e) => e.sound?.kind === 'click'))).toEqual([]);
  expect(rounded(play.mock.calls).map(([, , at]) => at)).toEqual([IN]);
  play.mockClear();
  await press('Metronome off');
  expect(button('Metronome on').props.accessibilityState).toMatchObject({ selected: true });
  expect(settings.get().click).toBe(true);
  // The pass starts again with the click: Listen's count-in, four beats and its note, then Your turn's, ahead.
  const clicked = reduce(initialState(SEED, { click: true }), { type: 'play' });
  const calls = [...passCalls(clicked), ...passCalls(after(clicked), PASS)];
  expect(rounded(play.mock.calls)).toEqual(calls);
  // A click on every beat of both passes, their count-ins and bars, each downbeat accented.
  const clicks = [clicked, after(clicked)].flatMap((state, p) =>
    timeline(state, piano, RANGE).flatMap(({ sound, at }) => (sound?.kind === 'click' ? [[sound.accent, at + PASS * p]] : [])),
  );
  expect(clicks).toEqual(Array.from({ length: 2 * PASS }, (_, beat) => [beat % 4 === 0, beat]));
  expect(calls).toContainEqual([CLICK_SAMPLE, ACCENT_RATE, IN]);
  play.mockClear();
  await press('Metronome on');
  expect(button('Metronome off')).toBeTruthy();
  expect(settings.get().click).toBe(false);
  expect(rounded(play.mock.calls)).toEqual([...passCalls(silent), ...passCalls(after(silent), PASS)]);
});

test('a lead-in of two beats kept is where the screen starts: each pass counts in 3 and 4, silent with the Metronome off, then its bar', async () => {
  await act(() => settings.update({ leadIn: 'two' }));
  await renderPractice();
  await press('Play');
  const two = reduce(initialState(SEED, { leadIn: 'two' }), { type: 'play' });
  // A whole-note group at 1x: two beats of count-in and four of bar a pass.
  const pass = 2 + 4;
  expect(rounded(play.mock.calls)).toEqual([...passCalls(two), ...passCalls(after(two), pass)]);
  // No click in either pass: only Listen's note, two beats in.
  expect([two, after(two)].flatMap((state) => timeline(state, piano, RANGE).filter((e) => e.sound?.kind === 'click'))).toEqual([]);
  expect(rounded(play.mock.calls).map(([, , at]) => at)).toEqual([2]);
  // The digit counts 3, then 4, the ball waiting, and is gone once the bar is under way.
  await advance(LEAD * 1000 + 40);
  expect(digit()!.count).toBe(3);
  expect(rhythmGraph(4)).toMatchObject({ ball: true, playhead: 0 });
  await advance(1000);
  expect(digit()!.count).toBe(4);
  await advance(2000);
  expect(digit()).toBeNull();
});

test('turning the Metronome on with two beats kept clicks the count-in, 3 and 4, and every beat of both passes', async () => {
  await act(() => settings.update({ leadIn: 'two' }));
  await renderPractice();
  await press('Play');
  play.mockClear();
  await press('Metronome off');
  const two = reduce(initialState(SEED, { leadIn: 'two', click: true }), { type: 'play' });
  const pass = 2 + 4;
  expect(rounded(play.mock.calls)).toEqual([...passCalls(two), ...passCalls(after(two), pass)]);
  // The count-in's two clicks, neither a downbeat, then the bar's four, its first accented, in both passes.
  const clicks = [two, after(two)].flatMap((state, p) =>
    timeline(state, piano, RANGE).flatMap(({ sound, at }) => (sound?.kind === 'click' ? [[sound.accent, at + pass * p]] : [])),
  );
  expect(clicks).toEqual(Array.from({ length: 2 * pass }, (_, beat) => [beat % pass === 2, beat]));
  expect(play).toHaveBeenCalledTimes(2 * pass + 1);
});

test('a click kept on is where the screen starts', async () => {
  await act(() => settings.update({ click: true }));
  await renderPractice();
  expect(button('Metronome on').props.accessibilityState).toMatchObject({ selected: true });
  await press('Play');
  // Listen's count-in, its four clicks and its note, and Your turn's count-in and four clicks.
  expect(play).toHaveBeenCalledTimes(IN + 4 + 1 + IN + 4);
});

test('the screen starts on the kept series and bars, and keeps each move by Next and back', async () => {
  await act(() => settings.update({ series: 2, group: 4 }));
  await renderPractice();
  expect(screen.getByText('Series 2 · bar 5 of 8')).toBeTruthy();
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 2, group: 5 });
  expect(screen.getByText('Series 2 · bar 6 of 8')).toBeTruthy();
  await press('Back');
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 2, group: 3 });
  await fireEvent(button('Back'), 'longPress');
  expect(settings.get()).toMatchObject({ series: 2, group: 0 });
});

test('a la carte keeps the program\'s place, and the program comes back to it', async () => {
  await act(() => settings.update({ group: 5 }));
  await renderPractice();
  await act(() => settings.update({ mode: 'a-la-carte' }));
  await press('Next');
  expect(screen.getByText('Bar 2 of 12')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 1, group: 5 });
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByText('Series 1 · bar 6 of 8')).toBeTruthy();
});

test("the screen primes the audio and preloads the instrument's bank when it opens, before the first tap", async () => {
  await renderPractice();
  expect(prime).toHaveBeenCalledTimes(1);
  expect(preload).toHaveBeenCalledWith(bankSamples('piano'));
});

test('with a fake audio clock and an output latency, no head is lit before its note is heard and each is lit from then', async () => {
  latency.mockReturnValue(0.1);
  await renderQuarters();
  const { heads, highlighted } = measure();
  expect(heads).toHaveLength(8);
  expect(highlighted).toEqual([]);
  await press('Play');
  // Two bars of quarters at 1x: after its count-in Listen sounds a note a second for eight seconds, then Your turn,
  // after its own, lights each head in the same time; a note is heard the lead and the latency after its time.
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  /** The time in seconds of the note `beat` of the two passes: each pass its count-in, then its eight beats. */
  const time = (beat: number) => Math.floor(beat / 8) * (IN + 8) + IN + (beat % 8);
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  for (let beat = 0; beat < 16; beat++) {
    const note = beat % 8;
    await to(heard(time(beat)) - 10);
    // No head lit through a pass's count-in.
    expect(measure().highlighted).toEqual(note === 0 ? [] : [heads[note - 1]]);
    await to(heard(time(beat)) + 20);
    await to(heard(time(beat)) + 40);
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
  await renderPractice();
  await press('Play');
  // A whole-note group at 1x: Listen's note after its count-in, then Your turn from where it ends, silent, with
  // the Metronome off.
  const first = reduce(initialState(SEED), { type: 'play' });
  const atOne = [...passCalls(first), ...passCalls(after(first), PASS)];
  expect(rounded(play.mock.calls)).toEqual(atOne);
  expect(timeline(first, piano, RANGE).filter((e) => e.sound?.kind === 'note')).toHaveLength(1);
  expect(timeline(after(first), piano, RANGE).filter((e) => e.sound?.kind === 'note')).toHaveLength(0);
  expect(timeline(after(first), piano, RANGE).filter((e) => e.sound?.kind === 'click')).toHaveLength(0);
  // The heads follow the audio clock, and following them within a pass starts no sound.
  play.mockClear();
  await advance(3000);
  expect(play).not.toHaveBeenCalled();

  await press('Pause');
  await act(() => settings.update({ speed: 0.5 }));
  play.mockClear();
  await press('Play');
  const slow = reduce(initialState(SEED, { speed: 0.5 }), { type: 'play' });
  const atHalf = [...passCalls(slow), ...passCalls(after(slow), 2 * PASS)];
  expect(rounded(play.mock.calls)).toEqual(atHalf);
  // Twice as long at half the speed, each sound at the same rate.
  expect(atHalf.map(([sample, rate, at]) => [sample, rate, (at as number) / 2])).toEqual(atOne);
});

test("each pass's next sounds from where it ends, and the next pass's head is lit when its note is heard", async () => {
  latency.mockReturnValue(0.1);
  /** The time on the fake audio clock each sound is set to sound at: the port's now, the lead and the delay. */
  const times: number[] = [];
  // With the click on, every beat of both passes sounds.
  await act(() => settings.update({ click: true }));
  await renderPractice();
  play.mockImplementation((_sample: number, _rate: number, delay: number) => {
    times.push(Date.now() / 1000 + LEAD + delay);
    return jest.fn();
  });
  const { heads } = measure();
  const opened = Date.now() / 1000;
  // Rounded to the microsecond; adding 0 makes a rounded -0 a 0.
  const beats = () => [...new Set(times.map((t) => Math.round((t - opened - LEAD) * 1e6) / 1e6 + 0))];
  await press('Play');
  // Listen's count-in from 0 to 3 and its beats from 4 to 7 with its note, then Your turn's from 8 to 15: set to
  // sound as Play is pressed.
  expect(beats()).toEqual(Array.from({ length: 2 * PASS }, (_, beat) => beat));
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  // Listen's head is lit when its note is heard, after the count-in, and stays lit to the pass's end.
  await advance(heard(IN) - 10);
  expect(measure().highlighted).toEqual([]);
  await advance(20);
  expect(measure().highlighted).toEqual(heads);
  await advance(heard(PASS) - 10 - heard(IN) - 10);
  expect(measure().highlighted).toEqual(heads);
  // The frame that ends Listen lights nothing, nor does Your turn's count-in; its head is lit when its bar begins.
  await advance(30);
  expect(measure().highlighted).toEqual([]);
  await advance(IN * 1000 - 30);
  expect(measure().highlighted).toEqual([]);
  await advance(40);
  expect(measure().highlighted).toEqual(heads);
  // Your turn, now playing, sets the next Listen to sound from 16, where it ends.
  expect(beats()).toEqual(Array.from({ length: 3 * PASS }, (_, beat) => beat));
});

test('pausing cancels every sound set for the pass and for the next one started ahead', async () => {
  await act(() => settings.update({ click: true }));
  await renderPractice();
  await press('Play');
  // With the click on, Listen's count-in, four clicks and note, and Your turn's count-in and four clicks.
  const set = [...cancels];
  expect(set).toHaveLength(IN + 4 + 1 + IN + 4);
  await advance(2000);
  await press('Pause');
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('play loops the group pass after pass until Next; pause stops it', async () => {
  await renderPractice();
  await press('Play');
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByText('Pause')).toBeTruthy();
  await advance(30_000);
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  await press('Pause');
  expect(button('Play')).toBeTruthy();
  play.mockClear();
  await advance(60_000);
  expect(play).not.toHaveBeenCalled();
});

test('leaving the screen for another pauses and cancels every sound of the pass', async () => {
  await renderPractice();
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
  await renderPractice();
  await press('Play');
  const pass = [...cancels];
  expect(pass.length).toBeGreaterThan(0);
  expect(pass.some((cancel) => cancel.mock.calls.length > 0)).toBe(false);
  await press('Pause');
  for (const cancel of pass) expect(cancel).toHaveBeenCalledTimes(1);
});

test('next moves to the next group; back to the group before, and stays on the first', async () => {
  await renderPractice();
  const first = measure().xml;
  await press('Next');
  expect(screen.getByText('Series 1 · bar 2 of 8')).toBeTruthy();
  expect(measure().xml).not.toEqual(first);
  await press('Back');
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(measure().xml).toEqual(first);
  await press('Back');
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

test("the strip counts the whole scale's groups of two bars, the chromatic one's second ending on the upper C", async () => {
  await act(() => settings.update({ series: 14, group: 0 }));
  await renderPractice();
  expect(screen.getByText('Series 14 · bars 1–2 of 4')).toBeTruthy();
  await press('Next');
  expect(screen.getByText('Series 14 · bars 3–4 of 4')).toBeTruthy();
  expect(measure().heads.length).toBeGreaterThan(4);
});

/** Whether Next is shown disabled. */
const nextDisabled = () => Boolean(button('Next').props.accessibilityState?.disabled);

test("Next is disabled on series 19's last group, the program's last, and a press leaves the place as it was; Back works", async () => {
  await act(() => settings.update({ series: 19, group: 2 }));
  await renderPractice();
  expect(nextDisabled()).toBe(false);
  await press('Next');
  expect(screen.getByText('Series 19 · bar 4 of 4')).toBeTruthy();
  expect(nextDisabled()).toBe(true);
  await press('Next');
  expect(screen.getByText('Series 19 · bar 4 of 4')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 19, group: 3 });
  await press('Back');
  expect(screen.getByText('Series 19 · bar 3 of 4')).toBeTruthy();
  expect(nextDisabled()).toBe(false);
});

test("Next is enabled on series 3's last group, on the song's last group and in à la carte", async () => {
  await act(() => settings.update({ series: 3, group: 7 }));
  await renderPractice();
  expect(nextDisabled()).toBe(false);
  await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 0 }));
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(nextDisabled()).toBe(false);
  await act(() => settings.update({ series: 19, song: null, group: 3 }));
  expect(nextDisabled()).toBe(true);
  await act(() => settings.update({ mode: 'a-la-carte' }));
  expect(nextDisabled()).toBe(false);
});

test('holding back goes to the first group', async () => {
  await renderPractice();
  await pressNext(3);
  expect(screen.getByText('Series 1 · bar 4 of 8')).toBeTruthy();
  await fireEvent(button('Back'), 'longPress');
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

test("next mid-pass plays the next group from its first pass, silencing the group before", async () => {
  await renderPractice();
  await press('Play');
  await advance(PASS * 1000 + 1500); // into Your turn
  const set = [...cancels];
  play.mockClear();
  await press('Next');
  expect(screen.getByText('Series 1 · bar 2 of 8')).toBeTruthy();
  expect(button('Pause')).toBeTruthy();
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  // Its Listen sounds its note, and its Your turn, started ahead, nothing.
  const first = reduce({ ...initialState(SEED), group: 1 }, { type: 'play' });
  expect(practice(first).phase).toBe('listen');
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), PASS)]);
});

test('the loop button steps through ∞ and the counts of pairs, its caption and name following', async () => {
  await renderPractice();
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

test('a count set in Your turn that makes it the last silences the next Listen, started ahead, before it sounds', async () => {
  await act(() => settings.update({ click: true }));
  await renderPractice();
  await press('Play');
  // Into Your turn, which sets the next Listen ahead: its count-in, its four clicks and its note.
  await advance(PASS * 1000 + LATE);
  expect(instruction().props.children).toBe('Your turn');
  const next = cancels.slice(-(IN + 4 + 1));
  expect(cancels).toHaveLength(3 * (IN + 4) + 2);
  await press('Passes: ∞');
  expect(button('Passes: 1')).toBeTruthy();
  for (const cancel of next) expect(cancel).toHaveBeenCalledTimes(1);
  // Your turn plays on to its end, and the pair stops there.
  await advance(1000);
  expect(button('Pause')).toBeTruthy();
  await advance(PASS * 1000 - 1000);
  expect(button('Play')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

test('a count set in Listen lets Your turn play, then stops', async () => {
  await renderPractice();
  await press('Play');
  await press('Passes: ∞');
  expect(button('Passes: 1')).toBeTruthy();
  await advance(PASS * 1000 + LATE);
  expect(instruction().props.children).toBe('Your turn');
  expect(button('Pause')).toBeTruthy();
  await advance(PASS * 1000);
  expect(button('Play')).toBeTruthy();
});

test('with a count of pairs set, play stops on the same group when the pairs are done', async () => {
  await renderPractice();
  await pressNext(2);
  await press('Passes: ∞');
  await press('Passes: 1');
  expect(button('Passes: 2')).toBeTruthy();
  await press('Play');
  // Two pairs of a whole note at 1x: four passes, each its count-in and its bar.
  await advance(PASS * 1000 + LATE);
  expect(button('Pause')).toBeTruthy();
  // The screen renders each pass before the next.
  for (const phase of ['Your turn', 'Listen', 'Your turn']) {
    expect(instruction().props.children).toBe(phase);
    expect(button('Pause')).toBeTruthy();
    await advance(PASS * 1000);
  }
  expect(button('Play')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 3 of 8')).toBeTruthy();
  play.mockClear();
  await advance(20_000);
  expect(play).not.toHaveBeenCalled();
});

test("a tap on a head lights it and plays its note once", async () => {
  await renderPractice();
  await pressNext(HALF);
  const pitch = midiNumber(fixedExercise(2).bars[0][1].pitch!);
  const before = measure();
  play.mockClear();
  await fireEvent(button(/^Series 2 · bar 1 of 8:/), 'pressIn', tapAt((before.heads.at(-1)! - before.left) * before.scale));
  expect(measure().highlighted).toEqual(before.heads.slice(before.heads.length / 2));
  const { sample, rate } = bankSample('piano', pitch);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test("a touch's down on a head plays its note at once, with no delay, before any release; the release plays nothing more", async () => {
  await renderPractice();
  await pressNext(HALF);
  const pitch = midiNumber(fixedExercise(2).bars[0][1].pitch!);
  const before = measure();
  const target = button(/^Series 2 · bar 1 of 8:/);
  const at = tapAt((before.heads.at(-1)! - before.left) * before.scale);
  play.mockClear();
  await fireEvent(target, 'pressIn', at);
  const { sample, rate } = bankSample('piano', pitch);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
  await fireEvent(target, 'pressOut', at);
  await fireEvent.press(target, at);
  expect(play).toHaveBeenCalledTimes(1);
});

test('a tap on a note mid-pass goes into Manual Touch: the pass stops, the note sounds and is lit, and Play goes back', async () => {
  await renderQuarters();
  const drawn = measure();
  const tap = (head: number) =>
    fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads[head] - drawn.left) * drawn.scale));
  const scale = fixedExercise(7).bars.flat().map((n) => midiNumber(n.pitch!));
  await press('Play');
  const set = [...cancels];
  await advance(heard(2) + 20);
  expect(instruction().props.children).toBe('Listen');
  play.mockClear();
  await tap(5);
  // Every sound set for the pass is cancelled; only the tapped note is heard.
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', scale[5])), undefined]]);
  expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
  expect(screen.queryByText(/^(Listen|Your turn)$/)).toBeNull();
  expect(measure().highlighted).toEqual([drawn.heads[5]]);
  expect(digit()).toBeNull();
  expect(rhythmGraph(8)).toMatchObject({ lit: 0, ball: false, playhead: null });
  expect(button('Play')).toBeTruthy();
  // Another note, before it in the bars: it sounds and is lit, and nothing else plays.
  play.mockClear();
  await tap(1);
  await advance(20_000);
  expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', scale[1])), undefined]]);
  expect(measure().highlighted).toEqual([drawn.heads[1]]);
  expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
  // Play goes back: the pass's words again, its count-in counted, nothing lit until its bars.
  await press('Play');
  expect(screen.queryByText(MANUAL_TOUCH)).toBeNull();
  expect(instruction().props.children).toBe('Listen');
  expect(measure().highlighted).toEqual([]);
  await advance(LATE + 500);
  expect(digit()).toMatchObject({ count: 1 });
  expect(button('Pause')).toBeTruthy();
});

test('a tap on the second, the third and the last note each goes into Manual Touch on that note, sounding it and lighting it', async () => {
  await renderQuarters();
  const drawn = measure();
  const scale = fixedExercise(7).bars.flat().map((n) => midiNumber(n.pitch!));
  expect(screen.queryByText(MANUAL_TOUCH)).toBeNull();
  for (const head of [1, 2, 7]) {
    play.mockClear();
    await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads[head] - drawn.left) * drawn.scale));
    expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
    expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', scale[head])), undefined]]);
    expect(measure().highlighted).toEqual([drawn.heads[head]]);
  }
});

test('a tap on the speed steps it to the next speed and keeps it, wrapping at the fastest', async () => {
  await renderPractice();
  await press('Speed 1x');
  expect(button('Speed 1.25x')).toBeTruthy();
  expect(screen.getByText('1.25x')).toBeTruthy();
  expect(settings.get().speed).toBe(1.25);
  await act(() => settings.update({ speed: 2 }));
  await press('Speed 2x');
  expect(settings.get().speed).toBe(0.25);
});

test("the keyboard draws C4 to C6 and presses the cursor's note, following it to the next bar", async () => {
  await renderPractice();
  const { xml } = screen.getByTestId('fingering').props as { xml: string };
  expect([...xml.matchAll(/>(C\d)</g)].map((m) => m[1])).toEqual(['C4', 'C5', 'C6']);
  const phrase = fixedExercise();
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[0][0].pitch!)]);
  await press('Next');
  expect(pressedKeys()).toEqual([midiNumber(phrase.bars[1][0].pitch!)]);
});

test('the instrument button opens the instrument choice', async () => {
  await renderPractice();
  expect(screen.queryByRole('button', { name: 'Piano' })).toBeNull();
  await press('Instrument: Piano');
  await press('Piano');
  expect(settings.get().instrument).toBe('piano');
  expect(screen.queryByRole('button', { name: 'Piano' })).toBeNull();
});

test('choosing the mandolin draws the fretboard at the cursor\'s note and plays and preloads from the mandolin bank', async () => {
  await renderPractice();
  await press('Instrument: Piano');
  await press('Mandolin');
  expect(settings.get().instrument).toBe('mandolin');
  expect(button('Instrument: Mandolin')).toBeTruthy();

  // The mandolin's range ends at B5, so its exercises are drawn from C4 to B5.
  const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 83 });
  const written = midiNumber(phrase.bars[0][0].pitch!);
  const fingering = screen.getByTestId('fingering').props as { xml: string; accessibilityLabel: string };
  expect(fingering.accessibilityLabel).toMatch(/^Mandolin fretboard/);
  expect(fingering.xml).toBe(fingeringSvg(mandolin, written));
  expect(fingering.xml).toMatch(/<circle id="fret-\d-\d+"/);
  expect(fingering.xml).not.toMatch(/id="key-/);

  expect(preload.mock.calls.at(-1)![0]).toEqual(bankSamples('mandolin'));
  await press('Play');
  // The first note, at the start of Listen's bar, after its count-in.
  // The banks' samples fall between each other's, so the rate tells which bank sounded.
  const { sample, rate } = bankSample('mandolin', written);
  expect(rate).not.toBeCloseTo(bankSample('piano', written).rate, 10);
  expect(rounded(play.mock.calls)).toContainEqual([sample, rate, IN]);
});

test.each(['piano', 'mandolin'] as const)(
  "on the %s no picture the screen draws from the core carries a data- attribute, which React on the web would warn of",
  async (instrument) => {
    await act(() => settings.update({ instrument }));
    /** Every SVG drawn now, by its test ID. */
    const drawn = () =>
      screen
        .queryAllByTestId(/./)
        .filter((node) => typeof (node.props as Partial<Drawn>).xml === 'string')
        .map((node) => [(node.props as { testID: string }).testID, (node.props as Drawn).xml] as const);
    const seen = new Set<string>();
    const check = () =>
      drawn().forEach(([id, xml]) => {
        seen.add(id.replace(/-\d+$/, ''));
        expect({ id, data: /\sdata-/.test(xml) }).toEqual({ id, data: false });
      });
    // The key lesson before series 1: its scale and tunes, the metronome and the fingering.
    await render(<PracticeScreen />);
    check();
    // Series 1's staff and rhythm graph.
    await press('Start series 1');
    check();
    // A song's tape: its line and its graph.
    await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 0 }));
    check();
    expect([...seen].sort()).toEqual(
      [
        'fingering',
        'gear',
        'lesson-tune',
        'measure',
        'metronome',
        'rhythm-graph',
        'scale-card',
        'tape-graph',
        'tape-line',
        'transport-back',
        'transport-next',
        'transport-passes',
        'transport-play',
      ].sort(),
    );
  },
);

test('choosing another instrument while playing pauses, so nothing scheduled with the old one sounds', async () => {
  await renderPractice();
  await press('Play');
  await advance(PASS * 1000 + 500); // through Listen and into Your turn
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

test("the gear's popup links to Settings, Progress and About, closing as it goes", async () => {
  await renderPractice();
  expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  for (const [name, path] of [
    ['Settings', '/settings'],
    ['Progress', '/progress'],
    ['About', '/about'],
  ]) {
    await press('Series settings');
    expect(button('Series settings').props.accessibilityState).toMatchObject({ expanded: true });
    await press(name);
    expect(router.push).toHaveBeenLastCalledWith(path);
    expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByTestId('popup')).toBeNull();
  }
});

test("in portrait the gear opens the series' settings as a popup, the program's places in it; a press outside, its ✕ or a place closes it", async () => {
  await renderPractice();
  expect(screen.queryByTestId('popup')).toBeNull();
  await press('Series settings');
  expect(screen.getByTestId('popup-title').props.children).toBe('Series settings');
  for (const place of PLACES) expect(button(placeLabel(place))).toBeTruthy();
  // A press outside the popup closes it, and so does its ✕.
  await press('Close the series settings');
  expect(screen.queryByTestId('popup')).toBeNull();
  expect(button('Series settings').props.accessibilityState).toMatchObject({ expanded: false });
  await press('Series settings');
  await press('Close');
  expect(screen.queryByTestId('popup')).toBeNull();
  // A place chosen goes there and closes it; the gear again closes it too.
  await press('Series settings');
  await press(placeLabel(PLACES.find((p) => p.series === 2 && !p.song)!));
  expect(screen.queryByTestId('popup')).toBeNull();
  expect(screen.getByText('Series 2 · bar 1 of 8')).toBeTruthy();
  await press('Series settings');
  await press('Series settings');
  expect(screen.queryByTestId('popup')).toBeNull();
});

test('choosing a la carte in Settings shows the rows, folded, and New on the practice screen', async () => {
  await render(<SettingsScreen />);
  await press('À la carte');
  await renderPractice();
  expect(button(/^Exercise: Oval-4-369, /)).toBeTruthy();
  expect(button('New')).toBeTruthy();
  expect(screen.queryByText(/^Series 1/)).toBeNull();
});

test('opening the screen preloads every piano sample and the click', async () => {
  await renderPractice();
  expect(preload).toHaveBeenCalledTimes(1);
  expect(preload.mock.calls[0][0]).toEqual([...Object.values(BANKS.piano), CLICK_SAMPLE]);
});

test('on a portrait window wider than the column the measure is no wider than the column, its aspect kept', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  // Portrait: a landscape window is laid out by its regions instead (session 75).
  const wide = { width: 1000, height: 1400, scale: 1, fontScale: 1 };
  Dimensions.set({ window: wide, screen: wide });
  await renderPractice();
  const { xml, width, height } = screen.getByTestId('measure').props as { xml: string; width: number; height: number };
  const [, , boxWidth, boxHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(width).toBeGreaterThan(0);
  // Held at 70% of the column's inner width (within a pixel: Oval-4-369's bar is BAR_SEMITONES to a hundredth), and
  // the key signature's room on top of it.
  const room = signatureRoom(fixedExercise()) * (width / boxWidth);
  expect(width - room).toBeCloseTo(STAFF_SHARE * (COLUMN_PIXELS - 2 * 16), 0);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  expect((screen.getByTestId('fingering').props as { width: number }).width).toBeLessThanOrEqual(COLUMN_PIXELS);
  await act(() => Dimensions.set(before));
});

test("on a 360 by 640 phone the measure spans 70% of the column's inner width, the key signature's room on top, its shapes true", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  await renderPractice();
  const { xml, width, height } = screen.getByTestId('measure').props as { xml: string; width: number; height: number };
  const [, , boxWidth, boxHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(width - signatureRoom(fixedExercise()) * (width / boxWidth)).toBeCloseTo(0.7 * (360 - 2 * 16), 0);
  expect(width).toBeLessThanOrEqual(360 - 2 * 16);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  await act(() => Dimensions.set(before));
});

test('the practice measure draws the key signature before its first bar in Oval-4-369, and nothing before it in Kite 4-369', async () => {
  await renderPractice();
  const oval = measure();
  const separator = Number(oval.xml.match(/<line class="separator" x1="([-\d.]+)"/)![1]);
  // The signature's eight heads, then the bar's four, each after the separator and the signature's room.
  const all = [...oval.xml.matchAll(/<path (?![^>]*fill="#ffffff")[^>]*transform="translate\(([-\d.]+) /g)];
  expect(all).toHaveLength(SIGNATURE_HEADS + 4);
  expect(Math.min(...oval.heads)).toBeGreaterThan(separator);
  expect(Math.min(...oval.heads)).toBeGreaterThan(signatureRoom(fixedExercise()));
  expect(oval.xml).not.toContain('class="clef"');
  await act(() => packs.choose(BUNDLED_PACKS[0]));
  const kite = measure();
  expect(kite.xml).not.toContain('class="separator"');
  expect(kite.xml).not.toContain('class="clef"');
  const firstBar = { ...fixedExercise(), bars: [fixedExercise().bars[0]] };
  expect(kite.heads).toHaveLength(phraseScene(BUNDLED_PACKS[0].notation, firstBar, Infinity).lines[0].heads.length);
  expect(signatureRoom(fixedExercise(), BUNDLED_PACKS[0].notation)).toBe(0);
  await act(() => packs.choose(BUNDLED_PACKS[1]));
});

test("on a 360 by 640 phone series 4's bar is drawn within a tenth of its size before the key signature came onto the staff", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const { notation } = BUNDLED_PACKS[1];
  const bar = { ...fixedExercise(4), bars: [fixedExercise(4).bars[0]] };
  // Before, the bar with no signature took 70% of the column's inner width.
  const plain = phraseSceneToSvg(phraseScene(notation, bar, Infinity), notation);
  const [, , plainWidth] = plain.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const ratio = measure().scale / ((STAFF_SHARE * (360 - 2 * 16)) / plainWidth);
  expect(ratio).toBeGreaterThan(0.9);
  expect(ratio).toBeLessThan(1.1);
  await act(() => Dimensions.set(before));
});

test("on a 360 by 640 phone series 18's sixteenths are drawn at series 4's scale, the graph's lit bars under each note's head", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  /** The lit bars' middle in the graph, at each note's onset as it is heard, against its first head there: both in the graph's pixels. */
  const litUnderHeads = async (phrase: Phrase) => {
    const drawn = measure();
    const graph = rhythmGraph(4);
    const headsOf = headsOfNote(drawn, phrase);
    const bar = phrase.bars[0];
    const at = onsets(bar);
    const rows: { lit: number; head: number; next: number }[] = [];
    await press('Play');
    let elapsed = 0;
    for (const [i, n] of bar.entries()) {
      await advance(heard(at[i]) + 20 - elapsed);
      elapsed = heard(at[i]) + 20;
      if (!n.pitch) continue;
      const lit = [...drawnSvg('rhythm-graph')!.xml.matchAll(/<rect class="lit" x="([^"]+)" y="[^"]+" width="([^"]+)"/g)].map(
        (m) => Number(m[1]) + Number(m[2]) / 2,
      );
      const px = (x: number) => (x - drawn.left) * drawn.scale - graph.left;
      const next = i + 1 < bar.length ? at[i + 1] : 4;
      rows.push({
        lit: lit.reduce((a, b) => a + b) / lit.length,
        head: px(headsOf(i)[0]),
        next: i + 1 < bar.length && bar[i + 1].pitch ? px(headsOf(i + 1)[0]) : graph.width * (next / 4),
      });
    }
    await press('Pause');
    return { scale: drawn.scale, drawn, graph, rows };
  };

  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const firstBar = { ...fixedExercise(4), bars: [fixedExercise(4).bars[0]] };
  // Series 4's graph as before: its beats even, as with no places given.
  const stopped = drawnSvg('rhythm-graph')!;
  expect(stopped.xml).toBe(rhythmGraphSvg(graphOfPhrase(firstBar), stopped.width, stopped.height, BEAT_NUMBER_PIXELS, null));
  const quarters = await litUnderHeads(firstBar);
  await screen.unmount();

  const { phrase } = await laterSeriesWhere(18, (bar) => bar.slice(0, 4).every((n) => n.base === 16));
  await renderPractice();
  const sixteenths = await litUnderHeads(phrase);

  // Drawn at series 4's scale: the staff is one height at every place.
  expect(sixteenths.scale).toBeCloseTo(quarters.scale, 6);
  // Every head within its bar: over the graph, which runs from the bar's start to its bar line.
  for (const x of sixteenths.drawn.heads) {
    const px = (x - sixteenths.drawn.left) * sixteenths.drawn.scale;
    expect(px).toBeGreaterThan(sixteenths.graph.left);
    expect(px).toBeLessThan(sixteenths.graph.left + sixteenths.graph.width);
  }
  // At each sixteenth's attack the lit bars are under it, within its own stretch: past halfway from the note before's
  // head, short of the next note's. Even beats would put the later sixteenths' lit bars a sixteenth or more early.
  expect(sixteenths.rows.length).toBeGreaterThanOrEqual(4);
  for (const { lit, head, next } of sixteenths.rows.slice(0, 4)) {
    expect(lit).toBeGreaterThan(head - (next - head) / 2);
    expect(lit).toBeLessThan(next);
  }
  // In the bar its sixteenths widen, the graph's beats are under the heads: beat 0's tick under the first sixteenth,
  // beat ½'s under the third, beat 1's under the first quarter.
  const { xml } = drawnSvg('rhythm-graph')!;
  const ticks = (kind: string) => [...xml.matchAll(new RegExp(`<line class="${kind}" x1="([^"]+)"`, 'g'))].map((m) => Number(m[1]));
  const [head0, head2, head4] = [0, 2, 4].map((i) => sixteenths.rows[i].head);
  expect(ticks('tick')[0]).toBeCloseTo(head0, 1);
  expect(ticks('half-tick')[0]).toBeCloseTo(head2, 1);
  expect(ticks('tick')[1]).toBeCloseTo(head4, 1);
  await act(() => Dimensions.set(before));
});

test("on a 360 by 640 phone a series' two-bar group is drawn at a bar's scale across more of the column than a bar, each head in its own bar", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  const { notation } = BUNDLED_PACKS[1];
  const inner = 360 - 2 * 16;
  const unit = semitonePixels(phone, 16);
  /** The group's first bar's heads, laid out on one line. */
  const laidAsABar = (phrase: Phrase) => ({
    firstBar: phraseScene(notation, phrase, Infinity).lines[0].heads.filter((head) => head.bar === 0).length,
  });
  // Series 7's group, the C major scale's two bars of quarters; series 14's second, four quarters then a whole note.
  for (const [series, group] of [
    [7, 0],
    [14, 1],
  ]) {
    await act(() => settings.update({ series, group }));
    await renderPractice();
    const bars = fixedExercise(series).bars.slice(2 * group, 2 * group + 2);
    const old = laidAsABar({ ...fixedExercise(series), bars });
    const drawn = measure();
    // At the window's scale, as a bar is, its bars across more of the column than a bar's share, within the column.
    expect(drawn.scale).toBeCloseTo(unit, 6);
    const across = drawnSvg('measure')!.width - signatureRoom({ ...fixedExercise(series), bars }) * drawn.scale;
    expect(across).toBeGreaterThan(STAFF_SHARE * inner);
    expect(drawnSvg('measure')!.width).toBeLessThanOrEqual(inner);
    const [line1, line2] = [...drawn.xml.matchAll(/<line x1="([-\d.]+)" y1="[^"]+" x2="\1"/g)].map((m) => Number(m[1]));
    expect(drawn.heads.filter((x) => x > 0 && x < line1)).toHaveLength(old.firstBar);
    expect(drawn.heads.filter((x) => x > line1 && x < line2)).toHaveLength(drawn.heads.length - old.firstBar);
  }
  // A one-bar group as before: series 3's four quarters of one pitch, at STAFF_SHARE and a bar's spacing.
  await act(() => settings.update({ series: 3, group: 2 }));
  await renderPractice();
  const one = measure();
  const room = signatureRoom(fixedExercise(3)) * one.scale;
  expect(drawnSvg('measure')!.width - room).toBeCloseTo(STAFF_SHARE * inner, 0);
  expect(one.scale).toBeCloseTo(unit, 6);
  await act(() => Dimensions.set(before));
});

test('the colourblind-safe setting redraws the measure in the safe colours', async () => {
  await act(() => settings.update({ series: 8, group: 1 }));
  await renderPractice();
  const colours = () => new Set([...measure().xml.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  // Series 8's bars climb through every pitch class: turn to one drawn in Oval-4-369's sky blue.
  for (let i = 0; i < 12 && !colours().has('#56b3e9'); i++) await press('Next');
  const before = [...colours()];
  expect(before).toContain('#56b3e9');
  await act(() => settings.update({ colourblindSafe: true }));
  // Oval-4-369's sky blue becomes Okabe-Ito's; its rose and black already are.
  expect(colours()).toEqual(new Set(before.map((c) => (c === '#56b3e9' ? '#56b4e9' : c))));
});

test("the measure starts in Oval-4-369's ellipse-45deg heads, and choosing Kite on the pack screen draws Kite's", async () => {
  const [kite, oval4] = BUNDLED_PACKS;
  const kitePaths = Object.values(kite.notation.shapes).map((s) => s.svgPath);
  const ellipse = oval4.notation.shapes['ellipse-45deg'].svgPath;
  const paths = () => [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  await renderPractice();
  expect(paths().length).toBeGreaterThan(0);
  expect(paths().every((d) => d.startsWith(ellipse))).toBe(true);
  await render(<PackScreen />);
  await press('Use Kite 4-369');
  await renderPractice();
  expect(paths().length).toBeGreaterThan(0);
  expect(paths().every((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(true);
  expect(paths().some((d) => d.startsWith(ellipse))).toBe(false);
  await act(() => packs.choose(oval4));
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
  await renderPractice();
}

test('a la carte the rows are folded to the notation and the words, and a tap opens them; Done folds them', async () => {
  await renderAlaCarte();
  expect(screen.queryByText(/^Series 1/)).toBeNull();
  expect(screen.getByText('Oval-4-369')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 4 beamed eighths')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await press('Exercise: Oval-4-369, chromatic sequence · 4 beamed eighths');
  for (const name of ['Kite 4-369', 'Oval-4-369', 'Load from URL', 'One pitch', 'Chromatic sequence', 'Whole', 'Half', 'Quarter', 'Beamed eighths', 'Fewer notes', 'More notes']) {
    expect(button(name)).toBeTruthy();
  }
  expect(button('Beamed eighths').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText('= one 2/4 bar')).toBeTruthy();
  await press('Fold the rows');
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  expect(button(/^Exercise: /)).toBeTruthy();
});

test("a la carte in portrait the gear opens the exercise's rows in the popup with the app's links, and Done closes it; no Change button", async () => {
  await renderAlaCarte();
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await press('Series settings');
  expect(screen.getByTestId('popup-title').props.children).toBe('Exercise');
  expect(button('Beamed eighths')).toBeTruthy();
  expect(button('Settings')).toBeTruthy();
  await press('Fold the rows');
  expect(screen.queryByTestId('popup')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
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

test("choosing Kite in the notation row draws the heads in Kite's shapes; Load from URL opens the pack screen", async () => {
  const [kite, oval4] = BUNDLED_PACKS;
  await renderAlaCarte();
  await press(/^Exercise: /);
  expect(button('Oval-4-369').props.accessibilityState).toMatchObject({ selected: true });
  await press('Kite 4-369');
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  const kitePaths = Object.values(kite.notation.shapes).map((s) => s.svgPath);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(true);
  expect(button('Kite 4-369').props.accessibilityState).toMatchObject({ selected: true });
  await press('Load from URL');
  expect(router.push).toHaveBeenCalledWith('/pack');
  await act(() => packs.choose(oval4));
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
  // Quarters a la carte are a bar a group.
  expect(screen.getByText('Bar 1 of 4')).toBeTruthy();
  expect(button('New')).toBeTruthy();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByText('Series 1 · Whole notes')).toBeTruthy();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

/** The written MIDI numbers of a phrase's notes, in order. */
const midis = (phrase: { bars: { pitch: Parameters<typeof midiNumber>[0] | null }[][] }) =>
  phrase.bars.flat().map((note) => midiNumber(note.pitch!));
/** The play calls a run of quarter notes on the piano at 60 bpm makes: each at once, delayed to its beat. */
const pianoCalls = (notes: number[]) => notes.map((midi, beat) => [...Object.values(bankSample('piano', midi)), beat]);

const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72];
const CHROMATIC = Array.from({ length: 13 }, (_, i) => 60 + i);

test("the program opens on series 1's first bar with the C major scale card: drawn, its tonic marked, played, the tonic named", async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText('The C major scale')).toBeTruthy();
  expect(
    screen.getByText('Series 1 to 7 are in this scale: these eight notes, from the tonic up to the C an octave higher.'),
  ).toBeTruthy();
  expect(screen.getByText('The tonic of C major is C')).toBeTruthy();
  expect(screen.queryByTestId('measure')).toBeNull();
  // The strip's Next leads out of the card; the bars it leads to are not counted yet.
  expect(screen.queryByText(/^Series 1 · bar/)).toBeNull();
  expect(button('Start series 1')).toBeTruthy();

  expect(cardBars().flatMap((bar) => bar.heads)).toHaveLength(8);
  expect(cardLit()).toEqual([[0, 0]]);
  // The card is not a pass: no count-in, its first note at once.
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));
  play.mockClear();
  await press('Hear the scale');
  expect(play.mock.calls).toEqual(pianoCalls(C_MAJOR));

  await press('Next');
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(settings.get()).toMatchObject({ series: 1, group: 0 });
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(pressedKeys()).toEqual([60]);
});

/** Frère Jacques' first four bars in C from C4, on the piano: each note's MIDI number and its beat. */
const FRERE_JACQUES_C: [number, number][] = [
  [60, 0], [62, 1], [64, 2], [60, 3], [60, 4], [62, 5], [64, 6], [60, 7],
  [64, 8], [65, 9], [67, 10], [64, 12], [65, 13], [67, 14],
];
/** The plays of Frère Jacques' four bars on the piano, this many semitones up from C. */
const frereJacquesCalls = (semitones: number) =>
  FRERE_JACQUES_C.map(([midi, beat]) => [...Object.values(bankSample('piano', midi + semitones)), beat]);

test("the key lesson before series 1 draws the scale and Frère Jacques in C and in G, each with its key signature in Oval-4-369 and with none in Kite 4-369", async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText('Frère Jacques in C major')).toBeTruthy();
  expect(screen.getByText('Frère Jacques in G major')).toBeTruthy();
  const staves = () => [...screen.getAllByTestId(/^scale-card-/), ...screen.getAllByTestId(/^lesson-tune-/)];
  expect(screen.getAllByTestId(/^lesson-tune-/)).toHaveLength(2);
  for (const staff of staves()) expect((staff.props as Drawn).xml).toContain('class="separator"');
  // Each tune's four bars, Frère Jacques' fourteen notes, after the signature's heads.
  keyLesson('C', piano, RANGE).tunes.forEach(({ melody }, t) => {
    expect(melody.bars.flat()).toHaveLength(14);
    const heads = phraseScene(BUNDLED_PACKS[1].notation, melody, Infinity).lines[0].heads;
    expect(measure(`lesson-tune-${t + 1}`).heads).toHaveLength(heads.length);
  });
  await act(() => packs.choose(BUNDLED_PACKS[0]));
  for (const staff of staves()) {
    expect((staff.props as Drawn).xml).not.toContain('class="separator"');
    expect((staff.props as Drawn).xml).not.toContain('class="clef"');
  }
  await act(() => packs.choose(BUNDLED_PACKS[1]));
});

test('a tap on each of the key lesson\'s tunes stops what plays and plays the tune from its start; Start series 1 opens series 1', async () => {
  await render(<PracticeScreen />);
  const scale = [...cancels];
  play.mockClear();
  await press('Frère Jacques in C major: tap to hear it');
  for (const cancel of scale) expect(cancel).toHaveBeenCalledTimes(1);
  expect(play.mock.calls).toEqual(frereJacquesCalls(0));
  const tuneInC = cancels.slice(scale.length);
  play.mockClear();
  await press('Frère Jacques in G major: tap to hear it');
  for (const cancel of tuneInC) expect(cancel).toHaveBeenCalledTimes(1);
  // G a fifth up on the piano: a fourth down would take the song's root part under its C3.
  expect(play.mock.calls).toEqual(frereJacquesCalls(7));
  const tuneInG = cancels.slice(scale.length + tuneInC.length);
  await press('Start series 1');
  for (const cancel of tuneInG) expect(cancel).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(settings.get()).toMatchObject({ series: 1, group: 0 });
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

test('switching to a la carte while a scale card is open closes it for the exercise, and the program comes back without it', async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText('The C major scale')).toBeTruthy();
  await act(() => settings.update({ mode: 'a-la-carte' }));
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByText('Bar 1 of 12')).toBeTruthy();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
});

test("the program opened on another series' first bar shows no card", async () => {
  await act(() => settings.update({ series: 2, group: 0 }));
  await render(<PracticeScreen />);
  expect(screen.queryByRole('button', { name: /^Start series/ })).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
});

/** Renders the practice screen on Mary Had a Little Lamb, the song after series 7, played whole. */
async function renderMarysEnd() {
  await act(() => settings.update({ series: 7, song: 'mary-had-a-little-lamb', group: 0 }));
  await renderPractice();
}

test("next from series 7's bars goes into Mary Had a Little Lamb", async () => {
  await renderQuarters();
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 7, song: 'mary-had-a-little-lamb', group: 0 });
  expect(screen.getByText('Mary Had a Little Lamb · bars 1–8 of 8')).toBeTruthy();
  expect(screen.queryByText('The chromatic scale')).toBeNull();
});

test("next from Mary Had a Little Lamb shows the chromatic scale card, played; it starts series 8", async () => {
  await renderMarysEnd();
  play.mockClear();
  await press('Next');
  // The card comes first: nothing moves on until the learner starts series 8.
  expect(settings.get()).toMatchObject({ series: 7, song: 'mary-had-a-little-lamb', group: 0 });
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(
    screen.getByText(
      'Series 8 to 14 are in this scale: these thirteen notes, every semitone from C up to the C an octave higher.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/^The tonic of/)).toBeNull();
  expect(screen.queryByTestId('measure')).toBeNull();
  expect(screen.queryByText(/^Mary Had a Little Lamb · bars/)).toBeNull();
  expect(play.mock.calls).toEqual(pianoCalls(CHROMATIC));

  await press('Start series 8');
  expect(settings.get()).toMatchObject({ series: 8, group: 0 });
  expect(screen.queryByText('The chromatic scale')).toBeNull();
  expect(screen.getByText('Series 8 · Whole notes')).toBeTruthy();
  expect(screen.getByText('chromatic scale · 1 whole note')).toBeTruthy();
  expect(screen.getByText('Series 8 · bar 1 of 13')).toBeTruthy();
  await press('Next');
  expect(pressedKeys()).toEqual([61]);
});

test("while the chromatic card is open the strip's Next goes into series 8; back from there goes to Mary Had a Little Lamb with no card", async () => {
  await renderMarysEnd();
  await press('Next');
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 8, group: 0 });
  expect(screen.getByText('Series 8 · bar 1 of 13')).toBeTruthy();
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 7, song: 'mary-had-a-little-lamb', group: 0 });
  expect(screen.getByText('Mary Had a Little Lamb · bars 1–8 of 8')).toBeTruthy();
  expect(screen.queryByText('The C major scale')).toBeNull();
});

test('the program opened on series 8\'s first bar shows the chromatic card', async () => {
  await act(() => settings.update({ series: 8, group: 0 }));
  await render(<PracticeScreen />);
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(cardBars()).toHaveLength(4);
  expect(play.mock.calls).toEqual(pianoCalls(CHROMATIC));
  await press('Start series 8');
  expect(screen.getByText('Series 8 · bar 1 of 13')).toBeTruthy();
});

/** The scale card's scale: each bar's drawing, one above the other. */
const cardBars = () => screen.getAllByTestId(/^scale-card-/).map((_, b) => measure(`scale-card-${b + 1}`));
/** The scale card's lit note: each [bar, head] in the band. */
const cardLit = () => cardBars().flatMap((bar, b) => bar.highlighted.map((x) => [b, bar.heads.indexOf(x)]));
/** The bar lines a drawing has: its vertical lines. */
const barLines = (xml: string) => [...xml.matchAll(/<line x1="([-\d.]+)" y1="[^"]+" x2="\1"/g)].length;
/** Opens the C major scale card, as the program opens on series 1's first bar. */
const openScaleCard = () => render(<PracticeScreen />);
/** Starts series 1 from the card, and gives the practice measure's pixels per unit there, the card's too. */
async function practiceScale() {
  await press('Start series 1');
  return measure().scale;
}

test('the scale card draws the scale no smaller than the practice measure, as two bars of four where eight do not fit', async () => {
  await openScaleCard();
  const bars = cardBars();
  const practice = await practiceScale();
  expect(bars).toHaveLength(2);
  for (const bar of bars) {
    expect(bar.heads).toHaveLength(4);
    expect(barLines(bar.xml)).toBe(1);
    expect(bar.scale).toBeGreaterThanOrEqual(practice - 1e-9);
  }
});

test("the chromatic card draws the thirteen as the whole scale's four bars where they do not fit as one, the upper C a whole note", async () => {
  await renderMarysEnd();
  await press('Next');
  const bars = cardBars();
  expect(bars).toHaveLength(4);
  for (const bar of bars.slice(0, 3)) expect(bar.heads).toHaveLength(4);
  // The fourth bar is the upper C alone, held through the bar: any tap on it plays C5.
  expect(bars[3].heads.length).toBeGreaterThan(0);
  play.mockClear();
  await fireEvent(button('The chromatic scale, bar 4: tap a note to hear it'), 'pressIn', tapAt(0));
  expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', 72)), undefined]]);
});

test('on a short window, where the practice measure is drawn small, the scale card draws the scale as one bar of eight', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  // A window 200 high, landscape: its staff region 66 high, under two pixels a semitone.
  const short = { width: 480, height: 200, scale: 1, fontScale: 1 };
  Dimensions.set({ window: short, screen: short });
  await openScaleCard();
  const bars = cardBars();
  const practice = await practiceScale();
  expect(bars).toHaveLength(1);
  expect(bars[0].heads).toHaveLength(8);
  expect(barLines(bars[0].xml)).toBe(1);
  expect(practice).toBeGreaterThan(0);
  expect(bars[0].scale).toBeCloseTo(practice);
  await act(() => Dimensions.set(before));
});

test('a scale of eight exactly as wide as the card is one bar; a pixel wider, two', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const [kite, oval4] = BUNDLED_PACKS;
  await act(() => packs.choose(kite));
  // On the Kite staff, whose units are whole: the scale's one bar is 118 wide. A window this short is landscape (session
  // 75): at 880/3 high the staff region is 108 high, the tallest one-staff place's 36 semitones at 3 pixels, so a
  // semitone is 3 pixels and the scale's bar 354; in landscape the card fills the window (session 76), so a window 386
  // wide makes a card 354 wide.
  const height = 880 / 3;
  for (const width of [386, 385]) expect(landscapeSemitonePixels(landscapeRegions({ width, height }).staff, 16)).toBeCloseTo(3);
  for (const [width, bars] of [
    [386, 1],
    [385, 2],
  ]) {
    const size = { width, height, scale: 1, fontScale: 1 };
    await act(() => Dimensions.set({ window: size, screen: size }));
    await openScaleCard();
    expect(cardBars()).toHaveLength(bars);
    if (bars === 1) expect((screen.getByTestId('scale-card-1').props as { width: number }).width).toBeCloseTo(354);
    expect(await practiceScale()).toBeCloseTo(3);
    await act(() => settings.update(DEFAULT_SETTINGS));
  }
  await act(() => Dimensions.set(before));
  await act(() => packs.choose(oval4));
});

test("the scale card's band follows each note on the audio clock as it is heard, and is back on the tonic at the end", async () => {
  latency.mockReturnValue(0.1);
  await openScaleCard();
  // At 1x a note a second, each heard the lead and the latency after its time.
  const heard = (seconds: number) => (seconds + LEAD + 0.1) * 1000;
  let elapsed = 0;
  const to = async (ms: number) => {
    await advance(ms - elapsed);
    elapsed = ms;
  };
  const notes = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [Math.floor(n / 4), n % 4]);
  expect(cardLit()).toEqual([notes[0]]);
  for (const [n, note] of notes.entries()) {
    await to(heard(n) - 10);
    expect(cardLit()).toEqual([notes[Math.max(n - 1, 0)]]);
    await to(heard(n) + 20);
    expect(cardLit()).toEqual([note]);
  }
  await to(heard(8) + 20);
  expect(cardLit()).toEqual([notes[0]]);
});

test('hearing the scale again, or leaving the card, cancels the sounds the card set', async () => {
  await openScaleCard();
  const first = [...cancels];
  expect(first).toHaveLength(8);
  await press('Hear the scale');
  for (const cancel of first) expect(cancel).toHaveBeenCalledTimes(1);
  const second = cancels.slice(8);
  expect(second).toHaveLength(8);
  await press('Start series 1');
  for (const cancel of second) expect(cancel).toHaveBeenCalledTimes(1);
});

test("a tap on a note of the scale card's scale lights it and plays it once", async () => {
  await openScaleCard();
  play.mockClear();
  const second = cardBars()[1];
  await fireEvent(button('The C major scale, bar 2: tap a note to hear it'), 'pressIn', tapAt((second.heads[2] - second.left) * second.scale));
  expect(cardLit()).toEqual([[1, 2]]);
  const { sample, rate } = bankSample('piano', 71);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test("a touch's down on a scale card's bar plays its note at once, with no delay, before any release; the release plays nothing more", async () => {
  await openScaleCard();
  const second = cardBars()[1];
  const target = button('The C major scale, bar 2: tap a note to hear it');
  const at = tapAt((second.heads[2] - second.left) * second.scale);
  play.mockClear();
  await fireEvent(target, 'pressIn', at);
  const { sample, rate } = bankSample('piano', 71);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
  await fireEvent(target, 'pressOut', at);
  await fireEvent.press(target, at);
  expect(play).toHaveBeenCalledTimes(1);
});

test("a tap on the scale card's last note lights it and plays it", async () => {
  await openScaleCard();
  play.mockClear();
  const second = cardBars()[1];
  await fireEvent(button('The C major scale, bar 2: tap a note to hear it'), 'pressIn', tapAt((second.heads[3] - second.left) * second.scale));
  expect(cardLit()).toEqual([[1, 3]]);
  const { sample, rate } = bankSample('piano', 72);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test('a tap on a note while the scale plays stops the scale, and the tapped note stays lit', async () => {
  await openScaleCard();
  const scale = [...cancels];
  await advance((2 + LEAD) * 1000 + 20);
  expect(cardLit()).toEqual([[0, 2]]);
  play.mockClear();
  const second = cardBars()[1];
  await fireEvent(button('The C major scale, bar 2: tap a note to hear it'), 'pressIn', tapAt((second.heads[2] - second.left) * second.scale));
  for (const cancel of scale) expect(cancel).toHaveBeenCalledTimes(1);
  await advance(10_000);
  expect(cardLit()).toEqual([[1, 2]]);
  const { sample, rate } = bankSample('piano', 71);
  expect(play.mock.calls).toEqual([[sample, rate, undefined]]);
});

test("choosing the mandolin while the scale card plays stops the piano's scale and plays C major's from C4 on the mandolin", async () => {
  await openScaleCard();
  const piano = [...cancels];
  play.mockClear();
  await press('Instrument: Piano');
  await press('Mandolin');
  expect(screen.getByText('The C major scale')).toBeTruthy();
  for (const cancel of piano) expect(cancel).toHaveBeenCalledTimes(1);
  const events = phraseEvents(scalePhrase('scale', 'C', { lowest: 60, highest: 83 }), mandolin.transposition, 60);
  expect(events.map((e) => e.midi)).toEqual(C_MAJOR);
  expect(play.mock.calls).toEqual(events.map((e) => [...Object.values(bankSample('mandolin', e.midi)), e.start]));
  expect(cardLit()).toEqual([[0, 0]]);
});

test('on the mandolin the program is in C major from C4 too, inside its range', async () => {
  await act(() => settings.update({ instrument: 'mandolin', series: 2, group: 0 }));
  await renderPractice();
  expect(screen.getByText('C major scale · 2 half notes')).toBeTruthy();
  const phrase = generateExercise(curriculum.series[1].params, SEED, { lowest: 60, highest: 83 });
  expect(midis(phrase)).toEqual(C_MAJOR.flatMap((midi) => [midi, midi]));
  const fingering = screen.getByTestId('fingering').props as { xml: string };
  expect(fingering.xml).toBe(fingeringSvg(mandolin, 60));
  expect(measure().heads).toHaveLength(4); // two half notes, two Oval-4-369 heads each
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

/** Frère Jacques, the song after series 3. */
const SONG = 'frere-jacques';
/** A song as the screen plays it, whole: its part and its melody (the app's voice), in a key and part, on the piano unless given. */
const wholeSong = (id: string, key = 'C', part: Part = 'root', instrument = piano) => {
  const moved = songInCore(id, key, part, instrument);
  return { phrase: moved.part, melody: moved.melody };
};
/** Frère Jacques as the screen plays it. */
const songIn = (key = 'C', part: 'root' | 'root-and-fifth' = 'root', instrument = piano) => wholeSong(SONG, key, part, instrument);
/** The pitches of a phrase's notes, in order. */
const pitchesOf = (bars: { pitch: Parameters<typeof midiNumber>[0] | null }[][]) =>
  bars.flat().flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
/** Frère Jacques's beats: eight bars of four. */
const SONG_BEATS = 32;

/** Renders the practice screen on series 3's last bar, and goes on by Next into the song. */
async function renderSong() {
  await act(() => settings.update({ series: 3, group: 7 }));
  await renderPractice();
  await press('Next');
}

/** Moves the fake audio clock on `ms` without running the frames between, then runs one frame. */
const jump = (ms: number) =>
  act(async () => {
    jest.setSystemTime(Date.now() + ms - 16);
    jest.advanceTimersByTime(16);
  });

/** Whether the tape's band is lit at the playhead: a note of the part sounding. */
const bandLit = () => screen.queryByTestId('tape-band') !== null;
/** The tape's offset, in pixels: how far the strip is moved left of where it starts. */
const tapeOffset = () =>
  (StyleSheet.flatten(screen.getByTestId('tape-strip').props.style).transform as { translateX: number }[])[0].translateX;
/** The tape's graph: its box in pixels from the line's left, and its cue ticks' x, each an onset of the app's part. */
function tapeGraph() {
  const { xml, width, height, style } = drawnSvg('tape-graph')!;
  const { marginLeft } = StyleSheet.flatten(style) as { marginLeft: number };
  const cues = [...xml.matchAll(/<line class="cue" x1="([^"]+)"/g)].map((m) => Number(m[1]));
  return { left: marginLeft, width, height, cues, ticks: [...xml.matchAll(/class="tick"/g)].length };
}
/** The staves and labels the screen draws: a song's tape line alone, a series' measure alone. */
const staves = () =>
  screen.queryAllByTestId(/^(melody|melody-label|measure|measure-label|tape-line)$/).map((d) => d.props.testID as string);

test("next from series 3's last bar shows Frère Jacques whole on the tape, the student's part alone, with its strip and chips", async () => {
  await renderSong();
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(screen.getByText('Frère Jacques')).toBeTruthy();
  expect(screen.getByText('The song after series 3: play your part over the melody, in C major')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
  for (const name of ['Part: Root', 'Key: C']) expect(button(name)).toBeTruthy();
  // One staff: the student's whole part on the tape, unlabelled; the app's melody is heard, not drawn.
  expect(staves()).toEqual(['tape-line']);
  const { phrase, melody } = songIn();
  const line = measure('tape-line');
  expect(line.heads).toHaveLength(phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines[0].heads.length);
  // The graph under it across the song's 32 beats, a cue tick at each of the melody's onsets, in time order.
  const graph = tapeGraph();
  expect(graph.ticks).toBe(SONG_BEATS + 1);
  expect(graph.cues).toHaveLength(graphOfPhrase(melody).notes.length);
  expect(graph.cues).toEqual([...graph.cues].sort((a, b) => a - b));
  // A series shows no tape and no chips.
  await act(() => settings.update({ series: 3, song: null, group: 7 }));
  expect(screen.getByText('Series 3 · bar 8 of 8')).toBeTruthy();
  expect(staves()).toEqual(['measure']);
  expect(screen.queryByTestId('tape')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Part: / })).toBeNull();
});

test("Play's Listen sounds the part and the melody through the whole song after the count-in, the tape moving; Your turn the melody alone", async () => {
  await renderSong();
  await press('Play');
  const first = reduce(initialState(SEED, { series: 3, song: SONG }), { type: 'play' });
  // Eight bars of 4/4 at 1x: each pass its count-in, then the song's 32 beats.
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), IN + SONG_BEATS)]);
  const { phrase, melody } = songIn();
  const notes = (state: PlayerState) =>
    timeline(state, piano, RANGE).flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : [])).sort();
  expect(notes(first)).toEqual([...pitchesOf(phrase.bars), ...pitchesOf(melody.bars)].sort());
  expect(notes(after(first))).toEqual(pitchesOf(melody.bars).sort());
  // Nothing lit through the count-in, the tape standing; then the part's head lit at the playhead as the tape moves.
  await advance(heard(0) - 10);
  expect(bandLit()).toBe(false);
  const standing = tapeOffset();
  await advance(30);
  expect(bandLit()).toBe(true);
  await advance(2000);
  expect(tapeOffset()).toBeLessThan(standing);
  expect(instruction().props.children).toBe('Listen');
  // Past the second bar it plays on, into the song's last bar, still Listen (the clock jumped there).
  await jump(heard(SONG_BEATS - 2) - heard(2));
  expect(instruction().props.children).toBe('Listen');
  expect(bandLit()).toBe(true);
  await advance(heard(SONG_BEATS) - heard(SONG_BEATS - 2) + 20);
  expect(instruction().props.children).toBe('Your turn');
});

test('Back mid-song plays it again from two bars before the bar heard, held Back from its first bar', async () => {
  await renderSong();
  await press('Play');
  const first = reduce(initialState(SEED, { series: 3, song: SONG }), { type: 'play' });
  // Bar 6 heard (5 from 0): Back plays Listen again from bar 4 (3 from 0), after its count-in, to the song's end.
  await advance(heard(4 * 5 + 1));
  play.mockClear();
  await press('Back');
  const back = reduce(first, { type: 'back', bar: 5 });
  expect(back.from).toBe(3);
  expect(rounded(play.mock.calls)).toEqual(rounded([...passCalls(back), ...passCalls(after(back), IN + SONG_BEATS - 12)]));
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(instruction().props.children).toBe('Listen');
  // Held Back: the song again from its first bar.
  play.mockClear();
  await fireEvent(button('Back'), 'longPress');
  const start = reduce(back, { type: 'toStart' });
  expect(rounded(play.mock.calls)).toEqual([...passCalls(start), ...passCalls(after(start), IN + SONG_BEATS)]);
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
});

test('on Frère Jacques the Part chip steps between its two parts, root and root and fifth, and the Key chip through the three keys, each kept', async () => {
  await renderSong();
  const root = measure('tape-line').xml;
  await press('Part: Root');
  expect(settings.get().songPart).toBe('root-and-fifth');
  expect(button('Part: Root and fifth')).toBeTruthy();
  // The second bar's root becomes its fifth.
  expect(measure('tape-line').xml).not.toBe(root);
  await press('Play');
  const fifth = reduce(initialState(SEED, { series: 3, song: SONG, songPart: 'root-and-fifth' }), { type: 'play' });
  expect(rounded(play.mock.calls.slice(0, passCalls(fifth).length))).toEqual(passCalls(fifth));
  expect(pitchesOf(songIn('C', 'root-and-fifth').phrase.bars)).not.toEqual(pitchesOf(songIn().phrase.bars));
  await press('Pause');
  await press('Part: Root and fifth');
  expect(settings.get().songPart).toBe('root');

  const drawn = [measure('tape-line').xml];
  for (const [from, to] of [['C', 'G'], ['G', 'F'], ['F', 'C']]) {
    await press(`Key: ${from}`);
    expect(settings.get().songKey).toBe(to);
    expect(button(`Key: ${to}`)).toBeTruthy();
    expect(screen.getByText(`The song after series 3: play your part over the melody, in ${to} major`)).toBeTruthy();
    drawn.push(measure('tape-line').xml);
  }
  // Each key draws the song moved; round to C it is as it was.
  expect(new Set(drawn.slice(0, 3)).size).toBe(3);
  expect(drawn[3]).toBe(drawn[0]);
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
});

test("on the mandolin the Key chip steps through G, D and A, and the song is drawn in the mandolin's key", async () => {
  await act(() => settings.update({ instrument: 'mandolin' }));
  await renderSong();
  expect(button('Key: G')).toBeTruthy();
  await press('Key: G');
  expect(settings.get().songKey).toBe('D');
  await press('Key: D');
  expect(settings.get().songKey).toBe('A');
  await press('Key: A');
  expect(settings.get().songKey).toBe('G');
  play.mockClear();
  await press('Play');
  // With the Metronome off every sound is a note: Listen's part and melody, then Your turn's melody, started ahead,
  // each from the mandolin's bank.
  const { phrase, melody } = songIn('G', 'root', mandolin);
  const tune = pitchesOf(melody.bars);
  const pitches = [...pitchesOf(phrase.bars), ...tune, ...tune];
  const rates = (calls: unknown[][]) => calls.map(([, rate]) => Math.round((rate as number) * 1e6)).sort();
  expect(rates(play.mock.calls)).toEqual(rates(pitches.map((midi) => [0, bankSample('mandolin', midi).rate])));
});

test("next from the song goes into series 4, back returns to it, and the screen opens on the song where it was left", async () => {
  await renderSong();
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  await press('Next');
  expect(screen.getByText('Series 4 · bar 1 of 4')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 4, song: null, group: 0 });
  expect(screen.queryByTestId('tape')).toBeNull();
  await press('Back');
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
  // Back in the song stays in it.
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });

  await screen.unmount();
  await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
  await render(<PracticeScreen />);
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(screen.getByTestId('tape')).toBeTruthy();
});

/** Mary Had a Little Lamb, the song after series 7. */
const MARY = 'mary-had-a-little-lamb';

test("next from series 7's last group shows Mary Had a Little Lamb, whose Part chip steps through its four parts in order; back stays on it", async () => {
  await renderQuarters();
  await press('Next');
  expect(screen.getByText('Mary Had a Little Lamb · bars 1–8 of 8')).toBeTruthy();
  expect(screen.getByText('The song after series 7: play your part over the melody, in C major')).toBeTruthy();
  const root = measure('tape-line').xml;
  const steps: [string, string, string][] = [
    ['Root', 'Root and fifth', 'root-and-fifth'],
    ['Root and fifth', 'Roots (I, IV, V)', 'roots'],
    ['Roots (I, IV, V)', 'Melody', 'melody'],
    ['Melody', 'Root', 'root'],
  ];
  for (const [from, to, part] of steps) {
    await press(`Part: ${from}`);
    expect(settings.get().songPart).toBe(part);
    expect(button(`Part: ${to}`)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Part: / })).toHaveLength(1);
    // With Melody the student's staff is the melody's.
    if (part === 'melody') expect(measure('tape-line').xml).not.toBe(root);
  }
  expect(measure('tape-line').xml).toBe(root);
  await press('Back');
  expect(screen.getByText('Mary Had a Little Lamb · bars 1–8 of 8')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 7, song: MARY, group: 0 });
});

test('a learner on Melody who goes into Frère Jacques plays its root, and its Part chip offers its two parts', async () => {
  await act(() => settings.update({ series: 7, song: MARY, group: 0, songPart: 'melody' }));
  await renderPractice();
  expect(button('Part: Melody')).toBeTruthy();
  await openPlaces();
  await press('Song · Frère Jacques');
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(button('Part: Root')).toBeTruthy();
  // The root drawn on the tape.
  expect(measure('tape-line').heads).toHaveLength(
    phraseScene(BUNDLED_PACKS[1].notation, songIn().phrase, Infinity).lines[0].heads.length,
  );
  await press('Part: Root');
  expect(settings.get().songPart).toBe('root-and-fifth');
  await press('Part: Root and fifth');
  expect(settings.get().songPart).toBe('root');
  expect(button('Part: Root')).toBeTruthy();
});

test("with Melody the melody alone is drawn and the roots ticked; Listen sounds both, Your turn the roots alone, the melody's heads lit in their time", async () => {
  await act(() => settings.update({ series: 7, song: MARY, group: 0, songPart: 'melody' }));
  await renderPractice();
  expect(staves()).toEqual(['tape-line']);
  const { phrase, melody } = wholeSong(MARY, 'C', 'melody');
  // The app's voice is the roots, a few whole notes; the student's the melody, drawn on the tape, the roots ticked.
  expect(melody.bars[0].map((n) => n.pitch!.step)).toEqual(['c']);
  expect(measure('tape-line').heads).toHaveLength(phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines[0].heads.length);
  expect(tapeGraph().cues).toHaveLength(graphOfPhrase(melody).notes.length);

  await press('Play');
  const first = reduce(initialState(SEED, { series: 7, song: MARY, songPart: 'melody' }), { type: 'play' });
  const beats = phrase.bars.length * 4;
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), IN + beats)]);
  const notes = (state: PlayerState) =>
    timeline(state, piano, RANGE).flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : [])).sort();
  expect(notes(first)).toEqual([...pitchesOf(phrase.bars), ...pitchesOf(melody.bars)].sort());
  expect(notes(after(first))).toEqual(pitchesOf(melody.bars).sort());

  // Into Your turn, once the screen has rendered its pass; then its first beat: the melody's first head lit.
  await advance((IN + beats) * 1000 + LATE);
  expect(instruction().props.children).toBe('Your turn');
  expect(bandLit()).toBe(false);
  await advance(IN * 1000 + 20);
  expect(bandLit()).toBe(true);
  const at = tapeOffset();
  // A beat on, the melody's second note lit, the tape moved on.
  await advance(1000);
  expect(bandLit()).toBe(true);
  expect(tapeOffset()).toBeLessThan(at);
});

test("a song draws one staff, unlabelled, with Roots and with Melody; a series' staff is unlabelled too", async () => {
  for (const songPart of ['roots', 'melody'] as const) {
    await act(() => settings.update({ series: 7, song: MARY, group: 0, songPart }));
    if (songPart === 'roots') await renderPractice();
    expect(staves()).toEqual(['tape-line']);
    expect(screen.queryByText('App')).toBeNull();
    expect(screen.queryByText('You')).toBeNull();
  }
  await act(() => settings.update({ series: 7, song: null, group: 0 }));
  expect(staves()).toEqual(['measure']);
});

test('the place dropdown lists each of the four songs right after its series', async () => {
  await renderPractice();
  await openPlaces();
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string | undefined);
  const songsAfter: [number, string][] = [
    [3, 'Frère Jacques'],
    [7, 'Mary Had a Little Lamb'],
    [15, 'Yankee Doodle'],
    [17, 'Ode to Joy'],
  ];
  for (const [series, title] of songsAfter) expect(names[names.indexOf(seriesPlace(series)) + 1]).toBe(`Song · ${title}`);
  expect(names.filter((n) => n?.startsWith('Song · '))).toHaveLength(4);
});

test("Yankee Doodle's eighths and Ode to Joy's dots are drawn on the tape at series 4's scale, on the root and on Melody", async () => {
  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const base = measure().scale;
  for (const [series, song] of [[15, 'yankee-doodle'], [17, 'ode-to-joy']] as const) {
    for (const songPart of ['root', 'melody'] as const) {
      await act(() => settings.update({ series, song, group: 0, songPart }));
      const line = measure('tape-line');
      expect(line.scale).toBeCloseTo(base, 6);
      // On Melody the tape carries Ode to Joy's dot.
      if (song === 'ode-to-joy' && songPart === 'melody') expect(line.xml).toContain('class="dot"');
    }
  }
});

/** A drawn staff's bar lines' x, in pixels from its left. */
const barLinesOf = (drawn: ReturnType<typeof measure>) =>
  [...drawn.xml.matchAll(/<line x1="([-\d.]+)" y1="[^"]+" x2="\1"/g)].map((m) => (Number(m[1]) - drawn.left) * drawn.scale);

test.each(songs.flatMap((song) => [piano, mandolin].map((instrument) => [song.title, instrument.id, song, instrument] as const)))(
  "%s on the %s plays each of its parts to its end with one staff drawn, both parts sounding, a tick at each of the app's onsets",
  async (_, __, song, instrument) => {
    const songKey = instrument.keys[0];
    // At 2x, so the whole song passes in half the time.
    await act(() => settings.update({ instrument: instrument.id, speed: 2 }));
    for (const songPart of songParts(song.id)) {
      const where = `${song.id}, ${songPart}, ${instrument.id}`;
      await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey, songPart }));
      await renderPractice();
      const { phrase, melody } = wholeSong(song.id, songKey, songPart, instrument);
      // One staff: the student's part on the tape; no melody staff and no App or You label.
      expect({ where, staves: staves() }).toEqual({ where, staves: ['tape-line'] });
      expect({ where, heads: measure('tape-line').heads.length }).toEqual({
        where,
        heads: phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines[0].heads.length,
      });
      // A cue tick at each of the app's onsets, each at its beat on the graph, in time order.
      const graph = tapeGraph();
      expect({ where, cues: graph.cues.length }).toEqual({ where, cues: graphOfPhrase(melody).notes.length });
      expect(graph.cues).toEqual([...graph.cues].sort((a, b) => a - b));
      expect(graph.cues.every((x) => x >= -1e-6 && x <= graph.width + 1e-6)).toBe(true);
      play.mockClear();
      await press('Play');
      // Both parts sound in Listen, every note of each to the song's end, and the melody again in Your turn.
      const tune = pitchesOf(melody.bars);
      const rates = (calls: unknown[][]) => calls.map(([, rate]) => Math.round((rate as number) * 1e6)).sort();
      expect({ where, rates: rates(play.mock.calls) }).toEqual({
        where,
        rates: rates([...pitchesOf(phrase.bars), ...tune, ...tune].map((midi) => [0, bankSample(instrument.id, midi).rate])),
      });
      // Played to its end: its bars at 2x after the count-in, then Your turn. The audio clock jumps to just before the
      // end, so the frames between are not each drawn; the next frame catches the pass up.
      const beats = phrase.bars.length * phrase.time.beats;
      await jump((LEAD + (IN + beats) / 2) * 1000 - 100);
      expect({ where, shown: instruction().props.children }).toEqual({ where, shown: 'Listen' });
      expect({ where, lit: bandLit() }).toEqual({ where, lit: phrase.bars.at(-1)!.at(-1)!.pitch !== null });
      await advance(200);
      expect({ where, shown: instruction().props.children }).toEqual({ where, shown: 'Your turn' });
      await press('Pause');
      await screen.unmount();
    }
  },
);

test.each(songs.map((song) => [song.title, song] as const))(
  "on %s, a note of Melody (else the last part) lit by Play and the Part changed to each other part, the fingering shows the new part's first note",
  async (_, song) => {
    const parts = songParts(song.id);
    // Melody, where the song offers it, is the last part.
    const from = parts.at(-1)!;
    await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey: 'C', songPart: from }));
    await renderPractice();
    for (const to of parts.filter((p) => p !== from)) {
      const where = `${song.id}, ${from} to ${to}`;
      await act(() => settings.update({ songPart: from }));
      // Late in the song's second bar, a note of the part lit as it is heard.
      await press('Play');
      await advance(heard(7) + 20);
      expect({ where, lit: bandLit() }).toEqual({ where, lit: true });
      await act(() => settings.update({ songPart: to }));
      const { phrase } = wholeSong(song.id, 'C', to);
      const first = phrase.bars[0].find((n) => n.pitch !== null)!;
      expect({ where, pressed: pressedKeys() }).toEqual({ where, pressed: [midiNumber(first.pitch!)] });
      expect({ where, lit: bandLit() }).toEqual({ where, lit: false });
      await press('Pause');
    }
  },
);

/** A drawn staff's height in pixels: from its top staff line to its bottom one. */
function staffHeight(drawn: ReturnType<typeof measure>) {
  const ys = [...drawn.xml.matchAll(/<line x1="0" y1="([-\d.]+)" x2="[-\d.]+" y2="\1"/g)].map((m) => Number(m[1]));
  return (Math.max(...ys) - Math.min(...ys)) * drawn.scale;
}

// The guard: every place of the program, walked from programPlaces() and songParts so a series or song added later
// is held too, in each of the four bundled notations. Every staff of a notation, a song's on the tape too, is drawn
// one height at every place, Kite 4-369's and Oval-4-369's (both 3-6-9) the same height, and a semitone one height,
// within a tenth, in all four; each head between its own bar lines, and the rhythm graph under the bars, from the
// first bar's start to the last bar line, so its lit bars fall under their heads.
test.each(
  [
    { width: 360, height: 640 },
    { width: 1600, height: 900 },
  ].flatMap((window) => [piano, mandolin].map((instrument) => [`${window.width} by ${window.height}`, instrument.id, window, instrument] as const)),
)(
  'on a %s window every staff of a notation is one height at every place of the program, on the %s',
  async (_, __, window, instrument) => {
    const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    const size = { ...window, scale: 1, fontScale: 1 };
    Dimensions.set({ window: size, screen: size });
    const span = { lowest: Math.max(RANGE.lowest, instrument.range.lowest), highest: Math.min(RANGE.highest, instrument.range.highest) };
    const songKey = instrument.keys[0];
    const heights = new Map<string, number[]>();
    const semitones = new Map<string, number[]>();
    for (const pack of BUNDLED_PACKS) {
      const id = pack.manifest.id;
      heights.set(id, []);
      semitones.set(id, []);
      await act(() => packs.choose(pack));
      await act(() => settings.update({ instrument: instrument.id, series: 4, group: 0 }));
      await renderPractice();
      for (const place of programPlaces()) {
        for (const songPart of place.song ? songParts(place.song) : [undefined]) {
          await act(() =>
            settings.update({ series: place.series, song: place.song ?? null, group: 0, songKey, ...(songPart && { songPart }) }),
          );
          // Past a scale card or key lesson, where one opens.
          if (screen.queryByRole('button', { name: /^Start series/ })) await press(/^Start series/);
          const where = `${place.name}${songPart ? `, ${songPart}` : ''}, ${id}`;
          // A song's one staff is the student's whole part on the tape, a series' its measure.
          const phrase = place.song
            ? wholeSong(place.song, songKey, songPart!, instrument).phrase
            : seriesGroups(place.series, SEED, span)[0].phrase;
          const drawn = place.song ? measure('tape-line') : measure();
          expect({ where, staves: staves() }).toEqual({ where, staves: [place.song ? 'tape-line' : 'measure'] });
          const lines = barLinesOf(drawn);
          const graph = place.song ? tapeGraph() : rhythmGraph(4);
          // The graph under the bars: from the first bar's start, after the clef and key signature, to the last bar line.
          expect({ where, end: graph.left + graph.width }).toMatchObject({ where, end: expect.closeTo(lines.at(-1)!, 1) });
          heights.get(id)!.push(staffHeight(drawn));
          semitones.get(id)!.push(drawn.scale);
          const heads = phraseScene(pack.notation, phrase, Infinity).lines[0].heads;
          expect({ where, heads: drawn.heads.length }).toEqual({ where, heads: heads.length });
          drawn.heads.forEach((x, k) => {
            const at = (x - drawn.left) * drawn.scale;
            const bar = heads[k].bar;
            const [from, to] = [bar === 0 ? graph.left : lines[bar - 1], lines[bar]];
            expect({ where, at, inBar: at > from && at < to }).toMatchObject({ where, inBar: true });
          });
        }
      }
      await screen.unmount();
    }
    for (const [id, all] of heights) expect({ id, spread: Math.max(...all) - Math.min(...all) }).toEqual({ id, spread: expect.closeTo(0, 6) });
    expect(heights.get('kite-4-369')![0]).toBeCloseTo(heights.get('oval-4-369')![0], 6);
    const all = [...semitones.values()].flat();
    expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.1);
    await act(() => packs.choose(BUNDLED_PACKS[1]));
    await act(() => Dimensions.set(before));
  },
  300_000,
);

/** Runs `body` on a window of this size, and puts the window back after it, whether or not it passes. */
async function onWindow(size: { width: number; height: number }, body: () => Promise<void>) {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const window = { ...size, scale: 1, fontScale: 1 };
  Dimensions.set({ window, screen: window });
  try {
    await body();
  } finally {
    await act(() => Dimensions.set(before));
  }
}

const LANDSCAPE = { width: 640, height: 360 };

test("on a 640 by 360 phone a series' two-bar group is drawn wider than on a 360 by 640 one, at the landscape staff region's scale", async () => {
  await act(() => settings.update({ series: 7, group: 0 }));
  let portrait = 0;
  await onWindow({ width: 360, height: 640 }, async () => {
    await renderPractice();
    portrait = drawnSvg('measure')!.width;
    await screen.unmount();
  });
  await onWindow(LANDSCAPE, async () => {
    await renderPractice();
    expect(drawnSvg('measure')!.width).toBeGreaterThan(portrait);
    expect(measure().scale).toBeCloseTo(landscapeSemitonePixels(landscapeRegions(LANDSCAPE).staff, 16), 6);
    // Within the staff region, and the fingering picture within the instrument's strip.
    const { staff, instrument } = landscapeRegions(LANDSCAPE);
    expect(drawnSvg('measure')!.width).toBeLessThanOrEqual(staff.width);
    const fingering = screen.getByTestId('fingering').props as { width: number; height: number };
    expect(fingering.width).toBeLessThanOrEqual(instrument.width);
    expect(fingering.height).toBeLessThanOrEqual(instrument.height);
  });
});

/** The nearest view around a button whose own style is this wide, if any. */
function boxAround(name: string | RegExp, width: number) {
  for (let node = button(name).parent; node; node = node.parent) {
    if (StyleSheet.flatten(node.props.style)?.width === width) return node;
  }
  return undefined;
}

test('on a 640 by 360 phone every control of the portrait screen is there, the transport a column down the right', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 7, group: 0 }));
    await renderPractice();
    for (const name of ['Menu', 'Instrument: Piano', /^Metronome (on|off)$/, /^Place: /, 'Got it', /^Passes: /, 'Back', 'Play', 'Next', /^Speed /]) {
      expect(button(name)).toBeTruthy();
    }
    // The pass's words on the top line.
    expect(screen.getByText('Listen')).toBeTruthy();
    // The five transport buttons in the transport region's column, beside the rest of the screen and after it.
    const { transport } = landscapeRegions(LANDSCAPE);
    const column = boxAround('Play', transport.width)!;
    expect(column).toBeTruthy();
    for (const name of [/^Passes: /, 'Back', 'Next', /^Speed /]) expect(boxAround(name, transport.width)).toBe(column);
    expect(boxAround('Menu', transport.width)).toBeUndefined();
    expect(StyleSheet.flatten(column.parent!.props.style)).toMatchObject({ flexDirection: 'row' });
    expect(column.parent!.children.at(-1)).toBe(column);
    // The menu opens in the sheet.
    await press('Menu');
    expect(button('Settings')).toBeTruthy();
    await screen.unmount();
    // A song's Part and Key.
    await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
    await renderPractice();
    expect(button(/^Part: /)).toBeTruthy();
    expect(button(/^Key: /)).toBeTruthy();
    await screen.unmount();
    // À la carte's New and Change, which opens the rows.
    await renderAlaCarte();
    expect(button('New')).toBeTruthy();
    await press('Change');
    expect(screen.getByText('Note count')).toBeTruthy();
  });
});

/** The landscape sheet's title, checked at the right edge, the window's height and SHEET_SHARE of its width. */
function sheetTitle() {
  const sheet = screen.getByTestId('sheet');
  expect(StyleSheet.flatten(sheet.props.style)).toMatchObject({
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: LANDSCAPE.width * SHEET_SHARE,
  });
  return screen.getByTestId('sheet-title').props.children;
}

test('on a 640 by 360 phone the Menu, the instrument, the place and Change each open the sheet at the right, its title on it, and its ✕ closes it', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 5, group: 2 }));
    await renderPractice();
    const opens: [string | RegExp, string, string][] = [
      ['Menu', 'Menu', 'Settings'],
      ['Instrument: Piano', 'Instrument', 'Mandolin'],
      [/^Place: /, 'Places', seriesPlace(12)],
    ];
    for (const [name, title, inside] of opens) {
      expect(screen.queryByTestId('sheet')).toBeNull();
      await press(name);
      expect(sheetTitle()).toBe(title);
      expect(button(inside)).toBeTruthy();
      await press('Close');
      expect(screen.queryByTestId('sheet')).toBeNull();
      expect(screen.queryByRole('button', { name: inside })).toBeNull();
    }
    // The places open in the sheet, not over the screen as in portrait.
    expect(screen.queryByRole('button', { name: 'Close the places' })).toBeNull();
    // One at a time: the instrument, opened with the menu open, takes the menu's place.
    await press('Menu');
    await press('Instrument: Piano');
    expect(sheetTitle()).toBe('Instrument');
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
    await screen.unmount();
    // À la carte's Change opens the exercise's rows.
    await renderAlaCarte();
    await press('Change');
    expect(sheetTitle()).toBe('Exercise');
    expect(button('Beamed eighths')).toBeTruthy();
    await press('Close');
    expect(screen.queryByTestId('sheet')).toBeNull();
  });
});

test('on a 640 by 360 phone opening the sheet while playing pauses, and closing it by ✕ leaves the place as it was', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 5, group: 2 }));
    await renderPractice();
    for (const name of ['Menu', 'Instrument: Piano', /^Place: /]) {
      await press('Play');
      expect(button('Pause')).toBeTruthy();
      await press(name);
      // The transport is under the sheet, and shows Play: the screen is stopped.
      expect(button('Play')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
      await press('Close');
      expect(screen.getByText('Series 5 · bar 3 of 4')).toBeTruthy();
      expect(settings.get()).toMatchObject({ series: 5, song: null, group: 2 });
    }
  });
});

test('on a 640 by 360 phone the scale card, reached by Next, fills the window with no top line or transport; its start moves on', async () => {
  await onWindow(LANDSCAPE, async () => {
    await renderMarysEnd();
    await press('Next');
    const title = screen.getByText('The chromatic scale');
    let card = title.parent;
    while (card && StyleSheet.flatten(card.props.style)?.width === undefined) card = card.parent;
    expect(StyleSheet.flatten(card!.props.style).width).toBe(LANDSCAPE.width - 2 * 16);
    for (const name of ['Menu', 'Play', 'Back', /^Passes: /, /^Speed /]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    await press('Start series 8');
    expect(screen.getByText('Series 8 · bar 1 of 13')).toBeTruthy();
    expect(button('Play')).toBeTruthy();
  });
});

/** A series' name in the place dropdown. */
const seriesPlace = (series: number) => `Series ${series} · ${curriculum.series[series - 1].name}`;
/** Opens the place dropdown from the strip's place. */
const openPlaces = () => press(/^Place: /);

test("from series 1 the strip's place opens the program's places, the current marked; choosing series 12 shows its first group, paused", async () => {
  await renderPractice();
  expect(button('Place: Series 1 · bar 1 of 8').props.accessibilityState.expanded).toBe(false);
  await press('Play');
  await openPlaces();
  expect(button('Place: Series 1 · bar 1 of 8').props.accessibilityState.expanded).toBe(true);
  expect(button(seriesPlace(1)).props.accessibilityState.selected).toBe(true);
  expect(button(seriesPlace(12)).props.accessibilityState.selected).toBe(false);
  expect(button('Song · Frère Jacques')).toBeTruthy();
  await press(seriesPlace(12));
  expect(screen.queryByRole('button', { name: seriesPlace(12) })).toBeNull();
  expect(screen.getByText('Series 12 · bar 1 of 4')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 12, song: null, group: 0 });
  expect(button('Play')).toBeTruthy();
});

test("from series 14 choosing Frère Jacques shows the whole song in the kept key and part", async () => {
  await act(() => settings.update({ series: 14, group: 1, songKey: 'G', songPart: 'root-and-fifth' }));
  await renderPractice();
  await openPlaces();
  await press('Song · Frère Jacques');
  expect(screen.getByText('Frère Jacques · bars 1–8 of 8')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0, songKey: 'G', songPart: 'root-and-fifth' });
  expect(button('Key: G')).toBeTruthy();
  expect(button('Part: Root and fifth')).toBeTruthy();
  expect(screen.getByText('The song after series 3: play your part over the melody, in G major')).toBeTruthy();
});

test('choosing series 8 opens its scale card, which starts it', async () => {
  await act(() => settings.update({ series: 2, group: 3 }));
  await renderPractice();
  await openPlaces();
  await press(seriesPlace(8));
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(screen.queryByTestId('measure')).toBeNull();
  await press('Start series 8');
  expect(screen.getByText('Series 8 · bar 1 of 13')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 8, group: 0 });
});

test("on Frère Jacques the song is the place marked, not series 3; choosing series 1 goes through its card into series 1, the song left", async () => {
  await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
  await renderPractice();
  await openPlaces();
  expect(button('Song · Frère Jacques').props.accessibilityState.selected).toBe(true);
  expect(button(seriesPlace(3)).props.accessibilityState.selected).toBe(false);
  await press(seriesPlace(1));
  expect(screen.getByText('The C major scale')).toBeTruthy();
  await press('Start series 1');
  expect(settings.get()).toMatchObject({ series: 1, song: null, group: 0 });
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(screen.queryByTestId('tape')).toBeNull();
});

test('a press outside the places closes them, leaving the place as it was', async () => {
  await act(() => settings.update({ series: 5, group: 2 }));
  await renderPractice();
  await openPlaces();
  await press('Close the places');
  expect(screen.queryByRole('button', { name: seriesPlace(5) })).toBeNull();
  expect(screen.getByText('Series 5 · bar 3 of 4')).toBeTruthy();
});

test('a la carte shows no place dropdown', async () => {
  await act(() => settings.update({ mode: 'a-la-carte' }));
  await render(<PracticeScreen />);
  expect(screen.queryByRole('button', { name: /^Place: / })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Got it' })).toBeNull();
});

test('on series 4 Got it marks it, the button shows it marked, and the place dropdown shows series 4 marked and series 5 not', async () => {
  await act(() => settings.update({ series: 4, group: 1 }));
  await renderPractice();
  expect(button('Got it').props.accessibilityState.selected).toBe(false);
  expect(screen.queryByText('Got it ✓')).toBeNull();
  await press('Got it');
  expect(settings.get().gotIt).toEqual([{ series: 4, song: null }]);
  expect(button('Got it').props.accessibilityState.selected).toBe(true);
  expect(screen.getByText('Got it ✓')).toBeTruthy();
  // A second press leaves it marked, once.
  await press('Got it');
  expect(settings.get().gotIt).toEqual([{ series: 4, song: null }]);
  await openPlaces();
  expect(button(seriesPlace(4)).props.accessibilityState.checked).toBe(true);
  expect(button(seriesPlace(5)).props.accessibilityState.checked).toBeFalsy();
  expect(screen.getAllByText('✓')).toHaveLength(1);
});

test("on Frère Jacques Got it marks the song, not series 3, and the scale card shows no Got it", async () => {
  await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
  await renderPractice();
  await press('Got it');
  expect(settings.get().gotIt).toEqual([{ series: 3, song: SONG }]);
  await openPlaces();
  expect(button('Song · Frère Jacques').props.accessibilityState.checked).toBe(true);
  expect(button(seriesPlace(3)).props.accessibilityState.checked).toBeFalsy();
  await press(seriesPlace(8));
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Got it' })).toBeNull();
});

test('the place dropdown lists series 15 to 19 after series 14, Yankee Doodle after 15 and Ode to Joy after 17; choosing series 18 shows its first bar', async () => {
  await renderPractice();
  await openPlaces();
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
  const from = names.indexOf(seriesPlace(14));
  expect(names.slice(from, from + 8)).toEqual([
    seriesPlace(14),
    seriesPlace(15),
    'Song · Yankee Doodle',
    seriesPlace(16),
    seriesPlace(17),
    'Song · Ode to Joy',
    seriesPlace(18),
    seriesPlace(19),
  ]);
  expect(seriesPlace(15)).toBe('Series 15 · Eighths');
  expect(seriesPlace(19)).toBe('Series 19 · Syncopation');
  await press(seriesPlace(18));
  expect(screen.getByText('Series 18 · bar 1 of 4')).toBeTruthy();
  expect(settings.get()).toMatchObject({ series: 18, song: null, group: 0 });
});

type Note = Phrase['bars'][number][number];

/**
 * Fixes Math.random so the screen's seed gives the later series a group (one bar) whose bar `has` what is looked
 * for, and keeps that group as the place: the group and its phrase.
 */
async function laterSeriesWhere(series: number, has: (bar: Note[]) => boolean) {
  for (let i = 1; i < 200; i++) {
    const groups = seriesGroups(series, Math.floor((i / 200) * 2 ** 31), RANGE);
    const group = groups.findIndex((g) => has(g.phrase.bars[0]));
    if (group < 0) continue;
    random.mockReturnValue(i / 200);
    await act(() => settings.update({ series, group }));
    return { group, phrase: groups[group].phrase };
  }
  throw new Error(`no group of series ${series} has it`);
}

/** Each note's onset in quarter beats, from the bar's start. */
function onsets(bar: Note[]): number[] {
  let beat = 0;
  return bar.map((n) => {
    const at = beat;
    beat += (4 / n.base) * (2 - 0.5 ** n.dots);
    return at;
  });
}

/** The drawn measure's heads of each note of the one-bar phrase, in Oval-4-369 (the scene's heads in its order). */
function headsOfNote(drawn: ReturnType<typeof measure>, phrase: Phrase) {
  const scene = phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines[0].heads;
  expect(scene).toHaveLength(drawn.heads.length);
  return (note: number) => drawn.heads.filter((_, k) => scene[k].note === note);
}

/** A rest after a note, with a note after it. */
const midRest = (bar: Note[]) => bar.findIndex((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null && i < bar.length - 1);

test("on series 16 Play lights each note's heads as it is heard and nothing through a rest, the graph's ball crossing it", async () => {
  const { phrase } = await laterSeriesWhere(16, (bar) => midRest(bar) >= 0);
  await renderPractice();
  const bar = phrase.bars[0];
  const rest = midRest(bar);
  const at = onsets(bar);
  const headsOf = headsOfNote(measure(), phrase);
  await press('Play');
  let elapsed = 0;
  const to = async (beat: number) => {
    await advance(heard(beat) + 20 - elapsed);
    elapsed = heard(beat) + 20;
  };
  const end = at[rest + 1];
  for (const [i, n] of bar.entries()) {
    await to(at[i]);
    if (n.pitch) {
      expect(measure().highlighted).toEqual(headsOf(i));
      continue;
    }
    // Through the rest nothing is lit, and the ball runs on across its beats.
    for (const beat of [at[i], (at[i] + end) / 2, end - 0.1]) {
      if (beat > at[i]) await to(beat);
      expect(measure().highlighted).toEqual([]);
      const graph = rhythmGraph(4);
      expect(graph).toMatchObject({ lit: 0, ball: true });
      expect(graph.playhead).toBeGreaterThanOrEqual(beat - 0.03);
      expect(graph.playhead).toBeLessThan(beat + 0.07);
    }
  }
});

test("on series 19 a tied note's heads are lit from its attack until the next attack, the note it is tied to never on its own", async () => {
  const { phrase } = await laterSeriesWhere(19, (bar) => bar.some((n) => n.tie));
  await renderPractice();
  const bar = phrase.bars[0];
  const tied = bar.findIndex((n) => n.tie);
  const at = onsets(bar);
  const headsOf = headsOfNote(measure(), phrase);
  expect(headsOf(tied)).not.toEqual(headsOf(tied + 1));
  await press('Play');
  let elapsed = 0;
  for (const beat of [at[tied], at[tied + 1], at[tied + 2] - 0.05]) {
    await advance(heard(beat) + 20 - elapsed);
    elapsed = heard(beat) + 20;
    expect(measure().highlighted).toEqual(headsOf(tied));
  }
  await advance(heard(at[tied + 2]) + 20 - elapsed);
  expect(measure().highlighted).toEqual(headsOf(tied + 2));
});

test("a tap on a rest's place on series 16's measure goes into Manual Touch on the nearest note, sounding and lighting it", async () => {
  const { phrase } = await laterSeriesWhere(16, (bar) => bar.some((n) => n.pitch === null));
  await renderPractice();
  const drawn = measure();
  const headsOf = headsOfNote(drawn, phrase);
  const scene = phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines[0].heads;
  const rests = [...drawn.xml.matchAll(/<path class="rest"[^>]*transform="translate\(([-\d.]+) /g)].map((m) => Number(m[1]));
  expect(rests.length).toBeGreaterThan(0);
  for (const x of rests) {
    // The note whose head is nearest the rest.
    const nearest = drawn.heads.reduce((a, b, k) => (Math.abs(b - x) < Math.abs(drawn.heads[a] - x) ? k : a), 0);
    const note = scene[nearest].note;
    play.mockClear();
    await fireEvent(button(/^Series 16 · bar \d of 4:/), 'pressIn', tapAt((x - drawn.left) * drawn.scale));
    expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
    expect(measure().highlighted).toEqual(headsOf(note));
    expect(measure().highlighted.length).toBeGreaterThan(0);
    expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', midiNumber(phrase.bars[0][note].pitch!))), undefined]]);
  }
});

test("a la carte the rhythm row offers the later series' rhythm types: each draws its exercise, is kept, selects alone and fixes the note count", async () => {
  const types: [ExerciseParams['rhythmType'], string][] = [
    ['eighths', 'Eighths'],
    ['rests', 'With rests'],
    ['dotted', 'Dotted'],
    ['sixteenths', 'Sixteenths'],
    ['syncopated', 'Syncopation'],
  ];
  const chips = ['Whole', 'Half', 'Quarter', 'Beamed eighths', ...types.map(([, label]) => label)];
  await renderAlaCarte();
  await press(/^Exercise: /);
  for (const [rhythmType, label] of types) {
    const before = measure().xml;
    await press(label);
    const params: ExerciseParams = { ...FOUR_EIGHTHS, rhythm: 'quarter', rhythmType };
    expect(settings.get().alaCarte).toEqual(params);
    expect(measure().xml).not.toEqual(before);
    for (const chip of chips) expect(button(chip).props.accessibilityState.selected).toBe(chip === label);
    expect(button('Fewer notes').props.accessibilityState).toMatchObject({ disabled: true });
    expect(button('More notes').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('= one 4/4 bar')).toBeTruthy();
    // Folded, the banner's words name the rhythm type.
    await press('Fold the rows');
    await press(`Exercise: Oval-4-369, ${paramsInWords(params)}`);
  }
  expect(paramsInWords(settings.get().alaCarte)).toMatch(/syncopation$/);
  await press('Quarter');
  expect(settings.get().alaCarte).toEqual({ ...FOUR_EIGHTHS, rhythm: 'quarter' });
  for (const chip of chips) expect(button(chip).props.accessibilityState.selected).toBe(chip === 'Quarter');
  expect(button('Fewer notes').props.accessibilityState.disabled).toBeFalsy();
  expect(button('More notes').props.accessibilityState.disabled).toBeFalsy();
});
/** The PitchOct's drawing, or none where it is not drawn. */
const pitchOct = () => (screen.queryByTestId('touch')?.props as Drawn | undefined)?.xml;
/** What is pressed, set and ringed on the PitchOct, drawn over it. */
const pitchOctMarks = () => (screen.getByTestId('touch-marks').props as Drawn).xml;
/** The PitchOct's buttons' pitch classes and its strings' Cs, as drawn. */
function pitchOctParts(): { buttons: number[]; strings: number[] } {
  const xml = pitchOct() ?? '';
  return {
    buttons: [...xml.matchAll(/<g id="pitch-oct-(\d+)"/g)].map((m) => Number(m[1])),
    strings: [...xml.matchAll(/<g id="pitch-oct-string-(\d+)"/g)].map((m) => Number(m[1])),
  };
}
const PORTRAIT = { width: 360, height: 640 };

test("with Touch chosen on a 360 by 640 phone the strip is the PitchOct in two rows across the window's width, twelve buttons over its strings mirrored, 3 4 5 6 5 4 3, not a fingering picture", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(button('Instrument: Touch')).toBeTruthy();
    expect(screen.queryByTestId('fingering')).toBeNull();
    expect(screen.queryByTestId('touch-turn')).toBeNull();
    const { buttons, strings } = pitchOctParts();
    expect([...buttons].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, pc) => pc));
    expect(strings).toEqual([48, 60, 72, 84, 72, 60, 48]);
    expect((screen.getByTestId('touch').props as { width: number }).width).toBe(PORTRAIT.width);
  });
});

// ---- Room for the PitchOct (session 95) -------------------------------------

/** The round of the transport's button with this name: its width and height. */
function transportRound(name: string) {
  const { width, height } = StyleSheet.flatten(button(name).props.style) as { width: number; height: number };
  return { width, height };
}
/** The transport row's vertical padding. */
const transportPadding = () => {
  let view = button('Next').parent;
  while (view && StyleSheet.flatten(view.props.style)?.flexDirection !== 'row') view = view.parent;
  return (StyleSheet.flatten(view!.props.style) as { paddingVertical: number }).paddingVertical;
};

test('with Touch in portrait no rhythm graph is drawn under the bars and the transport is smaller; with the piano and the mandolin both are as before', async () => {
  for (const [instrument, graph] of [['touch', false], ['piano', true], ['mandolin', true]] as const) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      await renderPractice();
      expect(drawnSvg('measure')).toBeDefined();
      expect(drawnSvg('rhythm-graph') !== undefined).toBe(graph);
      expect(transportRound('Next')).toEqual(graph ? { width: 48, height: 48 } : { width: 40, height: 40 });
      expect(transportRound('Play')).toEqual(graph ? { width: 64, height: 64 } : { width: 52, height: 52 });
      expect(transportPadding()).toBe(graph ? 12 : 6);
      await screen.unmount();
    });
  }
});

test("with Touch in portrait a song's tape draws its line alone, no graph and no ticks; with the piano its graph is drawn", async () => {
  for (const [instrument, graph] of [['touch', false], ['piano', true]] as const) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument, song: null }));
      await renderSong();
      expect(staves()).toEqual(['tape-line']);
      expect(drawnSvg('tape-graph') !== undefined).toBe(graph);
      if (graph) expect(tapeGraph().cues.length).toBeGreaterThan(0);
      await screen.unmount();
    });
  }
});

test('with Touch in portrait the count-in digit counts 1 to 4 over the bars, as high as the staff', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(digit()).toBeNull();
    await press('Play');
    let elapsed = 0;
    const to = async (ms: number) => {
      await advance(ms - elapsed);
      elapsed = ms;
    };
    for (const count of [1, 2, 3, 4]) {
      await to(heard(count - 1 - IN) + 20);
      await to(heard(count - 1 - IN) + 40);
      expect(digit()).toMatchObject({ count, left: 0, width: drawnSvg('measure')!.width });
      expect(digit()!.fontSize).toBeCloseTo(drawnSvg('measure')!.height, 6);
    }
    expect(drawnSvg('rhythm-graph')).toBeUndefined();
  });
});

// The whole portrait screen fits 360 by 640 since session 99: see "the compact portrait screen" below.
test('with Touch on a 360 by 640 phone the PitchOct is drawn at its hexagon face\'s height, no more than 20 taller than session 95\'s, every hexagon at least 48 wide and every string at least 44 by 56', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    const { xml, width, height } = screen.getByTestId('touch').props as Drawn;
    const [, , frameWidth, frameHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    const scale = width / frameWidth;
    expect(height).toBeCloseTo(frameHeight * scale, 6);
    // The face's own height at the column's width: no taller than session 95's two rows and strings by more than 20.
    const face = pitchOctLayout(PORTRAIT.width);
    expect(frameHeight - PRESSED_STROKE).toBeCloseTo(face.height, 3);
    expect(height).toBeLessThanOrEqual((3 + 2 / 5) * 62 + 20);
    expect(face.hexWidth * scale).toBeGreaterThanOrEqual(48);
    const strings = [...xml.matchAll(/<g id="pitch-oct-string-\d+" transform="[^"]+"><rect x="0" y="0" width="([^"]+)" height="([^"]+)"/g)];
    expect(strings).toHaveLength(7);
    for (const [, w, h] of strings) {
      expect(Number(w) * scale).toBeGreaterThanOrEqual(44);
      expect(Number(h) * scale).toBeGreaterThanOrEqual(56);
    }
  });
});

// ---- The compact portrait screen (session 99) ---------------------------------

/** A style's own size: its height, line height, gap and vertical padding, flattened. */
const sized = (style: unknown) =>
  StyleSheet.flatten(style as object) as {
    height?: number;
    lineHeight?: number;
    gap?: number;
    padding?: number;
    paddingVertical?: number;
  };
/** The view a host element sits in whose style has `gap`. */
function withGap(element: ReturnType<typeof button>) {
  let view = element.parent;
  while (view && sized(view.props.style)?.gap === undefined) view = view.parent;
  return sized(view!.props.style);
}

/**
 * The portrait screen's height by its styles' own sizes: the description line, the chips' line, the staff with its
 * padding and graph (or the song's tape), the instruction, the PitchOct or the fingering picture, and the transport.
 */
function portraitHeight() {
  const description = sized(screen.getByTestId('description').props.style).height!;
  const chips = sized(screen.getByTestId('chips').props.style).height!;
  const tape = screen.queryByTestId('tape');
  let staff: number;
  if (tape) staff = sized(tape.props.style).height!;
  else {
    const box = sized(screen.getByTestId('measure-box').props.style);
    staff = 2 * (box.paddingVertical ?? box.padding ?? 0) + drawnSvg('measure')!.height + (drawnSvg('rhythm-graph')?.height ?? 0);
  }
  const instruction = sized(screen.getByTestId('instruction').props.style).lineHeight!;
  const strip = (drawnSvg('touch') ?? drawnSvg('fingering'))!.height;
  const transport =
    2 * transportPadding() + transportRound('Play').height + withGap(button('Play')).gap! + sized(screen.getByText('Speed').props.style).lineHeight!;
  return description + chips + staff + instruction + strip + transport;
}

test('in portrait the chips are on one line under the description: the instrument, the metronome, the place, Got it, Part and Key', async () => {
  await onWindow(PORTRAIT, async () => {
    await renderSong();
    const chips = screen.getByTestId('chips');
    expect(chips.props.horizontal).toBe(true);
    for (const name of ['Instrument: Piano', /^Metronome (on|off)$/, /^Place: /, 'Got it', /^Part: /, /^Key: /]) {
      expect(within(chips).getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.getByText("Frère Jacques")).toBeTruthy();
  });
});

test.each(['touch', 'piano'] as const)(
  'on a 360 by 640 phone with %s the description, the chips, the staff or the tape, the instruction, the strip and the transport fit',
  async (instrument) => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      for (const open of [renderQuarters, renderSong]) {
        await open();
        expect(portraitHeight()).toBeLessThanOrEqual(PORTRAIT.height);
        await screen.unmount();
      }
    });
  },
);

/** The emoji the transport drew before session 99. */
const TRANSPORT_EMOJI = /[⟲⏮▶❚⏭⏸]/;

test.each([
  ['portrait', 'piano'],
  ['portrait', 'touch'],
  ['landscape', 'piano'],
] as const)('in %s with the %s every transport button draws its SVG icon and no emoji, keeping its name; Play turns to Pause while playing', async (orientation, instrument) => {
  await onWindow(orientation === 'portrait' ? PORTRAIT : LANDSCAPE, async () => {
    await act(() => settings.update({ instrument }));
    await renderPractice();
    const icons: [string | RegExp, string][] = [
      [/^Passes: /, 'transport-passes'],
      ['Back', 'transport-back'],
      ['Play', 'transport-play'],
      ['Next', 'transport-next'],
    ];
    for (const [name, testID] of icons) {
      const round = button(name);
      const icon = within(round).getByTestId(testID).props as Drawn;
      expect(icon.xml).toMatch(/^<svg [^>]*viewBox="0 0 24 24"/);
      // Half the round's width, at session 95's sizes.
      expect(icon.width).toBe(transportRound(typeof name === 'string' ? name : 'Passes: ∞').width / 2);
    }
    expect(button('Back').props.accessibilityHint).toBe('Hold to go to the first bars');
    expect(button('Speed 1x')).toBeTruthy();
    expect(screen.queryByText(TRANSPORT_EMOJI)).toBeNull();
    await press('Play');
    expect(screen.queryByTestId('transport-play')).toBeNull();
    expect(within(button('Pause')).getByTestId('transport-pause')).toBeTruthy();
    expect(screen.getByText('Pause')).toBeTruthy();
    expect(screen.queryByText(TRANSPORT_EMOJI)).toBeNull();
    await press('Pause');
    expect(within(button('Play')).getByTestId('transport-play')).toBeTruthy();
  });
});

test('with Touch chosen on a 640 by 360 phone the strip says to turn the phone to portrait, and draws no PitchOct', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(pitchOct()).toBeUndefined();
    expect(screen.queryByTestId('fingering')).toBeNull();
    expect(screen.getByTestId('touch-turn').props.children).toBe('Turn the phone to portrait to play Touch');
  });
});

test("Touch sounds and preloads the piano's bank", async () => {
  await act(() => settings.update({ instrument: 'touch' }));
  await renderPractice();
  expect(preload.mock.calls).toContainEqual([bankSamples('piano')]);
  await press('Play');
  const written = midiNumber(fixedExercise().bars[0][0].pitch!);
  const { sample, rate } = bankSample('piano', written);
  expect(rounded(play.mock.calls)).toContainEqual([sample, rate, IN]);
});

test("Touch's faces are offered in the instrument list with Touch chosen, and each redraws the PitchOct", async () => {
  await renderPractice();
  await press('Instrument: Piano');
  expect(button('Touch')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Letters' })).toBeNull();
  await press('Touch');
  expect(settings.get().instrument).toBe('touch');
  // Heads on a staff by default: one staff of the pack across the hexagons.
  const xml = () => pitchOct()!;
  expect(xml()).toMatch(/<line class="line"/);
  const faces: [string, (svg: string) => boolean][] = [
    ['Letters', (svg) => svg.includes('class="colour"') && !svg.includes('class="line"')],
    ['Large heads', (svg) => !svg.includes('class="colour"') && !svg.includes('class="line"')],
    ['Heads on a staff', (svg) => svg.includes('class="line"') && !svg.includes('class="colour"')],
  ];
  for (const [name, drawn] of faces) {
    await press('Instrument: Touch');
    expect(button('Touch').props.accessibilityState).toMatchObject({ selected: true });
    await press(name);
    expect(drawn(xml())).toBe(true);
    await press('Instrument: Touch');
    expect(button(name).props.accessibilityState).toMatchObject({ selected: true });
    await press('Instrument: Touch');
  }
  expect(settings.get().touchFace).toBe('staff');
});

test("on a 640 by 360 phone Touch's faces are still chosen in the sheet", async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ instrument: 'touch', series: 5, group: 2 }));
    await renderPractice();
    await press('Instrument: Touch');
    expect(sheetTitle()).toBe('Instrument');
    await press('Letters');
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(settings.get().touchFace).toBe('letters');
  });
});

test("under Touch every part of a song is offered, and Yankee Doodle's melody in G is drawn on the PitchOct", async () => {
  // Mary had a little lamb in G: the Part chip steps through all four parts, as for any instrument.
  await act(() => settings.update({ instrument: 'touch', series: 7, song: MARY, group: 0, songKey: 'G', songPart: 'root' }));
  await onWindow(PORTRAIT, async () => {
    await renderPractice();
    for (const [caption, next] of [
      ['Root', 'root-and-fifth'],
      ['Root and fifth', 'roots'],
      ['Roots (I, IV, V)', 'melody'],
      ['Melody', 'root'],
    ] as const) {
      await press(`Part: ${caption}`);
      expect(settings.get().songPart).toBe(next);
    }
    await screen.unmount();
  });
  // Yankee Doodle's melody in G, B3 to C5, which session 81's strip could not hold.
  await act(() => settings.update({ series: 15, song: 'yankee-doodle', songKey: 'G', songPart: 'melody' }));
  await onWindow(PORTRAIT, async () => {
    await renderPractice();
    expect(button('Part: Melody')).toBeTruthy();
    expect(pitchOctParts().strings).toEqual([48, 60, 72, 84, 72, 60, 48]);
    expect(screen.queryByTestId('touch-turn')).toBeNull();
  });
});

/** Series 7's pass at 1x, in seconds: its count-in, then two bars of four quarters. */
const SCALE_PASS = IN + 8;
/** Milliseconds from Play to when beat `beat` of the pass `pass` (from 0) of series 7 is heard. */
const scaleHeard = (pass: number, beat: number) => LEAD * 1000 + (pass * SCALE_PASS + IN + beat) * 1000;
/** Series 7's notes, written, in order: the C major scale. */
const SCALE = () => fixedExercise(7).bars.flat().map((n) => midiNumber(n.pitch!));
/** Whether the fingering picture marks a note: a pressed key or a fret's mark. */
const fingeringMarked = () => {
  const { xml } = screen.getByTestId('fingering').props as { xml: string };
  return xml.includes(`fill="${KEY_COLOURS.pressed}"`) || /<circle id="fret-/.test(xml);
};
/** The PitchOct's buttons and strings ringed as the hint, by their ids (a pitch class, or string-<its C>). */
const touchHinted = () =>
  pitchOctMarks()
    .split('<g id="pitch-oct-')
    .slice(1)
    .filter((cell) => cell.includes('class="hint"'))
    .map((cell) => cell.slice(0, cell.indexOf('"')));
/**
 * A written pitch's ring on the PitchOct: its pitch class's button, and every cell of its octave's string (the highest
 * has one) only where that octave is not the one set, C4 at first.
 */
const ringFor = (midi: number, set = 60) => {
  const octave = midi - (midi % 12);
  return [String(midi % 12), ...(octave === set ? [] : Array(octave >= 84 ? 1 : 2).fill(`string-${octave}`))];
};
/**
 * From just after beat `beat` of Listen's bars is heard, on to just after Your turn's first beat is heard: a second at
 * a time, so the screen renders Your turn's pass before its frames tick it.
 */
async function toYourTurn(beat: number) {
  for (let left = scaleHeard(1, 0) - scaleHeard(0, beat); left > 0; left -= 1000) await advance(Math.min(1000, left));
}

test.each(['piano', 'mandolin'] as const)(
  'on the %s the fingering marks the note heard in Listen, and nothing through Your turn',
  async (instrument) => {
    await act(() => settings.update({ instrument }));
    await renderQuarters();
    await press('Play');
    for (let beat = 0; beat < 8; beat++) {
      await advance(scaleHeard(0, beat) + 20 - (beat === 0 ? 0 : scaleHeard(0, beat - 1) + 20));
      expect(instruction().props.children).toBe('Listen');
      expect(fingeringMarked()).toBe(true);
      if (instrument === 'piano') expect(pressedKeys()).toEqual([SCALE()[beat]]);
    }
    await toYourTurn(7);
    for (let beat = 0; beat < 8; beat++) {
      if (beat > 0) await advance(1000);
      expect(instruction().props.children).toBe('Your turn');
      expect(measure().highlighted).toHaveLength(1);
      expect(fingeringMarked()).toBe(false);
    }
    // Paused in Your turn, still nothing.
    await press('Pause');
    expect(fingeringMarked()).toBe(false);
  },
);

test("under Touch the PitchOct rings the note heard's button in Listen, its string only when its octave is not the one set, and in Your turn, Hinted, the next note's string alone", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    await press('Play');
    await advance(scaleHeard(0, 3) + 20);
    expect(instruction().props.children).toBe('Listen');
    // F4, in C4-B4, the octave set at first: its button alone.
    expect(SCALE()[3]).toBe(65);
    expect(touchHinted()).toEqual(['5']);
    // With C5-B5 set, F4's string is ringed too, and the set string is drawn set.
    await fingerDown(1, 'string-72');
    await fingerUp(1, 'string-72');
    expect(touchHinted()).toEqual(['5', 'string-60', 'string-60']);
    expect(touchHinted()).toEqual(ringFor(65, 72));
    // The set string's dark fill (touch.ts's SET_FILL), on both its cells and nowhere else.
    const set = pitchOctMarks()
      .split('<g id="pitch-oct-')
      .slice(1)
      .filter((cell) => cell.includes('fill="#6f5a3a"'))
      .map((cell) => cell.slice(0, cell.indexOf('"')));
    expect(set).toEqual(['string-72', 'string-72']);
    await toYourTurn(3);
    expect(instruction().props.children).toBe('Your turn');
    expect(measure().highlighted).toHaveLength(1);
    // The octave Hinted by default: the next note, C4, is off C5-B5, so its string alone is ringed.
    expect(touchHinted()).toEqual(['string-60', 'string-60']);
  });
});

test("a tap on the pass's words changes Listen to Your turn and back, stopping what is playing, and Play plays the pass chosen", async () => {
  await renderQuarters();
  const words = () => instruction().props.children;
  /** Advances the fake clock `ms` a second at a time, so each pass is rendered before its frames tick it. */
  const along = async (ms: number) => {
    for (let left = ms; left > 0; left -= 1000) await advance(Math.min(1000, left));
  };
  // Stopped: each tap changes the pass, and nothing plays.
  expect(words()).toBe('Listen');
  await press('Listen');
  expect(words()).toBe('Your turn');
  await press('Your turn');
  expect(words()).toBe('Listen');
  await press('Listen');
  expect(button('Play')).toBeTruthy();
  // Play plays Your turn, then the loop carries on into Listen.
  await press('Play');
  await along(scaleHeard(0, 0) + 20);
  expect(words()).toBe('Your turn');
  expect(button('Pause')).toBeTruthy();
  await along(scaleHeard(1, 0) - scaleHeard(0, 0));
  expect(words()).toBe('Listen');
  // Playing Listen, a tap stops it, every sound it set cancelled, on Your turn.
  await press('Listen');
  expect(button('Play')).toBeTruthy();
  expect(words()).toBe('Your turn');
  expect(cancels.every((cancel) => cancel.mock.calls.length > 0)).toBe(true);
  // Playing Your turn, a tap stops it on Listen, and Play plays Listen: its first note sounds.
  await press('Play');
  await along(scaleHeard(0, 1));
  expect(words()).toBe('Your turn');
  await press('Your turn');
  expect(button('Play')).toBeTruthy();
  expect(words()).toBe('Listen');
  play.mockClear();
  await press('Play');
  await along(scaleHeard(0, 0) + 20);
  expect(words()).toBe('Listen');
  expect(play.mock.calls.length).toBeGreaterThan(0);
});

test("under Touch through a Listen pass the PitchOct's drawing is given to the screen once, and the ring is on each note's button at that note's time", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    const drawings = new Set([pitchOct()]);
    await press('Play');
    for (let beat = 0; beat < 8; beat++) {
      // Just before the note is heard the ring is still on the note before (the first note's, before the first).
      await advance(scaleHeard(0, beat) - 20 - (beat === 0 ? 0 : scaleHeard(0, beat - 1) + 20));
      expect(touchHinted()).toEqual(ringFor(SCALE()[Math.max(0, beat - 1)]));
      await advance(40);
      expect(instruction().props.children).toBe('Listen');
      expect(touchHinted()).toEqual(ringFor(SCALE()[beat]));
      drawings.add(pitchOct());
    }
    expect(drawings.size).toBe(1);
  });
});

test("under Touch a tap in Your turn goes into Manual Touch and rings the tapped note's button, its string only off the octave set", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    const drawn = measure();
    await press('Play');
    await advance(scaleHeard(0, 0) + 20);
    await toYourTurn(0);
    expect(touchHinted()).toEqual([]);
    await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads[5] - drawn.left) * drawn.scale));
    expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
    expect(touchHinted()).toEqual(ringFor(SCALE()[5]));
  });
});

/** A cell's place on the PitchOct's drawing, by its id: a button's hexagon's centre, a string's top left. */
function pitchOctPlace(cell: string): { x: number; y: number } {
  const [, x, y] = pitchOct()!.match(new RegExp(`<g id="pitch-oct-${cell}" transform="translate\\(([-\\d.]+) ([-\\d.]+)\\)"`))!;
  return { x: Number(x), y: Number(y) };
}
/**
 * A finger's touch event on the PitchOct, as the platform gives it: its identifier, and its place in pixels from the
 * PitchOct's top left, a little inside a cell by its id (a pitch class, or string-<its C>), or at a point of the
 * drawing.
 */
function pitchOctTouch(id: number, cell: string | { x: number; y: number }) {
  const { xml, width } = screen.getByTestId('touch').props as Drawn & { width: number };
  const [left, top, frame] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const inside = 5;
  const { x, y } = typeof cell === 'string' ? pitchOctPlace(cell) : { x: cell.x - inside, y: cell.y - inside };
  const pixels = width / frame;
  return {
    nativeEvent: {
      changedTouches: [
        { identifier: id, locationX: (x + inside - left) * pixels, locationY: (y + inside - top) * pixels },
      ],
    },
  };
}
type PitchOctPoint = Parameters<typeof pitchOctTouch>[1];
const fingerDown = (id: number, cell: PitchOctPoint) => fireEvent(screen.getByTestId('pitchOct'), 'touchStart', pitchOctTouch(id, cell));
const fingerUp = (id: number, cell: PitchOctPoint) => fireEvent(screen.getByTestId('pitchOct'), 'touchEnd', pitchOctTouch(id, cell));
/** The PitchOct's cells drawn pressed, by their ids: the pressed colour's heavier outline. */
const pitchOctPressed = () =>
  pitchOctMarks()
    .split('<g id="pitch-oct-')
    .slice(1)
    .filter((cell) => cell.includes(`stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"`))
    .map((cell) => cell.slice(0, cell.indexOf('"')));
/** Each held note as the port was given it: its sample and rate. */
const held = () => hold.mock.calls.map(([sample, rate]) => [sample, rate]);
const heldNote = (instrument: string, midi: number) => {
  const { sample, rate } = bankSample(instrument, midi);
  return [sample, rate];
};

test("under Touch a button alone strikes a piano note in C4 at once, and lifting it stops it; the guitar's bank is preloaded", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(preload.mock.calls).toContainEqual([Object.values(BANKS.guitar)]);
    await fingerDown(1, '4');
    expect(held()).toEqual([heldNote('piano', 64)]);
    // Held through the port at once: no play, and none with a delay.
    expect(play).not.toHaveBeenCalled();
    await fingerUp(1, '4');
    expect(stops[0]).toHaveBeenCalledTimes(1);
  });
});

test('under Touch a string tapped and then a button strikes the note in that octave, the octave staying set', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    await fingerDown(1, 'string-48');
    await fingerUp(1, 'string-48');
    expect(held()).toEqual([]);
    await fingerDown(2, '7');
    expect(held()).toEqual([heldNote('piano', 55)]);
    expect(play).not.toHaveBeenCalled();
    await fingerUp(2, '7');
    await fingerDown(3, '0');
    expect(held()).toEqual([heldNote('piano', 55), heldNote('piano', 48)]);
  });
});

test('under Touch a button touched while another on its side is held is ignored', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    // E and D, both left of the seam: one thumb.
    await fingerDown(1, '4');
    await fingerDown(2, '2');
    expect(held()).toEqual([heldNote('piano', 64)]);
    expect(pitchOctPressed()).toEqual(['4']);
    await fingerUp(2, '2');
    expect(stops[0]).not.toHaveBeenCalled();
  });
});

test('under Touch a tap at each hexagon\'s centre strikes its pitch class, in C4', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    for (let pc = 0; pc < 12; pc++) {
      hold.mockClear();
      await fingerDown(pc + 1, pitchOctPlace(String(pc)));
      expect(held()).toEqual([heldNote('piano', 60 + pc)]);
      await fingerUp(pc + 1, pitchOctPlace(String(pc)));
    }
  });
});

test('under Touch a tap in the seam between A# and B strikes the nearer, and one in an empty corner nothing', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    const [aSharp, b] = [pitchOctPlace('10'), pitchOctPlace('11')];
    const along = (t: number) => ({ x: aSharp.x + t * (b.x - aSharp.x), y: aSharp.y + t * (b.y - aSharp.y) });
    await fingerDown(1, along(0.52));
    expect(held()).toEqual([heldNote('piano', 71)]);
    await fingerUp(1, along(0.52));
    hold.mockClear();
    await fingerDown(2, along(0.48));
    expect(held()).toEqual([heldNote('piano', 70)]);
    await fingerUp(2, along(0.48));
    hold.mockClear();
    // The drawing's top left and top right corners, beyond every hexagon's reach.
    const width = Number(pitchOct()!.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)![1]);
    for (const corner of [{ x: 0, y: 0 }, { x: width - 5, y: 0 }]) {
      await fingerDown(3, corner);
      expect(held()).toEqual([]);
      await fingerUp(3, corner);
    }
    expect(pitchOctPressed()).toEqual([]);
  });
});

test('under Touch each held button and string is drawn pressed, and nothing once lifted', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(pitchOctPressed()).toEqual([]);
    // G by the right thumb, C5-B5's left cell by the left.
    await fingerDown(1, '7');
    await fingerDown(2, 'string-72');
    expect(pitchOctPressed()).toEqual(['7', 'string-72', 'string-72']);
    await fingerUp(2, 'string-72');
    expect(pitchOctPressed()).toEqual(['7']);
    await fingerUp(1, '7');
    expect(pitchOctPressed()).toEqual([]);
  });
});

test("Touch's modes are offered in the instrument list with Touch chosen, each with what it is like, Strike chosen at first, and the mode chosen is kept", async () => {
  const STRIKE = 'Strike (like a piano, one note at a time)';
  const PLUCK = 'Pluck (like a unitar: fret a note, pluck a string)';
  const STRUM = 'Strum (like a guitar: fret a chord, strum it)';
  await renderPractice();
  await press('Instrument: Piano');
  expect(screen.queryByRole('button', { name: PLUCK })).toBeNull();
  await press('Touch');
  await press('Instrument: Touch');
  for (const name of [STRIKE, PLUCK, STRUM]) {
    expect(button(name).props.accessibilityState).toMatchObject({ selected: name === STRIKE });
  }
  expect(screen.queryByRole('button', { name: / mode$/ })).toBeNull();
  await press(STRUM);
  expect(settings.get().touchMode).toBe('guitar-chords');
  await press('Instrument: Touch');
  expect(button(STRUM).props.accessibilityState).toMatchObject({ selected: true });
  expect(button(STRIKE).props.accessibilityState).toMatchObject({ selected: false });
});

test('under Touch in Pluck a held button frets and a string plucks its note from the guitar bank', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
    await renderPractice();
    // G by the right thumb, C3-B3's left cell by the left.
    await fingerDown(1, '7');
    expect(held()).toEqual([]);
    await fingerDown(2, 'string-48');
    await fingerUp(2, 'string-48');
    expect(held()).toEqual([heldNote('guitar', 55)]);
    expect(stops[0]).not.toHaveBeenCalled();
    await fingerUp(1, '7');
    expect(stops[0]).toHaveBeenCalledTimes(1);
  });
});

test('under Touch in Strum a chord is fretted and drawn pressed, plucked by a string from the guitar bank, and cleared; the next pluck ends it', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar-chords' }));
    await renderPractice();
    // C, E and G fretted, each tapped and lifted: drawn pressed, and nothing sounds.
    for (const [id, cell] of ['0', '4', '7'].entries()) {
      await fingerDown(id, cell);
      await fingerUp(id, cell);
    }
    expect([...pitchOctPressed()].sort()).toEqual(['0', '4', '7']);
    expect(held()).toEqual([]);
    // E tapped again is taken off.
    await fingerDown(3, '4');
    await fingerUp(3, '4');
    expect([...pitchOctPressed()].sort()).toEqual(['0', '7']);
    await fingerDown(3, '4');
    await fingerUp(3, '4');
    // Strummed on C3-B3: the chord sounds together and the frets clear.
    await fingerDown(4, 'string-48');
    expect(held()).toEqual([heldNote('guitar', 48), heldNote('guitar', 55), heldNote('guitar', 52)]);
    expect(play).not.toHaveBeenCalled();
    await fingerUp(4, 'string-48');
    expect(pitchOctPressed()).toEqual([]);
    for (const stop of stops) expect(stop).not.toHaveBeenCalled();
    // A second chord, A alone on C5-B5, ends the first.
    await fingerDown(5, '9');
    await fingerDown(6, 'string-72');
    expect(held().at(-1)).toEqual(heldNote('guitar', 81));
    for (const stop of stops.slice(0, 3)) expect(stop).toHaveBeenCalledTimes(1);
  });
});

test('under Touch playing the PitchOct in Your turn grades nothing: the pass, the words and the hint are as they were', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    await press('Play');
    await advance(scaleHeard(0, 0) + 20);
    await toYourTurn(0);
    const before = { highlighted: measure().highlighted, plays: play.mock.calls.length };
    await fingerDown(1, '0');
    await fingerUp(1, '0');
    expect(held()).toEqual([heldNote('piano', 60)]);
    expect(instruction().props.children).toBe('Your turn');
    expect(screen.queryByText(MANUAL_TOUCH)).toBeNull();
    expect(measure().highlighted).toEqual(before.highlighted);
    expect(play.mock.calls.length).toBe(before.plays);
    expect(touchHinted()).toEqual([]);
  });
});

test('a tap in Your turn goes into Manual Touch and marks the tapped note', async () => {
  await renderQuarters();
  const drawn = measure();
  await press('Play');
  await advance(scaleHeard(0, 0) + 20);
  await toYourTurn(0);
  expect(instruction().props.children).toBe('Your turn');
  expect(fingeringMarked()).toBe(false);
  await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads[5] - drawn.left) * drawn.scale));
  expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
  expect(pressedKeys()).toEqual([SCALE()[5]]);
});

/** The widths of the tape line's bars, in pixels, from one bar line to the next (each bar after the first). */
function tapeBars(): number[] {
  const line = measure('tape-line');
  const barLines = [...line.xml.matchAll(/<line x1="([-\d.e]+)" y1="[^"]+" x2="([-\d.e]+)"/g)]
    .filter((m) => m[1] === m[2])
    .map((m) => Number(m[1]));
  return barLines.slice(1).map((x, i) => (x - barLines[i]) * line.scale);
}

test.each(songs.map((song) => [song.title, song] as const))(
  'on a 360 by 640 phone %s, every part, keeps its widest bar in the room right of the playhead: one full bar ahead',
  async (_, song) => {
    const room = (1 - PLAYHEAD_SHARE) * Math.min(PORTRAIT.width, COLUMN_PIXELS);
    await onWindow(PORTRAIT, async () => {
      for (const songPart of songParts(song.id)) {
        await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey: 'C', songPart }));
        await renderPractice();
        const bars = tapeBars();
        expect(bars.length).toBeGreaterThan(0);
        expect({ part: songPart, widest: Math.max(...bars) <= room + 1e-6 }).toEqual({ part: songPart, widest: true });
        await screen.unmount();
      }
    });
  },
);

test("on a 640 by 360 phone a song's tape keeps its two-bar spacing", async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 15, song: 'yankee-doodle', group: 0, songKey: 'C', songPart: 'melody' }));
    await renderPractice();
    const { phrase } = wholeSong('yankee-doodle', 'C', 'melody');
    expect(measure('tape-line').xml).toBe(tapeOf(BUNDLED_PACKS[1].notation, phrase, TWO_BAR_SPACING).svg);
  });
});

/** A tape's drawing's width, in its own units. */
const tapeUnits = (xml: string) => Number(xml.match(/viewBox="([^"]+)"/)![1].split(' ')[2]);

test("on a 360 by 640 phone Yankee Doodle's melody, the widest bars of any song, keeps two bars' spacing, its staff at one height", async () => {
  await onWindow(PORTRAIT, async () => {
    // Series 15's measure, then its song: a semitone is the same height on both.
    await act(() => settings.update({ series: 15, song: null, group: 0 }));
    await renderPractice();
    const { scale } = measure();
    await act(() => settings.update({ series: 15, song: 'yankee-doodle', group: 0, songKey: 'C', songPart: 'melody' }));
    const line = measure('tape-line');
    expect(line.scale).toBeCloseTo(scale, 9);
    // Its widest bar already fits right of the playhead, so it is set no closer.
    const { phrase } = wholeSong('yankee-doodle', 'C', 'melody');
    expect(tapeUnits(line.xml)).toBeCloseTo(tapeUnits(tapeOf(BUNDLED_PACKS[1].notation, phrase, TWO_BAR_SPACING).svg), 9);
  });
});

test('songSpacing is two bars\' spacing where the widest bar fits, and else as close as it must be and no closer', () => {
  const notation = BUNDLED_PACKS[1].notation;
  // Frère Jacques's root: long notes, whose bars close up with the spacing (a bar of eighths does not).
  const { phrase } = songIn();
  const widest = (spacing: number) =>
    Math.max(...phrase.bars.map((bar) => phraseScene(notation, { ...phrase, bars: [bar] }, Infinity, spacing).lines[0].width));
  const pad = 2 * notation.staff.semitonesPerStaffSpace;
  const atTwoBars = widest(TWO_BAR_SPACING) + pad;
  expect(songSpacing(notation, phrase, atTwoBars)).toBe(TWO_BAR_SPACING);
  expect(songSpacing(notation, phrase, 2 * atTwoBars)).toBe(TWO_BAR_SPACING);
  // Room halfway between the widest bar as close as its notes can stand and at two bars' spacing: set closer, the
  // widest bar then just fitting.
  const tightest = widest(0) + pad;
  expect(tightest).toBeLessThan(atTwoBars);
  const room = (tightest + atTwoBars) / 2;
  const closer = songSpacing(notation, phrase, room);
  expect(closer).toBeLessThan(TWO_BAR_SPACING);
  expect(widest(closer) + pad).toBeLessThanOrEqual(room);
  expect(widest(closer) + pad).toBeGreaterThan(0.999 * room);
});

// ---- Assistance on the PitchOct: the buttons' setting (session 91) -----------

/** À la carte's chromatic quarters from C4: a bar a group, C C# D D# first, in C major. */
const CHROMATIC_QUARTERS: ExerciseParams = { ...FOUR_EIGHTHS, rhythm: 'quarter', sequenceType: 'whole-scale' };
/** The PitchOct's buttons drawn dimmed, by pitch class: the face over the drawing (touch.ts's DIMMED_OPACITY). */
const touchDimmed = () =>
  pitchOctMarks()
    .split('<g id="pitch-oct-')
    .slice(1)
    .filter((cell) => cell.includes('fill-opacity="0.7"'))
    .map((cell) => Number(cell.slice(0, cell.indexOf('"'))))
    .sort((a, b) => a - b);
/** Every pitch class but these, in order. */
const allBut = (...kept: number[]) => Array.from({ length: 12 }, (_, pc) => pc).filter((pc) => !kept.includes(pc));
/**
 * Under Touch, with the buttons' setting given, Your turn on the chromatic quarters: stopped, its next note C (in the
 * key), then playing, just after C#'s beat is heard, C# next (outside it); `at` checks each.
 */
async function buttonsAt(touchButtons: TouchButtons, at: (next: number) => Promise<void> | void) {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchButtons }));
    await renderAlaCarte(CHROMATIC_QUARTERS);
    await press('Listen');
    expect(instruction().props.children).toBe('Your turn');
    await at(0);
    await press('Play');
    for (let left = heard(1) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
    expect(instruction().props.children).toBe('Your turn');
    await at(1);
  });
}

test("the buttons' four settings are offered in the instrument list with Touch chosen, All at first, and the one chosen is kept", async () => {
  const names = ['All', 'In the key', 'Next note marked', 'Next note only (rhythm practice)'].map((n) => `Buttons: ${n}`);
  await renderPractice();
  await press('Instrument: Piano');
  expect(screen.queryByRole('button', { name: names[1] })).toBeNull();
  await press('Touch');
  await press('Instrument: Touch');
  for (const name of names) expect(button(name).props.accessibilityState).toMatchObject({ selected: name === names[0] });
  await press(names[3]);
  expect(settings.get().touchButtons).toBe('only');
  await press('Instrument: Touch');
  expect(button(names[3]).props.accessibilityState).toMatchObject({ selected: true });
  // The mode stays as it was: each is chosen by itself.
  expect(settings.get().touchMode).toBe('piano');
});

test('with the buttons at All nothing is dimmed or ringed in Your turn, at a note in the key or outside it', async () => {
  await buttonsAt('all', () => {
    expect(touchDimmed()).toEqual([]);
    expect(touchHinted()).toEqual([]);
  });
});

test("with the buttons In the key the buttons off C major's scale are dimmed, never the next note's, and nothing is ringed", async () => {
  await buttonsAt('key', (next) => {
    expect(touchDimmed()).toEqual([1, 3, 6, 8, 10].filter((pc) => pc !== next));
    expect(touchHinted()).toEqual([]);
  });
});

test("with the buttons at Next note marked the next note's button alone is ringed, and nothing dimmed", async () => {
  await buttonsAt('marked', (next) => {
    expect(touchHinted()).toEqual([String(next)]);
    expect(touchDimmed()).toEqual([]);
  });
});

test("with the buttons at Next note only every button but the next note's is dimmed, and nothing ringed", async () => {
  await buttonsAt('only', (next) => {
    expect(touchDimmed()).toEqual(allBut(next));
    expect(touchHinted()).toEqual([]);
  });
});

test('a dimmed button still sounds In the key, and sounds nothing at Next note only, where the next note sounds', async () => {
  await buttonsAt('key', async (next) => {
    if (next !== 0) return;
    // C# is dimmed, C next: it still strikes.
    await fingerDown(1, '1');
    expect(held()).toEqual([heldNote('piano', 61)]);
    await fingerUp(1, '1');
  });
  hold.mockClear();
  await buttonsAt('only', async (next) => {
    if (next !== 0) return;
    await fingerDown(1, '1');
    expect(held()).toEqual([]);
    expect(pitchOctPressed()).toEqual([]);
    await fingerUp(1, '1');
    await fingerDown(2, '0');
    expect(held()).toEqual([heldNote('piano', 60)]);
    await fingerUp(2, '0');
  });
});

test('the buttons\' settings leave Listen as it was: the note heard ringed, nothing dimmed, every button sounding', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchButtons: 'only' }));
    await renderAlaCarte(CHROMATIC_QUARTERS);
    await press('Play');
    for (let left = heard(1) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
    expect(instruction().props.children).toBe('Listen');
    expect(touchHinted()).toEqual(['1']);
    expect(touchDimmed()).toEqual([]);
    await fingerDown(1, '4');
    expect(held()).toEqual([heldNote('piano', 64)]);
  });
});


// ---- Assistance on the PitchOct: the octave's setting (session 91) ------------

/** The PitchOct's cells carrying a mark, by their ids: the set string's fill, or the refused string's red. */
const touchCells = (mark: string) =>
  pitchOctMarks()
    .split('<g id="pitch-oct-')
    .slice(1)
    .filter((cell) => cell.includes(mark))
    .map((cell) => cell.slice(0, cell.indexOf('"')));
const SET = 'fill="#6f5a3a"';
const RED = 'class="refused"';
/** The toast for a string touched where the octave is automatic, or none. */
const toast = () => screen.queryByTestId('touch-toast')?.props.children;
/** Under Touch with the octave's setting given and the mode, Your turn of series 7's C major scale, stopped. */
async function yourTurnWith(touchOctave: TouchOctave, touchMode: TouchMode = 'piano') {
  await act(() => settings.update({ instrument: 'touch', touchOctave, touchMode }));
  await renderQuarters();
  await press('Listen');
  expect(instruction().props.children).toBe('Your turn');
}
/** On from Play in Your turn to just after beat `beat` of its bars is heard, a second at a time. */
async function playTo(beat: number) {
  await press('Play');
  for (let left = scaleHeard(0, beat) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
  expect(instruction().props.children).toBe('Your turn');
}

test("the octave's three settings are offered in the instrument list with Touch chosen, in the order a learner moves through them, Hinted at first", async () => {
  const names = ['Automatic', 'Hinted', 'By hand'].map((n) => `Octave: ${n}`);
  await renderPractice();
  await press('Instrument: Piano');
  expect(screen.queryByRole('button', { name: names[0] })).toBeNull();
  await press('Touch');
  await press('Instrument: Touch');
  const listed = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel).filter((l) => names.includes(l));
  expect(listed).toEqual(names);
  for (const name of names) expect(button(name).props.accessibilityState).toMatchObject({ selected: name === names[1] });
  await press(names[0]);
  expect(settings.get().touchOctave).toBe('automatic');
  expect(settings.get().touchButtons).toBe('all');
});

test.each([
  // [setting, at B4 (next note in C4-B4, the one set), at C5]: the strings ringed and set.
  ['manual', { ringed: [], set: 60 }, { ringed: [], set: 60 }],
  ['hinted', { ringed: [], set: 60 }, { ringed: ['string-72', 'string-72'], set: 60 }],
  ['automatic', { ringed: ['string-60', 'string-60'], set: 60 }, { ringed: ['string-72', 'string-72'], set: 72 }],
] as const)("the octave's setting %s across the scale's run over B4 and C5 in Your turn", async (touchOctave, atB, atC) => {
  await onWindow(PORTRAIT, async () => {
    await yourTurnWith(touchOctave);
    expect(SCALE().slice(6)).toEqual([71, 72]);
    await playTo(6);
    expect(touchHinted()).toEqual(atB.ringed);
    expect(touchCells(SET)).toEqual([`string-${atB.set}`, `string-${atB.set}`]);
    await advance(1000);
    expect(touchHinted()).toEqual(atC.ringed);
    expect(touchCells(SET)).toEqual([`string-${atC.set}`, `string-${atC.set}`]);
  });
});

test("in Automatic a button sounds the next note's octave with no string touched", async () => {
  await onWindow(PORTRAIT, async () => {
    await yourTurnWith('automatic');
    await playTo(7);
    await fingerDown(1, '0');
    expect(held().at(-1)).toEqual(heldNote('piano', 72));
    await fingerUp(1, '0');
  });
});

test('in Automatic a string touched of another octave is outlined in red, changes nothing and brings the toast, a while', async () => {
  await onWindow(PORTRAIT, async () => {
    await yourTurnWith('automatic');
    // Stopped, the next note is the first, C4: its own string touched changes nothing and says nothing.
    await fingerDown(1, 'string-60');
    await fingerUp(1, 'string-60');
    expect(touchCells(RED)).toEqual([]);
    expect(toast()).toBeUndefined();
    await fingerDown(2, 'string-72');
    expect(touchCells(RED)).toEqual(['string-72', 'string-72']);
    expect(toast()).toBe(AUTOMATIC_TOAST);
    expect(AUTOMATIC_TOAST).toBe('The octave is automatic, so the strings are off');
    expect(pitchOctPressed()).toEqual([]);
    await fingerUp(2, 'string-72');
    // Nothing changed: the octave is still the next note's, and a button sounds in it.
    expect(touchCells(SET)).toEqual(['string-60', 'string-60']);
    await fingerDown(3, '4');
    expect(held()).toEqual([heldNote('piano', 64)]);
    await fingerUp(3, '4');
    await advance(2100);
    expect(toast()).toBeUndefined();
    expect(touchCells(RED)).toEqual([]);
  });
});

test("in Pluck's Automatic the strings are one strum line, the octaves' numbers grey behind it, and a touch at either end plucks in the next note's octave", async () => {
  await onWindow(PORTRAIT, async () => {
    await yourTurnWith('automatic', 'guitar');
    expect(pitchOctParts().strings).toEqual([48]);
    expect(pitchOct()!.match(/fill="#b0b0b0">\d</g)).toHaveLength(7);
    await playTo(7);
    // E fretted by the right thumb; the line touched at its left end, then at its right.
    await fingerDown(1, '4');
    await fingerDown(2, 'string-48');
    expect(held()).toEqual([heldNote('guitar', 76)]);
    await fingerUp(2, 'string-48');
    await fireEvent(screen.getByTestId('pitchOct'), 'touchStart', lineEnd(3, 'right'));
    expect(held()).toEqual([heldNote('guitar', 76), heldNote('guitar', 76)]);
    expect(touchCells(RED)).toEqual([]);
    expect(toast()).toBeUndefined();
  });
});

// ---- Automatic in every pass and stopped (session 96) -----------------------

/** B4 C5 D5 C5 B4: the run over the octave's C, its MIDI numbers and its buttons. */
const RUN = [71, 72, 74, 72, 71];
const RUN_BUTTONS = ['11', '0', '2', '0', '11'];

test.each([
  ['Strike', 'piano'],
  ['Pluck', 'guitar'],
] as const)('in %s, Automatic stopped in Listen, no note lit: B4 C5 D5 C5 B4 with no string touched sounds those pitches', async (_, touchMode) => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchOctave: 'automatic', touchMode }));
    await renderQuarters();
    expect(instruction().props.children).toBe('Listen');
    let id = 0;
    for (const pitchClass of RUN_BUTTONS) {
      const finger = ++id;
      await fingerDown(finger, pitchClass);
      // In Pluck the strum line plucks the fretted note.
      if (touchMode === 'guitar') {
        await fingerDown(++id, 'string-48');
        await fingerUp(id, 'string-48');
      }
      await fingerUp(finger, pitchClass);
    }
    expect(held()).toEqual(RUN.map((midi) => heldNote(touchMode, midi)));
    expect(touchCells(RED)).toEqual([]);
  });
});

test('in Automatic stopped in Listen the octave set follows the last note sounded, and Your turn still follows the next note', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchOctave: 'automatic' }));
    await renderQuarters();
    await fingerDown(1, '11');
    await fingerUp(1, '11');
    await fingerDown(2, '0');
    await fingerUp(2, '0');
    expect(held().at(-1)).toEqual(heldNote('piano', 72));
    expect(touchCells(SET)).toEqual(['string-72', 'string-72']);
    // In Your turn, stopped, the next note is the first, C4: after B4, C sounds C4, not C5.
    await press('Listen');
    expect(instruction().props.children).toBe('Your turn');
    await fingerDown(3, '11');
    await fingerUp(3, '11');
    await fingerDown(4, '0');
    await fingerUp(4, '0');
    expect(held().slice(-2)).toEqual([heldNote('piano', 71), heldNote('piano', 60)]);
  });
});

// ---- Adaptive rhythm on the PitchOct (session 92) ---------------------------

const RHYTHM_NAMES = ['Fixed rhythm', 'Adaptive rhythm'];
/** Under Touch with the rhythm adaptive, Your turn of series 7's C major scale, playing: waiting on its first note. */
async function adaptiveTurn() {
  await act(() => settings.update({ instrument: 'touch', touchRhythm: 'adaptive' }));
  await renderQuarters();
  await press('Listen');
  await press('Play');
  expect(instruction().props.children).toBe('Your turn');
}
/** A button tapped on the PitchOct: down and up. */
async function tapButton(id: number, pitchClass: number) {
  await fingerDown(id, String(pitchClass));
  await fingerUp(id, String(pitchClass));
}
/** The index of the measure's lit head among its heads, or -1. */
const litHead = () => {
  const drawn = measure();
  expect(drawn.highlighted).toHaveLength(1);
  return drawn.heads.indexOf(drawn.highlighted[0]);
};

test('the rhythm is offered with Touch alone, Fixed at first, and the one chosen is kept', async () => {
  await renderPractice();
  await press('Instrument: Piano');
  for (const name of RHYTHM_NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
  await press('Mandolin');
  await press('Instrument: Mandolin');
  for (const name of RHYTHM_NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
  await press('Touch');
  await press('Instrument: Touch');
  for (const name of RHYTHM_NAMES) expect(button(name).props.accessibilityState).toMatchObject({ selected: name === RHYTHM_NAMES[0] });
  await press('Adaptive rhythm');
  expect(settings.get().touchRhythm).toBe('adaptive');
  expect(settings.get().touchOctave).toBe('hinted');
});

test('with the rhythm kept adaptive and the piano chosen, Your turn keeps time on the clock', async () => {
  await act(() => settings.update({ touchRhythm: 'adaptive' }));
  await renderQuarters();
  await press('Listen');
  await press('Play');
  await advance(heard(1) + 20);
  expect(instruction().props.children).toBe('Your turn');
  expect(litHead()).toBe(1);
});

test('in an adaptive Your turn a tune played note by note at any pace reaches its end, the lit head at each note waited for', async () => {
  await onWindow(PORTRAIT, async () => {
    await adaptiveTurn();
    const scale = SCALE();
    expect(scale).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    // No clock: however long it waits, the first note stays lit, with no count-in and nothing sounded. With Touch in
    // portrait there is no rhythm graph (session 95): the lit head is the playhead.
    await advance(30_000);
    expect(litHead()).toBe(0);
    expect(digit()).toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(drawnSvg('rhythm-graph')).toBeUndefined();
    const paces = [0, 50, 3000, 12_000, 400, 0, 7000];
    for (const [i, midi] of scale.entries()) {
      if (i === 7) {
        // C5: its octave set first, as the hint rings it.
        await fingerDown(9, 'string-72');
        await fingerUp(9, 'string-72');
      }
      await tapButton(i + 1, midi % 12);
      expect(held().at(-1)).toEqual(heldNote('piano', midi));
      if (i === 7) break;
      expect(litHead()).toBe(i + 1);
      await advance(paces[i]);
    }
    // The last note played, the pass ends as a fixed one does, and the loop carries on into Listen.
    expect(instruction().props.children).toBe('Listen');
    expect(button('Pause')).toBeTruthy();
  });
});

test('in an adaptive Your turn a wrong note sounds and moves nothing, nor the right pitch class in another octave', async () => {
  await onWindow(PORTRAIT, async () => {
    await adaptiveTurn();
    await tapButton(1, 1);
    expect(held()).toEqual([heldNote('piano', 61)]);
    expect(litHead()).toBe(0);
    await fingerDown(2, 'string-72');
    await fingerUp(2, 'string-72');
    await tapButton(3, 0);
    expect(held().at(-1)).toEqual(heldNote('piano', 72));
    expect(litHead()).toBe(0);
    expect(instruction().props.children).toBe('Your turn');
  });
});

/** A touch a little inside the strum line's left or right end. */
function lineEnd(id: number, end: 'left' | 'right') {
  const event = pitchOctTouch(id, 'string-48');
  if (end === 'left') return event;
  const { xml, width } = screen.getByTestId('touch').props as Drawn & { width: number };
  const frame = Number(xml.match(/viewBox="([^"]+)"/)![1].split(' ')[2]);
  const line = xml.slice(xml.indexOf('<g id="pitch-oct-string-48"'));
  const lineWidth = Number(line.match(/<rect x="0" y="0" width="([\d.]+)"/)![1]);
  const touch = event.nativeEvent.changedTouches[0];
  return { nativeEvent: { changedTouches: [{ ...touch, locationX: touch.locationX + (lineWidth - 10) * (width / frame) }] } };
}

// ---- Touch's range, F#3 to B5 (session 104) ---------------------------------

/** The span Touch's exercises are drawn from: RANGE kept to F#3 to B5, so C4 to B5. */
const TOUCH_SPAN = spanOf(piano, TOUCH_RANGE);
/** The plays of a state's pass on the piano, its exercise drawn from a span: each sound at its time, at its rate. */
const notePlays = (state: PlayerState, span: PitchRange) =>
  timeline(state, piano, span).flatMap(({ sound, at }) =>
    sound?.kind === 'note'
      ? [[...Object.values(bankSample('piano', sound.midi)), at]]
      : sound?.kind === 'click'
        ? [[CLICK_SAMPLE, sound.accent ? ACCENT_RATE : 1, at]]
        : [],
  );
/** The plays the screen has made. */
const notesPlayed = () => rounded(play.mock.calls);
/** The heads a phrase's scene draws in Oval-4-369, every line's: what the score shows of its notes. */
const sceneHeads = (phrase: Phrase) =>
  phraseScene(BUNDLED_PACKS[1].notation, phrase, Infinity).lines.flatMap((l) => l.heads).length;
/** Whether every MIDI number lies in F#3 to B5. */
const inTouchRange = (midis: number[]) => midis.every((m) => m >= TOUCH_RANGE.lowest && m <= TOUCH_RANGE.highest);

test.each(curriculum.series.map((s) => [s.id] as const))(
  "with Touch series %i's first group lies in F#3 to B5, its score drawn with every note Listen sounds; with the piano it is as before",
  async (series) => {
    for (const instrument of ['touch', 'piano'] as const) {
      await onWindow(PORTRAIT, async () => {
        await act(() => settings.update({ instrument, series, song: null, group: 0 }));
        await renderPractice();
        const span = instrument === 'touch' ? TOUCH_SPAN : RANGE;
        const state = initialState(SEED, { series, partRange: instrument === 'touch' ? TOUCH_RANGE : undefined });
        const { phrase } = seriesGroups(series, SEED, span)[0];
        const pitches = pitchesOf(phrase.bars);
        if (instrument === 'touch') expect({ series, inRange: inTouchRange(pitches) }).toEqual({ series, inRange: true });
        // The score draws the group's notes, and Listen sounds them, after its count-in.
        expect({ series, heads: measure().heads.length }).toEqual({ series, heads: sceneHeads(phrase) });
        await press('Play');
        const first = notePlays(reduce(state, { type: 'play' }), span);
        expect(notesPlayed().slice(0, first.length)).toEqual(rounded(first));
        await press('Pause');
        await screen.unmount();
      });
    }
  },
);

test.each(songs.map((song) => [song.title, song] as const))(
  "with Touch %s's part lies in F#3 to B5 in each of the piano's keys and each part, the tape drawing the part Listen sounds",
  async (_, song) => {
    await onWindow(PORTRAIT, async () => {
      for (const songKey of piano.keys) {
        for (const songPart of songParts(song.id)) {
          const where = `${song.id} in ${songKey}, ${songPart}`;
          await act(() =>
            settings.update({ instrument: 'touch', series: song.after, song: song.id, group: 0, songKey, songPart }),
          );
          await renderPractice();
          expect(button(`Key: ${songKey}`)).toBeTruthy();
          const moved = songInCore(song.id, songKey, songPart, piano, TOUCH_RANGE);
          const part = pitchesOf(moved.part.bars);
          expect({ where, inRange: inTouchRange(part) }).toEqual({ where, inRange: true });
          // The tape draws the part's notes; Listen sounds the part and the app's voice.
          expect({ where, heads: measure('tape-line').heads.length }).toEqual({ where, heads: sceneHeads(moved.part) });
          await press('Play');
          const state = initialState(SEED, {
            series: song.after,
            song: song.id,
            songKey,
            songPart,
            partRange: TOUCH_RANGE,
          });
          const first = notePlays(reduce(state, { type: 'play' }), TOUCH_SPAN);
          expect({ where, plays: notesPlayed().slice(0, first.length) }).toEqual({ where, plays: rounded(first) });
          await press('Pause');
          await screen.unmount();
          play.mockClear();
        }
      }
    });
  },
);

test("with Touch the Key chip steps through the piano's keys a song and part fit in, C, G and F; with the piano the same", async () => {
  for (const instrument of ['touch', 'piano'] as const) {
    await act(() =>
      settings.update({ instrument, series: 17, song: 'ode-to-joy', group: 0, songKey: 'C', songPart: 'roots' }),
    );
    await renderPractice();
    for (const [from, to] of [['C', 'G'], ['G', 'F'], ['F', 'C']]) {
      await press(`Key: ${from}`);
      expect(settings.get().songKey).toBe(to);
    }
    await screen.unmount();
  }
});

test("with the piano a song is moved as before, its app's voice and part in the piano's range", async () => {
  for (const song of songs) {
    for (const songKey of piano.keys) {
      await act(() =>
        settings.update({ instrument: 'piano', series: song.after, song: song.id, group: 0, songKey, songPart: 'root' }),
      );
      await renderPractice();
      await press('Play');
      const state = initialState(SEED, { series: song.after, song: song.id, songKey });
      const first = notePlays(reduce(state, { type: 'play' }), RANGE);
      expect(notesPlayed().slice(0, first.length)).toEqual(rounded(first));
      const moved = songInCore(song.id, songKey, 'root', piano);
      expect(state.partRange).toBeUndefined();
      expect(groupsOf(state, RANGE)).toEqual([{ phrase: moved.part, bar: 1, melody: moved.melody }]);
      await press('Pause');
      await screen.unmount();
      play.mockClear();
    }
  }
});
