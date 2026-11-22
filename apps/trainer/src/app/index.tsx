import {
  appTitle,
  colourblindSafe,
  curriculum,
  fingeringSvg,
  midiNumber,
  phraseScene,
  phraseSceneToSvg,
  piano,
  type ExerciseParams,
  type Notation,
  type Phrase,
  type PhraseLine,
} from '@cnt/core';
import { router } from 'expo-router';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { expoAudioPort } from '@/audio/expoAudioPort';
import { CLICK_SAMPLE, PIANO_SAMPLES, playClick, playPiano } from '@/audio/pianoBank';
import { centreBar } from '@/layout/centreBar';
import { fitMeasure } from '@/layout/fitMeasure';
import { usePack } from '@/pack/packStore';
import {
  exercise,
  initialState,
  RANGE,
  reduce,
  soundAt,
  SPEEDS,
  timeline,
  type Cursor,
  type Loop,
} from '@/player/exercisePlayer';
import { INSTRUMENTS, settings, useSettings } from '@/settings/settingsStore';

/** The widest the column is drawn, so a wide window shows the screen at a phone's width. */
export const COLUMN_PIXELS = 480;
const PAD = 16;
/** The room before a bar's notes that a clef and a key signature take: none, as neither is drawn yet. */
const LEAD = 0;

const LOOPS: Loop[] = ['off', 'bar', 'sequence'];
const LOOP_CAPTIONS: Record<Loop, string> = { off: 'Off', bar: 'Bar', sequence: 'Sequence' };
const RHYTHMS: Record<number, string> = { 1: 'whole notes', 2: 'half notes', 4: 'quarter notes', 8: 'beamed eighths' };

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** A round's parameters in words: its sequence, note count and rhythm. */
function inWords(params: ExerciseParams): string {
  const sequence = params.sequenceType === 'one-pitch' ? 'One pitch' : 'Chromatic sequence';
  const n = params.notesPerMeasure;
  return `${sequence} · ${n} ${n === 1 ? 'note' : 'notes'} a bar · ${RHYTHMS[n] ?? 'even notes'}`;
}

/**
 * The practice screen: the title, the round, a strip with the instrument and
 * the bar, the measure, the keyboard following the cursor, and the transport.
 */
