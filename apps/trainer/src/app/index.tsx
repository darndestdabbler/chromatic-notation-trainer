import { appTitle, loadNotation, quarterNoteScene, sceneToSvg, soundingPitch } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/kite-4-369-config.json';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { expoAudioPort } from '@/audio/expoAudioPort';
import { playPiano } from '@/audio/pianoBank';
import PitchStepper from '@/components/PitchStepper';

const notation = loadNotation(kiteConfig);

/** The piano is a concert instrument: it sounds as written. */
const PIANO_TRANSPOSITION = 0;

/**
 * Middle C, and the range the stepper covers: C3 to C5, two octaves with
 * ledgers below the staff, at middle C and above it -- the range whose
 * ledgers the Configurator's export hands the engine.
 */
const MIDDLE_C = 60;
const LOWEST = 48;
const HIGHEST = 72;

export default function HomeScreen() {
  const [pitch, setPitch] = useState(MIDDLE_C);
  const svg = useMemo(() => sceneToSvg(quarterNoteScene(notation, pitch), notation), [pitch]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{appTitle}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Play the note"
        onPress={() => playPiano(expoAudioPort, soundingPitch(pitch, PIANO_TRANSPOSITION))}
        style={styles.staff}>
        <SvgXml testID="staff" xml={svg} width="100%" height={320} />
      </Pressable>
      <PitchStepper value={pitch} min={LOWEST} max={HIGHEST} onChange={setPitch} />
      <Pressable accessibilityRole="button" onPress={() => router.push('/exercise')} style={styles.open}>
        <Text style={styles.openText}>Series 1 exercises</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    padding: 16,
  },
  staff: { alignSelf: 'stretch' },
  open: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, backgroundColor: '#e8e8e8' },
  openText: { fontSize: 18, fontWeight: '600' },
  title: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
});
