// The guiano played: the operator's rules (2026-12-06). A button names the
// note's pitch class and a string its octave, and the touch that completes a
// pair, in either order, sounds the note at once: struck, from the piano's
// bank, if that touch is a button; plucked, from the guitar's, if it is a
// string. Lifting the button ends the note; lifting the string does not, so a
// plucked note rings on, as a plucked string does, until its button lifts or
// its sample ends. Every held button sounds with every held string.
import type { AudioPort, Stop } from '@/audio/AudioPort';
import { bankSample } from '@/audio/soundBank';

/** What a touch of the guiano holds: a button's pitch class or a string by its lowest C, as guianoAt gives them. */
export type GuianoTarget = { pitchClass: number } | { string: number };

/** The guiano's touches, each by its identifier, sounding through the port. */
export interface GuianoTouches {
  /** A touch lands on a button or a string: it sounds with each held string or button. */
  down(id: number, target: GuianoTarget): void;
  /** A touch lifts: a button's stops the notes it sounds in; a string's stops none. */
  up(id: number): void;
  /** The held pitch classes and strings, as guianoSvg's pressed option takes them. */
  pressed(): { pitchClasses: number[]; strings: number[] };
}

export function guianoTouches(port: AudioPort): GuianoTouches {
  const held = new Map<number, GuianoTarget>();
  /** Each held button's touch's sounding notes. */
  const notes = new Map<number, Stop[]>();
  const sound = (button: number, pitchClass: number, string: number, instrument: 'piano' | 'guitar') => {
    const { sample, rate } = bankSample(instrument, string + pitchClass);
    notes.get(button)!.push(port.hold(sample, rate));
  };
  return {
    down(id, target) {
      held.set(id, target);
      if ('pitchClass' in target) {
        notes.set(id, []);
        for (const t of held.values()) if ('string' in t) sound(id, target.pitchClass, t.string, 'piano');
      } else {
        for (const [button, t] of held) if ('pitchClass' in t) sound(button, t.pitchClass, target.string, 'guitar');
      }
    },
    up(id) {
      held.delete(id);
      notes.get(id)?.forEach((stop) => stop());
      notes.delete(id);
    },
    pressed() {
      const targets = [...held.values()];
      return {
        pitchClasses: targets.flatMap((t) => ('pitchClass' in t ? [t.pitchClass] : [])),
        strings: targets.flatMap((t) => ('string' in t ? [t.string] : [])),
      };
    },
  };
}
