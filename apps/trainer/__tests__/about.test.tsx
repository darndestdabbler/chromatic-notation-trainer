import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, Linking, StyleSheet } from 'react-native';

import AboutScreen, { ABOUT_LISTS, AboutText, INSTRUCTIONS_URL } from '../src/app/about';
import { tapToSound } from '../src/audio/audioApiPort';

jest.mock('../src/audio/audioApiPort', () => ({ tapToSound: jest.fn() }));

const figure = tapToSound as jest.Mock;

beforeEach(() => figure.mockReturnValue(undefined));

test('before a tap the screen shows no tap to sound', async () => {
  await render(<AboutScreen />);
  expect(screen.queryByText(/Tap to sound/)).toBeNull();
});

test("the screen shows the last taps' tap to sound in whole milliseconds, and how many taps it is over", async () => {
  figure.mockReturnValue({ seconds: 0.0234, taps: 7 });
  await render(<AboutScreen />);
  expect(
    screen.getByText(
      "Tap to sound: 23 ms, the average of the last 7 taps: from a tap to its note's start on the audio clock, with the output latency the device reports.",
    ),
  ).toBeTruthy();
});

test('after one tap the screen says the figure is of that one tap', async () => {
  figure.mockReturnValue({ seconds: 0.0316, taps: 1 });
  await render(<AboutScreen />);
  expect(screen.getByText(/^Tap to sound: 32 ms, from the one tap so far: /)).toBeTruthy();
});

test('the instructions are the guide on the trainer\'s own site', () => {
  expect(INSTRUCTIONS_URL).toBe('https://notationtrainer.darndestdabbler.org/guide/');
});

test('about is two short lists of what the trainer does, then the link to its instructions, which opens it', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<AboutScreen />);
  expect(screen.getByText('For learning a chromatic notation')).toBeTruthy();
  for (const bullet of ['Plays selected bars and songs', 'Progressively harder exercises', 'In Adaptive rhythm, waits for the right note'])
    expect(screen.getByText(bullet)).toBeTruthy();
  expect(screen.getByText('For playing along')).toBeTruthy();
  for (const bullet of ['An on-board instrument that looks like the notes', 'Fingering shown for some instruments', 'Strike, Pluck and Strum'])
    expect(screen.getByText(bullet)).toBeTruthy();
  // Each bullet marked; the long paragraphs and the Configurator's link gone (session 125's form).
  expect(screen.getAllByText('\u2022')).toHaveLength(6);
  expect(ABOUT_LISTS.flatMap((l) => l.bullets)).toHaveLength(6);
  expect(screen.queryByText(/over and over at full speed/)).toBeNull();
  expect(screen.queryByText(/Configurator/)).toBeNull();
  expect(screen.queryByText(/configurator\.darndestdabbler/)).toBeNull();
  expect(screen.getByText('Instructions:')).toBeTruthy();
  const link = screen.getByRole('link', { name: INSTRUCTIONS_URL });
  expect(link.props.children).toBe('notationtrainer.darndestdabbler.org');
  await fireEvent.press(link);
  expect(open).toHaveBeenCalledWith(INSTRUCTIONS_URL);
  open.mockRestore();
});

test("AboutText is the words alone, for the settings popup's About tab: no scroll of its own, the lists, the link and the tap to sound in it", async () => {
  figure.mockReturnValue({ seconds: 0.0234, taps: 7 });
  await render(<AboutText />);
  expect(screen.queryByTestId('about-screen')).toBeNull();
  expect(screen.getByText('For learning a chromatic notation')).toBeTruthy();
  expect(screen.getByText('Strike, Pluck and Strum')).toBeTruthy();
  expect(screen.getByRole('link', { name: INSTRUCTIONS_URL })).toBeTruthy();
  // Tap to sound after the link, the last thing on the page.
  const texts = screen.getAllByText(/./).map((t) => t.props.children);
  expect(texts.at(-1)).toMatch(/^Tap to sound: 23 ms, the average of the last 7 taps/);
});

/** A host element of the rendered tree: its props and its children. */
type Host = { props: { style?: unknown }; children: (Host | string)[] };
/** Every width in pixels a style under `node` sets. */
const widths = (node: Host): number[] => [
  StyleSheet.flatten(node.props.style as never)?.width,
  ...node.children.flatMap((c) => (typeof c === 'string' ? [] : widths(c))),
].filter((w): w is number => typeof w === 'number');
/** A phone on its side. */
const LANDSCAPE = { width: 640, height: 360, scale: 1, fontScale: 1 };
/** Runs `body` on a 640 by 360 window, and puts the window back after it, whether or not it passes. */
async function onLandscape(body: () => Promise<void>) {
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  Dimensions.set({ window: LANDSCAPE, screen: LANDSCAPE });
  try {
    await body();
  } finally {
    await act(() => Dimensions.set(before));
  }
}

test("on a 640 by 360 window about scrolls, its lists and the instructions' link on it, no width wider than the window", async () => {
  await onLandscape(async () => {
    await render(<AboutScreen />);
    const scroll = screen.getByTestId('about-screen');
    expect(scroll.props.horizontal).toBeFalsy();
    expect(within(scroll).getByText('For learning a chromatic notation')).toBeTruthy();
    expect(within(scroll).getByText('For playing along')).toBeTruthy();
    expect(within(scroll).getByRole('link', { name: INSTRUCTIONS_URL })).toBeTruthy();
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});