export default function PracticeScreen() {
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [choosingInstrument, setChoosingInstrument] = useState(false);

  const windowSize = useWindowDimensions();
  // The screen's own height once laid out, else the window's.
  const [viewHeight, setViewHeight] = useState<number>();
  // The height everything but the measure takes, above it and below it.
  const [above, setAbove] = useState(0);
  const [below, setBelow] = useState(0);
  const column = Math.min(windowSize.width, COLUMN_PIXELS);
  const height = viewHeight ?? windowSize.height;

  const phrase = useMemo(() => exercise(state, RANGE), [state.series, state.round, state.seed]);
  const measures = useMemo(
    () => staffMeasures(notation, phrase, (aspect) => fitMeasure({ width: column, height }, aspect, above + below, PAD)),
    [notation, phrase, column, height, above, below],
  );
  const measure = measures[state.cursor.bar];
  const written = midiNumber(phrase.bars[state.cursor.bar][state.cursor.note].pitch!);
  const keyboard = useMemo(() => fingeringSvg(instrument, written, RANGE), [instrument, written]);
  const keyboardWidth = column - 2 * PAD;

  // Create every player now, so the first note sounds without a load.
  useEffect(() => expoAudioPort.preload([...Object.values(PIANO_SAMPLES), CLICK_SAMPLE]), []);

  // Follow the stored speed and metronome when they change.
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

  const running = state.status === 'count-in' || state.status === 'playing';
  const series = curriculum.series.find((s) => s.id === state.series)!;
  const round = series.rounds.find((r) => r.id === state.round)!;
  const bar = `Bar ${state.cursor.bar + 1} of ${measures.length}`;
  const replayNote = (cursor: Cursor) => {
    dispatch({ type: 'replayNote', cursor });
    playPiano(expoAudioPort, soundAt(state, RANGE, cursor));
  };
  const nextLoop = LOOPS[(LOOPS.indexOf(state.loop) + 1) % LOOPS.length];
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length];
  const open = (path: '/settings' | '/pack') => {
    setMenuOpen(false);
    router.push(path);
  };

  return (
    // With no native header, the screen keeps itself clear of the status bar, a notch and the home indicator.
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.screen}
        onLayout={(e) => setViewHeight(e.nativeEvent.layout.height)}>
        <View style={[styles.column, { width: column }]}>
          <View onLayout={(e) => setAbove(e.nativeEvent.layout.height)}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{appTitle}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Menu"
                accessibilityState={{ expanded: menuOpen }}
                onPress={() => setMenuOpen(!menuOpen)}
                style={styles.menuButton}>
                <Text style={styles.glyph}>☰</Text>
              </Pressable>
            </View>
            {menuOpen && (
              <View style={styles.list}>
                <ListItem label="Settings" onPress={() => open('/settings')} />
                <ListItem label="Notation pack" onPress={() => open('/pack')} />
              </View>
            )}

            <View style={styles.banner}>
              <Text style={styles.bannerTitle}>
                Series {series.id} · {round.name}
              </Text>
              <Text style={styles.bannerWords}>{inWords(round.params)}</Text>
            </View>

            <View style={styles.strip}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Instrument: ${instrument.name}`}
                accessibilityState={{ expanded: choosingInstrument }}
                onPress={() => setChoosingInstrument(!choosingInstrument)}
                style={styles.chip}>
                <Text style={styles.chipText}>{instrument.name} ▾</Text>
              </Pressable>
              <Text style={styles.bar}>{bar}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next round"
                onPress={() => dispatch({ type: 'nextRound' })}
                style={styles.chip}>
                <Text style={styles.chipText}>Next round</Text>
              </Pressable>
            </View>
            {choosingInstrument && (
              <View style={styles.list}>
                {INSTRUMENTS.map((i) => (
                  <ListItem
                    key={i.id}
                    label={i.name}
                    selected={i.id === instrument.id}
                    onPress={() => {
                      setChoosingInstrument(false);
                      void settings.update({ instrument: i.id });
                    }}
                  />
                ))}
              </View>
            )}
          </View>

          <View style={styles.measure}>
            {/* Only the drawn measure takes the tap, so a tap's x is from the measure's left. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${bar}: tap a note to hear it`}
              onPress={(e) => replayNote(measure.noteAt(e.nativeEvent.locationX))}>
              <SvgXml testID="measure" xml={measure.svg(state.cursor)} width={measure.width} height={measure.height} />
            </Pressable>
          </View>

          <View onLayout={(e) => setBelow(e.nativeEvent.layout.height)}>
            <View style={styles.keyboard}>
              <SvgXml
                testID="keyboard"
                accessibilityLabel={`${instrument.name} keyboard: the key to press is filled and outlined`}
                xml={keyboard}
                width={keyboardWidth}
                height={keyboardWidth * aspect(keyboard)}
              />
            </View>

            <View style={styles.transport}>
              <TransportButton
                label={`Loop: ${LOOP_CAPTIONS[state.loop].toLowerCase()}`}
                glyph="⟲"
                caption={LOOP_CAPTIONS[state.loop]}
                on={state.loop !== 'off'}
                onPress={() => dispatch({ type: 'setLoop', loop: nextLoop })}
              />
              <TransportButton
                label="Back"
                hint="Hold to go to the start"
                glyph="⏮"
                caption="Back"
                onPress={() => dispatch({ type: 'back' })}
                onLongPress={() => dispatch({ type: 'toStart' })}
              />
              <TransportButton
                label={running ? 'Pause' : 'Play'}
                glyph={running ? '❚❚' : '▶'}
                caption={running ? 'Pause' : 'Play'}
                large
                onPress={() => dispatch({ type: running ? 'pause' : 'play' })}
              />
              <TransportButton label="Next" glyph="⏭" caption="Next" onPress={() => dispatch({ type: 'next' })} />
              <TransportButton
                label={`Speed ${state.speed}x`}
                glyph={`${state.speed}x`}
                caption="Speed"
                onPress={() => void settings.update({ speed: nextSpeed })}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

type Measure = {
  width: number;
  height: number;
  svg: (cursor: Cursor) => string;
  /** The note whose heads are nearest a tap this many pixels from the measure's left. */
  noteAt: (pixels: number) => Cursor;
};

