import { appTitle } from '@cnt/core';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { expoAudioPort } from '../src/audio/expoAudioPort';
import { PIANO_SAMPLES } from '../src/audio/pianoBank';
import HomeScreen from '../src/app/index';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

jest.mock('../src/audio/expoAudioPort', () => ({ expoAudioPort: { play: jest.fn(), preload: jest.fn() } }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
// A host element standing in for SvgXml, so a test can read the SVG it draws.
jest.mock('react-native-svg', () => ({
  SvgXml: (props: { testID: string; xml: string }) => require('react').createElement('SvgXml', props),
}));

const play = expoAudioPort.play as jest.Mock;

beforeEach(() => play.mockClear());

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

const staffSvg = () => (screen.getByTestId('staff').props as { xml: string }).xml;

test('the index screen opens the series 1 exercises', async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Series 1 exercises' }));
  expect(router.push).toHaveBeenCalledWith('/exercise');
});

test('the index screen shows the title exported by the core', async () => {
  await render(<HomeScreen />);
  expect(screen.getByText(appTitle)).toBeTruthy();
});

test('the index screen draws the staff and starts at middle C', async () => {
  await render(<HomeScreen />);
  expect(screen.getByTestId('staff')).toBeTruthy();
  expect(screen.getByText('C4')).toBeTruthy();
});

test('a step changes the shown pitch', async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Up a semitone' }));
  expect(screen.getByText('C♯4')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Down a semitone' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Down a semitone' }));
  expect(screen.getByText('B3')).toBeTruthy();
});

test('a tap on the staff plays middle C at concert pitch', async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Play the note' }));
  expect(play.mock.calls).toEqual([[PIANO_SAMPLES[60], 1]]);
});

test('after a step, a tap plays the new pitch', async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Up a semitone' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Play the note' }));
  expect(play).toHaveBeenCalledTimes(1);
  const [sample, rate] = play.mock.calls[0];
  expect(sample).toBe(PIANO_SAMPLES[60]);
  expect(rate).toBeCloseTo(2 ** (1 / 12), 10);
});

test('the index screen names the current pack and opens the pack screen', async () => {
  await render(<HomeScreen />);
  expect(screen.getByText('Notation: Kite 4-369')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Change pack' }));
  expect(router.push).toHaveBeenCalledWith('/pack');
});

test('the index screen opens the settings', async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  expect(router.push).toHaveBeenCalledWith('/settings');
});

test('the instrument picker offers the piano, chosen', async () => {
  await render(<HomeScreen />);
  const picker = screen.getByLabelText('Instrument');
  expect(picker.props.items).toEqual([{ value: 'piano', label: 'Piano' }]);
  expect(picker.props.selectedIndex).toBe(0);
});

test('the colourblind-safe setting redraws middle C in the safe sky blue', async () => {
  await render(<HomeScreen />);
  expect(staffSvg()).toContain('#50b4e9');
  await act(() => settings.update({ colourblindSafe: true }));
  expect(staffSvg()).toContain('#56b4e9');
  expect(staffSvg()).not.toContain('#50b4e9');
});
