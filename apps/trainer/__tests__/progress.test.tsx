import { act, render, screen } from '@testing-library/react-native';

import ProgressScreen from '../src/app/progress';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('progress shows the series and round the learner is on, following a change', async () => {
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 1 · Whole notes, round 1 of 4')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 1 whole note')).toBeTruthy();
  await act(() => settings.update({ round: 'quarter' }));
  expect(screen.getByText('Series 1 · Quarter notes, round 3 of 4')).toBeTruthy();
  expect(screen.getByText('chromatic sequence · 4 quarter notes')).toBeTruthy();
});

test('progress shows a round of series 2, counted in its own series', async () => {
  await act(() => settings.update({ series: 2, round: 'quarter' }));
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 2 · Quarter notes, round 2 of 3')).toBeTruthy();
  expect(screen.getByText('tonic and fifth · 4 quarter notes')).toBeTruthy();
  await act(() => settings.update({ series: 3, round: 'eighth' }));
  expect(screen.getByText('Series 3 · Eighth notes, round 3 of 3')).toBeTruthy();
  expect(screen.getByText('two pitches · 8 beamed eighths')).toBeTruthy();
});
