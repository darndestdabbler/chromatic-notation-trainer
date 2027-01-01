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
  noteCombAt,
  noteCombLayout,
  piano,
  PRESSED_STROKE,
  programPlaces,
  recorder,
  scalePhrase,
  seriesGroups,
  songIn as songInCore,
  songs,
  staffSpan,
  tape as tapeOf,
  type ExerciseParams,
  type Phrase,
  type PitchRange,
  ukulele,
} from '@cnt/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, Linking, Platform, StyleSheet, Vibration } from 'react-native';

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
  COLUMN_PIXELS,
  GOT_IT_OFF,
  GOT_IT_ON,
  MANUAL_TOUCH,
  PULL_HOW,
  SHEET_SHARE,
  STRUM_HOW,
  songSpacing,
  TWO_BAR_SPACING,
} from '../src/app/index';
import { PLAYHEAD_SHARE, playheadX } from '../src/layout/Tape';
import { appIconSvg } from '../src/icons/appIcon';
import { METRONOME_OFF, METRONOME_ON } from '../src/icons/metronome';
import {
  landscapeSemitonePixels,
  PLAY_AREA_LEAST,
  PLAY_AREA_MOST,
  semitonePixels,
  STAFF_SHARE,
} from '../src/layout/fitMeasure';
import { landscapeRegions } from '../src/layout/landscape';
import PackScreen from '../src/app/pack';
import SettingsScreen from '../src/app/settings';
import { BUNDLED_PACK, BUNDLED_PACKS, packs } from '../src/pack/packStore';
import { programs } from '../src/program/programStore';
import {
  DEFAULT_SETTINGS,
  placeLabel,
  programProgress,
  settings,
  TOUCH_RANGE,
  type TouchButtons,
} from '../src/settings/settingsStore';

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
  // The About popup's words read the last taps' tap to sound: none here.
  tapToSound: jest.fn(),
}));
/** Leaves the practice screen for another, as opening one over it does: the cleanup of its focus effect. */
let mockBlur: (() => void) | undefined;
/** Comes back to the practice screen from another opened over it: its focus effect run again. */
let mockFocus: () => void;
/** The practice screen's parameters: a tapped program's link, which a test sets (session 130). */
let mockParams: { program?: string } = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams,
  // The screen is focused while mounted; a test blurs it through mockBlur, and focuses it again through mockFocus.
  useFocusEffect: (effect: () => (() => void) | undefined) =>
    require('react').useEffect(() => {
      mockFocus = () => void (mockBlur = effect());
      mockFocus();
      return () => mockBlur?.();
    }, [effect]),
}));
// The platform's picker, which a test sets to give a file (session 130).
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
// A host element standing in for SvgXml, so a test can read the SVG it draws.
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string; width: number; height: number }) =>
    require('react').createElement('SvgXml', props),
}));

/** The bundled Kite 4-369 pack. */
const KITE = BUNDLED_PACKS.find((p) => p.manifest.id === 'kite-4-369')!;
/** The practice screen's colour, which fills a hollow head. */
const SURFACE = '#f2f2f2';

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
  const { xml: whole, width } = screen.getByTestId(testID).props as { xml: string; width: number };
  // Without the outlines each stem is clipped to (session 133), which are drawn nowhere.
  const xml = whole.replace(/<defs>.*?<\/defs>/gs, '');
  const [left, , boxWidth] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  // A hollow head is drawn over a path of its outline in the screen's colour: that path is no head, and nor is a rest. A key
  // signature's heads (a major scale's eight, tonic to tonic, over its separator) are drawn before the notes'.
  const heads = [...xml.matchAll(/<path (?![^>]*fill="#f2f2f2")(?![^>]*class="rest")[^>]*transform="translate\(([-\d.]+) /g)]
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
/** The place, the group's bars in words: off the screen since session 116, the series' dropdown's value. */
const place = () => screen.getByTestId('series-dropdown').props.accessibilityValue.text as string;
/** The labels of the buttons on a line, in their order. */
const labelsIn = (testID: string) =>
  within(screen.getByTestId(testID))
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string);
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

test("the screen draws the top line, the chips with the gear, the measure, the keyboard and the transport, and no app title", async () => {
  await renderPractice();
  expect(screen.queryByText(appTitle)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  expect(button('Settings')).toBeTruthy();
  expect(drawnSvg('gear')).toBeDefined();
  // The series' short title on its dropdown, its words and its bars off the screen (session 116).
  expect(screen.getByTestId('series').props.children).toBe('S1 · Whole notes');
  expect(screen.queryByText('C major scale · 1 whole note')).toBeNull();
  expect(screen.queryByText('Series 1 · bar 1 of 8')).toBeNull();
  expect(button('Instrument: Piano')).toBeTruthy();
  expect(place()).toBe('Series 1 · bar 1 of 8');
  expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(screen.getByTestId('fingering')).toBeTruthy();
  for (const name of ['Passes: ∞', 'Back', 'Play', 'Next', 'Speed 1x']) expect(button(name)).toBeTruthy();
  for (const caption of ['∞', 'Back', 'Play', 'Next', 'Speed']) expect(screen.getByText(caption)).toBeTruthy();
  // The transport keeps the loop count, Back, Play, Next and Speed, and no Click button.
  expect(screen.queryByRole('button', { name: /^Click/ })).toBeNull();
  expect(screen.queryByText('Click')).toBeNull();
});

test('the Metronome is last on the chips line, light grey and struck through, off by default', async () => {
  await renderPractice();
  const metronome = button('Metronome off');
  expect(metronome.props.accessibilityState).toMatchObject({ selected: false });
  expect(labelsIn('chips').at(-1)).toBe('Metronome off');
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

test('the first bar is four Oval-4-369 heads, none lit before play', async () => {
  await renderPractice();
  const first = measure();
  expect(first.heads).toHaveLength(4);
  expect(first.highlighted).toEqual([]);
});

test("the series' dropdown shows its short title, its bars its value, following Next from one series' bars into the next's", async () => {
  await renderPractice();
  await pressNext(HALF - 1);
  expect(place()).toBe('Series 1 · bar 8 of 8');
  await press('Next');
  // No scale card between two series in one scale.
  expect(screen.queryByRole('button', { name: /^Start series/ })).toBeNull();
  expect(place()).toBe('Series 2 · bar 1 of 8');
  expect(screen.getByTestId('series').props.children).toBe('S2 · Two halves, one pitch');
  expect(button('Place: Series 2 · bar 1 of 8')).toBeTruthy();
  expect(screen.queryByText(/round/i)).toBeNull();
  await act(() => settings.update({ series: 5, group: 0 }));
  expect(screen.getByTestId('series').props.children).toBe('S5 · Quarter, quarter, half');
  await act(() => settings.update({ series: 12, group: 0 }));
  expect(place()).toMatch(/^Series 12 · bar 1 of /);
});

/** The units the pack's clef and key signature take before a phrase's first bar: Oval-4-369's unless named. */
const signatureRoom = (phrase: Phrase, notation = BUNDLED_PACK.notation) =>
  phraseScene(notation, phrase, Infinity, 1, { signature: true }).lines[0].width -
  phraseScene(notation, phrase, Infinity).lines[0].width;

type Drawn = { xml: string; width: number; height: number; style: object };
/** The SVG drawn with a test ID, or none. */
const drawnSvg = (testID: string) => screen.queryByTestId(testID)?.props as Drawn | undefined;

/** The count-in before every pass of a 4/4 group at 1x, in seconds: a full bar, a beat a second. */
const IN = 4;
/** A whole-note group's pass at 1x, in seconds: its count-in, then its bar. */
const PASS = IN + 4;
/** Milliseconds from Play to when a beat of the bar is heard: the pass's lead, the count-in, then a second a beat at 1x. */
const heard = (beat: number) => LEAD * 1000 + (IN + beat) * 1000;

/** The count-in digit drawn over the staff, or none: its numeral, its opacity, and its box and alignment. */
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

test('a whole-note group is one bar, with no rhythm graph under it (session 115)', async () => {
  await renderPractice();
  const drawn = measure();
  expect(drawn.heads).toHaveLength(4);
  // No beat markers above the staff or below it: the measure's drawing is the staff's alone.
  expect(drawn.xml).not.toMatch(/<circle/);
  const { width, height } = drawnSvg('measure')!;
  const [, , boxWidth, boxHeight] = drawn.xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  expect(height / width).toBeCloseTo(boxHeight / boxWidth);
  expect(drawnSvg('rhythm-graph')).toBeUndefined();
});

test("the whole scale's group is two bars of quarters side by side, its eight beats ticked; a tap reaches the second bar's notes", async () => {
  await renderQuarters();
  const drawn = measure();
  expect(drawn.heads).toHaveLength(8);
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads.at(-1)! - drawn.left) * drawn.scale));
  expect(measure().highlighted).toEqual([drawn.heads.at(-1)]);
  expect(pressedKeys()).toEqual([midiNumber(fixedExercise(7).bars[1][3].pitch!)]);
  expect(pressedKeys()).toEqual([72]);
});

test('a group of four quarters of one pitch is one bar', async () => {
  await act(() => settings.update({ series: 3, group: 2 }));
  await renderPractice();
  expect(place()).toBe('Series 3 · bar 3 of 8');
  expect(measure().heads).toHaveLength(4);
  expect(pressedKeys()).toEqual([64]);
});

test('the count-in digit counts 1 to 4 over the staff before each pass, silent with the Metronome off, and fades as the bar begins', async () => {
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
    // Each count on its beat, popping, no head lit.
    for (const count of [1, 2, 3, 4]) {
      // A pass begins in the frame after the one that ends the pass before, once the screen has rendered it.
      await to(shift + heard(count - 1 - IN) + 20);
      await to(shift + heard(count - 1 - IN) + 40);
      expect(passOn()).toBe(phase);
      expect(digit()).toMatchObject({ count, opacity: 1 });
      // Centred over the staff, as high as it is.
      const staff = drawnSvg('measure')!;
      expect(digit()).toMatchObject({ left: 0, width: staff.width, fontSize: staff.height, textAlign: 'center' });
      expect(measure().highlighted).toEqual([]);
    }
    // As the bar begins the digit fades, the bar's note lit.
    await to(shift + heard(0) + 100);
    expect(digit()!.count).toBe(4);
    expect(digit()!.opacity).toBeLessThan(1);
    expect(measure().highlighted).toEqual(heads);
    await to(shift + heard(1) + 40);
    expect(digit()).toBeNull();
    expect(drawnSvg('rhythm-graph')).toBeUndefined();
  }
});

// Playing in portrait the screen is the one line, the staff and the strip (session 110): the transport and the chips
// are reached mid-pass in landscape, where they stay on the screen.
test('Next mid-count-in moves to the next group, silencing the count-in, and counts in again', async () => {
  await onWindow(LANDSCAPE, async () => {
    await renderPractice();
    await press('Play');
    await advance(heard(-2) + 20);
    expect(digit()!.count).toBe(3);
    const set = [...cancels];
    play.mockClear();
    await press('Next');
    expect(place()).toBe('Series 1 · bar 2 of 8');
    for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
    // The next group's pass starts from its own count-in.
    expect(digit()).toBeNull();
    const first = reduce({ ...initialState(SEED), group: 1 }, { type: 'play' });
    expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), PASS)]);
    await advance(heard(-IN) + 20);
    expect(digit()).toMatchObject({ count: 1 });
  });
});

/**
 * The pass on: the Listen/Your turn toggle's half that is on (session 116), on the top line stopped, on the one line
 * playing in portrait, on the one top line in landscape.
 */
function passOn(): string {
  const on = within(screen.getByTestId('pass-toggle'))
    .getAllByRole('button')
    .filter((half) => half.props.accessibilityState?.selected);
  expect(on).toHaveLength(1);
  return on[0].props.accessibilityLabel;
}

/** The pass shown in each of the first `count` passes of a whole-note group at 1x, its count-in and its bar each. */
async function instructions(count: number) {
  const shown: string[] = [];
  await press('Play');
  for (let i = 0; i < count; i++) {
    shown.push(passOn());
    await advance(i === 0 ? PASS * 1000 + LATE : PASS * 1000);
  }
  return shown;
}

test("the pass is the toggle's half that is on, on the top line stopped and on the one line playing: Listen, then Your turn, in turn, on the piano", async () => {
  await renderPractice();
  // No instruction's line: it says only how to play, in Manual Touch and in Pluck and Strum until the first pull.
  expect(screen.queryByTestId('instruction')).toBeNull();
  expect(within(screen.getByTestId('top-line')).getByTestId('pass-toggle')).toBeTruthy();
  // The transport has no pass round since session 116.
  expect(screen.queryByTestId('transport-listen')).toBeNull();
  expect(await instructions(4)).toEqual(['Listen', 'Your turn', 'Listen', 'Your turn']);
  expect(within(screen.getByTestId('playing-line')).getByTestId('pass-toggle')).toBeTruthy();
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
  expect(passOn()).toBe('Your turn');
  expect(play).toHaveBeenCalledTimes(1);
  // No head lit through its count-in; its head lit in time, once the screen has rendered the pass.
  expect(measure().highlighted).toEqual([]);
  await advance(IN * 1000);
  expect(measure().highlighted).toEqual(heads);
  await advance(4000);
  expect(passOn()).toBe('Listen');
});

test('no pass is marked "½ speed": every pass plays at full speed', async () => {
  await renderPractice();
  await pressNext(HALF);
  expect(passOn()).toBe('Listen');
  expect(screen.queryByText('½ speed')).toBeNull();
  await press('Play');
  // A bar of half notes at 1x: its count-in and its bar, eight seconds a pass.
  await advance(PASS * 1000 + LATE);
  expect(passOn()).toBe('Your turn');
  expect(screen.queryByText('½ speed')).toBeNull();
});

test('the Metronome is off by default, and turning it on keeps it and clicks every beat of both passes', async () => {
  // Turned on and off mid-pass: in landscape, where the chips stay on the screen while playing.
  await onWindow(LANDSCAPE, metronomeOnAndOff);
});

async function metronomeOnAndOff() {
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
}

// Demo 14's test 18 (session 114): the Metronome was not heard with Touch in Fixed rhythm. The screen scheduled its
// clicks all along; the phone could not decode the 30 ms click (see tools/make-click.mjs, and soundBank.test.ts for
// the file's length), with any instrument. This holds the screen's side with Touch.
test('with Touch in Fixed rhythm the Metronome on clicks the count-in and every beat in Listen and in Your turn, playing in presentation mode; off, nothing clicks', async () => {
  for (const click of [true, false]) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument: 'touch', touchRhythm: 'fixed', click }));
      await renderPractice();
      play.mockClear();
      await press('Play');
      // Presentation mode: the one line, the chips gone.
      expect(screen.getByTestId('playing-line')).toBeTruthy();
      expect(screen.queryByTestId('chips')).toBeNull();
      const listen = reduce(initialState(SEED, { click, rhythm: 'fixed', partRange: TOUCH_RANGE }), { type: 'play' });
      const yourTurn = reduce(listen, { type: 'tick', entry: timeline(listen, piano, TOUCH_SPAN).at(-1)! });
      expect([listen, yourTurn].map((s) => practice(s).phase)).toEqual(['listen', 'your-turn']);
      // Both passes are scheduled at Play, Your turn a whole pass ahead.
      expect(notesPlayed()).toEqual(rounded([...notePlays(listen, TOUCH_SPAN), ...notePlays(yourTurn, TOUCH_SPAN).map(([s, r, at]) => [s, r, (at as number) + PASS])]));
      // A click on every beat of the count-in and the bar in each pass, each downbeat accented; none with it off.
      const clicks = [listen, yourTurn].flatMap((state, p) =>
        timeline(state, piano, TOUCH_SPAN).flatMap(({ sound, at }) => (sound?.kind === 'click' ? [[sound.accent, at + PASS * p]] : [])),
      );
      expect(clicks).toEqual(click ? Array.from({ length: 2 * PASS }, (_, beat) => [beat % 4 === 0, beat]) : []);
      // Into Your turn, still presenting: nothing scheduled is cancelled, so its clicks are heard.
      await advance(heard(4) + 100);
      expect(passOn()).toBe('Your turn');
      expect(screen.getByTestId('playing-line')).toBeTruthy();
      const yourTurnPlays = play.mock.results.slice(notePlays(listen, TOUCH_SPAN).length).map((r) => r.value as jest.Mock);
      for (const cancel of yourTurnPlays.slice(0, notePlays(yourTurn, TOUCH_SPAN).length)) expect(cancel).not.toHaveBeenCalled();
      await press('Pause');
      await screen.unmount();
    });
  }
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
  // The digit counts 3, then 4, and is gone once the bar is under way.
  await advance(LEAD * 1000 + 40);
  expect(digit()!.count).toBe(3);
  await advance(1000);
  expect(digit()!.count).toBe(4);
  await advance(2000);
  expect(digit()).toBeNull();
});

test('turning the Metronome on with two beats kept clicks the count-in, 3 and 4, and every beat of both passes', async () => {
  await onWindow(LANDSCAPE, async () => {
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
  expect(place()).toBe('Series 2 · bar 5 of 8');
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 2, group: 5 });
  expect(place()).toBe('Series 2 · bar 6 of 8');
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
  expect(place()).toBe('Bar 2 of 12');
  expect(settings.get()).toMatchObject({ series: 1, group: 5 });
  await act(() => settings.update({ mode: 'program' }));
  expect(place()).toBe('Series 1 · bar 6 of 8');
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

test('play loops the group pass after pass until Next; pause stops it, in presentation mode until its exit', async () => {
  await renderPractice();
  await press('Play');
  // Pause on the one line while playing (session 110).
  expect(within(screen.getByTestId('playing-line')).getByRole('button', { name: 'Pause' })).toBeTruthy();
  await advance(30_000);
  expect(button('Pause')).toBeTruthy();
  await press('Pause');
  // Paused, still in presentation mode (session 116): its round turns to Play.
  expect(within(screen.getByTestId('playing-line')).getByRole('button', { name: 'Play' })).toBeTruthy();
  await press('Leave presentation mode');
  expect(button('Play')).toBeTruthy();
  expect(screen.getByText('Play')).toBeTruthy();
  expect(place()).toBe('Series 1 · bar 1 of 8');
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
  expect(place()).toBe('Series 1 · bar 2 of 8');
  expect(measure().xml).not.toEqual(first);
  await press('Back');
  expect(place()).toBe('Series 1 · bar 1 of 8');
  expect(measure().xml).toEqual(first);
  await press('Back');
  expect(place()).toBe('Series 1 · bar 1 of 8');
});

test("the strip counts the whole scale's groups of two bars, the chromatic one's second ending on the upper C", async () => {
  await act(() => settings.update({ series: 14, group: 0 }));
  await renderPractice();
  expect(place()).toBe('Series 14 · bars 1–2 of 4');
  await press('Next');
  expect(place()).toBe('Series 14 · bars 3–4 of 4');
  expect(measure().heads.length).toBeGreaterThan(4);
});

/** Whether Next is shown disabled. */
const nextDisabled = () => Boolean(button('Next').props.accessibilityState?.disabled);

test("Next is disabled on series 19's last group, the program's last, and a press leaves the place as it was; Back works", async () => {
  await act(() => settings.update({ series: 19, group: 2 }));
  await renderPractice();
  expect(nextDisabled()).toBe(false);
  await press('Next');
  expect(place()).toBe('Series 19 · bar 4 of 4');
  expect(nextDisabled()).toBe(true);
  await press('Next');
  expect(place()).toBe('Series 19 · bar 4 of 4');
  expect(settings.get()).toMatchObject({ series: 19, group: 3 });
  await press('Back');
  expect(place()).toBe('Series 19 · bar 3 of 4');
  expect(nextDisabled()).toBe(false);
});

test("Next is enabled on series 3's last group, on the song's last group and in à la carte", async () => {
  await act(() => settings.update({ series: 3, group: 7 }));
  await renderPractice();
  expect(nextDisabled()).toBe(false);
  await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 0 }));
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  expect(nextDisabled()).toBe(false);
  await act(() => settings.update({ series: 19, song: null, group: 3 }));
  expect(nextDisabled()).toBe(true);
  await act(() => settings.update({ mode: 'a-la-carte' }));
  expect(nextDisabled()).toBe(false);
});

test('holding back goes to the first group', async () => {
  await renderPractice();
  await pressNext(3);
  expect(place()).toBe('Series 1 · bar 4 of 8');
  await fireEvent(button('Back'), 'longPress');
  expect(place()).toBe('Series 1 · bar 1 of 8');
});

