import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions, Linking, StyleSheet } from 'react-native';

import AboutScreen, { AboutText, CONFIGURATOR_URL } from '../src/app/about';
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

test('the Configurator is linked at its own site', () => {
  expect(CONFIGURATOR_URL).toBe('https://configurator.darndestdabbler.org/');
});

test('about says what the trainer does and links to the Configurator', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<AboutScreen />);
  expect(screen.getByText(/teaches you to read music written in a chromatic notation/)).toBeTruthy();
  expect(screen.getByText(/over and over at full speed: first you listen/)).toBeTruthy();
  expect(screen.getByText(/then it is your turn, for the same time, with the notes silent/)).toBeTruthy();
  expect(screen.getByText(/Every pass starts with a count-in, so you know when to come\s+in/)).toBeTruthy();
  expect(screen.queryByText(/always heard/)).toBeNull();
  expect(screen.getByText(/if you choose it in Settings, the bar's last two beats/)).toBeTruthy();
  expect(
    screen.getByText(/counted by the large digit over\s+the staff, and clicked too with the Metronome on/),
  ).toBeTruthy();
  expect(screen.getByText(/The Metronome beside the instrument governs every\s+click/)).toBeTruthy();
  expect(screen.getByText(/off by default, and struck through while it is off, it clicks nothing/)).toBeTruthy();
  expect(screen.getByText(/turned on, it clicks the\s+count-in and every beat of the bars/)).toBeTruthy();
  expect(screen.queryByText(/Click button/)).toBeNull();
  expect(screen.getByText(/listen-and-your-turn pairs/)).toBeTruthy();
  expect(screen.queryByText(/half speed/i)).toBeNull();
  expect(screen.queryByText(/fingering/)).toBeNull();
  expect(screen.getByText(/Tap Next for the next bars/)).toBeTruthy();
  expect(screen.getByText(/Tap a note to hear it: that goes into Manual Touch, where you tap any note, in any order/)).toBeTruthy();
  expect(screen.getByText(/Play goes back to playing the bars/)).toBeTruthy();
  expect(screen.queryByText(/round/)).toBeNull();
  expect(screen.getByText(/To make a\s+notation of your own, design it in the Chromatic Notation Configurator/)).toBeTruthy();
  expect(screen.queryByText(/exploration platform/)).toBeNull();
  const link = screen.getByRole('link', { name: CONFIGURATOR_URL });
  await fireEvent.press(link);
  expect(open).toHaveBeenCalledWith(CONFIGURATOR_URL);
  open.mockRestore();
});

test("AboutText is the words alone, for the settings popup's About tab: no scroll of its own, the link and the tap to sound in it", async () => {
  figure.mockReturnValue({ seconds: 0.0234, taps: 7 });
  await render(<AboutText />);
  expect(screen.queryByTestId('about-screen')).toBeNull();
  expect(screen.getByText(/teaches you to read music written in a chromatic notation/)).toBeTruthy();
  expect(screen.getByText(/Switch between them in Settings/)).toBeTruthy();
  expect(screen.getByRole('link', { name: CONFIGURATOR_URL })).toBeTruthy();
  expect(screen.getByText(/^Tap to sound: 23 ms, the average of the last 7 taps/)).toBeTruthy();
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

test("on a 640 by 360 window about scrolls, its words and the Configurator's link on it, no width wider than the window", async () => {
  await onLandscape(async () => {
    await render(<AboutScreen />);
    const scroll = screen.getByTestId('about-screen');
    expect(scroll.props.horizontal).toBeFalsy();
    expect(within(scroll).getByText(/teaches you to read music written in a chromatic notation/)).toBeTruthy();
    expect(within(scroll).getByText(/Switch between them in Settings/)).toBeTruthy();
    expect(within(scroll).getByRole('link', { name: CONFIGURATOR_URL })).toBeTruthy();
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});
