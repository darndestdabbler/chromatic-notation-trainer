// The guiano played in piano mode (the operator's consultation of 2026-12-08,
// Demo 11): a string's touch sets the octave, which stays set until another
// string is touched, C4-B4 at first; a button's touch strikes its note at
// once, from the piano's bank, in the octave set as it lands, and lifting the
// button ends it. A string touched while a button is held changes no note
// that is sounding (Sol's rule).
//
// The lockout, a rule checked as each touch lands: a thumb cannot be making
// two touches, so a touch on a side where something is already held is
// ignored, lift and all; a button on the other side ends the held button's
// note and sounds its own, so a run passing from one thumb to the other drops
// no note, and a string on the other side takes over from the held string
// alike. The middle string has no side: it is never ignored and locks nothing.
import type { GuianoSide } from '@cnt/core';
import type { AudioPort, Stop } from '@/audio/AudioPort';
import { bankSample } from '@/audio/soundBank';

/** What a touch of the guiano holds, as guianoAt gives it: a button's pitch class or a string by its lowest C, with its side. */
export type GuianoTarget = ({ pitchClass: number } | { string: number }) & { side?: GuianoSide };

/** The octave set before any string is touched: C4-B4. */
const FIRST_OCTAVE = 60;

/** The guiano's touches, each by its identifier, sounding through the port. */
export interface GuianoTouches {
  /** A touch lands on a button or a string: a button sounds in the octave set, a string sets it; ignored where locked out. */
  down(id: number, target: GuianoTarget): void;
  /** A touch lifts: a button's ends its note. */
  up(id: number): void;
  /** The held pitch classes and strings, as guianoSvg's pressed option takes them, and the octave set. */
  pressed(): { pitchClasses: number[]; strings: number[]; octave: number };
}

export function guianoTouches(port: AudioPort): GuianoTouches {
  const held = new Map<number, GuianoTarget>();
  /** Each held button's touch's note. */
  const notes = new Map<number, Stop>();
  let octave = FIRST_OCTAVE;
  const release = (id: number) => {
    held.delete(id);
    notes.get(id)?.();
    notes.delete(id);
  };
  return {
    down(id, target) {
      const button = 'pitchClass' in target;
      if (target.side) {
        const others = [...held];
        if (others.some(([, t]) => t.side === target.side)) return;
        // The other thumb's button (or string) gives way to this one's.
        for (const [other, t] of others) if (t.side && ('pitchClass' in t) === button) release(other);
      }
      held.set(id, target);
      if ('pitchClass' in target) {
        const { sample, rate } = bankSample('piano', octave + target.pitchClass);
        notes.set(id, port.hold(sample, rate));
      } else octave = target.string;
    },
    up: release,
    pressed() {
      const targets = [...held.values()];
      return {
        pitchClasses: targets.flatMap((t) => ('pitchClass' in t ? [t.pitchClass] : [])),
        strings: targets.flatMap((t) => ('string' in t ? [t.string] : [])),
        octave,
      };
    },
  };
}