test("next mid-pass plays the next group from its first pass, silencing the group before", async () => {
  await onWindow(LANDSCAPE, async () => {
    await renderPractice();
    await press('Play');
    await advance(PASS * 1000 + 1500); // into Your turn
    const set = [...cancels];
    play.mockClear();
    await press('Next');
    expect(place()).toBe('Series 1 · bar 2 of 8');
    expect(button('Pause')).toBeTruthy();
    for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
    // Its Listen sounds its note, and its Your turn, started ahead, nothing.
    const first = reduce({ ...initialState(SEED), group: 1 }, { type: 'play' });
    expect(practice(first).phase).toBe('listen');
    expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), PASS)]);
  });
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
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ click: true }));
    await renderPractice();
    await press('Play');
    // Into Your turn, which sets the next Listen ahead: its count-in, its four clicks and its note.
    await advance(PASS * 1000 + LATE);
    expect(passOn()).toBe('Your turn');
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
    expect(place()).toBe('Series 1 · bar 1 of 8');
  });
});

test('a count set in Listen lets Your turn play, then stops', async () => {
  await onWindow(LANDSCAPE, async () => {
    await renderPractice();
    await press('Play');
    await press('Passes: ∞');
    expect(button('Passes: 1')).toBeTruthy();
    await advance(PASS * 1000 + LATE);
    expect(passOn()).toBe('Your turn');
    expect(button('Pause')).toBeTruthy();
    await advance(PASS * 1000);
    expect(button('Play')).toBeTruthy();
  });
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
    expect(passOn()).toBe(phase);
    expect(button('Pause')).toBeTruthy();
    await advance(PASS * 1000);
  }
  // Stopped by itself, still in presentation mode, Play on its line.
  expect(button('Play')).toBeTruthy();
  await press('Leave presentation mode');
  expect(place()).toBe('Series 1 · bar 3 of 8');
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
  expect(passOn()).toBe('Listen');
  play.mockClear();
  await tap(5);
  // Every sound set for the pass is cancelled; only the tapped note is heard.
  for (const cancel of set) expect(cancel).toHaveBeenCalledTimes(1);
  expect(play.mock.calls).toEqual([[...Object.values(bankSample('piano', scale[5])), undefined]]);
  // Manual Touch's words on the instruction's line, the pass kept on its round (session 110).
  expect(screen.getByTestId('instruction').props.children).toBe(MANUAL_TOUCH);
  expect(button('Listen')).toBeTruthy();
  expect(measure().highlighted).toEqual([drawn.heads[5]]);
  expect(digit()).toBeNull();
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
  expect(passOn()).toBe('Listen');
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

// The list as session 121's form approved it (session 122): Touch first, then the instruments in alphabetical order.
test("the instrument chip's list shows Touch, Mandolin, Piano, Recorder and Ukulele, in that order, each once", async () => {
  await renderPractice();
  const names = ['Touch', 'Mandolin', 'Piano', 'Recorder', 'Ukulele'];
  await press('Instrument: Piano');
  const listed = screen
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string)
    .filter((label) => names.includes(label));
  expect(listed).toEqual(names);
  for (const name of names) {
    expect(button(name).props.accessibilityState).toMatchObject({ selected: name === 'Piano' });
  }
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

test("choosing the ukulele draws its fretboard, the high G string at the bottom, at the cursor's note and plays and preloads from the ukulele bank", async () => {
  await renderPractice();
  await press('Instrument: Piano');
  await press('Ukulele');
  expect(settings.get().instrument).toBe('ukulele');
  expect(button('Instrument: Ukulele')).toBeTruthy();

  // The ukulele's range is C4 to C6, so its exercises are drawn from C4 to C6.
  const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 84 });
  const written = midiNumber(phrase.bars[0][0].pitch!);
  const fingering = screen.getByTestId('fingering').props as { xml: string; accessibilityLabel: string };
  expect(fingering.accessibilityLabel).toMatch(/^Ukulele fretboard/);
  expect(fingering.xml).toBe(fingeringSvg(ukulele, written));
  expect(fingering.xml).toMatch(/<circle id="fret-\d-\d+"/);
  expect(fingering.xml).not.toMatch(/id="key-/);

  expect(preload.mock.calls.at(-1)![0]).toEqual(bankSamples('ukulele'));
  await press('Play');
  // The first note, at the start of Listen's bar, after its count-in; the rate tells which bank sounded.
  const { sample, rate } = bankSample('ukulele', written);
  expect(rate).not.toBeCloseTo(bankSample('piano', written).rate, 10);
  expect(rate).not.toBeCloseTo(bankSample('mandolin', written).rate, 10);
  expect(rounded(play.mock.calls)).toContainEqual([sample, rate, IN]);
});

test.each([
  ['portrait', { width: 360, height: 640 }],
  ['landscape', { width: 640, height: 360 }],
] as const)("in %s the ukulele's fretboard is drawn at the cursor's note, inside the screen and, in landscape, the strip", async (orientation, window) => {
  await onWindow(window, async () => {
    await act(() => settings.update({ instrument: 'ukulele' }));
    await renderPractice();
    const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 84 });
    const written = midiNumber(phrase.bars[0][0].pitch!);
    const fingering = screen.getByTestId('fingering').props as { xml: string; width: number; height: number };
    expect(fingering.xml).toBe(fingeringSvg(ukulele, written));
    expect(fingering.width).toBeGreaterThan(0);
    expect(fingering.width).toBeLessThanOrEqual(window.width);
    if (orientation === 'landscape') {
      const { instrument } = landscapeRegions(window);
      expect(fingering.width).toBeLessThanOrEqual(instrument.width);
      expect(fingering.height).toBeLessThanOrEqual(instrument.height);
    }
  });
});

// The soprano recorder (session 122): its holes, its bank an octave above its written notes, and its notes held.
/** A picture's height for its width, from its viewBox. */
const aspectOf = (xml: string) => {
  const [, , width, height] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  return height / width;
};

test("choosing the recorder draws its holes at the cursor's note and plays and preloads from the recorder bank, an octave above the written note", async () => {
  await renderPractice();
  await press('Instrument: Piano');
  await press('Recorder');
  expect(settings.get().instrument).toBe('recorder');
  expect(button('Instrument: Recorder')).toBeTruthy();

  // The recorder plays C4 to D6, so its exercises are drawn from the trainer's C4 to C6.
  const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 84 });
  const written = midiNumber(phrase.bars[0][0].pitch!);
  const fingering = screen.getByTestId('fingering').props as { xml: string; accessibilityLabel: string };
  expect(fingering.accessibilityLabel).toMatch(/^Recorder holes/);
  expect(fingering.xml).toBe(fingeringSvg(recorder, written));
  expect(fingering.xml).toMatch(/<circle id="hole-thumb"/);
  expect(fingering.xml).not.toMatch(/id="key-|id="fret-/);

  expect(preload.mock.calls.at(-1)![0]).toEqual(bankSamples('recorder'));
  await press('Play');
  // The first note, at the start of Listen's bar, after its count-in: written, sounding an octave up.
  const { sample, rate } = bankSample('recorder', written + 12);
  expect(rounded(play.mock.calls)).toContainEqual([sample, rate, IN]);
  expect(play.mock.calls.find((call) => call[0] === sample && call[1] === rate)![3]).toEqual({
    length: 4,
    loopStart: 1,
    loopEnd: 2,
  });
});

test('on the recorder a whole note at the slowest speed is played with its full length, sixteen seconds, held to its end', async () => {
  await act(() => settings.update({ instrument: 'recorder', speed: 0.25 }));
  await renderPractice();
  await press('Play');
  const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 84 });
  expect(phrase.bars[0]).toHaveLength(1);
  const { sample, rate } = bankSample('recorder', midiNumber(phrase.bars[0][0].pitch!) + 12);
  const note = play.mock.calls.find((call) => call[0] === sample && call[1] === rate)!;
  // The count-in's four beats take sixteen seconds at a quarter speed; the whole note is held as long.
  expect(note[2]).toBeCloseTo(16, 6);
  expect(note[3]).toEqual({ length: 16, loopStart: 1, loopEnd: 2 });
});

test.each([
  ['portrait', { width: 360, height: 640 }],
  ['landscape', { width: 640, height: 360 }],
] as const)("in %s the recorder's holes are drawn at the cursor's note, inside the screen and, in landscape, the strip", async (orientation, window) => {
  await onWindow(window, async () => {
    await act(() => settings.update({ instrument: 'recorder' }));
    await renderPractice();
    const phrase = generateExercise(curriculum.series[0].params, SEED, { lowest: 60, highest: 84 });
    const written = midiNumber(phrase.bars[0][0].pitch!);
    const fingering = screen.getByTestId('fingering').props as { xml: string; width: number; height: number };
    expect(fingering.xml).toBe(fingeringSvg(recorder, written));
    expect(fingering.width).toBeGreaterThan(0);
    expect(fingering.width).toBeLessThanOrEqual(window.width);
    if (orientation === 'landscape') {
      const { instrument } = landscapeRegions(window);
      expect(fingering.width).toBeLessThanOrEqual(instrument.width);
      expect(fingering.height).toBeLessThanOrEqual(instrument.height);
    } else {
      // No taller than the mandolin's fretboard at the same width, so the score keeps its room.
      expect(fingering.height).toBeLessThanOrEqual(fingering.width * aspectOf(fingeringSvg(mandolin, 62)));
    }
  });
});

test.each(['piano', 'mandolin', 'ukulele', 'recorder'] as const)(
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
    // Series 1's staff.
    await press('Start series 1');
    check();
    // A song's tape: its line.
    await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 0 }));
    check();
    expect([...seen].sort()).toEqual(
      [
        'app-icon',
        'fingering',
        'gear',
        'got-it',
        'lesson-tune',
        'measure',
        'metronome',
        'pass-listen',
        'pass-your-turn',
        'scale-card',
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
  // Chosen from the store: playing in portrait, the instrument chip is not on the screen (session 110).
  await act(() => settings.update({ instrument: 'mandolin' }));
  expect(button('Play')).toBeTruthy();
  for (const cancel of pass) expect(cancel).toHaveBeenCalledTimes(1);
  play.mockClear();
  await advance(20000);
  expect(play).not.toHaveBeenCalled();
});

// ---- The settings popup in tabs (session 117, docs/planning/mockups/settings-tabs.svg as the operator approved it) ----

/** The popup's tabs' names, in their order, and the one shown. */
const tabs = () => {
  const all = within(screen.getByTestId('tabs')).getAllByRole('tab');
  return { names: all.map((t) => t.props.accessibilityLabel), shown: all.find((t) => t.props.accessibilityState.selected)?.props.accessibilityLabel };
};
const showTab = (name: string) => fireEvent.press(within(screen.getByTestId('tabs')).getByRole('tab', { name }));
/** The names of the buttons in the popup. */
const inPopup = () =>
  within(screen.getByTestId('popup'))
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string);

test("the gear opens the settings popup on General, its large tabs General, Series, Progress and About; each tab shows its groups between rules", async () => {
  await renderPractice();
  expect(screen.queryByTestId('popup')).toBeNull();
  await press('Settings');
  expect(button('Settings').props.accessibilityState).toMatchObject({ expanded: true });
  expect(screen.getByTestId('popup-title').props.children).toBe('Settings');
  expect(tabs()).toEqual({ names: ['General', 'Series', 'Progress', 'About'], shown: 'General' });
  // General: Settings' screen, each group a row of option buttons, the one chosen shown.
  for (const name of ['Piano', 'Mandolin', 'Touch', 'Speed 1x', 'Full bar', 'Two beats', 'Standard', 'Colourblind-safe', 'Stem: Middle', 'Stem: Side', 'Notation pack']) {
    expect(inPopup()).toContain(name);
  }
  expect(button('Piano').props.accessibilityState).toMatchObject({ selected: true });
  expect(within(screen.getByTestId('popup')).getAllByTestId('rule')).toHaveLength(5);
  // Series: Practise, and the program's place.
  await showTab('Series');
  expect(tabs().shown).toBe('Series');
  expect(inPopup()).toEqual(expect.arrayContaining(['Training program', 'À la carte', 'Series and songs: ' + placeLabel(PLACES[0])]));
  expect(inPopup()).not.toContain('Piano');
  expect(button('Training program').props.accessibilityState).toMatchObject({ selected: true });
  // Progress: where you are, the map and Reset.
  await showTab('Progress');
  expect(within(screen.getByTestId('popup')).getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  for (const place of PLACES) expect(inPopup()).toContain(placeLabel(place));
  expect(inPopup()).toContain('Reset progress');
  // About: the icon large and the About page's words.
  await showTab('About');
  expect(drawnSvg('about-icon')!.xml).toBe(appIconSvg());
  expect(within(screen.getByTestId('popup')).getByText('For learning a chromatic notation')).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
});

test('a choice is stored at once and shown chosen with the popup still open, and two choices are made in one visit', async () => {
  await renderPractice();
  await press('Settings');
  await press('Mandolin');
  expect(settings.get().instrument).toBe('mandolin');
  expect(screen.getByTestId('popup')).toBeTruthy();
  expect(button('Mandolin').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Piano').props.accessibilityState).toMatchObject({ selected: false });
  // The screen follows it beneath.
  expect(button('Instrument: Mandolin')).toBeTruthy();
  await press('Two beats');
  expect(settings.get()).toMatchObject({ instrument: 'mandolin', leadIn: 'two' });
  expect(button('Two beats').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByTestId('popup')).toBeTruthy();
  // One on another tab in the same visit.
  await showTab('Series');
  await press('À la carte');
  expect(settings.get().mode).toBe('a-la-carte');
  expect(button('À la carte').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByTestId('popup')).toBeTruthy();
});

test('the popup closes by its ✕, by a press outside it or by the gear, and opens again on the tab last shown', async () => {
  await renderPractice();
  for (const close of ['Close', 'Close the settings', 'Settings']) {
    await press('Settings');
    expect(screen.getByTestId('popup')).toBeTruthy();
    await press(close);
    expect(screen.queryByTestId('popup')).toBeNull();
    expect(button('Settings').props.accessibilityState).toMatchObject({ expanded: false });
  }
  await press('Settings');
  await showTab('Progress');
  await press('Close');
  await press('Settings');
  expect(tabs().shown).toBe('Progress');
});

test('Notation pack in General opens the pack screen, closing the popup as it goes', async () => {
  await renderPractice();
  await press('Settings');
  await press('Notation pack');
  expect(router.push).toHaveBeenLastCalledWith('/pack');
  expect(screen.queryByTestId('popup')).toBeNull();
});

test.each([
  ['General', 'Notation pack'],
  ['Series', 'Open or load…'],
])("Back from the pack screen opens the popup again on the tab it was left from, %s, by %s, once, with nothing playing", async (tab, way) => {
  const [oval4, oval3] = BUNDLED_PACKS;
  await act(() => settings.update({ stems: { [oval4.manifest.id]: 'middle' } }));
  await renderAlaCarte();
  await press('Settings');
  await showTab(tab);
  await press(way);
  expect(router.push).toHaveBeenLastCalledWith('/pack');
  await act(async () => mockBlur!());
  expect(screen.queryByTestId('popup')).toBeNull();
  await act(() => packs.choose(oval3));
  play.mockClear();
  await act(async () => mockFocus());
  expect(tabs().shown).toBe(tab);
  await advance(10_000);
  expect(play).not.toHaveBeenCalled();
  // The Stem switch is the pack's now in use, whose stem stands at the side.
  await showTab('General');
  expect(button('Stem: Side').props.accessibilityState).toMatchObject({ selected: true });
  // Closed, it stays closed when another screen is opened and left.
  await press('Close');
  await act(async () => mockBlur!());
  await act(async () => mockFocus());
  expect(screen.queryByTestId('popup')).toBeNull();
  await act(() => packs.choose(oval4));
});

test('a place pressed on the Progress tab goes there, the popup staying open with it marked', async () => {
  await renderPractice();
  await press('Settings');
  await showTab('Progress');
  const series2 = placeLabel(PLACES.find((p) => p.series === 2 && !p.song)!);
  await press(series2);
  expect(place()).toBe('Series 2 · bar 1 of 8');
  expect(screen.getByTestId('popup')).toBeTruthy();
  expect(button(series2).props.accessibilityState).toMatchObject({ selected: true });
});

// ---- The top line and the chips line (session 116, docs/planning/mockups/top-line-and-chips.svg) -------------------

test("the top line is the app's icon, the series' dropdown and the Listen/Your turn toggle, Listen on", async () => {
  await renderPractice();
  expect(labelsIn('top-line')).toEqual(['About', 'Place: Series 1 · bar 1 of 8', 'Listen', 'Your turn']);
  // The operator's icon, drawn at 32.
  const icon = drawnSvg('app-icon')!;
  expect(icon.xml).toBe(appIconSvg());
  expect([icon.width, icon.height]).toEqual([32, 32]);
  // The dropdown opens the program's places.
  expect(button(/^Place: /).props.accessibilityHint).toBe("Opens the program's series and songs");
  await press(/^Place: /);
  expect(button(placeLabel(PLACES[1]))).toBeTruthy();
  await press('Close the places');
  // The toggle: an ear and a hand, the half on filled dark with its icon white.
  expect(passOn()).toBe('Listen');
  expect(drawnSvg('pass-listen')!.xml).toContain('stroke="#ffffff"');
  expect(drawnSvg('pass-your-turn')!.xml).not.toContain('#ffffff');
  await press('Your turn');
  expect(passOn()).toBe('Your turn');
  expect(drawnSvg('pass-your-turn')!.xml).toContain('stroke="#ffffff"');
  // A tap on the half on changes nothing.
  await press('Your turn');
  expect(passOn()).toBe('Your turn');
  expect(button('Play')).toBeTruthy();
});

test('the toggle changes the pass with the music playing on: the other pass from its count-in, its sounds set and the last ones cancelled', async () => {
  await renderQuarters();
  await press('Play');
  await advance(LATE + 1000);
  expect(passOn()).toBe('Listen');
  const before = cancels.slice();
  play.mockClear();
  // Playing on, in presentation mode, into Your turn: what Listen set is cancelled, and Your turn's count-in sounds nothing.
  await press('Your turn');
  expect(passOn()).toBe('Your turn');
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByTestId('playing-line')).toBeTruthy();
  for (const cancel of before) expect(cancel).toHaveBeenCalled();
  // Your turn is silent, and the Listen after it is started ahead: its notes are set.
  expect(play).toHaveBeenCalled();
  // Back to Listen, still playing: its notes sound.
  play.mockClear();
  await press('Listen');
  expect(passOn()).toBe('Listen');
  expect(button('Pause')).toBeTruthy();
  expect(play).toHaveBeenCalled();
});

test('the chips line is the gear, the instrument, Got it and the Metronome on a series; a song adds Key after the instrument', async () => {
  await renderPractice();
  expect(labelsIn('chips')).toEqual(['Settings', 'Instrument: Piano', 'Got it', 'Metronome off']);
  await screen.unmount();
  await renderSong();
  expect(labelsIn('chips')).toEqual(['Settings', 'Instrument: Piano', 'Key: C', 'Got it', 'Metronome off']);
});

test('Got it is a check mark, light grey until the place is marked and blue-green once it is', async () => {
  await renderPractice();
  expect(button('Got it').props.accessibilityState).toMatchObject({ selected: false });
  expect(drawnSvg('got-it')!.xml).toContain(`stroke="${GOT_IT_OFF}"`);
  await press('Got it');
  expect(button('Got it').props.accessibilityState).toMatchObject({ selected: true });
  expect(drawnSvg('got-it')!.xml).toContain(`stroke="${GOT_IT_ON}"`);
  expect(drawnSvg('got-it')!.xml).not.toContain(GOT_IT_OFF);
});

test('the scroll mark shows on the right while the chips overflow, and goes once they fit or are scrolled to their end', async () => {
  await renderSong();
  const chips = screen.getByTestId('chips');
  await fireEvent(chips, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 48 } } });
  await fireEvent(chips, 'contentSizeChange', 300, 48);
  expect(screen.queryByTestId('chips-more')).toBeNull();
  await fireEvent(chips, 'contentSizeChange', 400, 48);
  const mark = screen.getByTestId('chips-more');
  expect(StyleSheet.flatten(mark.props.style)).toMatchObject({ position: 'absolute', right: 0 });
  expect(within(mark).getByText('…')).toBeTruthy();
  await fireEvent.scroll(chips, { nativeEvent: { contentOffset: { x: 20, y: 0 } } });
  expect(screen.getByTestId('chips-more')).toBeTruthy();
  await fireEvent.scroll(chips, { nativeEvent: { contentOffset: { x: 40, y: 0 } } });
  expect(screen.queryByTestId('chips-more')).toBeNull();
});

