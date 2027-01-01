import { curriculum, groupInWords, paramsInWords, programPlaces, seriesGroups, type Place } from '@cnt/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { groups as playerGroups, initialState, programFit, RANGE } from '@/player/exercisePlayer';
import { useProgram } from '@/program/programStore';
import {
  CHOICES,
  isGotIt,
  placeLabel,
  playedInstrument,
  playedRange,
  programProgress,
  settings,
  TOUCH,
  useSettings,
} from '@/settings/settingsStore';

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
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  /** On to the place at its first group, the song's key kept, and back to the practice screen. */
  const goTo = (place: Place) => {
    void settings.update({ series: place.series, song: place.song ?? null, group: 0 });
    back();
  };

  return (
    <ScrollView testID="progress-screen" contentContainerStyle={styles.screen}>
      <ProgressGroups onGo={goTo} onGone={back} />
    </ScrollView>
  );
}

/** A title's possessive: "Octaves'", "First term's". */
const possessive = (title: string) => (/s$/i.test(title) ? `${title}'` : `${title}'s`);

/**
 * The Progress tab's groups (session 117), and the screen's: where the learner is, the program's places, `onGo`
 * called with the one pressed, and Reset. With a teacher's program chosen under Practise, its own progress instead
 * (session 130, frame 6 of docs/planning/mockups/program-files.svg), a series pressed opened there and `onGone` called.
 */
export function ProgressGroups({ onGo, onGone }: { onGo: (place: Place) => void; onGone?: () => void }) {
  const stored = useSettings();
  const { open } = useProgram();
  const { series: seriesId, song, group, gotIt } = stored;
  const [confirming, setConfirming] = useState(false);
  // The teacher's program, where it is the one practised: chosen, open, and with a series the instrument plays.
  const instrument = playedInstrument(stored.instrument);
  const partRange = playedRange(stored.instrument);
  const fit = open ? programFit(open.program, instrument, partRange) : [];
  if (open && stored.mode === 'teacher' && fit.some((f) => f.reason === null)) {
    const { title } = open.program;
    const kept = programProgress(stored, title);
    // Its place: the series kept where it fits, else the first that does, as the practice screen chooses it.
    const current = fit.some((f) => f.number === kept.series && f.reason === null) ? kept.series! : fit.find((f) => !f.reason)!.number;
    const taught = open.program.series.find((s) => s.number === current)!;
    const runs = playerGroups(initialState(0, { mode: 'teacher', program: open.program, series: current, instrument, partRange }), RANGE);
    const at = current === kept.series && kept.group < runs.length ? kept.group : 0;
    const name = CHOICES.find((c) => c.id === stored.instrument)?.name ?? instrument.name;
    const tooWide = `Too wide for ${stored.instrument === TOUCH ? 'Touch' : `the ${name.toLowerCase()}`}`;
    return (
      <Groups>
        <View style={styles.where}>
          <Text style={styles.heading}>{title}</Text>
          <Text style={styles.place}>{groupInWords(runs, at, taught.number)}</Text>
          <Text style={styles.detail}>
            {taught.name} · {taught.kind === 'bars' ? 'a bar at a time' : 'two bars at a time'}
          </Text>
        </View>

        <View style={styles.map}>
          {open.program.series.map((s, i) => {
            const label = `${s.number} · ${s.name}`;
            const wide = fit[i].reason !== null;
            const isCurrent = s.number === current;
            return (
              <Pressable
                key={s.number}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint={wide ? tooWide : undefined}
                accessibilityState={{ selected: isCurrent, checked: kept.gotIt.includes(s.number), disabled: wide }}
                disabled={wide}
                onPress={() => {
                  void settings.updateProgram(title, { series: s.number, group: 0 });
                  onGone?.();
                }}
                style={[styles.item, isCurrent && styles.itemCurrent]}>
                <View style={styles.itemWords}>
                  <Text style={[styles.itemText, isCurrent && styles.itemTextCurrent, wide && styles.itemTextGrey]}>{label}</Text>
                  {wide && <Text style={styles.itemNote}>{tooWide}</Text>}
                </View>
                {kept.gotIt.includes(s.number) && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          })}
        </View>

        <ResetGroup
          label={`Reset ${possessive(title)} progress`}
          question={`Reset ${possessive(title)} progress?`}
          detail={`Clears every “got it” in ${title} and starts it again from its first series. Your settings and the training program's progress stay.`}
          onReset={() => void settings.resetProgress(title)}
          confirming={confirming}
          setConfirming={setConfirming}
        />
      </Groups>
    );
  }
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

      <ResetGroup
        label="Reset progress"
        question="Reset progress?"
        detail="Clears every “got it” and starts again from series 1. Your settings stay."
        onReset={() => void settings.resetProgress()}
        confirming={confirming}
        setConfirming={setConfirming}
      />
    </Groups>
  );
}

/** Reset, which asks first: Reset clears the progress, Cancel keeps it. */
function ResetGroup({
  label,
  question,
  detail,
  onReset,
  confirming,
  setConfirming,
}: {
  label: string;
  question: string;
  detail: string;
  onReset: () => void;
  confirming: boolean;
  setConfirming: (confirming: boolean) => void;
}) {
  return confirming ? (
    <View style={styles.confirm}>
      <Text style={styles.confirmText}>{question}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <View style={styles.buttons}>
        <Button
          label="Reset"
          danger
          onPress={() => {
            setConfirming(false);
            onReset();
          }}
        />
        <Button label="Cancel" onPress={() => setConfirming(false)} />
      </View>
    </View>
  ) : (
    <View style={styles.buttons}>
      <Button label={label} onPress={() => setConfirming(true)} />
    </View>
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
  itemWords: { flexShrink: 1, gap: 2 },
  itemTextGrey: { color: '#9aa0a6' },
  itemNote: { fontSize: 13, color: '#5f6368' },
  check: { fontSize: 16, fontWeight: '700', color: '#2e7d32' },
  confirm: { gap: 8, marginTop: 8, padding: 12, borderRadius: 8, backgroundColor: '#f2f2f2' },
  confirmText: { fontSize: 16, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  button: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e8e8e8' },
  buttonText: { fontSize: 15, fontWeight: '600' },
  buttonDanger: { backgroundColor: '#c62828' },
  buttonTextDanger: { color: '#ffffff' },
});
