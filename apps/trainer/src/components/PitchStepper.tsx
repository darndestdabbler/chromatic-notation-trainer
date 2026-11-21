import { Pressable, StyleSheet, Text, View } from 'react-native';

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** A written pitch's name with its octave: MIDI 60 is C4. */
export function pitchName(midi: number): string {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

type Props = {
  /** The written pitch, as a MIDI number. */
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** Steps a written pitch down or up a semitone, within [min, max]. */
export default function PitchStepper({ value, min, max, onChange }: Props) {
  return (
    <View style={styles.row}>
      <StepButton label="Down a semitone" glyph="−" disabled={value <= min} onPress={() => onChange(value - 1)} />
      <Text style={styles.name}>{pitchName(value)}</Text>
      <StepButton label="Up a semitone" glyph="+" disabled={value >= max} onPress={() => onChange(value + 1)} />
    </View>
  );
}

function StepButton({
  label,
  glyph,
  disabled,
  onPress,
}: {
  label: string;
  glyph: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.glyph}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8e8e8',
  },
  disabled: { opacity: 0.35 },
  glyph: { fontSize: 28, fontWeight: '600' },
  name: { fontSize: 24, minWidth: 64, textAlign: 'center' },
});