test("the app's icon opens the settings popup on its About tab (the operator's choice, session 117), the icon large and the About page's words in it", async () => {
  await renderPractice();
  expect(screen.queryByTestId('popup')).toBeNull();
  await press('About');
  expect(tabs().shown).toBe('About');
  const popup = screen.getByTestId('popup');
  expect(within(popup).getByText('For learning a chromatic notation')).toBeTruthy();
  const icon = drawnSvg('about-icon')!;
  expect(icon.xml).toBe(appIconSvg());
  expect(icon.width).toBeGreaterThanOrEqual(96);
  expect(button('About').props.accessibilityState).toMatchObject({ expanded: true });
  await press('Close');
  expect(screen.queryByTestId('popup')).toBeNull();
  expect(button('About').props.accessibilityState).toMatchObject({ expanded: false });
  expect(router.push).not.toHaveBeenCalled();
});

test("the Series tab has the program's places under its dropdown; a place chosen goes there and folds the list, the popup staying open", async () => {
  await renderPractice();
  await press('Settings');
  await showTab('Series');
  // The place a dropdown (session 110): the place it is on, the places under it once opened, and closed again.
  const dropdown = 'Series and songs: ' + placeLabel(PLACES[0]);
  expect(button(dropdown).props.accessibilityState).toMatchObject({ expanded: false });
  expect(screen.queryByRole('button', { name: placeLabel(PLACES[1]) })).toBeNull();
  await press(dropdown);
  expect(button(dropdown).props.accessibilityState).toMatchObject({ expanded: true });
  for (const place of PLACES) expect(button(placeLabel(place))).toBeTruthy();
  await press(dropdown);
  expect(screen.queryByRole('button', { name: placeLabel(PLACES[1]) })).toBeNull();
  // A place chosen goes there and folds the list; the popup stays open, the dropdown showing the place.
  const series2 = placeLabel(PLACES.find((p) => p.series === 2 && !p.song)!);
  await press(dropdown);
  await press(series2);
  expect(place()).toBe('Series 2 · bar 1 of 8');
  expect(screen.getByTestId('popup')).toBeTruthy();
  expect(screen.queryByRole('button', { name: placeLabel(PLACES[1]) })).toBeNull();
  expect(button('Series and songs: ' + series2)).toBeTruthy();
});

test('choosing a la carte in Settings shows the rows, folded, and New on the practice screen', async () => {
  await render(<SettingsScreen />);
  await press('À la carte');
  await renderPractice();
  expect(button('Exercise: Chromatic sequence · 4 beamed eighths')).toBeTruthy();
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
  // Held at 70% of the column's inner width (within a pixel), and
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

test('the practice measure draws the clef and key signature before its first bar', async () => {
  await renderPractice();
  const drawn = measure();
  const separator = Number(drawn.xml.match(/<line class="separator" x1="([-\d.]+)"/)![1]);
  // The signature's eight heads, then the bar's four, each after the separator and the signature's room.
  const all = [...drawn.xml.matchAll(/<path (?![^>]*fill="#f2f2f2")[^>]*transform="translate\(([-\d.]+) /g)];
  expect(all).toHaveLength(SIGNATURE_HEADS + 4);
  expect(Math.min(...drawn.heads)).toBeGreaterThan(separator);
  expect(Math.min(...drawn.heads)).toBeGreaterThan(signatureRoom(fixedExercise()));
  expect(drawn.xml).toContain('class="clef"');
});

test("on a 360 by 640 phone series 4's bar is drawn within a tenth of its size before the key signature came onto the staff", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const { notation } = BUNDLED_PACK;
  const bar = { ...fixedExercise(4), bars: [fixedExercise(4).bars[0]] };
  // Before, the bar with no signature took 70% of the column's inner width.
  const plain = phraseSceneToSvg(phraseScene(notation, bar, Infinity), notation);
  const [, , plainWidth] = plain.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const ratio = measure().scale / ((STAFF_SHARE * (360 - 2 * 16)) / plainWidth);
  expect(ratio).toBeGreaterThan(0.9);
  expect(ratio).toBeLessThan(1.1);
  await act(() => Dimensions.set(before));
});

test("on a 360 by 640 phone series 18's sixteenths are drawn at series 4's scale", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const quarters = measure().scale;
  await screen.unmount();
  await laterSeriesWhere(18, (bar) => bar.slice(0, 4).every((n) => n.base === 16));
  await renderPractice();
  // The staff is one height at every place.
  expect(measure().scale).toBeCloseTo(quarters, 6);
  await act(() => Dimensions.set(before));
});

test("on a 360 by 640 phone a series' two-bar group is drawn at a bar's scale across more of the column than a bar, each head in its own bar", async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 360, height: 640, scale: 1, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  const { notation } = BUNDLED_PACK;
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
    // To the hundredth: the drawing's box is written to three places.
    expect(drawnSvg('measure')!.width).toBeLessThanOrEqual(inner + 0.01);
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
  // Series 8's bars climb through every pitch class: turn to one drawn in Oval-4-369's sky blue and violet.
  for (let i = 0; i < 12 && !['#50b4e9', '#725def'].every((c) => colours().has(c)); i++) await press('Next');
  const before = [...colours()];
  expect(before).toEqual(expect.arrayContaining(['#50b4e9', '#725def']));
  await act(() => settings.update({ colourblindSafe: true }));
  // Oval-4-369's sky blue and violet become Okabe-Ito's sky blue and blue; its puce and black already are its.
  expect(colours()).toEqual(new Set(before.map((c) => (c === '#50b4e9' ? '#56b4e9' : c === '#725def' ? '#0072b2' : c))));
});

/** Each stem drawn in a score, its x. */
const stemXs = (testID: string) =>
  [...drawnSvg(testID)!.xml.matchAll(/<rect x="([-\d.]+)"[^>]*fill="#000000"/g)].map((m) => Number(m[1]));

test("the Stem switch redraws the bars, the scale card and a song's tape at the chosen place, for the chosen pack alone, the place in the program kept", async () => {
  const [oval4, oval3] = BUNDLED_PACKS;
  /** Draws `testID` with the stems in the middle, then at the side, where they start: every stem moves by its anchor's offset. */
  const redrawn = async (testID: string) => {
    await act(() => settings.update({ stems: { [oval4.manifest.id]: 'middle' } }));
    const middle = stemXs(testID);
    expect(middle.length).toBeGreaterThan(0);
    await act(() => settings.update({ stems: {} }));
    const side = stemXs(testID);
    expect(side).toHaveLength(middle.length);
    side.forEach((x, i) => expect(Math.abs(x - middle[i])).toBeGreaterThan(1));
  };
  await act(() => settings.update({ series: 1, group: 0 }));
  await render(<PracticeScreen />);
  await redrawn('scale-card-1');
  await redrawn('lesson-tune-1');
  await screen.unmount();
  await renderQuarters();
  await redrawn('measure');
  // By the switch itself: back to the middle.
  const side = stemXs('measure');
  await press('Settings');
  await press('Stem: Middle');
  expect(stemXs('measure')).not.toEqual(side);
  const middle = stemXs('measure');
  await press('Stem: Side');
  expect(stemXs('measure')).toEqual(side);
  expect(settings.get()).toMatchObject({ series: 7, group: 0 });
  await press('Stem: Middle');
  expect(stemXs('measure')).toEqual(middle);
  // Another pack keeps its own place, the side.
  await act(() => packs.choose(oval3));
  const ovals = stemXs('measure');
  await act(() => settings.update({ stems: {} }));
  expect(stemXs('measure')).toEqual(ovals);
  await act(() => packs.choose(oval4));
  await screen.unmount();
  await renderSong();
  await redrawn('tape-line');
});

test("a hollow head is filled with the colour of the screen it is drawn on, in the bars, the scale card and a song's tape", async () => {
  const filled = (testID: string) => {
    expect(drawnSvg(testID)!.xml).toContain(`fill="${SURFACE}"`);
    expect(drawnSvg(testID)!.xml).not.toContain('fill="#ffffff"');
  };
  await render(<PracticeScreen />);
  filled('scale-card-1');
  filled('lesson-tune-1');
  await screen.unmount();
  await renderQuarters();
  filled('measure');
  await screen.unmount();
  await renderSong();
  filled('tape-line');
});

test("the measure starts in Oval-4-369's heads, and choosing Kite 4-369 on the pack screen draws its kites", async () => {
  const [oval4] = BUNDLED_PACKS;
  const kitePaths = Object.values(KITE.notation.shapes).map((s) => s.svgPath);
  const ovalPaths = Object.values(oval4.notation.shapes).map((s) => s.svgPath);
  const paths = () => [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  await renderPractice();
  expect(paths().length).toBeGreaterThan(0);
  expect(paths().every((d) => ovalPaths.some((k) => d.startsWith(k)))).toBe(true);
  await render(<PackScreen />);
  await press('Use Kite 4-369');
  await renderPractice();
  expect(paths().length).toBeGreaterThan(0);
  expect(paths().every((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(true);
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

test("a la carte the top line's dropdown reads its exercise, the chromatic sequence by default, not the pack's name, and a tap opens the rows on the settings popup's Series tab; ✕ closes it", async () => {
  await renderAlaCarte();
  expect(screen.queryByText(/^Series 1/)).toBeNull();
  // Before anything plays (session 125): the exercise in the Series tab's words, the sequence then the rhythm.
  expect(screen.getByTestId('series').props.children).toBe('Chromatic sequence · 4 beamed eighths');
  expect(within(screen.getByTestId('top-line')).queryByText(/Oval-4-369/)).toBeNull();
  expect(button('Exercise: Chromatic sequence · 4 beamed eighths')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await press('Exercise: Chromatic sequence · 4 beamed eighths');
  for (const name of [...BUNDLED_PACKS.map((p) => p.manifest.name), 'Open or load…', 'One pitch', 'Chromatic sequence', 'Whole', 'Half', 'Quarter', 'Beamed eighths', 'Fewer notes', 'More notes']) {
    expect(button(name)).toBeTruthy();
  }
  expect(button('Beamed eighths').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText('= one 2/4 bar')).toBeTruthy();
  expect(tabs().shown).toBe('Series');
  expect(button(/^Exercise: /).props.accessibilityState).toMatchObject({ expanded: true });
  // Done is gone (session 117): the popup stays open after a choice, and its ✕ closes it.
  expect(screen.queryByRole('button', { name: 'Fold the rows' })).toBeNull();
  await press('Close');
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  expect(button(/^Exercise: /)).toBeTruthy();
});

test("a la carte the gear's Series tab has Practise, then the exercise's rows, each a group between rules; no Change button", async () => {
  await renderAlaCarte();
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await press('Settings');
  await showTab('Series');
  expect(button('À la carte').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Beamed eighths')).toBeTruthy();
  // Practise, Notation, Sequence, Rhythm, Note count and Teacher's program.
  expect(within(screen.getByTestId('popup')).getAllByTestId('rule')).toHaveLength(5);
  await press('Close');
  expect(screen.queryByTestId('popup')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Beamed eighths' })).toBeNull();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByTestId('series').props.children).toBe('S1 · Whole notes');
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

  expect(place()).toBe('Bar 1 of 12');
  await press('One pitch');
  expect(place()).toBe('Bar 1 of 4');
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

test("choosing Kite 4-369 in the notation row draws the heads in its shapes; Open or load… opens the pack screen", async () => {
  const [oval4] = BUNDLED_PACKS;
  await renderAlaCarte();
  await press(/^Exercise: /);
  expect(button('Oval-4-369').props.accessibilityState).toMatchObject({ selected: true });
  await press('Kite 4-369');
  const paths = [...measure().xml.matchAll(/<path d="([^"]+)"[^>]*transform="translate\(/g)].map((m) => m[1]);
  const kitePaths = Object.values(KITE.notation.shapes).map((s) => s.svgPath);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((d) => kitePaths.some((k) => d.startsWith(k)))).toBe(true);
  expect(button('Kite 4-369').props.accessibilityState).toMatchObject({ selected: true });
  await press('Open or load…');
  expect(router.push).toHaveBeenCalledWith('/pack');
  await act(() => packs.choose(oval4));
});

test("the learner's own packs follow the nine in the notation row, there to choose again until removed", async () => {
  const [oval4] = BUNDLED_PACKS;
  const config = { ...(oval4.config as object), meta: { notationLabel: 'Whole-tone ovals' } };
  await act(() => packs.openFiles([{ name: 'whole-tone-ovals.json', read: async () => JSON.stringify(config) }]));
  await renderAlaCarte();
  await press(/^Exercise: /);
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
  const first = names.indexOf(oval4.manifest.name);
  expect(names.slice(first, first + 11)).toEqual([...BUNDLED_PACKS.map((p) => p.manifest.name), 'Whole-tone ovals', 'Open or load…']);
  expect(button('Whole-tone ovals').props.accessibilityState).toMatchObject({ selected: true });
  await press('Kite 4-369');
  expect(button('Whole-tone ovals').props.accessibilityState).toMatchObject({ selected: false });
  await press('Whole-tone ovals');
  expect(packs.get().pack.file).toBe('whole-tone-ovals.json');
  await act(() => packs.remove(packs.get().pack));
  expect(screen.queryByRole('button', { name: 'Whole-tone ovals' })).toBeNull();
  expect(button('Oval-4-369').props.accessibilityState).toMatchObject({ selected: true });
});

test('a la carte New gives another exercise of the same parameters', async () => {
  await renderAlaCarte();
  const first = (seed: number) => midiNumber(generateExercise(FOUR_EIGHTHS, seed, RANGE).bars[0][0].pitch!);
  const before = measure();
  expect(pressedKeys()).toEqual([first(SEED)]);
  // A seed that draws the same exercise (the same first pitch, so the same chromatic sequence) is passed over.
  expect(first(Math.floor(0.25 * 2 ** 31))).toBe(first(SEED));
  await press('Next');
  expect(place()).toBe('Bar 2 of 12');
  random.mockReturnValueOnce(0.25).mockReturnValue(0.75);
  await press('New');
  const after = measure();
  // The next seed's exercise from its first bar, its first pitch another than the first seed's.
  expect(pressedKeys()).toEqual([first(Math.floor(0.75 * 2 ** 31))]);
  expect(first(Math.floor(0.75 * 2 ** 31))).not.toBe(first(SEED));
  expect(after.heads).toHaveLength(before.heads.length);
  expect(place()).toBe('Bar 1 of 12');
  expect(settings.get().alaCarte).toEqual(FOUR_EIGHTHS);
});

test('a la carte Next stays on the last bar', async () => {
  await renderAlaCarte({ ...FOUR_EIGHTHS, sequenceType: 'one-pitch' });
  await pressNext(5);
  expect(place()).toBe('Bar 4 of 4');
});

test('the mode and the parameters kept before a render are what the screen starts from', async () => {
  await renderAlaCarte(THREE_QUARTERS);
  expect(button('Exercise: One pitch · 3 quarter notes')).toBeTruthy();
  // Quarters a la carte are a bar a group.
  expect(place()).toBe('Bar 1 of 4');
  expect(button('New')).toBeTruthy();
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.getByTestId('series').props.children).toBe('S1 · Whole notes');
  expect(place()).toBe('Series 1 · bar 1 of 8');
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
  expect(place()).toBe('Series 1 · bar 1 of 8');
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

test("the key lesson before series 1 draws the scale and Frère Jacques in C and in G, each with its clef and key signature", async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText('Frère Jacques in C major')).toBeTruthy();
  expect(screen.getByText('Frère Jacques in G major')).toBeTruthy();
  const staves = () => [...screen.getAllByTestId(/^scale-card-/), ...screen.getAllByTestId(/^lesson-tune-/)];
  expect(screen.getAllByTestId(/^lesson-tune-/)).toHaveLength(2);
  for (const staff of staves()) {
    expect((staff.props as Drawn).xml).toContain('class="separator"');
    expect((staff.props as Drawn).xml).toContain('class="clef"');
  }
  // Each tune's four bars, Frère Jacques' fourteen notes, after the signature's heads.
  keyLesson('C', piano, RANGE).tunes.forEach(({ melody }, t) => {
    expect(melody.bars.flat()).toHaveLength(14);
    const heads = phraseScene(BUNDLED_PACK.notation, melody, Infinity).lines[0].heads;
    expect(measure(`lesson-tune-${t + 1}`).heads).toHaveLength(heads.length);
  });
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
  expect(place()).toBe('Series 1 · bar 1 of 8');
});

test("the kept place read back after the screen opened closes series 1's scale card, or shows that place's own", async () => {
  await render(<PracticeScreen />);
  expect(button('Start series 1')).toBeTruthy();
  // As the layout's restore does once the storage answers.
  await act(async () => settings.update({ series: 5, song: null, group: 1 }));
  expect(screen.queryByRole('button', { name: /^Start series/ })).toBeNull();
  expect(settings.get()).toMatchObject({ series: 5, group: 1 });
  await screen.unmount();

  await act(async () => settings.update({ series: 1, song: null, group: 0 }));
  await render(<PracticeScreen />);
  await act(async () => settings.update({ series: 8, song: null, group: 0 }));
  expect(button('Start series 8')).toBeTruthy();
});

test('switching to a la carte while a scale card is open closes it for the exercise, and the program comes back without it', async () => {
  await render(<PracticeScreen />);
  expect(screen.getByText('The C major scale')).toBeTruthy();
  await act(() => settings.update({ mode: 'a-la-carte' }));
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(screen.getAllByTestId('measure')).toHaveLength(1);
  expect(place()).toBe('Bar 1 of 12');
  await act(() => settings.update({ mode: 'program' }));
  expect(screen.queryByText('The C major scale')).toBeNull();
  expect(place()).toBe('Series 1 · bar 1 of 8');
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
  expect(place()).toBe('Mary Had a Little Lamb · bars 1–8 of 8');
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
  expect(screen.getByTestId('series').props.children).toBe('S8 · Whole notes');
  expect(place()).toBe('Series 8 · bar 1 of 13');
  await press('Next');
  expect(pressedKeys()).toEqual([61]);
});

test("while the chromatic card is open the strip's Next goes into series 8; back from there goes to Mary Had a Little Lamb with no card", async () => {
  await renderMarysEnd();
  await press('Next');
  await press('Next');
  expect(settings.get()).toMatchObject({ series: 8, group: 0 });
  expect(place()).toBe('Series 8 · bar 1 of 13');
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 7, song: 'mary-had-a-little-lamb', group: 0 });
  expect(place()).toBe('Mary Had a Little Lamb · bars 1–8 of 8');
  expect(screen.queryByText('The C major scale')).toBeNull();
});

test('the program opened on series 8\'s first bar shows the chromatic card', async () => {
  await act(() => settings.update({ series: 8, group: 0 }));
  await render(<PracticeScreen />);
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(cardBars()).toHaveLength(4);
  expect(play.mock.calls).toEqual(pianoCalls(CHROMATIC));
  await press('Start series 8');
  expect(place()).toBe('Series 8 · bar 1 of 13');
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

test('a scale of eight is one bar on the narrowest card that holds it, to the pixel; on a card a pixel narrower, two', async () => {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  // In Oval-4-369 the scale's one bar is 125.09 wide, its clef and key signature before it. A window this short is landscape (session
  // 75): at 845/3 high the staff region, all the top bar (40 since session 116) and the strip leave since the rhythm
  // graph went (session 115), is 129 high, the tallest one-staff place's 43 semitones at 3 pixels, so a semitone is 3
  // pixels; in landscape the card fills the window (session 76), less 16 pixels either side.
  const height = 845 / 3;
  const drawn = 3 * (125.09 + signatureRoom(fixedExercise()));
  const narrowest = Math.ceil(drawn) + 2 * 16;
  for (const width of [narrowest, narrowest - 1]) expect(landscapeSemitonePixels(landscapeRegions({ width, height }).staff, 16)).toBeCloseTo(3);
  for (const [width, bars] of [
    [narrowest, 1],
    [narrowest - 1, 2],
  ]) {
    const size = { width, height, scale: 1, fontScale: 1 };
    await act(() => Dimensions.set({ window: size, screen: size }));
    await openScaleCard();
    expect(cardBars()).toHaveLength(bars);
    if (bars === 1) expect((screen.getByTestId('scale-card-1').props as { width: number }).width).toBeCloseTo(drawn, 1);
    expect(await practiceScale()).toBeCloseTo(3);
    await act(() => settings.update(DEFAULT_SETTINGS));
  }
  await act(() => Dimensions.set(before));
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
  expect(place()).toBe('Series 2 · bar 1 of 8');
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
  expect(place()).toBe('Bar 1 of 8');
  // The first bar is the G major scale's first note, four eighths of it.
  const phrase = generateExercise(gScale, SEED, RANGE);
  expect(midis(phrase)[0] % 12).toBe(7);
  expect(pressedKeys()).toEqual([midis(phrase)[0]]);

  await press('F major random');
  expect(settings.get().alaCarte).toEqual({ ...gScale, sequenceType: 'random', key: 'F' });
  expect(place()).toBe('Bar 1 of 4');
  await press('Chromatic sequence');
  expect(settings.get().alaCarte).toMatchObject({ pitchDomain: 'chromatic', sequenceType: 'chromatic' });
  expect(place()).toBe('Bar 1 of 12');
  await press('F major random');
  await press('Close');
  expect(button('Exercise: F major random · 4 beamed eighths')).toBeTruthy();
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
/** The staff of the pack the screen starts on, Oval-4-369's: a song is placed with the most notes on it. */
const STAFF = staffSpan(BUNDLED_PACK.notation);
/** A song as the screen plays it, whole: its melody in a key, on the piano unless given, on a pack's staff (the first pack's unless given). */
const wholeSong = (id: string, key = 'C', instrument = piano, staff = STAFF, range?: PitchRange) => ({
  phrase: songInCore(id, key, instrument, staff, range),
});
/** Frère Jacques as the screen plays it. */
const songIn = (key = 'C', instrument = piano) => wholeSong(SONG, key, instrument);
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

/** Whether the tape's band is lit at the playhead: a note of the song sounding. */
const bandLit = () => screen.queryByTestId('tape-band') !== null;
/** The tape's offset, in pixels: how far the strip is moved left of where it starts. */
const tapeOffset = () =>
  (StyleSheet.flatten(screen.getByTestId('tape-strip').props.style).transform as { translateX: number }[])[0].translateX;
/** The staves and labels the screen draws: a song's tape line alone, a series' measure alone. */
const staves = () =>
  screen.queryAllByTestId(/^(melody|melody-label|measure|measure-label|tape-line)$/).map((d) => d.props.testID as string);

test("next from series 3's last bar shows Frère Jacques whole on the tape, its melody alone, with its strip and Key chip, and no Part chip", async () => {
  await renderSong();
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  expect(screen.getByTestId('series').props.children).toBe('Frère Jacques');
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
  expect(button('Key: C')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Part: / })).toBeNull();
  // One staff: the whole melody on the tape, unlabelled.
  expect(staves()).toEqual(['tape-line']);
  const { phrase } = songIn();
  const line = measure('tape-line');
  expect(line.heads).toHaveLength(phraseScene(BUNDLED_PACK.notation, phrase, Infinity).lines[0].heads.length);
  // No rhythm graph under it (session 115).
  expect(drawnSvg('tape-graph')).toBeUndefined();
  // A series shows no tape and no chips.
  await act(() => settings.update({ series: 3, song: null, group: 7 }));
  expect(place()).toBe('Series 3 · bar 8 of 8');
  expect(staves()).toEqual(['measure']);
  expect(screen.queryByTestId('tape')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Key: / })).toBeNull();
});

test("Play's Listen sounds the melody alone through the whole song after the count-in, the tape moving; Your turn sounds nothing", async () => {
  await renderSong();
  await press('Play');
  const first = reduce(initialState(SEED, { series: 3, song: SONG, staff: STAFF }), { type: 'play' });
  // Eight bars of 4/4 at 1x: each pass its count-in, then the song's 32 beats.
  expect(rounded(play.mock.calls)).toEqual([...passCalls(first), ...passCalls(after(first), IN + SONG_BEATS)]);
  const { phrase } = songIn();
  const notes = (state: PlayerState) =>
    timeline(state, piano, RANGE).flatMap((e) => (e.sound?.kind === 'note' ? [e.sound.midi] : [])).sort();
  expect(notes(first)).toEqual(pitchesOf(phrase.bars).sort());
  expect(notes(after(first))).toEqual([]);
  // Nothing lit through the count-in, the tape standing; then the melody's head lit at the playhead as the tape moves.
  await advance(heard(0) - 10);
  expect(bandLit()).toBe(false);
  const standing = tapeOffset();
  await advance(30);
  expect(bandLit()).toBe(true);
  await advance(2000);
  expect(tapeOffset()).toBeLessThan(standing);
  expect(passOn()).toBe('Listen');
  // Past the second bar it plays on, into the song's last bar, still Listen (the clock jumped there).
  await jump(heard(SONG_BEATS - 2) - heard(2));
  expect(passOn()).toBe('Listen');
  expect(bandLit()).toBe(true);
  await advance(heard(SONG_BEATS) - heard(SONG_BEATS - 2) + 20);
  expect(passOn()).toBe('Your turn');
});

test('Back mid-song plays it again from two bars before the bar heard, held Back from its first bar', async () => {
  // Pressed mid-song: in landscape, where the transport stays on the screen while playing (session 110).
  await onWindow(LANDSCAPE, async () => {
    await renderSong();
    await press('Play');
    const first = reduce(initialState(SEED, { series: 3, song: SONG, staff: STAFF }), { type: 'play' });
    // Bar 6 heard (5 from 0): Back plays Listen again from bar 4 (3 from 0), after its count-in, to the song's end.
    await advance(heard(4 * 5 + 1));
    play.mockClear();
    await press('Back');
    const back = reduce(first, { type: 'back', bar: 5 });
    expect(back.from).toBe(3);
    expect(rounded(play.mock.calls)).toEqual(rounded([...passCalls(back), ...passCalls(after(back), IN + SONG_BEATS - 12)]));
    expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
    expect(passOn()).toBe('Listen');
    // Held Back: the song again from its first bar.
    play.mockClear();
    await fireEvent(button('Back'), 'longPress');
    const start = reduce(back, { type: 'toStart' });
    expect(rounded(play.mock.calls)).toEqual([...passCalls(start), ...passCalls(after(start), IN + SONG_BEATS)]);
    expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
  });
});

test('on Frère Jacques the Key chip steps through the three keys, each kept, the song drawn moved', async () => {
  await renderSong();
  const drawn = [measure('tape-line').xml];
  for (const [from, to] of [['C', 'G'], ['G', 'F'], ['F', 'C']]) {
    await press(`Key: ${from}`);
    expect(settings.get().songKey).toBe(to);
    expect(button(`Key: ${to}`)).toBeTruthy();
    drawn.push(measure('tape-line').xml);
  }
  // Each key draws the song moved; round to C it is as it was.
  expect(new Set(drawn.slice(0, 3)).size).toBe(3);
  expect(drawn[3]).toBe(drawn[0]);
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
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
  // With the Metronome off every sound is a note: Listen's melody, from the mandolin's bank; Your turn sounds nothing.
  const { phrase } = songIn('G', mandolin);
  const pitches = pitchesOf(phrase.bars);
  const rates = (calls: unknown[][]) => calls.map(([, rate]) => Math.round((rate as number) * 1e6)).sort();
  expect(rates(play.mock.calls)).toEqual(rates(pitches.map((midi) => [0, bankSample('mandolin', midi).rate])));
});

test("next from the song goes into series 4, back returns to it, and the screen opens on the song where it was left", async () => {
  await renderSong();
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  await press('Next');
  expect(place()).toBe('Series 4 · bar 1 of 4');
  expect(settings.get()).toMatchObject({ series: 4, song: null, group: 0 });
  expect(screen.queryByTestId('tape')).toBeNull();
  await press('Back');
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });
  // Back in the song stays in it.
  await press('Back');
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0 });

  await screen.unmount();
  await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
  await render(<PracticeScreen />);
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  expect(screen.getByTestId('tape')).toBeTruthy();
});

/** Mary Had a Little Lamb, the song after series 7. */
const MARY = 'mary-had-a-little-lamb';

test("next from series 7's last group shows Mary Had a Little Lamb, its melody on the tape and no Part chip; back stays on it", async () => {
  await renderQuarters();
  await press('Next');
  expect(place()).toBe('Mary Had a Little Lamb · bars 1–8 of 8');
  expect(screen.getByTestId('series').props.children).toBe('Mary Had a Little Lamb');
  expect(screen.queryByRole('button', { name: /^Part: / })).toBeNull();
  expect(measure('tape-line').heads).toHaveLength(
    phraseScene(BUNDLED_PACK.notation, wholeSong(MARY).phrase, Infinity).lines[0].heads.length,
  );
  await press('Back');
  expect(place()).toBe('Mary Had a Little Lamb · bars 1–8 of 8');
  expect(settings.get()).toMatchObject({ series: 7, song: MARY, group: 0 });
});

test("a song draws one staff, unlabelled; a series' staff is unlabelled too", async () => {
  await act(() => settings.update({ series: 7, song: MARY, group: 0 }));
  await renderPractice();
  expect(staves()).toEqual(['tape-line']);
  expect(screen.queryByText('App')).toBeNull();
  expect(screen.queryByText('You')).toBeNull();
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

test("Yankee Doodle's eighths and Ode to Joy's dots are drawn on the tape at series 4's scale", async () => {
  await act(() => settings.update({ series: 4, group: 0 }));
  await renderPractice();
  const base = measure().scale;
  for (const [series, song] of [[15, 'yankee-doodle'], [17, 'ode-to-joy']] as const) {
    await act(() => settings.update({ series, song, group: 0 }));
    const line = measure('tape-line');
    expect(line.scale).toBeCloseTo(base, 6);
    // The tape carries Ode to Joy's dot.
    if (song === 'ode-to-joy') expect(line.xml).toContain('class="dot"');
  }
});

/** A drawn staff's bar lines' x, in pixels from its left. */
const barLinesOf = (drawn: ReturnType<typeof measure>) =>
  [...drawn.xml.matchAll(/<line x1="([-\d.]+)" y1="[^"]+" x2="\1"/g)].map((m) => (Number(m[1]) - drawn.left) * drawn.scale);

test.each(songs.flatMap((song) => [piano, mandolin].map((instrument) => [song.title, instrument.id, song, instrument] as const)))(
  '%s on the %s plays its melody to its end with one staff drawn, the melody alone sounding in Listen',
  async (_, __, song, instrument) => {
    const songKey = instrument.keys[0];
    const where = `${song.id}, ${instrument.id}`;
    // At 2x, so the whole song passes in half the time.
    await act(() => settings.update({ instrument: instrument.id, speed: 2 }));
    await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey }));
    await renderPractice();
    const { phrase } = wholeSong(song.id, songKey, instrument);
    // One staff: the melody on the tape; no other staff and no App or You label.
    expect({ where, staves: staves() }).toEqual({ where, staves: ['tape-line'] });
    expect({ where, heads: measure('tape-line').heads.length }).toEqual({
      where,
      heads: phraseScene(BUNDLED_PACK.notation, phrase, Infinity).lines[0].heads.length,
    });
    // No rhythm graph under it (session 115).
    expect({ where, graph: drawnSvg('tape-graph') }).toEqual({ where, graph: undefined });
    play.mockClear();
    await press('Play');
    // The melody sounds in Listen, every note to the song's end; Your turn sounds nothing.
    const rates = (calls: unknown[][]) => calls.map(([, rate]) => Math.round((rate as number) * 1e6)).sort();
    expect({ where, rates: rates(play.mock.calls) }).toEqual({
      where,
      rates: rates(pitchesOf(phrase.bars).map((midi) => [0, bankSample(instrument.id, midi).rate])),
    });
    // Played to its end: its bars at 2x after the count-in, then Your turn. The audio clock jumps to just before the
    // end, so the frames between are not each drawn; the next frame catches the pass up.
    const beats = phrase.bars.length * phrase.time.beats;
    await jump((LEAD + (IN + beats) / 2) * 1000 - 100);
    expect({ where, shown: passOn() }).toEqual({ where, shown: 'Listen' });
    expect({ where, lit: bandLit() }).toEqual({ where, lit: phrase.bars.at(-1)!.at(-1)!.pitch !== null });
    await advance(200);
    expect({ where, shown: passOn() }).toEqual({ where, shown: 'Your turn' });
    await press('Pause');
  },
);

test.each(songs.map((song) => [song.title, song] as const))(
  'on %s, a note lit by Play and the key changed to G, the fingering shows the moved song\'s first note',
  async (_, song) => {
    await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey: 'C' }));
    await renderPractice();
    // Late in the song's second bar, a note lit as it is heard.
    await press('Play');
    await advance(heard(7) + 20);
    expect({ song: song.id, lit: bandLit() }).toEqual({ song: song.id, lit: true });
    await act(() => settings.update({ songKey: 'G' }));
    const { phrase } = wholeSong(song.id, 'G');
    const first = phrase.bars[0].find((n) => n.pitch !== null)!;
    expect({ song: song.id, pressed: pressedKeys() }).toEqual({ song: song.id, pressed: [midiNumber(first.pitch!)] });
    expect({ song: song.id, lit: bandLit() }).toEqual({ song: song.id, lit: false });
    await press('Pause');
  },
);

