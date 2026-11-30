import { curriculum, groupInWords, paramsInWords, seriesGroups } from '@cnt/core';
import { StyleSheet, Text, View } from 'react-native';

import { RANGE } from '@/player/exercisePlayer';
import { useSettings } from '@/settings/settingsStore';

/** Where the learner is in the training program: the series, the bars, and what the bars are in words. */
export default function ProgressScreen() {
  const { series: seriesId, group } = useSettings();
  const series = curriculum.series.find((s) => s.id === seriesId)!;
  // The bars' places and their round do not depend on the seed or the range.
  const groups = seriesGroups(series.id, 0, RANGE);
  const round = series.rounds.find((r) => r.id === groups[group].round)!;

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Training program</Text>
      <Text style={styles.round}>{groupInWords(groups, group, series.id)}</Text>
      <Text style={styles.detail}>
        {series.name} · {paramsInWords(round.params)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 8, padding: 16 },
  heading: { fontSize: 16, fontWeight: '600', color: '#444444' },
  round: { fontSize: 20, fontWeight: '600' },
  detail: { fontSize: 15, color: '#555555' },
});
