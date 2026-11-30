import { act, render, screen } from '@testing-library/react-native';

import ProgressScreen from '../src/app/progress';
import { DEFAULT_SETTINGS, settings } from '../src/settings/settingsStore';

afterEach(async () => {
  await act(() => settings.update(DEFAULT_SETTINGS));
});

test('progress shows the series and bar the learner is on and what its bars are, following a change', async () => {
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 1 · bar 1 of 48')).toBeTruthy();
  expect(screen.getByText('One pitch · chromatic sequence · 1 whole note')).toBeTruthy();
  expect(screen.queryByText(/round/i)).toBeNull();
  // Series 1's groups: twelve of whole notes, twelve of half notes, then six of two bars of quarters.
  await act(() => settings.update({ group: 25 }));
  expect(screen.getByText('Series 1 · bars 27–28 of 48')).toBeTruthy();
  expect(screen.getByText('One pitch · chromatic sequence · 4 quarter notes')).toBeTruthy();
});

test('progress counts the bars of series 2 and 3 in their own series', async () => {
  await act(() => settings.update({ series: 2, group: 4 }));
  await render(<ProgressScreen />);
  expect(screen.getByText('Series 2 · bars 5–6 of 12')).toBeTruthy();
  expect(screen.getByText('Two pitches, fixed · tonic and fifth · 4 quarter notes')).toBeTruthy();
  await act(() => settings.update({ series: 3, group: 9 }));
  expect(screen.getByText('Series 3 · bar 12 of 12')).toBeTruthy();
  expect(screen.getByText('Two pitches, varying · two pitches · 8 beamed eighths')).toBeTruthy();
});