/**
 * A drawn staff's height in pixels: from its top staff line to its bottom one. The staff lines run the line's whole
 * width from 0; a first head's continued lines may start at 0 too, but end at the head.
 */
function staffHeight(drawn: ReturnType<typeof measure>) {
  const lines = [...drawn.xml.matchAll(/<line x1="0" y1="([-\d.]+)" x2="([-\d.]+)" y2="\1"/g)].map((m) => ({
    y: Number(m[1]),
    x2: Number(m[2]),
  }));
  const full = Math.max(...lines.map((l) => l.x2));
  const ys = lines.filter((l) => l.x2 === full).map((l) => l.y);
  return (Math.max(...ys) - Math.min(...ys)) * drawn.scale;
}

// The guard: every place of the program, walked from programPlaces() so a series or song added later
// is held too, in each of the bundled notations. Every staff of a notation, a song's on the tape too, is drawn
// one height at every place, Kite 4-369's and Oval-4-369's (both 3-6-9) the same height, and a semitone one height,
// within a tenth, in all of them; each head between its own bar lines, the first bar's from its start after the clef and
// key signature.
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
        {
          await act(() => settings.update({ series: place.series, song: place.song ?? null, group: 0, songKey }));
          // Past a scale card or key lesson, where one opens.
          if (screen.queryByRole('button', { name: /^Start series/ })) await press(/^Start series/);
          const where = `${place.name}, ${id}`;
          // A song's one staff is its whole melody on the tape, placed on the pack's staff; a series' its measure.
          const phrase = place.song
            ? wholeSong(place.song, songKey, instrument, staffSpan(pack.notation)).phrase
            : seriesGroups(place.series, SEED, span)[0].phrase;
          const drawn = place.song ? measure('tape-line') : measure();
          expect({ where, staves: staves() }).toEqual({ where, staves: [place.song ? 'tape-line' : 'measure'] });
          const lines = barLinesOf(drawn);
          // The first bar's start, after the clef and key signature, in the drawing's pixels.
          const start = (signatureRoom(phrase, pack.notation) - drawn.left) * drawn.scale;
          heights.get(id)!.push(staffHeight(drawn));
          semitones.get(id)!.push(drawn.scale);
          const heads = phraseScene(pack.notation, phrase, Infinity).lines[0].heads;
          expect({ where, heads: drawn.heads.length }).toEqual({ where, heads: heads.length });
          drawn.heads.forEach((x, k) => {
            const at = (x - drawn.left) * drawn.scale;
            const bar = heads[k].bar;
            const [from, to] = [bar === 0 ? start : lines[bar - 1], lines[bar]];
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
    await act(() => packs.choose(BUNDLED_PACK));
    await act(() => Dimensions.set(before));
  },
  300_000,
);

// The lines beyond the staff (session 109): the measure, sized from its drawing, holds a passage's continued lines,
// and the lines joined across its notes are taken where centring each bar has put the heads. No place of the program
// reaches above Kite 4-369's staff (its top line is A5, and Touch's range ends at B5), so series 1's C4, below it,
// stands for both sides; the core's svg test draws the step 4 strip above and below.
test.each(['piano', 'touch'] as const)(
  'with Kite 4-369 on a portrait phone with the %s, the measure holds the continued lines below the staff, each across the heads that take it',
  async (instrument) => {
    const kite = KITE;
    await onWindow(PORTRAIT, async () => {
      await act(() => packs.choose(kite));
      await act(() => settings.update({ instrument, series: 1, group: 0 }));
      await renderPractice();
      const drawn = measure();
      const { height } = screen.getByTestId('measure').props as { height: number };
      const [, boxY, , boxHeight] = drawn.xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
      // Drawn at the picture's own aspect, so nothing of it is cut.
      expect(height).toBeCloseTo(boxHeight * drawn.scale, 1);
      const offset = Number(drawn.xml.match(/<g transform="translate\(0 ([-\d.]+)\)">/)![1]);
      const lines = [...drawn.xml.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="\2"/g)].map((m) => ({
        x1: Number(m[1]),
        y: -Number(m[2]),
        x2: Number(m[3]),
      }));
      const full = Math.max(...lines.map((l) => l.x2 - l.x1));
      const staff = lines.filter((l) => l.x2 - l.x1 === full).map((l) => l.y);
      const continued = lines.filter((l) => l.y < Math.min(...staff));
      expect(continued.length).toBeGreaterThan(0);
      // Inside the picture: the outermost line's height within the viewBox.
      const lowest = Math.min(...continued.map((l) => l.y));
      expect(offset - lowest).toBeLessThanOrEqual(boxY + boxHeight);
      // Each head that takes a line lies on a drawn line at its height.
      const phrase = seriesGroups(1, SEED, spanOf(piano, instrument === 'touch' ? TOUCH_RANGE : undefined))[0].phrase;
      const heads = phraseScene(kite.notation, phrase, Infinity).lines[0].heads;
      expect(drawn.heads).toHaveLength(heads.length);
      heads.forEach((head, k) => {
        for (const y of head.continuedLines) {
          const under = continued.some((l) => l.y === y && l.x1 < drawn.heads[k] && l.x2 > drawn.heads[k]);
          expect({ head: k, y, under }).toEqual({ head: k, y, under: true });
        }
      });
      expect(heads.some((h) => h.continuedLines.length > 0)).toBe(true);
      await screen.unmount();
      await act(() => packs.choose(BUNDLED_PACK));
    });
  },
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
    for (const name of ['Settings', 'Instrument: Piano', /^Metronome (on|off)$/, /^Place: /, 'Got it', /^Passes: /, 'Back', 'Play', 'Next', /^Speed /]) {
      expect(button(name)).toBeTruthy();
    }
    // One line of 40 (session 116, frame 7): the icon, the series and the toggle, then the gear (the settings), the
    // instrument, Got it and the Metronome.
    expect(labelsIn('top-bar')).toEqual([
      'About',
      'Place: Series 7 · bars 1–2 of 2',
      'Listen',
      'Your turn',
      'Settings',
      'Instrument: Piano',
      'Got it',
      'Metronome off',
    ]);
    expect(StyleSheet.flatten(screen.getByTestId('top-bar').props.style)).toMatchObject({ height: 40 });
    expect(drawnSvg('app-icon')!.width).toBe(28);
    expect(passOn()).toBe('Listen');
    // The five transport buttons in the transport region's column, beside the rest of the screen and after it.
    const { transport } = landscapeRegions(LANDSCAPE);
    const column = boxAround('Play', transport.width)!;
    expect(column).toBeTruthy();
    for (const name of [/^Passes: /, 'Back', 'Next', /^Speed /]) expect(boxAround(name, transport.width)).toBe(column);
    expect(boxAround('Settings', transport.width)).toBeUndefined();
    expect(StyleSheet.flatten(column.parent!.props.style)).toMatchObject({ flexDirection: 'row' });
    expect(column.parent!.children.at(-1)).toBe(column);
    // The gear opens the settings popup, its tabs and ✕ on one line (session 117), and no sheet.
    await press('Settings');
    expect(tabs().shown).toBe('General');
    expect(screen.queryByTestId('popup-title')).toBeNull();
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(button('Mandolin')).toBeTruthy();
    await screen.unmount();
    // A song's Key.
    await act(() => settings.update({ series: 3, song: SONG, group: 0 }));
    await renderPractice();
    expect(button(/^Key: /)).toBeTruthy();
    await screen.unmount();
    // À la carte's New, and its dropdown, which opens the rows on the popup's Series tab; no Change chip since session 116.
    await renderAlaCarte();
    expect(button('New')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
    await press(/^Exercise: /);
    expect(tabs().shown).toBe('Series');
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

test("on a 640 by 360 phone the instrument and the place each open the sheet at the right, its title on it, and its ✕ closes it; the settings are the popup's", async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 5, group: 2 }));
    await renderPractice();
    const opens: [string | RegExp, string, string][] = [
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
    // One at a time: the settings popup, opened with the instruments open, takes their place; the gear closes it.
    await press('Instrument: Piano');
    await press('Settings');
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByTestId('popup')).toBeTruthy();
    await press('Settings');
    expect(screen.queryByTestId('popup')).toBeNull();
    await screen.unmount();
    // À la carte's dropdown opens the exercise's rows, on the popup's Series tab.
    await renderAlaCarte();
    await press(/^Exercise: /);
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(tabs().shown).toBe('Series');
    expect(button('Beamed eighths')).toBeTruthy();
    await press('Close');
    expect(screen.queryByTestId('popup')).toBeNull();
  });
});

