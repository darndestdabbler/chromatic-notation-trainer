import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import SettingsScreen from '../src/app/settings';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('the settings screen shows the defaults', async () => {
  await render(<SettingsScreen />);
  expect(screen.getByText('1x')).toBeTruthy();
  expect(screen.getByLabelText('Colourblind-safe palette').props.value).toBe(false);
  expect(screen.getByLabelText('Metronome').props.value).toBe(true);
});

test('the speed slider sets and keeps the speed', async () => {
  await render(<SettingsScreen />);
  await fireEvent(screen.getByLabelText('Speed'), 'valueChange', 1);
  expect(screen.getByText('0.5x')).toBeTruthy();
  expect(settings.get().speed).toBe(0.5);
  expect(JSON.parse((await AsyncStorage.getItem('settings'))!).speed).toBe(0.5);
});

test('the switches set and keep the palette and the metronome', async () => {
  await render(<SettingsScreen />);
  await fireEvent(screen.getByLabelText('Colourblind-safe palette'), 'valueChange', true);
  await fireEvent(screen.getByLabelText('Metronome'), 'valueChange', false);
  expect(screen.getByLabelText('Colourblind-safe palette').props.value).toBe(true);
  expect(screen.getByLabelText('Metronome').props.value).toBe(false);
  expect(JSON.parse((await AsyncStorage.getItem('settings'))!)).toMatchObject({ colourblindSafe: true, metronome: false });
});
