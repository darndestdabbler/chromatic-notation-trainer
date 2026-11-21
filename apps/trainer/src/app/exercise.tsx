import {
  colourblindSafe,
  curriculum,
  fingeringSvg,
  midiNumber,
  phraseScene,
  phraseSceneToSvg,
  piano,
  type Notation,
  type Phrase,
  type PhraseLine,
} from '@cnt/core';
import Slider from '@react-native-community/slider';
import { Picker } from '@react-native-picker/picker';
import { useEffect, useMemo, useReducer, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

import { expoAudioPort } from '@/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES, playClick, playPiano } from '@/audio/pianoBank';
import { usePack } from '@/pack/packStore';
import {
  exercise,
  initialState,
  reduce,
  soundAt,
  SPEEDS,
  timeline,
  type Cursor,
  type Cycle,
} from '@/player/exercisePlayer';
import { INSTRUMENTS, settings, useSettings } from '@/settings/settingsStore';

/** The piano's written range on this screen until instruments arrive: C3 to C5. */
const RANGE = { lowest: 48, highest: 72 };

/** Screen pixels a bar needs to stay legible; the narrower the screen, the fewer bars a line. */
const BAR_PIXELS = 180;
const PAD = 16;
/** The widest the fingering picture is drawn, in screen pixels. */
const FINGERING_PIXELS = 480;

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function ExerciseScreen() {
  const stored = useSettings();
  const { pack } = usePack();
  const instrument = INSTRUMENTS.find((i) => i.id === stored.instrument) ?? piano;
  const notation = useMemo(
    () => (stored.colourblindSafe ? colourblindSafe(pack.notation) : pack.notation),
    [pack, stored.colourblindSafe],
  );
  const [state, dispatch] = useReducer(reduce, undefined, () =>
    initialState(newSeed(), { speed: stored.speed, metronome: stored.metronome }),
  );
  const { width: windowWidth } = useWindowDimensions();
  const phrase = useMemo(() => exercise(state, RANGE), [state.series, state.round, state.seed]);
  const lines = useMemo(() => staffLines(notation, phrase, windowWidth - 2 * PAD), [notation, phrase, windowWidth]);
  const scroll = useRef<ScrollViewInstance>(null);
  const lineTops = useRef<number[]>([]);
  const cursorLine = lines.findIndex((line) => line.bars.includes(state.cursor.bar));
  const written = midiNumber(phrase.bars[state.cursor.bar][state.cursor.note].pitch!);
  const fingering = useMemo(() => fingeringSvg(instrument, written), [instrument, written]);
  const fingeringWidth = Math.min(windowWidth - 2 * PAD, FINGERING_PIXELS);

  // Create every player now, so the first note sounds without a load.
  useEffect(() => expoAudioPort.preload([...Object.values(PIANO_SAMPLES), CLICK_SAMPLE]), []);

  // Follow the stored speed and metronome when another screen changes them.
  useEffect(() => {
    if (stored.speed !== state.speed) dispatch({ type: 'setSpeed', speed: stored.speed });
    if (stored.metronome !== state.metronome) dispatch({ type: 'setMetronome', metronome: stored.metronome });
    // Only a change of the stored values is followed; the player's own changes are stored first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored.speed, stored.metronome]);

  // Run the current pass: each entry sounds and moves the cursor when due.
  useEffect(() => {
    const timers = timeline(state, RANGE).map((entry) =>
      setTimeout(() => {
        if (entry.sound?.kind === 'note') playPiano(expoAudioPort, entry.sound.midi);
        if (entry.sound?.kind === 'click') playClick(expoAudioPort, entry.sound.accent);
        dispatch({ type: 'tick', entry });
      }, entry.at * 1000),
    );
    return () => timers.forEach(clearTimeout);
    // A pass starts only when `pass` changes; ticks within it must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pass]);

  // Bring the cursor's line into view when a pass starts (play, replay, a
  // loop) and whenever the cursor moves to another line.
  useEffect(() => {
    const top = lineTops.current[cursorLine];
    if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - PAD), animated: true });
  }, [cursorLine, state.pass]);

  const running = state.status === 'count-in' || state.status === 'playing';
  const round = curriculum.series.find((s) => s.id === state.series)!.rounds.find((r) => r.id === state.round)!;
  const replayNote = (cursor: Cursor) => {
    dispatch({ type: 'replayNote', cursor });
    playPiano(expoAudioPort, soundAt(state, RANGE, cursor));
  };

  return (
    <View style={styles.screen}>
      <View style={styles.controls}>
        <Text style={styles.round}>
          Series {state.series} · {round.name}
        </Text>
        <View style={styles.row}>
          <Button
            label={running ? 'Pause' : 'Play'}
            glyph={running ? '❚❚' : '▶'}
            onPress={() => dispatch({ type: running ? 'pause' : 'play' })}
          />
          <Button label="Replay the measure" glyph="↺" onPress={() => dispatch({ type: 'replayMeasure' })} />
          <Button label="New exercise" glyph="⟳ New" onPress={() => dispatch({ type: 'newSeed', seed: newSeed() })} />
          <Button label="Next round" glyph="Next ⏭" onPress={() => dispatch({ type: 'nextRound' })} />
        </View>
        <View style={styles.row}>
          <Text>Cycle</Text>
          <Picker
            accessibilityLabel="Cycle"
            selectedValue={state.cycle}
            onValueChange={(cycle: Cycle) => dispatch({ type: 'setCycle', cycle })}
            style={styles.picker}>
            <Picker.Item label="The measure" value="measure" />
            <Picker.Item label="The sequence" value="sequence" />
          </Picker>
          <Text>Speed</Text>
          <Slider
            accessibilityLabel="Speed"
            style={styles.slider}
            minimumValue={0}
            maximumValue={SPEEDS.length - 1}
            step={1}
            value={SPEEDS.indexOf(state.speed)}
            onValueChange={(i: number) => void settings.update({ speed: SPEEDS[Math.round(i)] })}
          />
          <Text style={styles.speed}>{state.speed}x</Text>
        </View>
      </View>

      <View style={styles.fingering}>
        <SvgXml
          testID="fingering"
          accessibilityLabel={`${instrument.name} fingering: the key to press is filled`}
          xml={fingering}
          width={fingeringWidth}
          height={fingeringWidth * aspect(fingering)}
        />
      </View>

      <ScrollView ref={scroll} contentContainerStyle={styles.staff} testID="staff">
        {lines.map((line, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Staff line ${i + 1}: tap a note to hear it`}
            onLayout={(e) => (lineTops.current[i] = e.nativeEvent.layout.y)}
            onPress={(e) => replayNote(line.noteAt(e.nativeEvent.locationX))}>
            <SvgXml testID={`staff-line-${i}`} xml={line.svg(state.cursor)} width={line.width} height={line.height} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

type StaffLine = {
  width: number;
  height: number;
  /** The bars the line draws. */
  bars: number[];
  svg: (cursor: Cursor) => string;
  /** The note whose heads are nearest a tap this many pixels from the line's left. */
  noteAt: (pixels: number) => Cursor;
};

/**
 * The phrase as one SVG per line, scaled to the screen, each drawing a
 * highlight behind the heads of the note at the cursor when it is on that
 * line. A line's x is the scene's own, so the highlight sits on its heads.
 */
function staffLines(notation: Notation, phrase: Phrase, pixels: number): StaffLine[] {
  // Laid out a bar a line, the first line's width is one bar's.
  const barWidth = phraseScene(notation, phrase, 0).lines[0].width;
  const bars = Math.max(1, Math.floor(pixels / BAR_PIXELS));
  const space = notation.staff.semitonesPerStaffSpace;
  const scale = pixels / (bars * barWidth + 2 * space);
  return phraseScene(notation, phrase, bars * barWidth).lines.map((line) => {
    const svg = phraseSceneToSvg({ lines: [line] }, notation);
    const [left, y, w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    return {
      width: w * scale,
      height: h * scale,
      bars: [...new Set(line.heads.map((head) => head.bar))],
      svg: (cursor) => withHighlight(svg, line, cursor, space, y, h),
      noteAt: (px) => {
        const x = left + px / scale;
        const nearest = line.heads.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
        return { bar: nearest.bar, note: nearest.note };
      },
    };
  });
}

/** The line's SVG with a full-height band behind the cursor's heads, `pad` either side. */
function withHighlight(svg: string, line: PhraseLine, cursor: Cursor, pad: number, y: number, h: number) {
  const xs = line.heads.filter((head) => head.bar === cursor.bar && head.note === cursor.note).map((head) => head.x);
  if (xs.length === 0) return svg;
  const left = Math.min(...xs) - pad;
  const width = Math.max(...xs) + pad - left;
  const rect = `<rect x="${left}" y="${y}" width="${width}" height="${h}" fill="#ffd54f" fill-opacity="0.45"/>`;
  return svg.replace(/^(<svg[^>]*>)/, `$1${rect}`);
}

/** An SVG's height over its width, from its viewBox. */
function aspect(svg: string): number {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  return h / w;
}

function Button({ label, glyph, onPress }: { label: string; glyph: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      <Text style={styles.glyph}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  controls: { alignItems: 'center', gap: 12, padding: PAD },
  fingering: { alignItems: 'center', paddingHorizontal: PAD },
  staff: { alignItems: 'center', gap: 8, padding: PAD },
  round: { fontSize: 20, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' },
  button: {
    minWidth: 56,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8e8e8',
  },
  glyph: { fontSize: 18, fontWeight: '600' },
  picker: { minWidth: 160 },
  slider: { width: 180, height: 40 },
  speed: { minWidth: 48, fontSize: 16, fontVariant: ['tabular-nums'] },
});