test('on a 640 by 360 phone opening the sheet or the settings while playing pauses, and closing it by ✕ leaves the place as it was', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 5, group: 2 }));
    await renderPractice();
    for (const name of ['Settings', 'Instrument: Piano', /^Place: /]) {
      await press('Play');
      expect(button('Pause')).toBeTruthy();
      await press(name);
      // The transport is under the sheet, and shows Play: the screen is stopped.
      expect(button('Play')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
      await press('Close');
      expect(place()).toBe('Series 5 · bar 3 of 4');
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
    for (const name of ['Settings', 'Play', 'Back', /^Passes: /, /^Speed /]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    await press('Start series 8');
    expect(place()).toBe('Series 8 · bar 1 of 13');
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
  // Opened stopped: playing in portrait, the place chip is not on the screen (session 110).
  await openPlaces();
  expect(button('Place: Series 1 · bar 1 of 8').props.accessibilityState.expanded).toBe(true);
  expect(button(seriesPlace(1)).props.accessibilityState.selected).toBe(true);
  expect(button(seriesPlace(12)).props.accessibilityState.selected).toBe(false);
  expect(button('Song · Frère Jacques')).toBeTruthy();
  await press(seriesPlace(12));
  expect(screen.queryByRole('button', { name: seriesPlace(12) })).toBeNull();
  expect(place()).toBe('Series 12 · bar 1 of 4');
  expect(settings.get()).toMatchObject({ series: 12, song: null, group: 0 });
  expect(button('Play')).toBeTruthy();
});

test("from series 14 choosing Frère Jacques shows the whole song in the kept key", async () => {
  await act(() => settings.update({ series: 14, group: 1, songKey: 'G' }));
  await renderPractice();
  await openPlaces();
  await press('Song · Frère Jacques');
  expect(place()).toBe('Frère Jacques · bars 1–8 of 8');
  expect(settings.get()).toMatchObject({ series: 3, song: SONG, group: 0, songKey: 'G' });
  expect(button('Key: G')).toBeTruthy();
});

test('choosing series 8 opens its scale card, which starts it', async () => {
  await act(() => settings.update({ series: 2, group: 3 }));
  await renderPractice();
  await openPlaces();
  await press(seriesPlace(8));
  expect(screen.getByText('The chromatic scale')).toBeTruthy();
  expect(screen.queryByTestId('measure')).toBeNull();
  await press('Start series 8');
  expect(place()).toBe('Series 8 · bar 1 of 13');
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
  expect(place()).toBe('Series 1 · bar 1 of 8');
  expect(screen.queryByTestId('tape')).toBeNull();
});

test('a press outside the places closes them, leaving the place as it was', async () => {
  await act(() => settings.update({ series: 5, group: 2 }));
  await renderPractice();
  await openPlaces();
  await press('Close the places');
  expect(screen.queryByRole('button', { name: seriesPlace(5) })).toBeNull();
  expect(place()).toBe('Series 5 · bar 3 of 4');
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
  expect(drawnSvg('got-it')!.xml).toContain(GOT_IT_OFF);
  await press('Got it');
  expect(settings.get().gotIt).toEqual([{ series: 4, song: null }]);
  expect(button('Got it').props.accessibilityState.selected).toBe(true);
  expect(drawnSvg('got-it')!.xml).toContain(GOT_IT_ON);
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
  expect(place()).toBe('Series 18 · bar 1 of 4');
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
  const scene = phraseScene(BUNDLED_PACK.notation, phrase, Infinity).lines[0].heads;
  expect(scene).toHaveLength(drawn.heads.length);
  return (note: number) => drawn.heads.filter((_, k) => scene[k].note === note);
}

/** A rest after a note, with a note after it. */
const midRest = (bar: Note[]) => bar.findIndex((n, i) => n.pitch === null && i > 0 && bar[i - 1].pitch !== null && i < bar.length - 1);

test("on series 16 Play lights each note's heads as it is heard and nothing through a rest", async () => {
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
    // Through the rest nothing is lit.
    for (const beat of [at[i], (at[i] + end) / 2, end - 0.1]) {
      if (beat > at[i]) await to(beat);
      expect(measure().highlighted).toEqual([]);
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
  const scene = phraseScene(BUNDLED_PACK.notation, phrase, Infinity).lines[0].heads;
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
    // The top line's dropdown, under the popup, names the rhythm type.
    expect(button(`Exercise: ${paramsInWords(params).replace(/^./, (c) => c.toUpperCase())}`)).toBeTruthy();
  }
  expect(paramsInWords(settings.get().alaCarte)).toMatch(/syncopation$/);
  await press('Quarter');
  expect(settings.get().alaCarte).toEqual({ ...FOUR_EIGHTHS, rhythm: 'quarter' });
  for (const chip of chips) expect(button(chip).props.accessibilityState.selected).toBe(chip === 'Quarter');
  expect(button('Fewer notes').props.accessibilityState.disabled).toBeFalsy();
  expect(button('More notes').props.accessibilityState.disabled).toBeFalsy();
});
/** The NoteComb's drawing, or none where it is not drawn. */
const noteComb = () => (screen.queryByTestId('touch')?.props as Drawn | undefined)?.xml;
/** What is pressed, ringed and dimmed on the NoteComb, drawn over it. */
const combMarks = () => (screen.getByTestId('touch-marks').props as Drawn).xml;
/** The NoteComb's hexagons' pitches, as drawn. */
const combPitches = () => [...(noteComb() ?? '').matchAll(/<g id="note-comb-(\d+)"/g)].map((m) => Number(m[1]));
/** The NoteComb's thirty pitches, F#3 to B5. */
const COMB_PITCHES = Array.from({ length: 30 }, (_, i) => 54 + i);
const PORTRAIT = { width: 360, height: 640 };

test("with Touch chosen on a 360 by 640 phone the strip is the NoteComb across the window's width, thirty hexagons F#3 to B5, not a fingering picture", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(button('Instrument: Touch')).toBeTruthy();
    expect(screen.queryByTestId('fingering')).toBeNull();
    expect(screen.queryByTestId('touch-turn')).toBeNull();
    expect(combPitches()).toEqual(COMB_PITCHES);
    expect((screen.getByTestId('touch').props as { width: number }).width).toBe(PORTRAIT.width);
  });
});

// ---- Room for the NoteComb (session 95) -------------------------------------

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

// The rhythm graph removed everywhere (session 115, the operator's choice of session 112).
test.each([PORTRAIT, LANDSCAPE])(
  'on a %o window no rhythm graph is drawn under the bars with the piano, the mandolin or Touch',
  async (window) => {
    for (const instrument of ['piano', 'mandolin', 'touch'] as const) {
      await onWindow(window, async () => {
        await act(() => settings.update({ instrument }));
        await renderPractice();
        expect({ instrument, measure: drawnSvg('measure') !== undefined }).toEqual({ instrument, measure: true });
        expect({ instrument, graph: drawnSvg('rhythm-graph') }).toEqual({ instrument, graph: undefined });
        await screen.unmount();
      });
    }
  },
);

test('with Touch in portrait the transport is smaller; with the piano and the mandolin it is as before', async () => {
  for (const [instrument, large] of [['touch', false], ['piano', true], ['mandolin', true]] as const) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      await renderPractice();
      expect(drawnSvg('measure')).toBeDefined();
      expect(transportRound('Next')).toEqual(large ? { width: 48, height: 48 } : { width: 40, height: 40 });
      expect(transportRound('Play')).toEqual(large ? { width: 64, height: 64 } : { width: 52, height: 52 });
      expect(transportPadding()).toBe(large ? 12 : 6);
      await screen.unmount();
    });
  }
});

test("a song's tape draws its line alone, no graph and no ball, with the piano, the mandolin or Touch", async () => {
  for (const instrument of ['piano', 'mandolin', 'touch'] as const) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument, song: null }));
      await renderSong();
      expect({ instrument, staves: staves() }).toEqual({ instrument, staves: ['tape-line'] });
      expect({ instrument, graph: drawnSvg('tape-graph') }).toEqual({ instrument, graph: undefined });
      await press('Play');
      await advance(heard(1));
      expect({ instrument, ball: screen.queryByTestId('tape-ball') }).toEqual({ instrument, ball: null });
      await screen.unmount();
    });
  }
});

test("a song's count-in digit counts over the tape's line, as high as the line, with the piano and with Touch", async () => {
  for (const instrument of ['piano', 'touch'] as const) {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument, song: null }));
      await renderSong();
      await press('Play');
      await advance(heard(-IN) + 40);
      const line = drawnSvg('tape-line')!;
      expect({ instrument, digit: digit() }).toMatchObject({ instrument, digit: { count: 1, left: 0, textAlign: 'center' } });
      expect(digit()!.fontSize).toBeCloseTo(line.height, 6);
      await screen.unmount();
    });
  }
});

test.each(['touch', 'piano', 'mandolin'] as const)('with %s in portrait the count-in digit counts 1 to 4 over the bars, as high as the staff', async (instrument) => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument }));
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
test("with Touch on a 360 by 640 phone the NoteComb is drawn at its five rows' height, about 273, every hexagon at least 48 wide", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    const { xml, width, height } = screen.getByTestId('touch').props as Drawn;
    const [, , frameWidth, frameHeight] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    const scale = width / frameWidth;
    expect(height).toBeCloseTo(frameHeight * scale, 6);
    // The face's own height at the column's width, with the drawing's margin for a pressed outline.
    const face = noteCombLayout(PORTRAIT.width);
    expect(frameHeight - PRESSED_STROKE).toBeCloseTo(face.height, 3);
    expect(Math.abs(height - 273)).toBeLessThan(3);
    expect(face.hexWidth * scale).toBeGreaterThanOrEqual(48);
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
 * padding (or the song's tape), the instruction, the NoteComb or the fingering picture, and the transport.
 */
function portraitHeight() {
  const description = sized(screen.getByTestId('top-line').props.style).height!;
  const chips = sized(screen.getByTestId('chips').props.style).height!;
  // The instruction's line only while it says how to play (session 110).
  const line = screen.queryByTestId('instruction');
  const instruction = line ? sized(line.props.style).lineHeight! : 0;
  const strip = (drawnSvg('touch') ?? drawnSvg('fingering'))!.height;
  const transport =
    2 * transportPadding() + transportRound('Play').height + withGap(button('Play')).gap! + sized(screen.getByText('Speed').props.style).lineHeight!;
  return description + chips + staffHeightOnScreen() + instruction + strip + transport;
}

/** The staff on the screen with its padding, or the song's tape. */
function staffHeightOnScreen() {
  const tape = screen.queryByTestId('tape');
  if (tape) return sized(tape.props.style).height!;
  const box = sized(screen.getByTestId('measure-box').props.style);
  return 2 * (box.paddingVertical ?? box.padding ?? 0) + drawnSvg('measure')!.height;
}

/** The portrait screen's height playing (session 110): the one line, the staff with its padding or the tape, and the strip. */
function playingHeight() {
  const line = sized(screen.getByTestId('playing-line').props.style).height!;
  return line + staffHeightOnScreen() + (drawnSvg('touch') ?? drawnSvg('fingering'))!.height;
}

test('in portrait the chips are on one line under the top line, scrolling sideways: the gear, the instrument, Key, Got it and the Metronome', async () => {
  await onWindow(PORTRAIT, async () => {
    await renderSong();
    const chips = screen.getByTestId('chips');
    expect(chips.props.horizontal).toBe(true);
    const [gear, instrument, key, ...rest] = labelsIn('chips');
    expect([gear, instrument, rest]).toEqual(['Settings', 'Instrument: Piano', ['Got it', 'Metronome off']]);
    expect(key).toMatch(/^Key: /);
    // The place is the top line's, the song's title on its dropdown.
    expect(within(chips).queryByRole('button', { name: /^Place: / })).toBeNull();
    expect(screen.getByTestId('series').props.children).toBe('Frère Jacques');
  });
});

// Since session 110, stopped and playing (docs/planning/mockups/presentation-mode.svg). Series 1's C4 takes the line
// group below Oval-4-369's staff; with Touch in Pluck or Strum the instruction's line says how to pull until the first pull.
// Since session 122 with each instrument of the list: the piano's keyboard, the mandolin's and the ukulele's
// fretboards and the recorder's holes, the largest picture among them included.
test.each([
  ['touch', 'piano'],
  ['touch', 'guitar'],
  ['touch', 'guitar-chords'],
  ['piano', 'piano'],
  ['mandolin', 'piano'],
  ['recorder', 'piano'],
  ['ukulele', 'piano'],
] as const)(
  'on a 360 by 640 phone with %s (%s mode) the screen fits stopped and playing, and playing every staff is at semitonePixels',
  async (instrument, touchMode) => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument, touchMode }));
      for (const open of [renderPractice, renderQuarters, renderSong]) {
        await open();
        // Stopped: the description, the chips, the staff or the tape, the instruction's line where it shows, the strip
        // and the transport; the staff smaller only where it would not otherwise fit.
        expect(screen.queryByTestId('instruction') !== null).toBe(instrument === 'touch' && touchMode !== 'piano');
        expect(portraitHeight()).toBeLessThanOrEqual(PORTRAIT.height);
        const stopped = screen.queryByTestId('tape') ? undefined : measure().scale;
        expect(stopped ?? 0).toBeLessThanOrEqual(semitonePixels(PORTRAIT, 16) + 1e-9);
        // Playing: the one line, the staff or the tape at the one scale, and the strip; no chips, no transport, its
        // buttons on presentation mode's line (session 116).
        await press('Play');
        expect(screen.queryByTestId('chips')).toBeNull();
        expect(screen.queryByText('Speed')).toBeNull();
        expect(within(screen.getByTestId('playing-line')).getByRole('button', { name: 'Next' })).toBeTruthy();
        expect(playingHeight()).toBeLessThanOrEqual(PORTRAIT.height);
        if (!screen.queryByTestId('tape')) expect(measure().scale).toBeCloseTo(semitonePixels(PORTRAIT, 16), 9);
        // Paused it fits the same; the exit brings the chips back.
        await press('Pause');
        expect(screen.queryByTestId('chips')).toBeNull();
        expect(playingHeight()).toBeLessThanOrEqual(PORTRAIT.height);
        await press('Leave presentation mode');
        expect(screen.getByTestId('chips')).toBeTruthy();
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
    // No pass round on the transport since session 116: the pass is the top line's toggle, its ear and hand.
    expect(screen.queryByTestId('transport-listen')).toBeNull();
    expect(screen.queryByTestId('transport-turn')).toBeNull();
    expect(within(button('Listen')).getByTestId('pass-listen')).toBeTruthy();
    expect(within(button('Your turn')).getByTestId('pass-your-turn')).toBeTruthy();
    await press('Play');
    expect(screen.queryByTestId('transport-play')).toBeNull();
    // Playing in portrait, Pause is presentation mode's, with no caption (session 116); in landscape the transport's.
    if (orientation === 'landscape') {
      expect(within(button('Pause')).getByTestId('transport-pause')).toBeTruthy();
      expect(screen.getByText('Pause')).toBeTruthy();
    } else expect(within(button('Pause')).getByTestId('present-pause')).toBeTruthy();
    expect(screen.queryByText(TRANSPORT_EMOJI)).toBeNull();
    await press('Pause');
    if (orientation === 'portrait') await press('Leave presentation mode');
    expect(within(button('Play')).getByTestId('transport-play')).toBeTruthy();
  });
});

// ---- Presentation mode (session 116, frames 4 and 5 of docs/planning/mockups/top-line-and-chips.svg) -------------

test.each(['piano', 'touch'] as const)(
  "in presentation mode with the %s its one line is the exit, Passes, Back, Pause and Next as icons, then the toggle; it fits 360 by 640",
  async (instrument) => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      await renderQuarters();
      await press('Play');
      const line = screen.getByTestId('playing-line');
      expect(within(line).getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
        'Leave presentation mode',
        'Passes: ∞',
        'Back',
        'Pause',
        'Next',
        'Listen',
        'Your turn',
      ]);
      // Each an icon in its round, half its width: the exit and Pause 40 across, the rest 36; no captions, no emoji.
      for (const [name, testID, across] of [
        ['Leave presentation mode', 'present-exit', 40],
        ['Passes: ∞', 'present-passes', 36],
        ['Back', 'present-back', 36],
        ['Pause', 'present-pause', 40],
        ['Next', 'present-next', 36],
      ] as const) {
        const round = button(name);
        expect(sized(round.props.style)).toMatchObject({ width: across, height: across });
        const icon = within(round).getByTestId(testID).props as Drawn;
        expect(icon.xml).toMatch(/^<svg [^>]*viewBox="0 0 24 24"/);
        expect(icon.width).toBe(across / 2);
      }
      // The exit's four corners turned inward.
      expect(drawnSvg('present-exit')!.xml).toContain('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5');
      expect(button('Back').props.accessibilityHint).toBe('Hold to go to the first bars');
      expect(within(line).queryByText(TRANSPORT_EMOJI)).toBeNull();
      expect(within(line).queryByText('Pause')).toBeNull();
      // Its line 48 high, its buttons and the toggle no wider than the column: 352 of 360.
      const style = sized(line.props.style);
      expect(style.height).toBe(48);
      expect(16 + 40 + 36 + 36 + 40 + 36 + 2 * 42 + 16 + 6 * style.gap!).toBeLessThanOrEqual(PORTRAIT.width);
      expect(playingHeight()).toBeLessThanOrEqual(PORTRAIT.height);
    });
  },
);

test("presentation mode's Passes, Back and Next work as the transport's do, playing on", async () => {
  await renderPractice();
  await press('Play');
  await press('Passes: ∞');
  expect(button('Passes: 1').props.accessibilityState).toMatchObject({ selected: true });
  await press('Next');
  expect(button('Pause')).toBeTruthy();
  expect(screen.getByTestId('playing-line')).toBeTruthy();
  await press('Pause');
  await press('Leave presentation mode');
  expect(place()).toBe('Series 1 · bar 2 of 8');
});

test('Pause stays in presentation mode and Play plays on from it; only the exit leaves it, for the stopped screen', async () => {
  await renderQuarters();
  await press('Play');
  await advance(LATE + 1000);
  await press('Pause');
  // Paused: the same one line, its round Play, no chips and no transport.
  const line = screen.getByTestId('playing-line');
  expect(within(line).getByRole('button', { name: 'Play' })).toBeTruthy();
  expect(within(button('Play')).getByTestId('present-play')).toBeTruthy();
  expect(screen.queryByTestId('chips')).toBeNull();
  expect(screen.queryByTestId('top-line')).toBeNull();
  expect(screen.queryByText('Speed')).toBeNull();
  // Play plays on, still in it.
  play.mockClear();
  await press('Play');
  expect(button('Pause')).toBeTruthy();
  await advance(LATE + 2000);
  expect(play).toHaveBeenCalled();
  // The exit, playing: it stops, every sound set cancelled, and the stopped screen comes back.
  const set = cancels.slice();
  await press('Leave presentation mode');
  expect(screen.queryByTestId('playing-line')).toBeNull();
  expect(screen.getByTestId('top-line')).toBeTruthy();
  expect(screen.getByTestId('chips')).toBeTruthy();
  expect(button('Play')).toBeTruthy();
  for (const cancel of set) expect(cancel).toHaveBeenCalled();
  play.mockClear();
  await advance(20_000);
  expect(play).not.toHaveBeenCalled();
});

// ---- The Play Area (session 125, docs/planning/mockups/play-area.svg as session 125's form approved it) -----------

/**
 * The Play Area as the screen lays it out, by its styles: its room, the block's offset in it, the margin, and the
 * block's parts, the score (its staff and its padding) and the instrument (its picture, the instruction's line over
 * it where it shows).
 */
function playAreaOnScreen() {
  const style = sized(screen.getByTestId('play-area').props.style) as { minHeight?: number; height?: number; paddingTop: number };
  const instrument =
    (drawnSvg('touch') ?? drawnSvg('fingering'))!.height + (screen.queryByTestId('instruction') ? 22 : 0);
  const score = staffHeightOnScreen();
  const margin = sized(screen.getByTestId('play-area-margin').props.style).height!;
  return { room: style.minHeight ?? style.height!, top: style.paddingTop, margin, score, instrument, block: score + margin + instrument };
}
/** The transport's height in portrait: its padding, the large round, the gap and the caption's line. */
const transportHeight = () =>
  2 * transportPadding() + transportRound('Play').height + withGap(button('Play')).gap! + sized(screen.getByText('Speed').props.style).lineHeight!;

