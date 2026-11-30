import {
  appTitle,
  barTime,
  colourblindSafe,
  curriculum,
  fingeringSvg,
  keyScale,
  midiNumber,
  nextRound,
  paramsInWords,
  phraseEvents,
  phraseScene,
  phraseSceneToSvg,
  piano,
  type ExerciseParams,
  type Instrument,
  type Notation,
  type Pack,
  type Phrase,
  type PhraseLine,
  type Rhythm,
} from '@cnt/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { LEAD as AUDIO_LEAD, type Cancel } from '@/audio/AudioPort';
import { audioApiPort } from '@/audio/audioApiPort';
import { BANKS, CLICK_SAMPLE, playClick, playNote } from '@/audio/soundBank';
import { centreBar } from '@/layout/centreBar';
import { fitMeasure } from '@/layout/fitMeasure';
import { BUNDLED_PACKS, packs, usePack } from '@/pack/packStore';
import {
  BASE_BPM,
  exercise,
  initialState,
  RANGE,
  reached,
  reduce,
  soundAt,
  SPEEDS,
  timeline,
  type Cursor,
  type Entry,
  type Loop,
  type Speed,
} from '@/player/exercisePlayer';
import { INSTRUMENTS, settings, useSettings } from '@/settings/settingsStore';

/** The widest the column is drawn, so a wide window shows the screen at a phone's width. */
export const COLUMN_PIXELS = 480;
const PAD = 16;
/** The key card's padding. */
const CARD_PAD = 12;
/** The room before a bar's notes that a clef and a key signature take: none, as neither is drawn yet. */
const LEAD = 0;

