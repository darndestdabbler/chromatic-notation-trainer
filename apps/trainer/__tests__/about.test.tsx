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
  expect(screen.getByText(/first you listen to the beats, then to the notes,/)).toBeTruthy();
  expect(screen.getByText(/at half speed first and then at full speed, except whole notes/)).toBeTruthy();
  expect(screen.getByText(/on the piano, where fingering is playing, you play each\s+time/)).toBeTruthy();
  expect(screen.getByText(/Tap Next for the next bars/)).toBeTruthy();
  expect(screen.queryByText(/round/)).toBeNull();
  const link = screen.getByRole('link', { name: PLATFORM_URL });
  await fireEvent.press(link);
  expect(open).toHaveBeenCalledWith(PLATFORM_URL);
  open.mockRestore();
});