test.each(['piano', 'mandolin', 'ukulele', 'recorder', 'touch'] as const)(
  'in presentation mode with the %s on a 360 by 640 phone the score, a margin of 100 and the instrument are one block centred under the line',
  async (instrument) => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      await renderPractice();
      await press('Play');
      expect(screen.getByTestId('playing-line')).toBeTruthy();
      const area = playAreaOnScreen();
      // The room runs from presentation mode's line (48) to the screen's foot.
      expect(area.room).toBeCloseTo(PORTRAIT.height - 48, 6);
      // The block fits, so the margin is the most, and the block is centred: as much room above it as below.
      expect(area.margin).toBe(PLAY_AREA_MOST);
      expect(area.block).toBeLessThanOrEqual(area.room);
      expect(area.top).toBeCloseTo(area.room - area.top - area.block, 6);
      // The instrument is in the block, under the margin, under the score.
      const play = screen.getByTestId('play-area');
      expect(within(play).getByTestId('score')).toBeTruthy();
      expect(within(play).getByTestId(instrument === 'touch' ? 'touch' : 'fingering')).toBeTruthy();
      // The portrait screen still fits 360 by 640.
      expect(48 + area.top + area.block).toBeLessThanOrEqual(PORTRAIT.height + 1e-6);
    });
  },
);

test("in presentation mode a song's tape, the margin and the piano are one block centred under the line", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 0 }));
    await renderPractice();
    await press('Play');
    expect(screen.getByTestId('tape')).toBeTruthy();
    const area = playAreaOnScreen();
    expect(area.room).toBeCloseTo(PORTRAIT.height - 48, 6);
    expect(area.margin).toBeCloseTo(Math.max(PLAY_AREA_LEAST, Math.min(PLAY_AREA_MOST, area.room - area.score - area.instrument)), 6);
    expect(area.top).toBeCloseTo(Math.max(0, (area.room - area.block) / 2), 6);
  });
});

test('in presentation mode with Touch the margin shrinks on a shorter phone, never under 20, and a block taller than the room scrolls from its top', async () => {
  for (const height of [560, 480]) {
    await onWindow({ width: 360, height }, async () => {
      await act(() => settings.update({ instrument: 'touch' }));
      await renderPractice();
      await press('Play');
      const area = playAreaOnScreen();
      expect(area.room).toBeCloseTo(height - 48, 6);
      const left = area.room - area.score - area.instrument;
      expect(left).toBeLessThan(PLAY_AREA_MOST);
      expect(area.margin).toBeCloseTo(Math.max(PLAY_AREA_LEAST, left), 6);
      expect(area.margin).toBeGreaterThanOrEqual(PLAY_AREA_LEAST);
      // Fitting, it is centred; taller than its room, it starts at the line and the screen scrolls the rest.
      expect(area.top).toBeCloseTo(Math.max(0, (area.room - area.block) / 2), 6);
      if (left < PLAY_AREA_LEAST) expect(area.top).toBe(0);
    });
  }
});

test.each(['piano', 'touch'] as const)(
  'stopped with the %s on a 360 by 640 phone the Play Area is under the chips line, centred over the transport',
  async (instrument) => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument }));
      await renderPractice();
      expect(screen.getByTestId('chips')).toBeTruthy();
      const area = playAreaOnScreen();
      // The room runs from the chips line's foot (96) to the transport, which is under the Play Area, not in it.
      expect(area.room).toBeCloseTo(PORTRAIT.height - 96 - transportHeight(), 6);
      expect(within(screen.getByTestId('play-area')).queryByText('Speed')).toBeNull();
      expect(area.margin).toBeCloseTo(Math.max(PLAY_AREA_LEAST, Math.min(PLAY_AREA_MOST, area.room - area.score - area.instrument)), 6);
      // The staff is fitted, so the block fits its room, centred in it, and the screen fits 360 by 640.
      expect(area.block).toBeLessThanOrEqual(area.room + 1e-6);
      expect(area.top).toBeCloseTo(area.room - area.top - area.block, 6);
      expect(96 + area.top + area.block + transportHeight()).toBeLessThanOrEqual(PORTRAIT.height + 1e-6);
    });
  },
);

test('in landscape with the piano the staff, the margin and the keyboard are one block centred under the top bar', async () => {
  await onWindow(LANDSCAPE, async () => {
    await renderPractice();
    const style = sized(screen.getByTestId('play-area').props.style) as { height: number; paddingTop: number };
    const regions = landscapeRegions(LANDSCAPE);
    expect(style.height).toBeCloseTo(LANDSCAPE.height - regions.topBar.height, 6);
    const score = sized(screen.getByTestId('score').props.style).height!;
    const keyboard = drawnSvg('fingering')!.height;
    const margin = sized(screen.getByTestId('play-area-margin').props.style).height!;
    // The staff is as tall as it is drawn, no taller than the keyboard and the least margin leave (it scrolls there,
    // as it scrolled in its region before); the room left over is the margin, under the most.
    expect(score).toBeCloseTo(Math.min(drawnSvg('measure')!.height, style.height - keyboard - PLAY_AREA_LEAST), 6);
    expect(score).toBeGreaterThan(0);
    expect(margin).toBeCloseTo(Math.max(PLAY_AREA_LEAST, Math.min(PLAY_AREA_MOST, style.height - score - keyboard)), 6);
    expect(style.paddingTop).toBeCloseTo(Math.max(0, (style.height - score - margin - keyboard) / 2), 6);
  });
});

test('with Touch chosen on a 640 by 360 phone the strip says to turn the phone to portrait, and draws no NoteComb', async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(noteComb()).toBeUndefined();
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

test("in portrait Touch's faces are offered on the settings popup's General tab with Touch chosen, not in the instrument list, and each redraws the NoteComb", async () => {
  await renderPractice();
  await press('Settings');
  expect(screen.queryByRole('button', { name: 'Letters' })).toBeNull();
  await press('Close');
  await press('Instrument: Piano');
  await press('Touch');
  expect(settings.get().instrument).toBe('touch');
  // The instrument list lists the instruments alone (session 110).
  await press('Instrument: Touch');
  expect(button('Touch').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.queryByRole('button', { name: 'Letters' })).toBeNull();
  await press('Instrument: Touch');
  // Heads on a staff by default: one staff of the pack across the hexagons.
  const xml = () => noteComb()!;
  expect(xml()).toMatch(/<line class="line"/);
  const faces: [string, (svg: string) => boolean][] = [
    ['Letters', (svg) => svg.includes('class="colour"') && !svg.includes('class="line"')],
    ['Large heads', (svg) => !svg.includes('class="colour"') && !svg.includes('class="line"')],
    ['Heads on a staff', (svg) => svg.includes('class="line"') && !svg.includes('class="colour"')],
  ];
  // Each chosen in one visit (session 117): the popup stays open, the face shown chosen and drawn beneath.
  await press('Settings');
  for (const [name, drawn] of faces) {
    await press(name);
    expect(screen.getByTestId('popup')).toBeTruthy();
    expect(button(name).props.accessibilityState).toMatchObject({ selected: true });
    expect(drawn(xml())).toBe(true);
  }
  await press('Close');
  expect(settings.get().touchFace).toBe('staff');
});

test("on a 640 by 360 phone Touch's faces are chosen on the settings popup's General tab, not in the instrument sheet", async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ instrument: 'touch', series: 5, group: 2 }));
    await renderPractice();
    await press('Instrument: Touch');
    expect(sheetTitle()).toBe('Instrument');
    expect(screen.queryByRole('button', { name: 'Letters' })).toBeNull();
    await press('Settings');
    await press('Letters');
    expect(screen.getByTestId('popup')).toBeTruthy();
    expect(settings.get().touchFace).toBe('letters');
  });
});

test("under Touch a song offers no Part chip, and Yankee Doodle's melody in G lies on the NoteComb, every note a hexagon", async () => {
  // Yankee Doodle's melody in G, which session 81's strip could not hold.
  await act(() => settings.update({ instrument: 'touch', series: 15, song: 'yankee-doodle', group: 0, songKey: 'G' }));
  await onWindow(PORTRAIT, async () => {
    await renderPractice();
    expect(screen.queryByRole('button', { name: /^Part: / })).toBeNull();
    expect(screen.queryByTestId('touch-turn')).toBeNull();
    const melody = songInCore('yankee-doodle', 'G', piano, STAFF, TOUCH_RANGE);
    const pitches = melody.bars.flat().flatMap((n) => (n.pitch ? [midiNumber(n.pitch)] : []));
    expect(pitches.length).toBeGreaterThan(0);
    expect(pitches.filter((p) => !combPitches().includes(p))).toEqual([]);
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
/** The NoteComb's marks' hexagons, by their pitches, whose drawing carries a mark. */
const combMarked = (mark: string) =>
  combMarks()
    .split('<g id="note-comb-')
    .slice(1)
    .filter((cell) => cell.includes(mark))
    .map((cell) => Number(cell.slice(0, cell.indexOf('"'))));
/** The NoteComb's hexagons ringed as the hint, by their pitches. */
const touchHinted = () => combMarked('class="hint"');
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
      expect(passOn()).toBe('Listen');
      expect(fingeringMarked()).toBe(true);
      if (instrument === 'piano') expect(pressedKeys()).toEqual([SCALE()[beat]]);
    }
    await toYourTurn(7);
    for (let beat = 0; beat < 8; beat++) {
      if (beat > 0) await advance(1000);
      expect(passOn()).toBe('Your turn');
      expect(measure().highlighted).toHaveLength(1);
      expect(fingeringMarked()).toBe(false);
    }
    // Paused in Your turn, still nothing.
    await press('Pause');
    expect(fingeringMarked()).toBe(false);
  },
);

test("under Touch the NoteComb rings the note heard's own hexagon in Listen, and nothing in Your turn with every hexagon offered", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    await press('Play');
    await advance(scaleHeard(0, 3) + 20);
    expect(passOn()).toBe('Listen');
    // F4: its own hexagon, and no other F.
    expect(SCALE()[3]).toBe(65);
    expect(touchHinted()).toEqual([65]);
    await toYourTurn(3);
    expect(passOn()).toBe('Your turn');
    expect(measure().highlighted).toHaveLength(1);
    expect(touchHinted()).toEqual([]);
  });
});

test("the toggle changes Listen to Your turn and back: stopped it stays stopped and Play plays the pass chosen; playing, the music plays on", async () => {
  await renderQuarters();
  const words = () => passOn();
  /** Advances the fake clock `ms` a second at a time, so each pass is rendered before its frames tick it. */
  const along = async (ms: number) => {
    for (let left = ms; left > 0; left -= 1000) await advance(Math.min(1000, left));
  };
  // Stopped: each tap changes the pass, and nothing plays.
  expect(words()).toBe('Listen');
  await press('Your turn');
  expect(words()).toBe('Your turn');
  await press('Listen');
  expect(words()).toBe('Listen');
  await press('Your turn');
  expect(button('Play')).toBeTruthy();
  expect(play).not.toHaveBeenCalled();
  // Play plays Your turn, then the loop carries on into Listen.
  await press('Play');
  await along(scaleHeard(0, 0) + 20);
  expect(words()).toBe('Your turn');
  expect(button('Pause')).toBeTruthy();
  await along(scaleHeard(1, 0) - scaleHeard(0, 0));
  expect(words()).toBe('Listen');
  // Playing Listen, a tap goes into Your turn from its count-in, playing on, every sound Listen set cancelled.
  const listened = cancels.slice();
  await press('Your turn');
  expect(button('Pause')).toBeTruthy();
  expect(words()).toBe('Your turn');
  expect(listened.every((cancel) => cancel.mock.calls.length > 0)).toBe(true);
  // Playing Your turn, a tap goes into Listen, playing on: its first note sounds after its count-in.
  play.mockClear();
  await press('Listen');
  expect(button('Pause')).toBeTruthy();
  expect(words()).toBe('Listen');
  await along(scaleHeard(0, 0) + 20);
  expect(words()).toBe('Listen');
  expect(play.mock.calls.length).toBeGreaterThan(0);
});

test("under Touch through a Listen pass the NoteComb's drawing is given to the screen once, and the ring is on each note's hexagon at that note's time", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    const drawings = new Set([noteComb()]);
    await press('Play');
    for (let beat = 0; beat < 8; beat++) {
      // Just before the note is heard the ring is still on the note before (the first note's, before the first).
      await advance(scaleHeard(0, beat) - 20 - (beat === 0 ? 0 : scaleHeard(0, beat - 1) + 20));
      expect(touchHinted()).toEqual([SCALE()[Math.max(0, beat - 1)]]);
      await advance(40);
      expect(passOn()).toBe('Listen');
      expect(touchHinted()).toEqual([SCALE()[beat]]);
      drawings.add(noteComb());
    }
    expect(drawings.size).toBe(1);
  });
});

test("under Touch a tap in Your turn goes into Manual Touch and rings the tapped note's own hexagon", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    await press('Play');
    await advance(scaleHeard(0, 0) + 20);
    await toYourTurn(0);
    expect(touchHinted()).toEqual([]);
    // The staff as presentation mode draws it, at semitonePixels' scale, which the stopped screen's may be under.
    const drawn = measure();
    await fireEvent(button(/^Series 7 · bars 1–2 of 2:/), 'pressIn', tapAt((drawn.heads[5] - drawn.left) * drawn.scale));
    expect(screen.getByText(MANUAL_TOUCH)).toBeTruthy();
    expect(touchHinted()).toEqual([SCALE()[5]]);
  });
});

/** A hexagon's centre on the NoteComb's drawing, by its pitch. */
function combPlace(pitch: number): { x: number; y: number } {
  const [, x, y] = noteComb()!.match(new RegExp(`<g id="note-comb-${pitch}" transform="translate\\(([-\\d.]+) ([-\\d.]+)\\)"`))!;
  return { x: Number(x), y: Number(y) };
}
/** Where a test puts the NoteComb's top left on the page. */
const COMB_CORNER = { x: 23, y: 310 };
/**
 * A finger's touch event on the NoteComb, as the platform gives it: its identifier, its place on the page, at a
 * hexagon's centre by its pitch, or at a point of the drawing, and the NoteComb, which measures its own place there.
 */
function combTouch(id: number, at: number | { x: number; y: number }) {
  const { xml, width } = screen.getByTestId('touch').props as Drawn & { width: number };
  const [left, top, frame] = xml.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const { x, y } = typeof at === 'number' ? combPlace(at) : at;
  const pixels = width / frame;
  return {
    nativeEvent: {
      changedTouches: [{ identifier: id, pageX: COMB_CORNER.x + (x - left) * pixels, pageY: COMB_CORNER.y + (y - top) * pixels }],
    },
    currentTarget: { measure: (done: (...at: number[]) => void) => done(0, 0, 0, 0, COMB_CORNER.x, COMB_CORNER.y) },
  };
}
type CombPoint = Parameters<typeof combTouch>[1];
const fingerDown = (id: number, at: CombPoint) => fireEvent(screen.getByTestId('noteComb'), 'touchStart', combTouch(id, at));
const fingerUp = (id: number, at: CombPoint) => fireEvent(screen.getByTestId('noteComb'), 'touchEnd', combTouch(id, at));
/** The NoteComb's hexagons drawn pressed, by their pitches: the pressed colour's heavier outline. */
const combPressed = () => combMarked(`stroke="${KEY_COLOURS.pressed}" stroke-width="${PRESSED_STROKE}"`);
/** Each held note as the port was given it: its sample and rate. */
const held = () => hold.mock.calls.map(([sample, rate]) => [sample, rate]);
const heldNote = (instrument: string, midi: number) => {
  const { sample, rate } = bankSample(instrument, midi);
  return [sample, rate];
};
/**
 * Each note Strike struck as the port was given it: its sample and rate. Strike plays the Piano's note (session 126),
 * through play with no delay, as a tap does; a pass's sounds are played with one.
 */
const struck = () => play.mock.calls.filter(([, , delay]) => delay === undefined).map(([sample, rate]) => [sample, rate]);
/** How many of a pass's sounds were played: those with a delay. */
const passPlays = () => play.mock.calls.filter(([, , delay]) => delay !== undefined).length;

test('under Touch a hexagon strikes the Piano\'s note at once, and lifting it lets the note ring', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    await fingerDown(1, 64);
    expect(struck()).toEqual([heldNote('piano', 64)]);
    // Played at once as a key of the Piano is, with no delay, and nothing held.
    expect(hold).not.toHaveBeenCalled();
    await fingerUp(1, 64);
    expect(cancels[0]).not.toHaveBeenCalled();
  });
});

test('under Touch two touches on one half of the NoteComb both sound and are both drawn pressed', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    // G3 and D4, both left of the seam: no lockout.
    const half = Number(noteComb()!.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)![1]) / 2;
    expect(Math.max(combPlace(55).x, combPlace(62).x)).toBeLessThan(half);
    await fingerDown(1, 55);
    await fingerDown(2, 62);
    expect(struck()).toEqual([heldNote('piano', 55), heldNote('piano', 62)]);
    expect(combPressed()).toEqual([55, 62]);
    await fingerUp(2, 62);
    expect(cancels[0]).not.toHaveBeenCalled();
    expect(cancels[1]).not.toHaveBeenCalled();
    expect(combPressed()).toEqual([55]);
    await fingerUp(1, 55);
    expect(combPressed()).toEqual([]);
  });
});

test("under Touch a tap at each hexagon's centre strikes its own pitch, B4 and C5 and each note an octave apart among them", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    expect(COMB_PITCHES).toEqual(expect.arrayContaining([71, 72, 60]));
    for (const pitch of COMB_PITCHES) {
      play.mockClear();
      await fingerDown(pitch, pitch);
      expect({ pitch, struck: struck() }).toEqual({ pitch, struck: [heldNote('piano', pitch)] });
      await fingerUp(pitch, pitch);
    }
  });
});

test('under Touch a tap in the seam between G#3 and A3 strikes the nearer, and one beyond reach nothing', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderPractice();
    const [gSharp, a] = [combPlace(56), combPlace(57)];
    const along = (t: number) => ({ x: gSharp.x + t * (a.x - gSharp.x), y: gSharp.y + t * (a.y - gSharp.y) });
    await fingerDown(1, along(0.52));
    expect(struck()).toEqual([heldNote('piano', 57)]);
    await fingerUp(1, along(0.52));
    play.mockClear();
    await fingerDown(2, along(0.48));
    expect(struck()).toEqual([heldNote('piano', 56)]);
    await fingerUp(2, along(0.48));
    play.mockClear();
    // The face's top left and bottom right corners, which the tilted rows leave empty, beyond every hexagon's reach.
    const comb = noteCombLayout(PORTRAIT.width);
    for (const corner of [{ x: 0, y: 0 }, { x: comb.width, y: comb.height }]) {
      expect(noteCombAt(comb, corner)).toBeUndefined();
      await fingerDown(3, corner);
      expect(struck()).toEqual([]);
      await fingerUp(3, corner);
    }
    expect(combPressed()).toEqual([]);
  });
});

