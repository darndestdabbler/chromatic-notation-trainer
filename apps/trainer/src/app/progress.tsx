import { curriculum, groupInWords, paramsInWords, programPlaces, seriesGroups, type Place } from '@cnt/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { RANGE } from '@/player/exercisePlayer';
import { isGotIt, placeLabel, settings, useSettings } from '@/settings/settingsStore';

import { Groups } from './settings';

/** The training program's places, in its order. */
const PLACES = programPlaces();

/**
 * The curriculum map: where the learner is in the training program, then every
 * place of the program with the current one marked and a check on each the
 * learner has got; a press on a place opens it on the practice screen. Reset,
 * once confirmed, clears the checks and starts the program again.
 */
export default function ProgressScreen() {
  /** On to the place at its first group, the song's key kept, and back to the practice screen. */
  const goTo = (place: Place) => {
    void settings.update({ series: place.series, song: place.song ?? null, group: 0 });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <ScrollView testID="progress-screen" contentContainerStyle={styles.screen}>
      <ProgressGroups onGo={goTo} />
    </ScrollView>
  );
}

/**
 * The Progress tab's groups (session 117), and the screen's: where the learner is, the program's places, `onGo`
 * called with the one pressed, and Reset.
 */
export function ProgressGroups({ onGo }: { onGo: (place: Place) => void }) {
  const { series: seriesId, song, group, gotIt } = useSettings();
  const [confirming, setConfirming] = useState(false);
  const series = curriculum.series.find((s) => s.id === seriesId)!;
  // The bars' places do not depend on the seed or the range.
  const groups = seriesGroups(series.id, 0, RANGE);

  return (
    <Groups>
      <View style={styles.where}>
        <Text style={styles.heading}>Training program</Text>
        <Text style={styles.place}>{groupInWords(groups, group, series.id)}</Text>
        <Text style={styles.detail}>
          {series.name} · {paramsInWords(series.params)}
        </Text>
      </View>

      <View style={styles.map}>
        {PLACES.map((place) => {
          const current = place.series === seriesId && (place.song ?? null) === song;
          const got = isGotIt(gotIt, place);
          const label = placeLabel(place);
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: current, checked: got }}
              onPress={() => onGo(place)}
              style={[styles.item, current && styles.itemCurrent, !!place.song && styles.itemSong]}>
              <Text style={[styles.itemText, current && styles.itemTextCurrent]}>{label}</Text>
              {got && <Text style={styles.check}>✓</Text>}
            </Pressable>
          );
        })}
      </View>

      {confirming ? (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>Reset progress?</Text>
          <Text style={styles.detail}>Clears every “got it” and starts again from series 1. Your settings stay.</Text>
          <View style={styles.buttons}>
            <Button
              label="Reset"
              danger
              onPress={() => {
                setConfirming(false);
                void settings.resetProgress();
              }}
            />
            <Button label="Cancel" onPress={() => setConfirming(false)} />
          </View>
        </View>
      ) : (
        <View style={styles.buttons}>
          <Button label="Reset progress" onPress={() => setConfirming(true)} />
        </View>
      )}
    </Groups>
  );
}

function Button({ label, danger = false, onPress }: { label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, danger && styles.buttonDanger]}>
      <Text style={[styles.buttonText, danger && styles.buttonTextDanger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16 },
  where: { gap: 4 },
  heading: { fontSize: 16, fontWeight: '600', color: '#444444' },
  place: { fontSize: 20, fontWeight: '600' },
  detail: { fontSize: 15, color: '#555555' },
  map: { borderRadius: 8, borderWidth: 1, borderColor: '#cccccc', overflow: 'hidden' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  itemSong: { paddingLeft: 32 },
  itemCurrent: { backgroundColor: '#e3f0fc' },
  itemText: { fontSize: 16 },
  itemTextCurrent: { fontWeight: '700' },
  check: { fontSize: 16, fontWeight: '700', color: '#2e7d32' },
  confirm: { gap: 8, marginTop: 8, padding: 12, borderRadius: 8, backgroundColor: '#f2f2f2' },
  confirmText: { fontSize: 16, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  button: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e8e8e8' },
  buttonText: { fontSize: 15, fontWeight: '600' },
  buttonDanger: { backgroundColor: '#c62828' },
  buttonTextDanger: { color: '#ffffff' },
});
