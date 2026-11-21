import { appTitle, colourblindSafe, piano, quarterNoteScene, sceneToSvg, soundingPitch } from '@cnt/core';
import { Picker } from '@react-native-picker/picker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { expoAudioPort } from '@/audio/expoAudioPort';
import { playPiano } from '@/audio/pianoBank';
import PitchStepper from '@/components/PitchStepper';
import { usePack } from '@/pack/packStore';
import { INSTRUMENTS, settings, useSettings } from '@/settings/settingsStore';

/**
 * Middle C, and the range the stepper covers: C3 to C5, the piano bank's
 * range up to its top sample. On the Kite staff, whose midpoint is C5, it
 * runs from two octaves below the midpoint to the midpoint.
 */
const MIDDLE_C = 60;
const LOWEST = 48;
const HIGHEST = 72;

export default function HomeScreen() {
  const { pack } = usePack();
  const { colourblindSafe: safe, instrument: instrumentId } = useSettings();
  const instrument = INSTRUMENTS.find((i) => i.id === instrumentId) ?? piano;
  const notation = useMemo(() => (safe ? colourblindSafe(pack.notation) : pack.notation), [pack, safe]);
  const [pitch, setPitch] = useState(MIDDLE_C);
  const svg = useMemo(() => sceneToSvg(quarterNoteScene(notation, pitch), notation), [notation, pitch]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{appTitle}</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Notation: {pack.manifest.name}</Text>
        <LinkButton label="Change pack" onPress={() => router.push('/pack')} />
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Instrument</Text>
        <Picker
          accessibilityLabel="Instrument"
          selectedValue={instrument.id}
          onValueChange={(id: string) => void settings.update({ instrument: id })}
          style={styles.picker}>
          {INSTRUMENTS.map((i) => (
            <Picker.Item key={i.id} label={i.name} value={i.id} />
          ))}
        </Picker>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Play the note"
        onPress={() => playPiano(expoAudioPort, soundingPitch(pitch, instrument.transposition))}
        style={styles.staff}>
        <SvgXml testID="staff" xml={svg} width="100%" height={320} />
      </Pressable>
      <PitchStepper value={pitch} min={LOWEST} max={HIGHEST} onChange={setPitch} />
      <View style={styles.row}>
        <LinkButton label="Series 1 exercises" onPress={() => router.push('/exercise')} />
        <LinkButton label="Settings" onPress={() => router.push('/settings')} />
      </View>
    </ScrollView>
  );
}

function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.open}>
      <Text style={styles.openText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Scrolls, so a short screen still reaches every control; centred when it fits.
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    padding: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' },
  label: { fontSize: 16 },
  picker: { minWidth: 160 },
  staff: { alignSelf: 'stretch' },
  open: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, backgroundColor: '#e8e8e8' },
  openText: { fontSize: 18, fontWeight: '600' },
  title: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
});
