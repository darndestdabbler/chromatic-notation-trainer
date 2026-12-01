import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import AboutScreen, { PLATFORM_URL } from '../src/app/about';
import { PACK_URLS } from '../src/pack/packStore';

test("the platform site is the one the pack screen's defaults name", () => {
  expect(PLATFORM_URL).toBe('https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/');
  expect(PACK_URLS.slice(0, 2).every((p) => p.url.startsWith(PLATFORM_URL))).toBe(true);
});

test('about says what the trainer does and links to the platform site', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<AboutScreen />);
  expect(screen.getByText(/teaches you to read music written in a chromatic notation/)).toBeTruthy();
  expect(screen.getByText(/over and over at full speed: first you listen/)).toBeTruthy();
  expect(screen.getByText(/then it is your turn, for the same time, with the notes silent/)).toBeTruthy();
  expect(screen.getByText(/Every pass starts with a count-in, always heard/)).toBeTruthy();
  expect(screen.getByText(/a full bar of clicks, counted by the large digit over the rhythm graph/)).toBeTruthy();
  expect(screen.getByText(/if you choose\s+it in Settings, the bar's last two beats/)).toBeTruthy();
  expect(
    screen.getByText(/The metronome is off for the bars themselves unless you turn it\s+on with the Metronome beside the instrument/),
  ).toBeTruthy();
  expect(screen.getByText(/struck through while it is off/)).toBeTruthy();
  expect(screen.queryByText(/Click button/)).toBeNull();
  expect(screen.getByText(/listen-and-your-turn pairs/)).toBeTruthy();
  expect(screen.queryByText(/half speed/i)).toBeNull();
  expect(screen.queryByText(/fingering/)).toBeNull();
  expect(screen.getByText(/Tap Next for the next bars/)).toBeTruthy();
  expect(screen.queryByText(/round/)).toBeNull();
  const link = screen.getByRole('link', { name: PLATFORM_URL });
  await fireEvent.press(link);
  expect(open).toHaveBeenCalledWith(PLATFORM_URL);
  open.mockRestore();
});
