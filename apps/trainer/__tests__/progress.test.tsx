import { curriculum, programPlaces } from '@cnt/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, StyleSheet } from 'react-native';

import ProgressScreen, { ProgressGroups } from '../src/app/progress';
import { programs } from '../src/program/programStore';
import { DEFAULT_SETTINGS, NEW_PROGRESS, placeLabel, programProgress, settings } from '../src/settings/settingsStore';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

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

// A teacher's program's progress (session 130), the program chosen under Practise: its own, kept apart.

const OCTAVES = [
  '%%program-title Octaves',
  '',
  'X:1',
  'T:Over middle C',
  '%%series bars',
  'M:4/4',
  'L:1/4',
  'K:C',
  'A, B, C D | E F G A |]',
  '',
  'X:2',
  'T:Two octaves up and down',
  '%%series bars',
  'M:4/4',
  'L:1/8',
  'K:C',
  "C D E F G A B c | d e f g a b c'2 | c' b a g f e d c | B A G F E D C2 |]",
  '',
  'X:5',
  'T:A tune',
  'M:4/4',
  'L:1/4',
  'K:C',
  'C D E F | G A B c | c B A G | F E D C |]',
].join('\n');

describe("a teacher's program's progress", () => {
  beforeEach(async () => {
    (require('expo-document-picker').getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ name: 'octaves.abc', uri: 'blob:octaves', file: { text: async () => OCTAVES } }],
    });
    await act(() => programs.openFile());
    // The training program's progress: series 5's second group, series 4 got.
    await act(() =>
      settings.update({
        mode: 'teacher',
        instrument: 'mandolin',
        series: 5,
        group: 1,
        gotIt: [{ series: 4, song: null }],
        programs: { Octaves: { series: 5, group: 1, gotIt: [1] } },
      }),
    );
  });
  afterEach(async () => {
    await act(() => programs.remove());
  });

  test("shows the chosen program's place, its series checked where got, one too wide for the instrument grey", async () => {
    await render(<ProgressScreen />);
    expect(screen.getByText('Octaves')).toBeTruthy();
    expect(screen.queryByText('Training program')).toBeNull();
    expect(screen.getByText('Series 5 · bars 3–4 of 4')).toBeTruthy();
    expect(screen.getByText('A tune · two bars at a time')).toBeTruthy();
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
    expect(names).toEqual(['1 · Over middle C', '2 · Two octaves up and down', '5 · A tune', "Reset Octaves' progress"]);
    expect(button('1 · Over middle C').props.accessibilityState).toMatchObject({ selected: false, checked: true, disabled: false });
    expect(button('5 · A tune').props.accessibilityState).toMatchObject({ selected: true, checked: false });
    expect(button('2 · Two octaves up and down').props).toMatchObject({
      accessibilityState: { disabled: true },
      accessibilityHint: 'Too wide for the mandolin',
    });
    expect(screen.getByText('Too wide for the mandolin')).toBeTruthy();
    // On the piano the wide series is an ordinary one.
    await act(() => settings.update({ instrument: 'piano' }));
    expect(button('2 · Two octaves up and down').props.accessibilityState.disabled).toBe(false);
  });

  test('a press on a series that fits opens it at its first group and goes back to practice', async () => {
    await render(<ProgressScreen />);
    await press('1 · Over middle C');
    expect(programProgress(settings.get(), 'Octaves')).toEqual({ series: 1, group: 0, gotIt: [1] });
    expect(router.back).toHaveBeenCalled();
    expect(screen.getByText('Series 1 · bar 1 of 2')).toBeTruthy();
    expect(screen.getByText('Over middle C · a bar at a time')).toBeTruthy();
  });

  test("its reset asks first and clears that program's progress alone, the training program's kept", async () => {
    await render(<ProgressScreen />);
    await press("Reset Octaves' progress");
    expect(screen.getByText("Reset Octaves' progress?")).toBeTruthy();
    await press('Cancel');
    expect(programProgress(settings.get(), 'Octaves').gotIt).toEqual([1]);
    await press("Reset Octaves' progress");
    await press('Reset');
    expect(programProgress(settings.get(), 'Octaves')).toEqual(NEW_PROGRESS);
    expect(settings.get()).toMatchObject({ mode: 'teacher', series: 5, group: 1, gotIt: [{ series: 4, song: null }] });
    expect(screen.getByText('Series 1 · bar 1 of 2')).toBeTruthy();
    expect(screen.queryByText('✓')).toBeNull();
  });

  test("with the training program chosen, its progress is shown and reset as before, the teacher's program's kept", async () => {
    await act(() => settings.update({ mode: 'program' }));
    await render(<ProgressScreen />);
    expect(screen.getByText('Training program')).toBeTruthy();
    expect(screen.getByText('Series 5 · bar 2 of 4')).toBeTruthy();
    await press('Reset progress');
    await press('Reset');
    expect(settings.get()).toMatchObject({ series: 1, song: null, group: 0, gotIt: [] });
    expect(programProgress(settings.get(), 'Octaves')).toEqual({ series: 5, group: 1, gotIt: [1] });
  });
});
