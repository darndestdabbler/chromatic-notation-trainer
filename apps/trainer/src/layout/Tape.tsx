import {
  GRAPH_LIT,
  NUMBER_ROW,
  phraseScene,
  rhythmGraph,
  rhythmGraphSvg,
  tape as tapeOf,
  type Notation,
  type Phrase,
} from '@cnt/core';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

/** The playhead's place across the tape's window, from its left: the beat sounding stands under it. */
export const PLAYHEAD_SHARE = 0.22;

/** The ball's radius and stroke as fractions of the graph's half-height, as rhythmGraphSvg draws it. */
const BALL_RADIUS = 0.3;
const BALL_STROKE = 0.1;

export interface TapeProps {
  notation: Notation;
  phrase: Phrase;
  /** phraseScene's spacing. */
  spacing?: number;
  /** Pixels per semitone. */
  scale: number;
  /** The tape's window, in pixels: the playhead stands PLAYHEAD_SHARE of it from its left. */
  width: number;
  /**
   * The rhythm graph's height under the line, its beat numbers' row included, and the numbers' size, in pixels. 0 draws
   * no graph, nor its ticks nor its ball (Touch in portrait, session 95).
   */
  graphHeight: number;
  numberSize: number;
  /** The beats of the pass heard so far; none outside a pass. */
  playhead: number | null;
  /** The note sounding, lit by the band at the playhead; none while none is. */
  cursor: { bar: number; note: number } | null;
  /** A song's app part's onsets in beats, ticked on the graph; none for a phrase alone. */
  cues?: number[];
}

/**
 * The phrase on one line and its rhythm graph under it, drawn once and moved
 * by a native-driven transform so the beat sounding stands under a playhead
 * fixed PLAYHEAD_SHARE of the width from the left. The lit band and the
 * graph's ball are drawn over the tape at the playhead, not into it. Given
 * `cues`, the graph ticks each of the app's onsets.
 */
export function Tape({ notation, phrase, spacing = 1, scale, width, graphHeight, numberSize, playhead, cursor, cues }: TapeProps) {
  const drawn = useMemo(() => {
    const tape = tapeOf(notation, phrase, spacing);
    const [left, , w, h] = tape.svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    // Where the first bar starts, after the clef and key signature: how much wider the line is than without them.
    const lastBar = tape.line.barLines.at(-1)!;
    const lead = lastBar - phraseScene(notation, phrase, Infinity, spacing).lines[0].width;
    const graph = rhythmGraph(phrase);
    const places = tape.line.onsets.map((o) => ({ beat: o.beat, x: (o.x - lead) * scale }));
    const graphWidth = (lastBar - lead) * scale;
    const beats = [...tape.line.onsets.map((o) => o.beat), tape.beats];
    return {
      tape,
      left,
      graph,
      height: h * scale,
      // Each beat's offset: the playhead's x less the line's x for it, in pixels.
      inputRange: beats,
      outputRange: beats.map((beat) => PLAYHEAD_SHARE * width - (tape.x(beat) - left) * scale),
      line: <SvgXml testID="tape-line" xml={tape.svg} width={w * scale} height={h * scale} />,
      graphSvg: graphHeight > 0 && (
        <SvgXml
          testID="tape-graph"
          xml={rhythmGraphSvg(graph, graphWidth, graphHeight, numberSize, null, places, cues)}
          width={graphWidth}
          height={graphHeight}
          style={{ marginLeft: (lead - left) * scale }}
        />
      ),
    };
  }, [notation, phrase, spacing, scale, width, graphHeight, numberSize, cues]);

  const beat = useRef(new Animated.Value(0)).current;
  const translateX = useMemo(
    () => beat.interpolate({ inputRange: drawn.inputRange, outputRange: drawn.outputRange, extrapolate: 'clamp' }),
    [beat, drawn],
  );
  // Handed to the native driver once, so each beat set after is sent to the native transform; the drawn SVGs are
  // memoised and never drawn again. The beat is set as the playhead renders, so the strip's own view has it too.
  useEffect(() => {
    Animated.timing(beat, { toValue: playhead ?? 0, duration: 0, useNativeDriver: true }).start();
    // Once a value: each later beat is set below.
  }, [beat]);
  beat.setValue(playhead ?? 0);

  const playheadX = PLAYHEAD_SHARE * width;
  const pad = notation.staff.semitonesPerStaffSpace;
  const heads = cursor ? drawn.tape.line.heads.filter((h) => h.bar === cursor.bar && h.note === cursor.note) : [];
  // The band a head wide plus pads, its first head at the playhead, as the staff drew it behind the lit heads.
  const band =
    playhead !== null && heads.length > 0
      ? { left: playheadX - pad * scale, width: (Math.max(...heads.map((h) => h.x)) - heads[0].x + 2 * pad) * scale }
      : null;
  const sounding = playhead !== null && drawn.graph.notes.some((n) => playhead >= n.start && playhead < n.end);
  const half = (graphHeight - NUMBER_ROW * numberSize) / 2;
  const radius = BALL_RADIUS * half;

  return (
    <View testID="tape" style={[styles.window, { width, height: drawn.height + graphHeight }]}>
      <Animated.View testID="tape-strip" style={{ transform: [{ translateX }] }}>
        {drawn.line}
        {drawn.graphSvg}
      </Animated.View>
      {band && (
        <View
          testID="tape-band"
          pointerEvents="none"
          style={[styles.band, { left: band.left, width: band.width, height: drawn.height, borderWidth: (pad / 6) * scale }]}
        />
      )}
      {graphHeight > 0 && playhead !== null && !sounding && playhead < drawn.tape.beats && (
        <View
          testID="tape-ball"
          pointerEvents="none"
          style={[
            styles.ball,
            {
              left: playheadX - radius,
              top: drawn.height + half - radius,
              width: 2 * radius,
              height: 2 * radius,
              borderRadius: radius,
              borderWidth: BALL_STROKE * half,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  band: { position: 'absolute', top: 0, backgroundColor: 'rgba(255, 213, 79, 0.45)', borderColor: '#8a6d00' },
  ball: { position: 'absolute', backgroundColor: '#ffffff', borderColor: GRAPH_LIT },
});
