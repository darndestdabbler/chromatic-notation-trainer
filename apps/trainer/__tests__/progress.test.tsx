import { curriculum, programPlaces } from '@cnt/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import ProgressScreen, { ProgressGroups } from '../src/app/progress';
import { DEFAULT_SETTINGS, placeLabel, settings } from '../src/settings/settingsStore';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) } }));

afterEach(async () => {
  jest.clearAllMocks();
  await act(() => settings.update(DEFAULT_SETTINGS));
});

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
/** A series' name on the map. */
const seriesPlace = (series: number) => `Series ${series} · ${curriculum.series[series - 1].name}`;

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

test("the map lists the program's places in order, the current one marked and series 4 checked when it is got", async () => {
  await act(() => settings.update({ series: 5, group: 1, gotIt: [{ series: 4, song: null }] }));
  await render(<ProgressScreen />);
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
  expect(names.slice(0, programPlaces().length)).toEqual(programPlaces().map(placeLabel));
  expect(names).toContain('Song · Frère Jacques');
  expect(button(seriesPlace(5)).props.accessibilityState.selected).toBe(true);
  expect(button(seriesPlace(4)).props.accessibilityState.selected).toBe(false);
  expect(button(seriesPlace(4)).props.accessibilityState.checked).toBe(true);
  expect(button(seriesPlace(5)).props.accessibilityState.checked).toBe(false);
  expect(screen.getAllByText('✓')).toHaveLength(1);
  await act(() => settings.update({ gotIt: [{ series: 4, song: null }, { series: 3, song: 'frere-jacques' }] }));
  expect(button('Song · Frère Jacques').props.accessibilityState.checked).toBe(true);
  expect(screen.getAllByText('✓')).toHaveLength(2);
});

test('a press on series 12 opens it at its first group, the song key kept, and goes back to practice', async () => {
  await act(() => settings.update({ series: 3, song: 'frere-jacques', group: 2, songKey: 'G' }));
  await render(<ProgressScreen />);
  await press(seriesPlace(12));
  expect(settings.get()).toMatchObject({ series: 12, song: null, group: 0, songKey: 'G' });
  expect(router.back).toHaveBeenCalled();
  expect(screen.getByText('Series 12 · bar 1 of 4')).toBeTruthy();
});

// Session 117: the screen's groups are the settings popup's Progress tab, which stays where it is.
test("ProgressGroups, the Progress tab, has the place, every place of the map and Reset between rules; a press hands the place on and goes nowhere", async () => {
  const onGo = jest.fn();
  await act(() => settings.update({ series: 5, group: 2 }));
  await render(<ProgressGroups onGo={onGo} />);
  expect(screen.queryByTestId('progress-screen')).toBeNull();
  expect(screen.getByText('Series 5 · bar 3 of 4')).toBeTruthy();
  for (const place of programPlaces()) expect(button(placeLabel(place))).toBeTruthy();
  expect(button('Reset progress')).toBeTruthy();
  expect(screen.getAllByTestId('rule')).toHaveLength(2);
  await press(seriesPlace(12));
  expect(onGo).toHaveBeenCalledWith(programPlaces().find((p) => p.series === 12 && !p.song));
  expect(router.back).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});

test('Reset asks first; Cancel keeps everything, and Reset clears the marks and the place, the instrument kept', async () => {
  const marks = [{ series: 4, song: null }];
  await act(() => settings.update({ series: 6, group: 2, instrument: 'mandolin', gotIt: marks }));
  await render(<ProgressScreen />);
  expect(screen.queryByText('Reset progress?')).toBeNull();
  await press('Reset progress');
  expect(screen.getByText('Reset progress?')).toBeTruthy();
  await press('Cancel');
  expect(screen.queryByText('Reset progress?')).toBeNull();
  expect(settings.get()).toMatchObject({ series: 6, group: 2, gotIt: marks });
  await press('Reset progress');
  await press('Reset');
  expect(settings.get()).toEqual({ ...DEFAULT_SETTINGS, instrument: 'mandolin' });
  expect(screen.queryByText('Reset progress?')).toBeNull();
  expect(screen.queryByText('✓')).toBeNull();
  expect(screen.getByText('Series 1 · bar 1 of 8')).toBeTruthy();
  expect(button(seriesPlace(1)).props.accessibilityState.selected).toBe(true);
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

test('on a 640 by 360 window progress scrolls, every place of the map and Reset progress on it, no width wider than the window', async () => {
  await onLandscape(async () => {
    await render(<ProgressScreen />);
    const scroll = screen.getByTestId('progress-screen');
    expect(scroll.props.horizontal).toBeFalsy();
    expect(within(scroll).getByText('Series 1 · bar 1 of 8')).toBeTruthy();
    for (const place of programPlaces()) expect(within(scroll).getByRole('button', { name: placeLabel(place) })).toBeTruthy();
    expect(within(scroll).getByRole('button', { name: 'Reset progress' })).toBeTruthy();
    for (const width of widths(screen.root as unknown as Host)) expect(width).toBeLessThanOrEqual(LANDSCAPE.width - 2 * 16);
  });
});
