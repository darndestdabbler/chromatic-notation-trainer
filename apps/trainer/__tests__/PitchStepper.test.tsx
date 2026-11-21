import { fireEvent, render, screen } from '@testing-library/react-native';

import PitchStepper, { pitchName } from '../src/components/PitchStepper';

test('pitchName names a written pitch with its octave', () => {
  expect(pitchName(60)).toBe('C4');
  expect(pitchName(61)).toBe('C♯4');
  expect(pitchName(59)).toBe('B3');
  expect(pitchName(84)).toBe('C6');
});

test('pressing up and down asks for the next and previous semitone', async () => {
  const onChange = jest.fn();
  await render(<PitchStepper value={60} min={48} max={84} onChange={onChange} />);
  expect(screen.getByText('C4')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Up a semitone' }));
  expect(onChange).toHaveBeenLastCalledWith(61);
  await fireEvent.press(screen.getByRole('button', { name: 'Down a semitone' }));
  expect(onChange).toHaveBeenLastCalledWith(59);
});

test('the buttons are disabled at the bounds', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(<PitchStepper value={48} min={48} max={84} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Down a semitone' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Up a semitone' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Down a semitone' }));
  expect(onChange).not.toHaveBeenCalled();

  await rerender(<PitchStepper value={84} min={48} max={84} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Up a semitone' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Down a semitone' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Up a semitone' }));
  expect(onChange).not.toHaveBeenCalled();
});