/** Touch's modes' rows, each its name and what it is like, and the octave's rows as they were listed before session 105. */
const MODE_ROW = /^(Strike|Pluck|Strum|Pluck\/Strum) \(/;
const OCTAVE_ROW = /^Octave: /;
const STRIKE_ROW = 'Strike (like a piano, one note at a time)';
const PLUCK_ROW = 'Pluck (like a guitar: pull a note to pluck it)';
const STRUM_ROW =
  'Strum (like a guitar: tap notes first, then pull one to strum the chord; for playing freely, the exercises have no chords yet)';

test("with Touch chosen the settings popup offers the three modes, Strike, Pluck and Strum, each with what it is like, and keeps the one chosen; no octave row, and the instrument list offers neither", async () => {
  await renderPractice();
  await press('Instrument: Piano');
  await press('Touch');
  await press('Settings');
  expect(button('Letters')).toBeTruthy();
  expect(button('Buttons: All')).toBeTruthy();
  expect(button('Adaptive rhythm')).toBeTruthy();
  expect(screen.getAllByRole('button', { name: MODE_ROW }).map((b) => b.props.accessibilityLabel)).toEqual([STRIKE_ROW, PLUCK_ROW, STRUM_ROW]);
  expect(screen.queryByRole('button', { name: OCTAVE_ROW })).toBeNull();
  await press(PLUCK_ROW);
  expect(settings.get().touchMode).toBe('guitar');
  await press(STRUM_ROW);
  expect(settings.get().touchMode).toBe('guitar-chords');
  await press(STRIKE_ROW);
  expect(settings.get().touchMode).toBe('piano');
  expect(button(STRIKE_ROW).props.accessibilityState).toMatchObject({ selected: true });
  await press('Close');
  await press('Instrument: Touch');
  expect(screen.queryByRole('button', { name: MODE_ROW })).toBeNull();
  expect(screen.queryByRole('button', { name: OCTAVE_ROW })).toBeNull();
});

const fingerMove = (id: number, at: CombPoint) => fireEvent(screen.getByTestId('noteComb'), 'touchMove', combTouch(id, at));
/** A point of the drawing a number of pixels right of a hexagon's centre, by its pitch. */
function rightOf(pitch: number, pixels: number) {
  const { xml, width } = screen.getByTestId('touch').props as Drawn & { width: number };
  const frame = Number(xml.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)![1]);
  const { x, y } = combPlace(pitch);
  return { x: x + (pixels * frame) / width, y };
}
/** Whether the NoteComb's marks draw a pull's line. */
const pullDrawn = () => combMarks().includes('class="pull"');
/** The NoteComb's hexagons drawn chosen, by their pitches. */
const combChosen = () => combMarked('class="chosen"');
/** A touch on a hexagon pulled 13 pixels right and lifted. */
async function pullNote(id: number, pitch: number) {
  await fingerDown(id, pitch);
  await fingerMove(id, rightOf(pitch, 13));
  await fingerUp(id, rightOf(pitch, 13));
}

test("in Pluck a drag on a hexagon draws the pull's line until it sounds its guitar note once, with a tick", async () => {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
    await renderPractice();
    await fingerDown(1, 67);
    expect(held()).toEqual([]);
    expect(combPressed()).toEqual([67]);
    await fingerMove(1, rightOf(67, 11));
    expect(held()).toEqual([]);
    expect(pullDrawn()).toBe(true);
    await fingerMove(1, rightOf(67, 13));
    expect(held()).toEqual([heldNote('guitar', 67)]);
    expect(pullDrawn()).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(1);
    await fingerMove(1, rightOf(67, 60));
    await fingerUp(1, rightOf(67, 60));
    expect(held()).toEqual([heldNote('guitar', 67)]);
    expect(stops[0]).not.toHaveBeenCalled();
  });
  vibrate.mockRestore();
});

test('in Pluck a tap on a hexagon sounds nothing and draws nothing chosen, and a pull after it sounds its own note alone', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
    await renderPractice();
    for (const [id, pitch] of [[1, 67], [2, 60]]) {
      await fingerDown(id, pitch);
      await fingerUp(id, pitch);
    }
    expect(held()).toEqual([]);
    expect(combChosen()).toEqual([]);
    await fingerDown(3, 64);
    await fingerMove(3, rightOf(64, 13));
    await advance(100);
    expect(held()).toEqual([heldNote('guitar', 64)]);
    expect(combChosen()).toEqual([]);
  });
});

test('in Strum tapped notes are drawn chosen and sound nothing; a pull strums them with its own, lowest first', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar-chords' }));
    await renderPractice();
    for (const [id, pitch] of [[1, 67], [2, 60]]) {
      await fingerDown(id, pitch);
      await fingerUp(id, pitch);
    }
    expect(held()).toEqual([]);
    expect(combChosen()).toEqual([60, 67]);
    await fingerDown(3, 64);
    await fingerMove(3, rightOf(64, 13));
    await advance(100);
    expect(held()).toEqual([heldNote('guitar', 60), heldNote('guitar', 64), heldNote('guitar', 67)]);
    expect(combChosen()).toEqual([60, 64, 67]);
  });
});

test('in Strum notes chosen while stopped are cleared when Play starts the passage, and a tap while it plays chooses nothing', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar-chords' }));
    await renderPractice();
    for (const [id, pitch] of [[1, 67], [2, 60]]) {
      await fingerDown(id, pitch);
      await fingerUp(id, pitch);
    }
    expect(combChosen()).toEqual([60, 67]);
    await press('Play');
    expect(combChosen()).toEqual([]);
    await fingerDown(3, 64);
    await fingerUp(3, 64);
    expect(combChosen()).toEqual([]);
  });
});

test("a touch whose NoteComb is measured only later still lands on its own hexagon, its down, moves and up in their order", async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
    await renderPractice();
    const answers: (() => void)[] = [];
    const later = (at: CombPoint) => {
      const { nativeEvent, currentTarget } = combTouch(1, at);
      return { nativeEvent, currentTarget: { measure: (done: (...at: number[]) => void) => answers.push(() => currentTarget.measure(done)) } };
    };
    const comb = screen.getByTestId('noteComb');
    await fireEvent(comb, 'touchStart', later(67));
    await fireEvent(comb, 'touchMove', later(rightOf(67, 13)));
    await fireEvent(comb, 'touchEnd', later(rightOf(67, 13)));
    expect(held()).toEqual([]);
    await act(() => answers.forEach((answer) => answer()));
    expect(held()).toEqual([heldNote('guitar', 67)]);
    expect(combPressed()).toEqual([]);
  });
});

/** The mouse's event on the NoteComb in a browser, at a place as a finger's is: its type, its button and those held. */
function mouseEvent(at: CombPoint, more: { pointerType?: string; button?: number; buttons?: number } = {}) {
  const [{ pageX, pageY }] = combTouch(0, at).nativeEvent.changedTouches;
  return {
    nativeEvent: { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1, pageX, pageY, ...more },
    currentTarget: {
      getBoundingClientRect: () => ({ left: COMB_CORNER.x - window.scrollX, top: COMB_CORNER.y - window.scrollY }),
      setPointerCapture: captured,
    },
  };
}
const captured = jest.fn();
const mouseOn = (event: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', ...at: Parameters<typeof mouseEvent>) =>
  fireEvent(screen.getByTestId('noteComb'), event, mouseEvent(...at));

describe('the mouse on the NoteComb in a browser', () => {
  const os = Platform.OS;
  const scroll = { scrollX: window.scrollX, scrollY: window.scrollY };
  beforeEach(() => {
    Platform.OS = 'web';
    Object.assign(window, { scrollX: 5, scrollY: 40 });
    captured.mockClear();
  });
  afterEach(() => {
    Platform.OS = os;
    Object.assign(window, scroll);
  });

  test("strikes with its main button, captured until its release; another button, a hover and a finger's pointer sound nothing", async () => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument: 'touch' }));
      await renderPractice();
      await mouseOn('pointerDown', 64, { pointerType: 'touch' });
      await mouseOn('pointerDown', 64, { button: 2, buttons: 2 });
      await mouseOn('pointerMove', 64, { button: -1, buttons: 0 });
      expect(struck()).toEqual([]);
      expect(combPressed()).toEqual([]);
      expect(captured).not.toHaveBeenCalled();
      for (const end of ['pointerUp', 'pointerCancel'] as const) {
        play.mockClear();
        await mouseOn('pointerDown', 64);
        expect(captured).toHaveBeenLastCalledWith(1);
        expect(struck()).toEqual([heldNote('piano', 64)]);
        expect(combPressed()).toEqual([64]);
        await mouseOn(end, 64, { buttons: 0 });
        expect(combPressed()).toEqual([]);
        expect(struck()).toEqual([heldNote('piano', 64)]);
      }
    });
  });

  test('plucks a note pulled, and in Strum chooses a note clicked and strums it with the one pulled', async () => {
    await onWindow(PORTRAIT, async () => {
      await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
      await renderPractice();
      await mouseOn('pointerDown', 67);
      await mouseOn('pointerMove', rightOf(67, 11));
      expect(held()).toEqual([]);
      await mouseOn('pointerMove', rightOf(67, 13));
      await mouseOn('pointerUp', rightOf(67, 13), { buttons: 0 });
      expect(held()).toEqual([heldNote('guitar', 67)]);

      await act(() => settings.update({ touchMode: 'guitar-chords' }));
      hold.mockClear();
      await mouseOn('pointerDown', 60);
      await mouseOn('pointerUp', 60, { buttons: 0 });
      expect(combChosen()).toEqual([60]);
      await mouseOn('pointerDown', 64);
      await mouseOn('pointerMove', rightOf(64, 13));
      await advance(100);
      expect(held()).toEqual([heldNote('guitar', 60), heldNote('guitar', 64)]);
    });
  });
});

// Every pull plucks (session 118).
test('the NoteComb claims the touch it starts and keeps it until the finger lifts, the scroll view round it blocked from taking it', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar' }));
    await renderPractice();
    const { props } = screen.getByTestId('noteComb');
    expect(props.onStartShouldSetResponder()).toBe(true);
    // Its grant returning true blocks the native scroll view from intercepting the touch.
    expect(props.onResponderGrant()).toBe(true);
    expect(props.onResponderTerminationRequest()).toBe(false);
  });
});

test('in Strum a pull begun while stopped and finished after Play still plucks its note, alone', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'guitar-chords' }));
    await renderPractice();
    await fingerDown(1, 67);
    await fingerUp(1, 67);
    await fingerDown(2, 64);
    await press('Play');
    hold.mockClear();
    await fingerMove(2, rightOf(64, 13));
    await advance(100);
    expect(held()).toEqual([heldNote('guitar', 64)]);
    await fingerUp(2, rightOf(64, 13));
  });
});

test.each([
  ['Pluck', 'guitar', PULL_HOW],
  ['Strum', 'guitar-chords', STRUM_HOW],
] as const)("in %s the instruction says how to play until the first pull, then the pass's words", async (_, touchMode, how) => {
  expect(PULL_HOW).not.toBe(STRUM_HOW);
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode }));
    await renderPractice();
    expect(screen.getByTestId('instruction').props.children).toBe(how);
    await fingerDown(1, 64);
    await fingerUp(1, 64);
    expect(screen.getByTestId('instruction').props.children).toBe(how);
    await pullNote(2, 64);
    expect(screen.queryByText(how)).toBeNull();
  });
});

test('in Strike a moving touch strikes its piano note on landing and pulls nothing, and the instruction never says how to pull', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchMode: 'piano' }));
    await renderPractice();
    expect(screen.queryByText(PULL_HOW)).toBeNull();
    expect(screen.queryByText(STRUM_HOW)).toBeNull();
    await fingerDown(1, 64);
    expect(struck()).toEqual([heldNote('piano', 64)]);
    await fingerMove(1, rightOf(64, 40));
    expect(struck()).toEqual([heldNote('piano', 64)]);
    expect(pullDrawn()).toBe(false);
    await fingerUp(1, rightOf(64, 40));
    expect(cancels[0]).not.toHaveBeenCalled();
  });
});

test('under Touch playing the NoteComb in Your turn grades nothing: the pass, the words and the hint are as they were', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch' }));
    await renderQuarters();
    await press('Play');
    await advance(scaleHeard(0, 0) + 20);
    await toYourTurn(0);
    const before = { highlighted: measure().highlighted, plays: passPlays() };
    await fingerDown(1, 60);
    await fingerUp(1, 60);
    expect(struck()).toEqual([heldNote('piano', 60)]);
    expect(passOn()).toBe('Your turn');
    expect(screen.queryByText(MANUAL_TOUCH)).toBeNull();
    expect(measure().highlighted).toEqual(before.highlighted);
    expect(passPlays()).toBe(before.plays);
    expect(touchHinted()).toEqual([]);
  });
});

test('a tap in Your turn goes into Manual Touch and marks the tapped note', async () => {
  await renderQuarters();
  const drawn = measure();
  await press('Play');
  await advance(scaleHeard(0, 0) + 20);
  await toYourTurn(0);
  expect(passOn()).toBe('Your turn');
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

/**
 * Songs whose eighths, as close as they can stand, are wider than the room right of the playhead in a pack: Oval-4-48's
 * four heads to a note and its wide clef. Their bars are as close as they can be.
 */
const TOO_WIDE: Record<string, string[]> = { 'oval-4-48': ['frere-jacques', 'yankee-doodle'] };

// The clefs of Oval-3-48 and Oval-4-48 are wider than the playhead's share of the window (session 149).
test.each(
  ['oval-4-369', 'oval-3-48', 'oval-4-48'].flatMap((id) => songs.map((song) => [song.title, id, song] as const)),
)('on a 360 by 640 phone %s in %s keeps its widest bar in the room right of the playhead: one full bar ahead', async (_, id, song) => {
  const pack = BUNDLED_PACKS.find((p) => p.manifest.id === id)!;
  const { notation } = pack;
  const { phrase } = wholeSong(song.id, 'C', piano, staffSpan(notation));
  const width = Math.min(PORTRAIT.width, COLUMN_PIXELS);
  await act(() => packs.choose(pack));
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ series: song.after, song: song.id, group: 0, songKey: 'C' }));
    await renderPractice();
    const { scale } = measure('tape-line');
    const playhead = playheadX(notation, tapeOf(notation, phrase).line, scale, width);
    if (id !== 'oval-4-369') expect(playhead).toBeGreaterThan(PLAYHEAD_SHARE * width + 1);
    const bars = tapeBars();
    expect(bars.length).toBeGreaterThan(0);
    const widest = Math.max(...bars);
    if (TOO_WIDE[id]?.includes(song.id)) {
      const closest = phrase.bars.map((bar) => phraseScene(notation, { ...phrase, bars: [bar] }, Infinity, 0).lines[0].width);
      expect(widest).toBeCloseTo(Math.max(...closest) * scale, 1);
    } else {
      expect(widest).toBeLessThanOrEqual(width - playhead + 1e-6);
    }
  });
  await act(() => packs.choose(BUNDLED_PACK));
});

test("on a 640 by 360 phone a song's tape keeps its two-bar spacing", async () => {
  await onWindow(LANDSCAPE, async () => {
    await act(() => settings.update({ series: 15, song: 'yankee-doodle', group: 0, songKey: 'C' }));
    await renderPractice();
    const { phrase } = wholeSong('yankee-doodle');
    expect(drawnSvg('tape-line')!.xml).toBe(tapeOf(BUNDLED_PACK.notation, phrase, TWO_BAR_SPACING, { stemPlace: 'side', surface: SURFACE }).svg);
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
    await act(() => settings.update({ series: 15, song: 'yankee-doodle', group: 0, songKey: 'C' }));
    const line = measure('tape-line');
    expect(line.scale).toBeCloseTo(scale, 9);
    // Its widest bar already fits right of the playhead, so it is set no closer.
    const { phrase } = wholeSong('yankee-doodle');
    expect(tapeUnits(line.xml)).toBeCloseTo(tapeUnits(tapeOf(BUNDLED_PACK.notation, phrase, TWO_BAR_SPACING).svg), 9);
  });
});

test('songSpacing is two bars\' spacing where the widest bar fits, and else as close as it must be and no closer', () => {
  const notation = BUNDLED_PACK.notation;
  // Mary Had a Little Lamb: quarters, halves and a whole, whose bars close up with the spacing (a bar of eighths does not).
  const { phrase } = wholeSong(MARY);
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

// ---- Assistance on the NoteComb: the buttons' setting (session 91) -----------

/** À la carte's chromatic quarters from C4: a bar a group, C C# D D# first, in C major. */
const CHROMATIC_QUARTERS: ExerciseParams = { ...FOUR_EIGHTHS, rhythm: 'quarter', sequenceType: 'whole-scale' };
/** The NoteComb's hexagons drawn dimmed, by pitch: the face over the drawing (touch.ts's DIMMED_OPACITY). */
const touchDimmed = () => combMarked('fill-opacity="0.7"').sort((a, b) => a - b);
/**
 * Under Touch, with the buttons' setting given, Your turn on the chromatic quarters: stopped, its next note C4 (in the
 * key), then playing, just after C#4's beat is heard, C#4 next (outside it); `at` checks each.
 */
async function buttonsAt(touchButtons: TouchButtons, at: (next: number) => Promise<void> | void) {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchButtons }));
    await renderAlaCarte(CHROMATIC_QUARTERS);
    await press('Your turn');
    expect(passOn()).toBe('Your turn');
    await at(60);
    await press('Play');
    for (let left = heard(1) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
    expect(passOn()).toBe('Your turn');
    await at(61);
  });
}

test("the buttons' three settings are offered in the settings popup with Touch chosen, All at first, and the one chosen is kept", async () => {
  const names = ['All', 'In the key', 'Next note marked'].map((n) => `Buttons: ${n}`);
  await renderPractice();
  await press('Settings');
  expect(screen.queryByRole('button', { name: names[1] })).toBeNull();
  await press('Close');
  await press('Instrument: Piano');
  await press('Touch');
  await press('Settings');
  expect(screen.getAllByRole('button', { name: /^Buttons: / }).map((b) => b.props.accessibilityLabel)).toEqual(names);
  for (const name of names) expect(button(name).props.accessibilityState).toMatchObject({ selected: name === names[0] });
  await press(names[2]);
  expect(settings.get().touchButtons).toBe('marked');
  expect(button(names[2]).props.accessibilityState).toMatchObject({ selected: true });
  // The mode stays as it was: each is chosen by itself.
  expect(settings.get().touchMode).toBe('piano');
});

test('with the buttons at All nothing is dimmed or ringed in Your turn, at a note in the key or outside it', async () => {
  await buttonsAt('all', () => {
    expect(touchDimmed()).toEqual([]);
    expect(touchHinted()).toEqual([]);
  });
});

test("with the buttons In the key every hexagon off C major's scale is dimmed, never the next note's, and nothing is ringed", async () => {
  await buttonsAt('key', (next) => {
    expect(touchDimmed()).toEqual(COMB_PITCHES.filter((p) => [1, 3, 6, 8, 10].includes(p % 12) && p !== next));
    expect(touchHinted()).toEqual([]);
  });
});

test("with the buttons at Next note marked the next note's own hexagon alone is ringed, and nothing dimmed", async () => {
  await buttonsAt('marked', (next) => {
    expect(touchHinted()).toEqual([next]);
    expect(touchDimmed()).toEqual([]);
  });
});

test('a dimmed hexagon still sounds In the key', async () => {
  await buttonsAt('key', async (next) => {
    if (next !== 60) return;
    // C#4 is dimmed, C4 next: it still strikes.
    await fingerDown(1, 61);
    expect(struck()).toEqual([heldNote('piano', 61)]);
    await fingerUp(1, 61);
  });
});

/** The hexagons off C major's scale, in order. */
const OFF_C_MAJOR = COMB_PITCHES.filter((p) => [1, 3, 6, 8, 10].includes(p % 12));

test('with the buttons In the key every hexagon off the scale is dimmed in Listen too, stopped and playing, the note heard ringed', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchButtons: 'key' }));
    await renderAlaCarte(CHROMATIC_QUARTERS);
    expect(passOn()).toBe('Listen');
    expect(touchDimmed()).toEqual(OFF_C_MAJOR);
    await press('Play');
    for (let left = heard(1) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
    expect(passOn()).toBe('Listen');
    expect(touchHinted()).toEqual([61]);
    expect(touchDimmed()).toEqual(OFF_C_MAJOR);
    await press('Pause');
    expect(touchDimmed()).toEqual(OFF_C_MAJOR);
  });
});

test('Next note marked leaves Listen as it was: the note heard ringed, nothing dimmed, every hexagon sounding', async () => {
  await onWindow(PORTRAIT, async () => {
    await act(() => settings.update({ instrument: 'touch', touchButtons: 'marked' }));
    await renderAlaCarte(CHROMATIC_QUARTERS);
    await press('Play');
    for (let left = heard(1) + 20; left > 0; left -= 1000) await advance(Math.min(1000, left));
    expect(passOn()).toBe('Listen');
    expect(touchHinted()).toEqual([61]);
    expect(touchDimmed()).toEqual([]);
    await fingerDown(1, 64);
    expect(struck()).toEqual([heldNote('piano', 64)]);
  });
});

// ---- Adaptive rhythm on the NoteComb (session 92) ---------------------------

const RHYTHM_NAMES = ['Fixed rhythm', 'Adaptive rhythm'];
/** Under Touch with the rhythm adaptive, Your turn of series 7's C major scale, playing: waiting on its first note. */
async function adaptiveTurn() {
  await act(() => settings.update({ instrument: 'touch', touchRhythm: 'adaptive' }));
  await renderQuarters();
  await press('Your turn');
  await press('Play');
  expect(passOn()).toBe('Your turn');
}
/** A hexagon tapped on the NoteComb, by its pitch: down and up. */
async function tapHexagon(id: number, pitch: number) {
  await fingerDown(id, pitch);
  await fingerUp(id, pitch);
}
/** The index of the measure's lit head among its heads, or -1. */
const litHead = () => {
  const drawn = measure();
  expect(drawn.highlighted).toHaveLength(1);
  return drawn.heads.indexOf(drawn.highlighted[0]);
};

