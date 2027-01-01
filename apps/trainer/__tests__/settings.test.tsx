import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import SettingsScreen, { PractiseGroup } from '../src/app/settings';
import { BUNDLED_PACKS, packs } from '../src/pack/packStore';
import { programs } from '../src/program/programStore';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const button = (name: string) => screen.getByRole('button', { name });
const kept = async () => JSON.parse((await AsyncStorage.getItem('settings'))!);

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('the settings screen shows the defaults', async () => {
  await render(<SettingsScreen />);
  expect(button('Speed 1x').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Standard').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Colourblind-safe').props.accessibilityState).toMatchObject({ selected: false });
  expect(screen.queryByText('Half speed first')).toBeNull();
  expect(screen.queryByLabelText('Half speed first')).toBeNull();
  expect(screen.queryByLabelText('Metronome')).toBeNull();
  expect(button('Training program').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('À la carte').props.accessibilityState).toMatchObject({ selected: false });
  expect(button('Piano').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Full bar').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Two beats').props.accessibilityState).toMatchObject({ selected: false });
});

test('the lead-in is chosen and kept: Two beats, then Full bar', async () => {
  await render(<SettingsScreen />);
  expect(screen.getByText('Lead-in')).toBeTruthy();
  await fireEvent.press(button('Two beats'));
  expect(button('Two beats').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Full bar').props.accessibilityState).toMatchObject({ selected: false });
  expect(settings.get().leadIn).toBe('two');
  expect((await kept()).leadIn).toBe('two');
  await fireEvent.press(button('Full bar'));
  expect(settings.get().leadIn).toBe('full');
  expect((await kept()).leadIn).toBe('full');
});

test('the practice mode is set and kept', async () => {
  await render(<SettingsScreen />);
  await fireEvent.press(button('À la carte'));
  expect(button('À la carte').props.accessibilityState).toMatchObject({ selected: true });
  expect(settings.get().mode).toBe('a-la-carte');
  expect((await kept()).mode).toBe('a-la-carte');
  await fireEvent.press(button('Training program'));
  expect(settings.get().mode).toBe('program');
});

test('the instrument is chosen and kept: the mandolin, then the piano', async () => {
  await render(<SettingsScreen />);
  expect(button('Mandolin').props.accessibilityState).toMatchObject({ selected: false });
  await fireEvent.press(button('Mandolin'));
  expect(button('Mandolin').props.accessibilityState).toMatchObject({ selected: true });
  expect(settings.get().instrument).toBe('mandolin');
  expect((await kept()).instrument).toBe('mandolin');
  await fireEvent.press(button('Piano'));
  expect(settings.get().instrument).toBe('piano');
  expect((await kept()).instrument).toBe('piano');
});

test('Touch is listed beside the instruments, chosen and kept', async () => {
  await render(<SettingsScreen />);
  expect(button('Touch').props.accessibilityState).toMatchObject({ selected: false });
  await fireEvent.press(button('Touch'));
  expect(button('Touch').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Piano').props.accessibilityState).toMatchObject({ selected: false });
  expect(settings.get().instrument).toBe('touch');
  expect((await kept()).instrument).toBe('touch');
});

test('the notation pack button opens the pack screen', async () => {
  await render(<SettingsScreen />);
  await fireEvent.press(button('Notation pack'));
  expect(router.push).toHaveBeenCalledWith('/pack');
});

test('the line under Notation pack names the one in use and the ways to another', async () => {
  const [oval4, oval3] = BUNDLED_PACKS;
  await render(<SettingsScreen />);
  const line = (name: string) => `In use: ${name}. Choose another, open one from a file, or load one from its URL.`;
  expect(screen.getByText(line('Oval-4-369'))).toBeTruthy();
  await act(() => packs.choose(oval3));
  expect(screen.getByText(line('Oval-3-369'))).toBeTruthy();
  await act(() => packs.choose(oval4));
});

// Session 117: the speed's slider and the palette's switch are each a row of option buttons.
test('the speed buttons set and keep the speed, every speed offered, the one chosen shown', async () => {
  await render(<SettingsScreen />);
  const speeds = screen.getAllByRole('button', { name: /^Speed / }).map((b) => b.props.accessibilityLabel);
  expect(speeds).toEqual(['Speed 0.25x', 'Speed 0.5x', 'Speed 0.75x', 'Speed 1x', 'Speed 1.25x', 'Speed 1.5x', 'Speed 2x']);
  await fireEvent.press(button('Speed 0.5x'));
  expect(button('Speed 0.5x').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Speed 1x').props.accessibilityState).toMatchObject({ selected: false });
  expect(settings.get().speed).toBe(0.5);
  expect((await kept()).speed).toBe(0.5);
});

test('the palette buttons set and keep the palette: Colourblind-safe, then Standard', async () => {
  await render(<SettingsScreen />);
  await fireEvent.press(button('Colourblind-safe'));
  expect(button('Colourblind-safe').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Standard').props.accessibilityState).toMatchObject({ selected: false });
  expect(await kept()).toMatchObject({ colourblindSafe: true });
  await fireEvent.press(button('Standard'));
  expect(await kept()).toMatchObject({ colourblindSafe: false });
});

test("with Touch chosen its face, how it plays, its buttons and its rhythm are offered, each kept; without it, none", async () => {
  await render(<SettingsScreen />);
  expect(screen.queryByRole('button', { name: 'Letters' })).toBeNull();
  await fireEvent.press(button('Touch'));
  for (const [name, key, value] of [
    ['Letters', 'touchFace', 'letters'],
    ['Strum (like a guitar: tap notes first, then pull one to strum the chord; for playing freely, the exercises have no chords yet)', 'touchMode', 'guitar-chords'],
    ['Pluck (like a guitar: pull a note to pluck it)', 'touchMode', 'guitar'],
    ['Strike (like a piano, one note at a time)', 'touchMode', 'piano'],
    ['Buttons: In the key', 'touchButtons', 'key'],
    ['Adaptive rhythm', 'touchRhythm', 'adaptive'],
  ] as const) {
    await fireEvent.press(button(name));
    expect(button(name).props.accessibilityState).toMatchObject({ selected: true });
    expect((await kept())[key]).toBe(value);
  }
});

test("the Stem switch, between Palette and Notation pack, starts at Side and keeps the choice for that pack alone", async () => {
  const [oval4, oval3] = BUNDLED_PACKS;
  await render(<SettingsScreen />);
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
  expect(names.slice(-4)).toEqual(['Colourblind-safe', 'Stem: Middle', 'Stem: Side', 'Notation pack']);
  expect(button('Stem: Side').props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(button('Stem: Middle'));
  expect(button('Stem: Middle').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Stem: Side').props.accessibilityState).toMatchObject({ selected: false });
  expect((await kept()).stems).toEqual({ [oval4.manifest.id]: 'middle' });
  // A pack newly chosen has its stem at the side.
  await act(() => packs.choose(oval3));
  expect(button('Stem: Side').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('Stem: Middle').props.accessibilityState).toMatchObject({ selected: false });
  await act(() => packs.choose(oval4));
  expect(button('Stem: Middle').props.accessibilityState).toMatchObject({ selected: true });
});

test('a pack whose heads have one set of stem anchors shows no Stem switch', async () => {
  const [oval4] = BUNDLED_PACKS;
  await act(() => packs.choose({ ...oval4, notation: { ...oval4.notation, stems: { own: 'middle', choosable: false } } }));
  await render(<SettingsScreen />);
  expect(screen.queryByText('Stem')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Stem: / })).toBeNull();
  await act(() => packs.choose(oval4));
});

test('the groups are between horizontal rules, one fewer than the groups', async () => {
  await render(<SettingsScreen />);
  // Practise, Instrument, Speed, Lead-in, Palette, Stem and Notation pack.
  expect(screen.getAllByTestId('rule')).toHaveLength(6);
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

test('on a 640 by 360 window the settings scroll, every setting on them and no width wider than the window', async () => {
  await onLandscape(async () => {
    await render(<SettingsScreen />);
    const scroll = screen.getByTestId('settings-screen');
    expect(scroll.props.horizontal).toBeFalsy();
    for (const name of ['Training program', 'À la carte', 'Piano', 'Mandolin', 'Speed 1x', 'Full bar', 'Two beats', 'Standard', 'Colourblind-safe', 'Notation pack']) {
      expect(within(scroll).getByRole('button', { name })).toBeTruthy();
    }
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});

test("Practise offers the training program and à la carte; with a teacher's program open, its title between them, chosen and kept", async () => {
  const practise = () => screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
  await render(<PractiseGroup />);
  expect(practise()).toEqual(['Training program', 'À la carte']);
  const pick = require('expo-document-picker').getDocumentAsync as jest.Mock;
  pick.mockResolvedValue({
    canceled: false,
    assets: [{ name: 'octaves.abc', uri: 'blob:octaves', file: { text: async () => '%%program-title Octaves\n\nX:1\nT:One\nM:4/4\nL:1/4\nK:C\nC D E F |]' } }],
  });
  await act(() => programs.openFile());
  expect(practise()).toEqual(['Training program', 'Octaves', 'À la carte']);
  await fireEvent.press(button('Octaves'));
  expect(button('Octaves').props.accessibilityState).toMatchObject({ selected: true });
  expect(settings.get().mode).toBe('teacher');
  expect((await kept()).mode).toBe('teacher');
  await act(() => programs.remove());
  expect(practise()).toEqual(['Training program', 'À la carte']);
});
