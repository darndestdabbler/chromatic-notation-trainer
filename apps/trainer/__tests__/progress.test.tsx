import { act, render, screen } from '@testing-library/react-native';

import ProgressScreen from '../src/app/progress';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('progress shows the series and bar the learner is on and what its bars are, following a change', async () => {
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(screen.getByText('Whole notes · C major scale · 1 whole note')).toBeTruthy();
  expect(screen.queryByText(/round/i)).toBeNull();
  await act(() => settings.update({ series: 5, group: 2 }));
  expect(screen.getByText('Series 5 · bar 3 of 4')).toBeTruthy();
  expect(screen.getByText('Quarter, quarter, half · different pitches of the C major scale · quarter, quarter, half')).toBeTruthy();
  await act(() => settings.update({ series: 7, group: 0 }));
  expect(screen.getByText('Series 7 · bars 1–2 of 2')).toBeTruthy();
  expect(screen.getByText('The whole scale · the whole C major scale · 4 quarter notes')).toBeTruthy();
});

test('progress counts the bars of the chromatic series in their own series', async () => {
  await act(() => settings.update({ series: 8, group: 12 }));
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 8 · bar 13 of 13')).toBeTruthy();
  expect(screen.getByText('Whole notes · chromatic scale · 1 whole note')).toBeTruthy();
  await act(() => settings.update({ series: 13, group: 3 }));
  expect(screen.getByText('Series 13 · bar 4 of 4')).toBeTruthy();
  expect(screen.getByText('Four quarters, four pitches · different pitches of the chromatic scale · 4 quarter notes')).toBeTruthy();
  await act(() => settings.update({ series: 14, group: 1 }));
  expect(screen.getByText('Series 14 · bars 3–4 of 4')).toBeTruthy();
  expect(screen.getByText('The whole scale · the whole chromatic scale · 4 quarter notes')).toBeTruthy();
});
