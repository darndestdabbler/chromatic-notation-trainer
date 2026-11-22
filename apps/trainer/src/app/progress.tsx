import { curriculum, paramsInWords } from '@cnt/core';
import { StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/settings/settingsStore';

/** Where the learner is in the training program: the series and the round. */
export default function ProgressScreen() {
  const { series: seriesId, round: id } = useSettings();
  const series = curriculum.series.find((s) => s.id === seriesId)!;
  const index = series.rounds.findIndex((r) => r.id === id);
  const round = series.rounds[index];

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Training program</Text>
      <Text style={styles.round}>
        Series {series.id} · {round.name}, round {index + 1} of {series.rounds.length}
      </Text>
      <Text style={styles.detail}>{paramsInWords(round.params)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 8, padding: 16 },
  heading: { fontSize: 16, fontWeight: '600', color: '#444444' },
  round: { fontSize: 20, fontWeight: '600' },
  detail: { fontSize: 15, color: '#555555' },
});
