// The NoteComb's touches, struck (session 105): a touch that lands on a hexagon
// strikes its pitch at once from the piano's bank, and lifting it ends the
// note. Any number of touches are held at once, each bound to the hexagon it
// landed on; none is ignored for the side it is on (no lockout, the operator's
// choice on Sol's and Argon's advice), and there is no octave to set: every
// hexagon is its own pitch.
//
// Assistance: a hexagon may be silenced, with the buttons' setting Next note
// only every hexagon but the next note's own, and a touch on it is then
// ignored. Adaptive rhythm (session 92) is told each note as it sounds.
import type { AudioPort, Stop } from '@/audio/AudioPort';
import { bankSample } from '@/audio/soundBank';

/** What the settings' aids tell the touches, asked as each touch lands. */
export interface NoteCombAssist {
  /** Whether a hexagon, by its pitch, sounds nothing: a touch on it is ignored. */
  silent?: (pitch: number) => boolean;
  /** Told the MIDI note of each strike, as it sounds. */
  played?: (midis: number[]) => void;
}

/** The NoteComb's touches, each by its identifier, sounding through the port. */
export interface NoteCombTouches {
  /** A touch lands on a hexagon, by its pitch, as noteCombAt gives it: its note sounds, unless silenced. */
  down(id: number, pitch: number): void;
  /** A touch lifts: its note ends. */
  up(id: number): void;
  /** The pitches held, as noteCombMarks' pressed option takes them. */
  pressed(): number[];
}

export function noteCombTouches(port: AudioPort, assist: NoteCombAssist = {}): NoteCombTouches {
  const held = new Map<number, { pitch: number; stop: Stop }>();
  const up = (id: number) => {
    held.get(id)?.stop();
    held.delete(id);
  };
  return {
    down(id, pitch) {
      if (assist.silent?.(pitch)) return;
      // A touch the platform did not lift first ends its note before its new one.
      up(id);
      const { sample, rate } = bankSample('piano', pitch);
      held.set(id, { pitch, stop: port.hold(sample, rate) });
      assist.played?.([pitch]);
    },
    up,
    pressed: () => [...held.values()].map((h) => h.pitch),
  };
}
