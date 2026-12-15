import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import SettingsScreen from '../src/app/settings';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const button = (name: string) => screen.getByRole('button', { name });
const kept = async () => JSON.parse((await AsyncStorage.getItem('settings'))!);

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('the settings screen shows the defaults', async () => {
  await render(<SettingsScreen />);
  expect(screen.getByText('1x')).toBeTruthy();
  expect(screen.getByLabelText('Colourblind-safe palette').props.value).toBe(false);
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

test('the speed slider sets and keeps the speed', async () => {
  await render(<SettingsScreen />);
  await fireEvent(screen.getByLabelText('Speed'), 'valueChange', 1);
  expect(screen.getByText('0.5x')).toBeTruthy();
  expect(settings.get().speed).toBe(0.5);
  expect(JSON.parse((await AsyncStorage.getItem('settings'))!).speed).toBe(0.5);
});

test('the switch sets and keeps the palette', async () => {
  await render(<SettingsScreen />);
  await fireEvent(screen.getByLabelText('Colourblind-safe palette'), 'valueChange', true);
  expect(screen.getByLabelText('Colourblind-safe palette').props.value).toBe(true);
  expect(JSON.parse((await AsyncStorage.getItem('settings'))!)).toMatchObject({ colourblindSafe: true });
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
    for (const name of ['Training program', 'À la carte', 'Piano', 'Mandolin', 'Full bar', 'Two beats', 'Notation pack']) {
      expect(within(scroll).getByRole('button', { name })).toBeTruthy();
    }
    expect(within(scroll).getByLabelText('Speed')).toBeTruthy();
    expect(within(scroll).getByLabelText('Colourblind-safe palette')).toBeTruthy();
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});
