import { tape as tapeOf, type Notation, type Phrase, type PhraseLine, type StemPlace } from '@cnt/core';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

/** The playhead's place across the tape's window, from its left, where the line's start is no wider (playheadX). */
export const PLAYHEAD_SHARE = 0.22;

/**
 * The playhead's x in a tape's window `width` pixels wide, the line drawn at `scale`: the beat sounding stands under it.
 * It is PLAYHEAD_SHARE of the window, or further right where the line's start (the staff space the drawing leaves before
 * it, its clef and its key signature, up to its first note) is wider than that, so at rest the clef is whole.
 */
export function playheadX(notation: Notation, line: PhraseLine, scale: number, width: number): number {
  return Math.max(PLAYHEAD_SHARE * width, (notation.staff.semitonesPerStaffSpace + line.onsets[0].x) * scale);
}

export interface TapeProps {
  notation: Notation;
  phrase: Phrase;
  /** phraseScene's spacing. */
  spacing?: number;
  /** Where the stems stand; the pack's own place unless given. */
  stemPlace?: StemPlace;
  /** The colour of what the tape is drawn on, which fills a hollow head; white unless given. */
  surface?: string;
  /** Pixels per semitone. */
  scale: number;
  /** The tape's window, in pixels: the playhead stands at playheadX in it. */
  width: number;
  /** The beats of the pass heard so far; none outside a pass. */
  playhead: number | null;
  /** The note sounding, lit by the band at the playhead; none while none is. */
  cursor: { bar: number; note: number } | null;
}

/**
 * The phrase on one line, drawn once and moved by a native-driven transform so
 * the beat sounding stands under a playhead fixed at playheadX. The lit band is
 * drawn over the tape at the playhead, not into it. The rhythm graph once drawn
 * under it went in session 115.
 */
export function Tape({ notation, phrase, spacing = 1, stemPlace, surface, scale, width, playhead, cursor }: TapeProps) {
  const drawn = useMemo(() => {
    const tape = tapeOf(notation, phrase, spacing, { stemPlace, surface });
    const [left, , w, h] = tape.svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    const fixedX = playheadX(notation, tape.line, scale, width);
    const beats = [...tape.line.onsets.map((o) => o.beat), tape.beats];
    return {
      tape,
      fixedX,
      height: h * scale,
      // Each beat's offset: the playhead's x less the line's x for it, in pixels.
      inputRange: beats,
      outputRange: beats.map((beat) => fixedX - (tape.x(beat) - left) * scale),
      line: <SvgXml testID="tape-line" xml={tape.svg} width={w * scale} height={h * scale} />,
    };
  }, [notation, phrase, spacing, stemPlace, surface, scale, width]);

  const beat = useRef(new Animated.Value(0)).current;
  const translateX = useMemo(
    () => beat.interpolate({ inputRange: drawn.inputRange, outputRange: drawn.outputRange, extrapolate: 'clamp' }),
    [beat, drawn],
  );
  // Handed to the native driver once, so each beat set after is sent to the native transform; the drawn SVG is
  // memoised and never drawn again.
  useEffect(() => {
    Animated.timing(beat, { toValue: playhead ?? 0, duration: 0, useNativeDriver: true }).start();
    // Once a value: each later beat is set below.
  }, [beat]);
  // Each beat is set once the tape has rendered, before the frame is drawn, so the strip moves with the band. Set
  // while the tape rendered, it updated the strip's Animated.View during that render wherever the beat is driven
  // from JS, as on the web, which has no native driver: React's "Cannot update a component (`ForwardRef`) while
  // rendering a different component (`Tape`)" (Demo 15's test 9, session 126).
  useLayoutEffect(() => {
    beat.setValue(playhead ?? 0);
  }, [beat, playhead]);

  const pad = notation.staff.semitonesPerStaffSpace;
  const heads = cursor ? drawn.tape.line.heads.filter((h) => h.bar === cursor.bar && h.note === cursor.note) : [];
  // The band a head wide plus pads, its first head at the playhead, as the staff drew it behind the lit heads.
  const band =
    playhead !== null && heads.length > 0
      ? { left: drawn.fixedX - pad * scale, width: (Math.max(...heads.map((h) => h.x)) - heads[0].x + 2 * pad) * scale }
      : null;

  return (
    <View testID="tape" style={[styles.window, { width, height: drawn.height }]}>
      <Animated.View testID="tape-strip" style={{ transform: [{ translateX }] }}>
        {drawn.line}
      </Animated.View>
      {band && (
        <View
          testID="tape-band"
          pointerEvents="none"
          style={[styles.band, { left: band.left, width: band.width, height: drawn.height, borderWidth: (pad / 6) * scale }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  band: { position: 'absolute', top: 0, backgroundColor: 'rgba(255, 213, 79, 0.45)', borderColor: '#8a6d00' },
});
