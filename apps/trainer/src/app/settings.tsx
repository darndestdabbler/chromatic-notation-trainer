import Slider from '@react-native-community/slider';
import { router } from 'expo-router';
import type { LeadIn } from '@cnt/core';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { SPEEDS } from '@/player/exercisePlayer';
import { CHOICES, settings, useSettings, type Mode } from '@/settings/settingsStore';

const MODES: [Mode, string][] = [
  ['program', 'Training program'],
  ['a-la-carte', 'À la carte'],
];
const LEAD_INS: [LeadIn, string][] = [
  ['full', 'Full bar'],
  ['two', 'Two beats'],
];

/**
 * The settings this device keeps: the practice mode, the instrument (or Touch), the
 * player's speed, the count-in's length and the palette, and the way to the
 * pack screen. It scrolls, so a short window (a phone on its side) reaches
 * every setting.
 */
export default function SettingsScreen() {
  const { mode, instrument, speed, leadIn, colourblindSafe } = useSettings();

  return (
    <ScrollView testID="settings-screen" contentContainerStyle={styles.screen}>
      <View style={styles.row}>
        <Text style={styles.label}>Practise</Text>
        {MODES.map(([value, label]) => (
          <Choice
            key={value}
            label={label}
            selected={mode === value}
            onPress={() => void settings.update({ mode: value })}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Instrument</Text>
        {CHOICES.map((i) => (
          <Choice
            key={i.id}
            label={i.name}
            selected={instrument === i.id}
            onPress={() => void settings.update({ instrument: i.id })}
          />
        ))}
      </View>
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
        <Text style={styles.label}>Lead-in</Text>
        {LEAD_INS.map(([value, label]) => (
          <Choice
            key={value}
            label={label}
            selected={leadIn === value}
            onPress={() => void settings.update({ leadIn: value })}
          />
        ))}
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
        <Text style={styles.label}>Notation</Text>
        <Choice label="Notation pack" onPress={() => router.push('/pack')} />
      </View>
    </ScrollView>
  );
}

function Choice({ label, selected = false, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 20, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  label: { fontSize: 16, minWidth: 120 },
  slider: { width: 180, height: 40 },
  speed: { minWidth: 48, fontSize: 16, fontVariant: ['tabular-nums'] },
  choice: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e8e8e8' },
  choiceSelected: { backgroundColor: '#1e88e5' },
  choiceText: { fontSize: 15, fontWeight: '600' },
  choiceTextSelected: { color: '#ffffff' },
});
