// The PitchOct's touches in its three modes (the operator's choices of 2026-12-08).
//
// Piano (Demo 11): a string's touch sets the octave, which stays set until
// another string is touched, C4-B4 at first; a button's touch strikes its note
// at once, from the piano's bank, in the octave set as it lands, and lifting
// the button ends it. A string touched while a button is held changes no note
// that is sounding (Sol's rule).
//
// Guitar: a held button frets its pitch class and sounds nothing by itself; a
// string's touch plucks the fretted note in that string's octave, from the
// guitar's bank, and the note rings on after the string lifts, until its
// button lifts or its sample ends.
//
// Guitar chords: a button's touch toggles its fret, any number at once, and a
// fret sounds nothing; a string's touch plucks every fretted note in its octave
// together and clears the frets, so each chord is built afresh; the notes ring
// until their samples end or the next pluck. No lockout.
//
// In every mode a string's touch sets the octave, and nothing rests on a string
// being held.
//
// The lockout, in piano and guitar, a rule checked as each touch lands: a
// thumb cannot be making two touches, so a touch on a side where something is
// already held is ignored, lift and all (a held button locks its side's
// strings, the string being the other thumb's); a button on the other side
// ends the held button's note and takes its place, so a run passing from one
// thumb to the other drops no note, and a string on the other side takes over
// from the held string alike. The middle string has no side: it is never
// ignored and locks nothing.
import type { PitchOctSide } from '@cnt/core';
import type { AudioPort, Stop } from '@/audio/AudioPort';
import { bankSample } from '@/audio/soundBank';

/** What a touch of the PitchOct holds, as pitchOctAt gives it: a button's pitch class or a string by its lowest C, with its side. */
export type PitchOctTarget = ({ pitchClass: number } | { string: number }) & { side?: PitchOctSide };

/** The octave set before any string is touched: C4-B4. */
const FIRST_OCTAVE = 60;

/** How the PitchOct plays: struck like a piano, or fretted and plucked like a guitar, one note or a chord at a time. */
export type TouchMode = 'piano' | 'guitar' | 'guitar-chords';

/** The PitchOct's touches, each by its identifier, sounding through the port. */
export interface PitchOctTouches {
  /** A touch lands on a button or a string, as the mode has it; ignored where locked out. */
  down(id: number, target: PitchOctTarget): void;
  /** A touch lifts: in piano and guitar a button's ends its note. */
  up(id: number): void;
  /** The held (in guitar chords, fretted) pitch classes and the held strings, as pitchOctMarks' pressed option takes them, and the octave set. */
  pressed(): { pitchClasses: number[]; strings: number[]; octave: number };
}

export function pitchOctTouches(port: AudioPort, mode: TouchMode = 'piano'): PitchOctTouches {
  const held = new Map<number, PitchOctTarget>();
  /** In piano and guitar, each held button's touch's note. */
  const notes = new Map<number, Stop>();
  /** In guitar chords, the fretted pitch classes, and the last pluck's notes. */
  const frets = new Set<number>();
  let chord: Stop[] = [];
  let octave = FIRST_OCTAVE;
  const sound = (instrument: string, midi: number) => {
    const { sample, rate } = bankSample(instrument, midi);
    return port.hold(sample, rate);
  };
  const release = (id: number) => {
    held.delete(id);
    notes.get(id)?.();
    notes.delete(id);
  };
  return {
    down(id, target) {
      if (mode === 'guitar-chords') {
        if ('pitchClass' in target) {
          if (!frets.delete(target.pitchClass)) frets.add(target.pitchClass);
          return;
        }
        held.set(id, target);
        octave = target.string;
        chord.forEach((stop) => stop());
        chord = [...frets].map((pitchClass) => sound('guitar', octave + pitchClass));
        frets.clear();
        return;
      }
      const button = 'pitchClass' in target;
      if (target.side) {
        const others = [...held];
        if (others.some(([, t]) => t.side === target.side)) return;
        // The other thumb's button (or string) gives way to this one's.
        for (const [other, t] of others) if (t.side && ('pitchClass' in t) === button) release(other);
      }
      held.set(id, target);
      if ('pitchClass' in target) {
        if (mode === 'piano') notes.set(id, sound('piano', octave + target.pitchClass));
      } else {
        octave = target.string;
        // Guitar: the string plucks the fretted note in its octave, a note the button already rang ending.
        if (mode === 'guitar') {
          for (const [fret, t] of held) {
            if (!('pitchClass' in t)) continue;
            notes.get(fret)?.();
            notes.set(fret, sound('guitar', octave + t.pitchClass));
          }
        }
      }
    },
    up: release,
    pressed() {
      const targets = [...held.values()];
      return {
        pitchClasses:
          mode === 'guitar-chords' ? [...frets] : targets.flatMap((t) => ('pitchClass' in t ? [t.pitchClass] : [])),
        strings: targets.flatMap((t) => ('string' in t ? [t.string] : [])),
        octave,
      };
    },
  };
}
