import Slider from '@react-native-community/slider';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { SPEEDS } from '@/player/exercisePlayer';
import { settings, useSettings } from '@/settings/settingsStore';

/** The settings this device keeps: the player's speed, the palette and the metronome. */
export default function SettingsScreen() {
  const { speed, colourblindSafe, metronome } = useSettings();

  return (
    <View style={styles.screen}>
      <View style={styles.row}>
        <Text style={styles.label}>Speed</Text>
        <Slider
          accessibilityLabel="Speed"
          style={styles.slider}
          minimumValue={0}
          maximumValue={SPEEDS.length - 1}
          step={1}
          value={SPEEDS.indexOf(speed)}
          onValueChange={(i: number) => void settings.update({ speed: SPEEDS[Math.round(i)] })}
        />
        <Text style={styles.speed}>{speed}x</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Colourblind-safe palette</Text>
        <Switch
          accessibilityLabel="Colourblind-safe palette"
          value={colourblindSafe}
          onValueChange={(value) => void settings.update({ colourblindSafe: value })}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Metronome under the play-along</Text>
        <Switch
          accessibilityLabel="Metronome"
          value={metronome}
          onValueChange={(value) => void settings.update({ metronome: value })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 20, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  label: { fontSize: 16, minWidth: 120 },
  slider: { width: 180, height: 40 },
  speed: { minWidth: 48, fontSize: 16, fontVariant: ['tabular-nums'] },
});
