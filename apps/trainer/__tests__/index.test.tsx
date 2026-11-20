import { appTitle } from '@cnt/core';
import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../src/app/index';

test('the index screen shows the title exported by the core', async () => {
  await render(<HomeScreen />);
  expect(screen.getByText(appTitle)).toBeTruthy();
});
