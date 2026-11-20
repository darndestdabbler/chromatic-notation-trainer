import { appTitle } from '@cnt/core';
import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../src/app/index';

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
