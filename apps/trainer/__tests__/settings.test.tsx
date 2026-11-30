import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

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
  expect(screen.getByLabelText('Half speed first').props.value).toBe(true);
  expect(screen.queryByLabelText('Metronome')).toBeNull();
  expect(button('Training program').props.accessibilityState).toMatchObject({ selected: true });
  expect(button('À la carte').props.accessibilityState).toMatchObject({ selected: false });
  expect(button('Piano').props.accessibilityState).toMatchObject({ selected: true });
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

test('the switches set and keep the palette and half speed first', async () => {
  await render(<SettingsScreen />);
  expect(screen.getByText('Half speed first')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Colourblind-safe palette'), 'valueChange', true);
  await fireEvent(screen.getByLabelText('Half speed first'), 'valueChange', false);
  expect(screen.getByLabelText('Colourblind-safe palette').props.value).toBe(true);
  expect(screen.getByLabelText('Half speed first').props.value).toBe(false);
  expect(JSON.parse((await AsyncStorage.getItem('settings'))!)).toMatchObject({ colourblindSafe: true, halfSpeedFirst: false });
});