const LOOPS: Loop[] = ['off', 'bar', 'sequence'];
const LOOP_CAPTIONS: Record<Loop, string> = { off: 'Off', bar: 'Bar', sequence: 'Sequence' };
const SEQUENCES: [ExerciseParams['sequenceType'], string][] = [
  ['one-pitch', 'One pitch'],
  ['chromatic', 'Chromatic sequence'],
];
/** The sequences each beginner key offers, captioned after the key: "G major scale", "G major random". */
const KEY_SEQUENCES: [ExerciseParams['sequenceType'], string][] = [
  ['scale', 'scale'],
  ['random', 'random'],
];
/** Each rhythm's caption and note value. */
const RHYTHMS: [Rhythm, string, number][] = [
  ['whole', 'Whole', 1],
  ['half', 'Half', 2],
  ['quarter', 'Quarter', 4],
  ['eighth', 'Beamed eighths', 8],
];

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/**
 * The practice screen: the title, the round, a strip with the instrument and
 * the bar, the measure, the instrument's fingering picture following the\n * cursor, and the transport.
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
    initialState(newSeed(), {
      speed: stored.speed,
      metronome: stored.metronome,
      mode: stored.mode,
      params: stored.alaCarte,
      series: stored.series,
      round: stored.round,
    }),
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [rowsOpen, setRowsOpen] = useState(false);
  const [choosingInstrument, setChoosingInstrument] = useState(false);
  /** The key card, shown on the way into series 2. */
  const [keyCard, setKeyCard] = useState(false);
  /** A loop's next pass, its sounds started a pass ahead by the pass before, so it begins on the beat that one ends on. */
  const ahead = useRef<{ pass: number; start: number; sounds: Cancel[] }>(undefined);

  const windowSize = useWindowDimensions();
  // The screen's own height once laid out, else the window's.
  const [viewHeight, setViewHeight] = useState<number>();
  // The height everything but the measure takes, above it and below it.
  const [above, setAbove] = useState(0);
  const [below, setBelow] = useState(0);
  const column = Math.min(windowSize.width, COLUMN_PIXELS);
  const height = viewHeight ?? windowSize.height;

  // The exercises' range, kept to what the instrument plays, so every note has a fingering; the keyboard spans it.
  const span = useMemo(
    () => ({
      lowest: Math.max(RANGE.lowest, instrument.range.lowest),
      highest: Math.min(RANGE.highest, instrument.range.highest),
    }),
    [instrument],
  );
  // The program's series 2 on are in the instrument's starting range and its first beginner key.
  const range = state.mode === 'program' && state.series > 1 ? instrument.start : span;
  const key = instrument.keys[0];
  const phrase = useMemo(
    () => exercise(state, range, key),
    [state.mode, state.params, state.series, state.round, state.seed, range, key],
  );
  const measures = useMemo(
    () => staffMeasures(notation, phrase, (aspect) => fitMeasure({ width: column, height }, aspect, above + below, PAD)),
    [notation, phrase, column, height, above, below],
  );
  const measure = measures[state.cursor.bar];
  const written = midiNumber(phrase.bars[state.cursor.bar][state.cursor.note].pitch!);
  const fingering = useMemo(() => fingeringSvg(instrument, written, span), [instrument, written, span]);
  const fingeringWidth = column - 2 * PAD;

  // Decode every sample of the instrument's bank now, and again for a new instrument, so its first note sounds without a load.
  useEffect(() => audioApiPort.preload([...Object.values(BANKS[instrument.id]), CLICK_SAMPLE]), [instrument.id]);

  // Start and prime the audio output on opening, so the first tap and the first pass pay no start-up.
  useEffect(() => audioApiPort.prime(), []);

  // A new instrument can mean a new exercise and always a new bank: pause, which ends the pass scheduled with the old one.
  useEffect(() => dispatch({ type: 'pause' }), [instrument.id]);

  // Another screen opened over this one leaves it mounted beneath: pause on leaving, which cancels the pass's sounds.
  useFocusEffect(useCallback(() => () => dispatch({ type: 'pause' }), []));

  // Follow the stored speed and metronome when they change.
  useEffect(() => {
    if (stored.speed !== state.speed) dispatch({ type: 'setSpeed', speed: stored.speed });
    if (stored.metronome !== state.metronome) dispatch({ type: 'setMetronome', metronome: stored.metronome });
    // Only a change of the stored values is followed; the player's own changes are stored first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored.speed, stored.metronome]);

  // Follow the stored mode, à la carte parameters, series and round: each is stored first, then followed here.
  useEffect(() => {
    if (stored.mode !== state.mode) dispatch({ type: 'setMode', mode: stored.mode });
    if (stored.alaCarte !== state.params) dispatch({ type: 'setParams', params: stored.alaCarte });
    if (stored.series !== state.series || stored.round !== state.round) {
      dispatch({ type: 'setRound', series: stored.series, round: stored.round });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored.mode, stored.alaCarte, stored.series, stored.round]);

  /** Starts a pass's sounds on the audio clock, each at its time, shifted by `shift` seconds from the port's start for a pass. */
  const soundPass = (entries: Entry[], shift: number): Cancel[] =>
    entries.flatMap(({ sound, at }) =>
      sound?.kind === 'note'
        ? [playNote(audioApiPort, instrument.id, sound.midi, at + shift)]
        : sound?.kind === 'click'
          ? [playClick(audioApiPort, sound.accent, at + shift)]
          : [],
    );

  // Run the current pass on the audio clock: every sound is started now at its time after the pass's start, and
  // each frame ticks the entries the clock has reached, less the output latency, so a head is lit when it is heard.
  useEffect(() => {
    const entries = timeline(state, range, key);
    // A pass a loop started ahead is taken over when it is this one, and silenced otherwise.
    const early = ahead.current;
    ahead.current = undefined;
    const taken = early?.pass === state.pass && entries.length > 0 ? early : undefined;
    if (early && !taken) early.sounds.forEach((cancel) => cancel());
    if (entries.length === 0) return;
    const now = audioApiPort.now();
    const start = taken?.start ?? now + AUDIO_LEAD;
    const sounds = taken?.sounds ?? soundPass(entries, 0);
    // What the pass's end leads to: a loop's next pass, its sounds started now at this pass's end,
    // a whole pass ahead, so no late frame can delay them.
    const end = entries[entries.length - 1];
    const next = reduce(state, { type: 'tick', entry: end });
    if (next.status === 'playing') {
      const nextStart = start + end.at;
      const nextSounds = soundPass(timeline(next, range, key), nextStart - now - AUDIO_LEAD);
      ahead.current = { pass: next.pass, start: nextStart, sounds: nextSounds };
    }
    let ticked = 0;
    const follow = () => {
      const due = reached(entries, audioApiPort.now() - audioApiPort.latency() - start);
      for (; ticked < due; ticked++) dispatch({ type: 'tick', entry: entries[ticked] });
      if (ticked < entries.length) frame = requestAnimationFrame(follow);
    };
    let frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      sounds.forEach((cancel) => cancel());
      // A pass left before its end silences the pass it started ahead; one that ended hands it on.
      if (ticked < entries.length && ahead.current) {
        ahead.current.sounds.forEach((cancel) => cancel());
        ahead.current = undefined;
      }
    };
    // A pass starts only when `pass` changes; ticks within it must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pass]);

  const running = state.status === 'count-in' || state.status === 'playing';
  const series = curriculum.series.find((s) => s.id === state.series)!;
  const round = series.rounds.find((r) => r.id === state.round)!;
  const next = nextRound(series.id, round.id);
  const alaCarte = state.mode === 'a-la-carte';
  const bar =`Bar ${state.cursor.bar + 1} of ${measures.length}`;
  const replayNote = (cursor: Cursor) => {
    dispatch({ type: 'replayNote', cursor });
    playNote(audioApiPort, instrument.id, soundAt(state, range, cursor, key));
  };
  /** A new seed for New: two seeds can draw the same exercise, so draw again (a bounded few times) until it differs. */
  const newExercise = () => {
    const shown = JSON.stringify(phrase);
    let seed = newSeed();
    for (let i = 0; i < 20 && JSON.stringify(exercise({ ...state, seed }, range, key)) === shown; i++) seed = newSeed();
    dispatch({ type: 'newSeed', seed });
  };
  const nextLoop = LOOPS[(LOOPS.indexOf(state.loop) + 1) % LOOPS.length];
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length];
  const open = (path: '/settings' | '/progress' | '/about') => {
    setMenuOpen(false);
    router.push(path);
  };

  return (
    // With no native header, the screen keeps itself clear of the status bar, a notch and the home indicator.
    // A browser starts audio only from a touch: any touch of the screen starts it.
    <SafeAreaView style={styles.safe} onPointerUp={() => audioApiPort.prime()}>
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
                <ListItem label="Progress" onPress={() => open('/progress')} />
                <ListItem label="About" onPress={() => open('/about')} />
              </View>
            )}

            {!alaCarte ? (
              <View style={styles.banner}>
                <Text style={styles.bannerTitle}>
                  Series {series.id} · {round.name}
                </Text>
                <Text style={styles.bannerWords}>
                  {paramsInWords(round.params)}
                  {round.params.pitchDomain === 'scale' && ` · in ${key} major`}
                </Text>
              </View>
            ) : rowsOpen ? (
              <Rows pack={pack} params={stored.alaCarte} keys={instrument.keys} onFold={() => setRowsOpen(false)} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Exercise: ${pack.manifest.name}, ${paramsInWords(stored.alaCarte)}`}
                accessibilityHint="Opens the exercise's rows"
                accessibilityState={{ expanded: false }}
                onPress={() => setRowsOpen(true)}
                style={styles.banner}>
                <Text style={styles.bannerTitle}>{pack.manifest.name}</Text>
                <Text style={styles.bannerWords}>{paramsInWords(stored.alaCarte)}</Text>
              </Pressable>
            )}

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
              {alaCarte ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="New"
                  accessibilityHint="A new exercise of the same parameters"
                  onPress={newExercise}
                  style={styles.chip}>
                  <Text style={styles.chipText}>New</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next round"
                  onPress={() => {
                    if (!next) return;
                    // The way into series 2 goes through the key card, which moves on when the learner is ready.
                    if (state.series === 1 && next.series === 2) {
                      dispatch({ type: 'pause' });
                      setKeyCard(true);
                    } else void settings.update(next);
                  }}
                  style={styles.chip}>
                  <Text style={styles.chipText}>Next round</Text>
                </Pressable>
              )}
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

          {keyCard && next ? (
            <KeyCard
              notation={notation}
              instrument={instrument}
              tonic={key}
              speed={state.speed}
              width={column - 2 * PAD}
              onStart={() => {
                setKeyCard(false);
                void settings.update(next);
              }}
            />
          ) : (
            <>
            <View style={styles.measure}>
              {/* Only the drawn measure takes the tap, so a tap's x is from the measure's left. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${bar}: tap a note to hear it`}
                onPress={(e) => replayNote(measure.noteAt(e.nativeEvent.locationX))}>
                {/* Through the count-in no head is lit: the first is lit when its note is heard. */}
                <SvgXml
                  testID="measure"
                  xml={measure.svg(state.status === 'count-in' ? null : state.cursor)}
                  width={measure.width}
                  height={measure.height}
                />
              </Pressable>
            </View>

            <View onLayout={(e) => setBelow(e.nativeEvent.layout.height)}>
              <View style={styles.fingering}>
                <SvgXml
                  testID="fingering"
                  accessibilityLabel={
                    instrument.template === 'fretboard'
                      ? `${instrument.name} fretboard: the string and fret to play are marked`
                      : `${instrument.name} keyboard: the key to press is filled and outlined`
                  }
                  xml={fingering}
                  width={fingeringWidth}
                  height={fingeringWidth * aspect(fingering)}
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
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * The à la carte rows (the mockup's frame 2): the notation, the sequence, the
 * rhythm and the note count with the bar it makes. Each change is stored, and
 * the screen follows it.
 */
function Rows({
  pack,
  params,
  keys,
  onFold,
}: {
  pack: Pack;
  params: ExerciseParams;
  /** The instrument's beginner keys, each offering its scale and random notes from it. */
  keys: string[];
  onFold: () => void;
}) {
  const change = (next: Partial<ExerciseParams>) => void settings.update({ alaCarte: { ...params, ...next } });
  const count = params.notesPerMeasure;
  const base = RHYTHMS.find(([r]) => r === params.rhythm)![2];
  const time = barTime(count, base);
  // The bundled packs, and the current one when it was loaded from a URL.
  const choices = BUNDLED_PACKS.some((p) => p.url === pack.url) ? BUNDLED_PACKS : [...BUNDLED_PACKS, pack];
  return (
    <View style={styles.rows}>
      <Row label="Notation">
        {choices.map((p) => (
          <Chip key={p.url} label={p.manifest.name} selected={p.url === pack.url} onPress={() => void packs.choose(p)} />
        ))}
        <Chip label="Load from URL" onPress={() => router.push('/pack')} />
      </Row>
      <Row label="Sequence">
        {SEQUENCES.map(([value, label]) => (
          <Chip
            key={value}
            label={label}
            selected={params.sequenceType === value}
            onPress={() => change({ pitchDomain: 'chromatic', sequenceType: value })}
          />
        ))}
        {keys.flatMap((key) =>
          KEY_SEQUENCES.map(([value, words]) => (
            <Chip
              key={`${key} ${value}`}
              label={`${key} major ${words}`}
              selected={params.sequenceType === value && params.key === key}
              onPress={() => change({ pitchDomain: 'scale', sequenceType: value, key })}
            />
          )),
        )}
      </Row>
      <Row label="Rhythm">
        {RHYTHMS.map(([value, label]) => (
          <Chip key={value} label={label} selected={params.rhythm === value} onPress={() => change({ rhythm: value })} />
        ))}
      </Row>
      <Row label="Note count">
        <Chip label="−" name="Fewer notes" disabled={count <= 1} onPress={() => change({ notesPerMeasure: count - 1 })} />
        <Text style={styles.count} accessibilityLabel={`Note count: ${count}`}>
          {count}
        </Text>
        <Chip label="+" name="More notes" disabled={count >= 8} onPress={() => change({ notesPerMeasure: count + 1 })} />
        <Text style={styles.rowNote}>
          = one {time.beats}/{time.beatUnit} bar
        </Text>
      </Row>
      <Chip label="Done" name="Fold the rows" onPress={onFold} />
    </View>
  );
}

/**
 * The key card, on the way into series 2: the key's scale for the instrument
 * on the staff with its tonic marked by the cursor band, played when the card
 * opens and again on request, and the tonic named.
 */
function KeyCard({
  notation,
  instrument,
  tonic,
  speed,
  width,
  onStart,
}: {
  notation: Notation;
  instrument: Instrument;
  tonic: string;
  speed: Speed;
  /** The card's width; the staff takes it less the card's padding. */
  width: number;
  onStart: () => void;
}) {
  const phrase = useMemo(() => keyScale(tonic, instrument), [tonic, instrument]);
  const inner = width - 2 * CARD_PAD;
  const scale = useMemo(
    () => staffMeasures(notation, phrase, (aspect) => ({ width: inner, height: inner * aspect }))[0],
    [notation, phrase, inner],
  );
  // Counts the times the scale is asked for: once when the card opens, again for each "Hear the scale".
  const [plays, setPlays] = useState(1);
  useEffect(() => {
    const sounds = phraseEvents(phrase, instrument.transposition, BASE_BPM * speed).map((e) =>
      playNote(audioApiPort, instrument.id, e.midi, e.start),
    );
    return () => sounds.forEach((cancel) => cancel());
    // Only a new ask plays the scale again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays]);
  return (
    <View style={[styles.card, { width }]}>
      <Text style={styles.bannerTitle}>{`The key of ${tonic} major`}</Text>
      <Text style={styles.bannerWords}>
        {`Series 2 is in this key. Its scale is these eight notes, from the tonic up to the tonic an octave higher.`}
      </Text>
      <SvgXml testID="key-scale" xml={scale.svg({ bar: 0, note: 0 })} width={scale.width} height={scale.height} />
      <Text style={styles.cardTonic}>{`The tonic of ${tonic} major is ${tonic}`}</Text>
      <View style={styles.rowChoices}>
        <Chip label="Hear the scale" onPress={() => setPlays(plays + 1)} />
        <Chip label="Start series 2" onPress={onStart} />
      </View>
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowChoices}>{children}</View>
    </View>
  );
}

function Chip({
  label,
  name = label,
  selected = false,
  disabled = false,
  onPress,
}: {
  label: string;
  name?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, disabled && styles.disabled]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

type Measure = {
  width: number;
  height: number;
  /** The measure drawn with a band behind the cursor's heads, or with none. */
  svg: (cursor: Cursor | null) => string;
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

/** The line's SVG with an outlined, full-height band behind the cursor's heads, `pad` either side; with no cursor, none. */
function withBand(svg: string, line: PhraseLine, cursor: Cursor | null, pad: number, y: number, h: number) {
  if (!cursor) return svg;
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
  chipSelected: { backgroundColor: '#1e88e5' },
  chipTextSelected: { color: '#ffffff' },
  disabled: { opacity: 0.4 },
  rows: { marginHorizontal: PAD, padding: 12, gap: 10, borderRadius: 8, backgroundColor: '#f2f2f2' },
  card: { alignSelf: 'center', marginTop: 12, padding: CARD_PAD, gap: 10, borderRadius: 8, backgroundColor: '#f2f2f2' },
  cardTonic: { fontSize: 16, fontWeight: '600' },
  row: { gap: 6 },
  rowLabel: { fontSize: 14, fontWeight: '600', color: '#444444' },
  rowChoices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  count: { minWidth: 24, textAlign: 'center', fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rowNote: { fontSize: 15, color: '#444444' },
  bar: { fontSize: 15, fontVariant: ['tabular-nums'] },
  measure: { alignItems: 'center', padding: PAD },
  fingering: { alignItems: 'center', paddingHorizontal: PAD },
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