/**
 * Each bar of the phrase as its own SVG, its notes centred, drawn at the size
 * `fit` gives for its aspect, with an outlined band behind the heads of the
 * note at the cursor when it is in that bar.
 */
function staffMeasures(
  notation: Notation,
  phrase: Phrase,
  fit: (aspect: number) => { width: number; height: number },
): Measure[] {
  const space = notation.staff.semitonesPerStaffSpace;
  // A width of zero lays the phrase out a bar a line.
  return phraseScene(notation, phrase, 0).lines.map((drawn) => {
    const line = centreBar(drawn, LEAD);
    const svg = phraseSceneToSvg({ lines: [line] }, notation);
    const [left, y, w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    const { width, height } = fit(h / w);
    const scale = width / w;
    return {
      width,
      height,
      svg: (cursor) => withBand(svg, line, cursor, space, y, h),
      noteAt: (px) => {
        const x = left + px / scale;
        const nearest = line.heads.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
        return { bar: nearest.bar, note: nearest.note };
      },
    };
  });
}

/** The line's SVG with an outlined, full-height band behind the cursor's heads, `pad` either side. */
function withBand(svg: string, line: PhraseLine, cursor: Cursor, pad: number, y: number, h: number) {
  const xs = line.heads.filter((head) => head.bar === cursor.bar && head.note === cursor.note).map((head) => head.x);
  if (xs.length === 0) return svg;
  const left = Math.min(...xs) - pad;
  const width = Math.max(...xs) + pad - left;
  const rect =
    `<rect x="${left}" y="${y}" width="${width}" height="${h}" fill="#ffd54f" fill-opacity="0.45" ` +
    `stroke="#8a6d00" stroke-width="${pad / 6}"/>`;
  return svg.replace(/^(<svg[^>]*>)/, `$1${rect}`);
}

/** An SVG's height over its width, from its viewBox. */
function aspect(svg: string): number {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  return h / w;
}

function TransportButton({
  label,
  hint,
  glyph,
  caption,
  on = false,
  large = false,
  onPress,
  onLongPress,
}: {
  label: string;
  hint?: string;
  glyph: string;
  caption: string;
  on?: boolean;
  large?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <View style={styles.transportItem}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ selected: on }}
        onPress={onPress}
        onLongPress={onLongPress}
        style={[styles.round, large && styles.roundLarge, on && styles.roundOn]}>
        <Text style={[styles.glyph, on && styles.glyphOn]}>{glyph}</Text>
      </Pressable>
      <Text style={styles.caption}>{caption}</Text>
    </View>
  );
}

function ListItem({ label, selected = false, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.listItem}>
      <Text style={[styles.listText, selected && styles.listTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  // Scrolls, so a short screen still reaches every control; the column centred on a wide window.
  screen: { flexGrow: 1, alignItems: 'center' },
  column: { flexGrow: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: PAD },
  title: { flexShrink: 1, fontSize: 22, fontWeight: '600' },
  menuButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  list: { marginHorizontal: PAD, marginBottom: 8, borderRadius: 8, borderWidth: 1, borderColor: '#cccccc' },
  listItem: { paddingHorizontal: 16, paddingVertical: 12 },
  listText: { fontSize: 16 },
  listTextSelected: { fontWeight: '700' },
  banner: {
    marginHorizontal: PAD,
    padding: 12,
    gap: 4,
    borderRadius: 8,
    backgroundColor: '#f2f2f2',
  },
  bannerTitle: { fontSize: 18, fontWeight: '600' },
  bannerWords: { fontSize: 14, color: '#444444' },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: PAD,
    paddingTop: 12,
  },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e8e8e8' },
  chipText: { fontSize: 15, fontWeight: '600' },
  bar: { fontSize: 15, fontVariant: ['tabular-nums'] },
  measure: { alignItems: 'center', padding: PAD },
  keyboard: { alignItems: 'center', paddingHorizontal: PAD },
  transport: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    paddingHorizontal: PAD,
    paddingVertical: 12,
  },
  transportItem: { alignItems: 'center', gap: 4, minWidth: 56 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8e8e8',
  },
  roundLarge: { width: 64, height: 64, borderRadius: 32 },
  roundOn: { backgroundColor: '#1e88e5' },
  glyph: { fontSize: 18, fontWeight: '600' },
  glyphOn: { color: '#ffffff' },
  caption: { fontSize: 12 },
});
