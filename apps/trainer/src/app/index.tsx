import { appTitle, loadNotation, quarterNoteScene, sceneToSvg } from '@cnt/core';
import kiteConfig from '@cnt/core/fixtures/kite-4-369-config.json';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import PitchStepper from '@/components/PitchStepper';

const notation = loadNotation(kiteConfig);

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
      <SvgXml testID="staff" xml={svg} width="100%" height={320} />
      <PitchStepper value={pitch} min={LOWEST} max={HIGHEST} onChange={setPitch} />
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
  title: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
});