test('the rhythm is offered with Touch alone, Fixed at first, and the one chosen is kept', async () => {
  await renderPractice();
  await press('Settings');
  for (const name of RHYTHM_NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
  await press('Close');
  await press('Instrument: Piano');
  await press('Mandolin');
  await press('Settings');
  for (const name of RHYTHM_NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
  await press('Close');
  await press('Instrument: Mandolin');
  await press('Touch');
  await press('Settings');
  for (const name of RHYTHM_NAMES) expect(button(name).props.accessibilityState).toMatchObject({ selected: name === RHYTHM_NAMES[0] });
  await press('Adaptive rhythm');
  expect(settings.get().touchRhythm).toBe('adaptive');
  expect(settings.get().touchButtons).toBe('all');
});

test('with the rhythm kept adaptive and the piano chosen, Your turn keeps time on the clock', async () => {
  await act(() => settings.update({ touchRhythm: 'adaptive' }));
  await renderQuarters();
  await press('Your turn');
  await press('Play');
  await advance(heard(1) + 20);
  expect(passOn()).toBe('Your turn');
  expect(litHead()).toBe(1);
});

test('in an adaptive Your turn a tune played note by note at any pace reaches its end, the lit head at each note waited for', async () => {
  await onWindow(PORTRAIT, async () => {
    await adaptiveTurn();
    const scale = SCALE();
    expect(scale).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    // No clock: however long it waits, the first note stays lit, with no count-in and nothing sounded. There is no
    // rhythm graph (session 115): the lit head is the playhead.
    await advance(30_000);
    expect(litHead()).toBe(0);
    expect(digit()).toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(drawnSvg('rhythm-graph')).toBeUndefined();
    const paces = [0, 50, 3000, 12_000, 400, 0, 7000];
    for (const [i, midi] of scale.entries()) {
      await tapHexagon(i + 1, midi);
      expect(struck().at(-1)).toEqual(heldNote('piano', midi));
      if (i === 7) break;
      expect(litHead()).toBe(i + 1);
      await advance(paces[i]);
    }
    // The last note played, the pass ends as a fixed one does, and the loop carries on into Listen.
    expect(passOn()).toBe('Listen');
    expect(button('Pause')).toBeTruthy();
  });
});

test('in an adaptive Your turn a wrong note sounds and moves nothing, nor the right pitch class in another octave', async () => {
  await onWindow(PORTRAIT, async () => {
    await adaptiveTurn();
    await tapHexagon(1, 61);
    expect(struck()).toEqual([heldNote('piano', 61)]);
    expect(litHead()).toBe(0);
    // C5, an octave over the C4 waited for.
    await tapHexagon(3, 72);
    expect(struck().at(-1)).toEqual(heldNote('piano', 72));
    expect(litHead()).toBe(0);
    expect(passOn()).toBe('Your turn');
  });
});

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
  phraseScene(BUNDLED_PACK.notation, phrase, Infinity).lines.flatMap((l) => l.heads).length;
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
  "with Touch %s in each of the piano's keys and each pack is drawn and sounded with the notes songIn gives, in F#3 to B5, the most on the pack's staff",
  async (_, song) => {
    await onWindow(PORTRAIT, async () => {
      for (const pack of BUNDLED_PACKS) {
        const staff = staffSpan(pack.notation);
        await act(() => packs.choose(pack));
        for (const songKey of piano.keys) {
          const where = `${song.id} in ${songKey}, ${pack.manifest.id}`;
          await act(() => settings.update({ instrument: 'touch', series: song.after, song: song.id, group: 0, songKey }));
          await renderPractice();
          expect(button(`Key: ${songKey}`)).toBeTruthy();
          const moved = songInCore(song.id, songKey, piano, staff, TOUCH_RANGE);
          const notes = pitchesOf(moved.bars);
          expect({ where, inRange: inTouchRange(notes) }).toEqual({ where, inRange: true });
          // As many notes on the staff as any octave in F#3 to B5 puts there.
          const onStaff = (midis: number[]) => midis.filter((m) => m >= staff.lowest && m <= staff.highest).length;
          for (const octave of [-24, -12, 12, 24]) {
            const other = notes.map((m) => m + octave);
            if (inTouchRange(other)) expect({ where, octave, more: onStaff(other) > onStaff(notes) }).toEqual({ where, octave, more: false });
          }
          // The tape draws those notes, and Listen sounds them.
          expect({ where, heads: measure('tape-line').heads.length }).toEqual({
            where,
            heads: phraseScene(pack.notation, moved, Infinity).lines.flatMap((l) => l.heads).length,
          });
          await press('Play');
          const state = initialState(SEED, { series: song.after, song: song.id, songKey, partRange: TOUCH_RANGE, staff });
          expect(groupsOf(state, TOUCH_SPAN)).toEqual([{ phrase: moved, bar: 1 }]);
          const first = notePlays(reduce(state, { type: 'play' }), TOUCH_SPAN);
          expect({ where, plays: notesPlayed().slice(0, first.length) }).toEqual({ where, plays: rounded(first) });
          await press('Pause');
          await screen.unmount();
          play.mockClear();
        }
      }
      await act(() => packs.choose(BUNDLED_PACK));
    });
  },
);

test("with Touch Mary Had a Little Lamb lies wholly on the staff of each pack, in each of the piano's keys", () => {
  for (const pack of BUNDLED_PACKS) {
    const staff = staffSpan(pack.notation);
    for (const songKey of piano.keys) {
      const notes = pitchesOf(songInCore(MARY, songKey, piano, staff, TOUCH_RANGE).bars);
      expect({ pack: pack.manifest.id, songKey, off: notes.filter((m) => m < staff.lowest || m > staff.highest) }).toEqual({
        pack: pack.manifest.id,
        songKey,
        off: [],
      });
    }
  }
});

test("with Touch the Key chip steps through the piano's keys a song fits in, C, G and F; with the piano the same", async () => {
  for (const instrument of ['touch', 'piano'] as const) {
    await act(() => settings.update({ instrument, series: 17, song: 'ode-to-joy', group: 0, songKey: 'C' }));
    await renderPractice();
    for (const [from, to] of [['C', 'G'], ['G', 'F'], ['F', 'C']]) {
      await press(`Key: ${from}`);
      expect(settings.get().songKey).toBe(to);
    }
    await screen.unmount();
  }
});

test("with the piano a song is moved into the piano's range and onto the pack's staff", async () => {
  for (const song of songs) {
    for (const songKey of piano.keys) {
      await act(() => settings.update({ instrument: 'piano', series: song.after, song: song.id, group: 0, songKey }));
      await renderPractice();
      await press('Play');
      const state = initialState(SEED, { series: song.after, song: song.id, songKey, staff: STAFF });
      const first = notePlays(reduce(state, { type: 'play' }), RANGE);
      expect(notesPlayed().slice(0, first.length)).toEqual(rounded(first));
      expect(state.partRange).toBeUndefined();
      expect(groupsOf(state, RANGE)).toEqual([{ phrase: songInCore(song.id, songKey, piano, STAFF), bar: 1 }]);
      await press('Pause');
      await screen.unmount();
      play.mockClear();
    }
  }
});

// A teacher's program (session 130): opened on the Series tab from a file or a link, its fault shown, removed.

const OCTAVES = [
  '%%program-title Octaves',
  '',
  'X:1',
  'T:Over middle C',
  '%%series bars',
  'M:4/4',
  'L:1/4',
  'K:C',
  'A, B, C D | E F G A |]',
  '',
  'X:2',
  'T:Two octaves up and down',
  '%%series bars',
  'M:4/4',
  'L:1/8',
  'K:C',
  "C D E F G A B c | d e f g a b c'2 | c' b a g f e d c | B A G F E D C2 |]",
  '',
  'X:5',
  'T:A tune',
  'M:4/4',
  'L:1/4',
  'K:C',
  'C D E F | G A B c | c B A G | F E D C |]',
].join('\n');
/** Line 10 is the tune X:4, which has no T:. */
const WEEK_3 = ['%%program-title Week 3', '', 'X:1', 'T:One', 'M:4/4', 'L:1/4', 'K:C', 'C D E F |]', '', 'X:4', 'M:4/4', 'L:1/4', 'K:C', 'C D E F |]'].join('\n');
/** The guide's page on program files, which the Series tab's links open. */
const PROGRAMS_PAGE = 'https://notationtrainer.darndestdabbler.org/guide/program-files.html';
const OCTAVES_LINK = 'https://notationtrainer.darndestdabbler.org/programs/octaves.abc';

const pickDocument = require('expo-document-picker').getDocumentAsync as jest.Mock;
/** The picker gives a file of this name and text, as the browser's does. */
const picks = (name: string, text: string) =>
  pickDocument.mockResolvedValue({ canceled: false, assets: [{ name, uri: `blob:${name}`, file: { text: async () => text } }] });
let fetchText: jest.Mock;

/** Lets the opening of a program, its picker, fetch and storage, finish. */
const settle = () => act(async () => {});

/** The practice screen with its settings popup on the Series tab. */
async function renderSeriesTab() {
  await renderPractice();
  await press('Settings');
  await showTab('Series');
}

describe("a teacher's program on the Series tab", () => {
  beforeEach(() => {
    pickDocument.mockReset();
    fetchText = jest.fn(async (url: string) =>
      url === OCTAVES_LINK ? { ok: true, status: 200, text: async () => OCTAVES } : { ok: false, status: 404, text: async () => '' },
    );
    globalThis.fetch = fetchText as unknown as typeof fetch;
  });
  afterEach(async () => {
    await act(() => programs.remove());
  });

  test("with no program the group says what one is, offers a file and a link, and links to the guide's page on programs", async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderSeriesTab();
    expect(screen.getByText("Teacher's program")).toBeTruthy();
    expect(screen.getByText('A program your teacher wrote: an ABC file.')).toBeTruthy();
    expect(button('Open a file')).toBeTruthy();
    expect(screen.queryByLabelText("The program's link")).toBeNull();
    await press('Open a link');
    expect(screen.getByLabelText("The program's link")).toBeTruthy();
    expect(screen.getByText(/^Paste the link your teacher sent\./)).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'notationtrainer.darndestdabbler.org' }));
    expect(open).toHaveBeenCalledWith(PROGRAMS_PAGE);
    open.mockRestore();
    // Practise offers no third choice yet.
    expect(screen.queryByRole('button', { name: 'Octaves' })).toBeNull();
  });

  test('a program opened from a file is shown, its title offered under Practise and chosen, its first series practised', async () => {
    picks('octaves.abc', OCTAVES);
    await renderSeriesTab();
    await press('Open a file');
    await settle();
    expect(screen.getByText('Octaves · 3 series')).toBeTruthy();
    expect(screen.getByText(/^octaves\.abc, opened \d+ \w+$/)).toBeTruthy();
    expect(button('Octaves').props.accessibilityState).toMatchObject({ selected: true });
    expect(settings.get().mode).toBe('teacher');
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
    expect(place()).toBe('Series 1 · bar 1 of 2');
    // Its ways to open another are folded under Open another.
    expect(screen.queryByRole('button', { name: 'Open a file' })).toBeNull();
    await press('Open another');
    expect(button('Open a file')).toBeTruthy();
    // The training program chosen again, then the teacher's program at its kept place.
    await press('Training program');
    expect(screen.getByTestId('series').props.children).toBe('S1 · Whole notes');
    await press('Octaves');
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
  });

  test('a program opened from a link is fetched, its Open reading Opening… meanwhile, and practised', async () => {
    await renderSeriesTab();
    await press('Open a link');
    await fireEvent.changeText(screen.getByLabelText("The program's link"), OCTAVES_LINK);
    let finish!: () => void;
    fetchText.mockImplementationOnce(
      () => new Promise((done) => (finish = () => done({ ok: true, status: 200, text: async () => OCTAVES }))),
    );
    await press('Open');
    expect(fetchText).toHaveBeenCalledWith(OCTAVES_LINK);
    expect(button('Opening…')).toBeTruthy();
    await act(async () => finish());
    await settle();
    expect(screen.getByText('Octaves · 3 series')).toBeTruthy();
    expect(screen.getByText(/^octaves\.abc, opened /)).toBeTruthy();
    expect(settings.get().mode).toBe('teacher');
  });

  test('a bad program is refused with its line and words, the program open staying until it is dismissed', async () => {
    picks('octaves.abc', OCTAVES);
    await renderSeriesTab();
    await press('Open a file');
    await settle();
    picks('week-3.abc', WEEK_3);
    await press('Open another');
    await press('Open a file');
    await settle();
    const fault = within(screen.getByTestId('program-fault'));
    expect(fault.getByText('week-3.abc was not opened')).toBeTruthy();
    expect(fault.getByText("Line 10: the tune X:4 has no T:, its name: write T: and the series' name before K:")).toBeTruthy();
    expect(fault.getByText('9 │ ')).toBeTruthy();
    expect(fault.getByText('10 │ X:4')).toBeTruthy();
    expect(fault.getByText('11 │ M:4/4')).toBeTruthy();
    expect(fault.getByText('Octaves is still open, its progress kept.')).toBeTruthy();
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await fireEvent.press(fault.getByRole('link', { name: 'What the trainer reads, and what to write ›' }));
    expect(open).toHaveBeenCalledWith(PROGRAMS_PAGE);
    open.mockRestore();
    expect(screen.getByText('Octaves · 3 series')).toBeTruthy();
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
    await press('Dismiss');
    expect(screen.queryByTestId('program-fault')).toBeNull();
    expect(screen.getByText('Octaves · 3 series')).toBeTruthy();
  });

  test('a link that cannot be fetched is refused in words', async () => {
    await renderSeriesTab();
    await press('Open a link');
    await fireEvent.changeText(screen.getByLabelText("The program's link"), 'https://example.org/missing.abc');
    await press('Open');
    await settle();
    const fault = within(screen.getByTestId('program-fault'));
    expect(fault.getByText('missing.abc was not opened')).toBeTruthy();
    expect(fault.getByText('Could not be fetched (status 404): check the link and the connection')).toBeTruthy();
    expect(settings.get().mode).toBe('program');
  });

  /** Opens Octaves from a file on the Series tab, chosen at once, and closes the popup. */
  async function openOctaves() {
    picks('octaves.abc', OCTAVES);
    await renderSeriesTab();
    await press('Open a file');
    await settle();
    await press('Close');
  }
  const series = (label: string) => button(label).props as { accessibilityState: { selected: boolean; checked?: boolean; disabled: boolean }; accessibilityHint?: string };

  test("the dropdown lists the program's series alone under its title, the current one chosen, and a line to the Series tab", async () => {
    await openOctaves();
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
    expect(button(/^Place: /).props.accessibilityHint).toBe("Opens the teacher's program's series");
    await press(/^Place: /);
    expect(screen.getByText("a teacher's program")).toBeTruthy();
    expect(series('1 · Over middle C').accessibilityState).toMatchObject({ selected: true, disabled: false });
    expect(series('2 · Two octaves up and down').accessibilityState).toMatchObject({ selected: false, disabled: false });
    expect(series('5 · A tune').accessibilityState.selected).toBe(false);
    expect(screen.queryByRole('button', { name: placeLabel(PLACES[0]) })).toBeNull();
    await press('5 · A tune');
    expect(screen.getByTestId('series').props.children).toBe('Octaves 5 · A tune');
    expect(programProgress(settings.get(), 'Octaves')).toMatchObject({ series: 5, group: 0 });
    // The last line opens the Series tab, where Place lists the same series.
    await press(/^Place: /);
    await press('Training program, Octaves or À la carte: change on the Series tab');
    expect(tabs().shown).toBe('Series');
    await press('Series: 5 · A tune');
    expect(series('5 · A tune').accessibilityState.selected).toBe(true);
    expect(series('1 · Over middle C').accessibilityState.selected).toBe(false);
    await press('1 · Over middle C');
    expect(place()).toBe('Series 1 · bar 1 of 2');
  });

  test('a Bars series is drawn and stepped through a bar at a time, a Score series two bars at a time, its place kept', async () => {
    await openOctaves();
    expect(place()).toBe('Series 1 · bar 1 of 2');
    expect(measure().heads).toHaveLength(4);
    await press('Next');
    expect(place()).toBe('Series 1 · bar 2 of 2');
    await press('Next');
    expect(place()).toBe('Series 2 · bar 1 of 4');
    expect(measure().heads).toHaveLength(8);
    await pressNext(4);
    expect(place()).toBe('Series 5 · bars 1–2 of 4');
    expect(measure().heads).toHaveLength(8);
    expect(screen.getByTestId('series').props.children).toBe('Octaves 5 · A tune');
    await press('Next');
    expect(place()).toBe('Series 5 · bars 3–4 of 4');
    expect(programProgress(settings.get(), 'Octaves')).toMatchObject({ series: 5, group: 1 });
    await press('Back');
    expect(place()).toBe('Series 5 · bars 1–2 of 4');
    // The training program's place is left where it was.
    expect(settings.get()).toMatchObject({ series: 1, song: null, group: 0 });
  });

  test('a series too wide for the mandolin is grey, says why, cannot be chosen and is passed over; on the piano it is an ordinary series', async () => {
    await act(() => settings.update({ instrument: 'mandolin' }));
    await openOctaves();
    await press(/^Place: /);
    expect(series('2 · Two octaves up and down')).toMatchObject({
      accessibilityState: { disabled: true },
      accessibilityHint: 'Too wide for the mandolin',
    });
    expect(screen.getByText('Too wide for the mandolin')).toBeTruthy();
    await press('2 · Two octaves up and down');
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
    await press('1 · Over middle C');
    await pressNext(2);
    expect(place()).toBe('Series 5 · bars 1–2 of 4');
    await press('Back');
    expect(place()).toBe('Series 1 · bar 2 of 2');
    // On the Series tab it says what to do.
    await press('Settings');
    await showTab('Series');
    await press('Series: 1 · Over middle C');
    expect(screen.getByText('Too wide for the mandolin: choose another instrument')).toBeTruthy();
    await press('Close');
    await act(() => settings.update({ instrument: 'piano' }));
    await press(/^Place: /);
    expect(series('2 · Two octaves up and down')).toMatchObject({ accessibilityState: { disabled: false } });
    expect(series('2 · Two octaves up and down').accessibilityHint).toBeUndefined();
    await press('2 · Two octaves up and down');
    expect(place()).toBe('Series 2 · bar 1 of 4');
  });

  test("Got it marks the series in the teacher's program's progress, not the training program's", async () => {
    await act(() => settings.update({ gotIt: [{ series: 1, song: null }] }));
    await openOctaves();
    expect(button('Got it').props.accessibilityState).toMatchObject({ selected: false });
    await press('Got it');
    expect(button('Got it').props.accessibilityState).toMatchObject({ selected: true });
    expect(programProgress(settings.get(), 'Octaves').gotIt).toEqual([1]);
    expect(settings.get().gotIt).toEqual([{ series: 1, song: null }]);
    await press(/^Place: /);
    expect(series('1 · Over middle C').accessibilityState.checked).toBe(true);
    expect(series('5 · A tune').accessibilityState.checked).toBe(false);
  });

  test('opened with a tapped link as its parameter, the screen opens the program, practises it and shows the Series tab', async () => {
    mockParams = { program: OCTAVES_LINK };
    try {
      await render(<PracticeScreen />);
      await settle();
    } finally {
      mockParams = {};
    }
    expect(fetchText).toHaveBeenCalledWith(OCTAVES_LINK);
    expect(router.setParams).toHaveBeenCalledWith({ program: undefined });
    expect(tabs().shown).toBe('Series');
    expect(screen.getByText('Octaves · 3 series')).toBeTruthy();
    expect(button('Octaves').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('series').props.children).toBe('Octaves 1 · Over middle C');
  });

  test('a tapped link that cannot be fetched shows its fault on the Series tab', async () => {
    mockParams = { program: 'https://example.org/missing.abc' };
    try {
      await render(<PracticeScreen />);
      await settle();
    } finally {
      mockParams = {};
    }
    expect(tabs().shown).toBe('Series');
    expect(within(screen.getByTestId('program-fault')).getByText('missing.abc was not opened')).toBeTruthy();
    expect(settings.get().mode).toBe('program');
  });

  test('Remove takes the program away, back to the training program', async () => {
    picks('octaves.abc', OCTAVES);
    await renderSeriesTab();
    await press('Open a file');
    await settle();
    await press('Remove');
    await settle();
    expect(screen.getByText('A program your teacher wrote: an ABC file.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Octaves' })).toBeNull();
    expect(settings.get().mode).toBe('program');
    expect(screen.getByTestId('series').props.children).toBe('S1 · Whole notes');
  });
});
