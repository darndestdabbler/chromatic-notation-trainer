// A phrase as timed sounding events, and the metronome's clicks. The beat is
// the time signature's beat unit; changing the bpm changes only the timing,
// never a pitch.
import { add, duration, type Duration } from "../music/duration";
import { midiNumber, noteDuration, type Phrase, type TimeSignature } from "../music/phrase";
import { frequency, soundingPitch, type NoteEvent } from "./note";
import type { Phase } from "../curriculum/practice";

/** A note event with the bar and the note within the bar it was written at. */
export type PhraseEvent = NoteEvent & { bar: number; note: number };

/** A metronome click, timed in seconds from the start; `accent` on each downbeat. */
export type ClickEvent = { start: number; accent: boolean };

/** Seconds a duration (in whole notes) lasts at `bpm` beats of `beatUnit` a minute. */
function seconds(d: Duration, beatUnit: number, bpm: number): number {
  return (d.num * beatUnit * 60) / (d.den * bpm);
}

/**
 * Each sounding note of a phrase at sounding pitch, timed from 0. A rest
 * sounds nothing and takes its time; a tie lengthens the note before it.
 */
export function phraseEvents(phrase: Phrase, transposition: number, bpm: number): PhraseEvent[] {
  const events: PhraseEvent[] = [];
  let elapsed = duration(0, 1);
  let tied = false;
  phrase.bars.forEach((bar, b) => {
    bar.forEach((n, i) => {
      const length = noteDuration(n);
      if (n.pitch) {
        if (tied && events.length > 0) {
          events[events.length - 1].duration += seconds(length, phrase.time.beatUnit, bpm);
        } else {
          const midi = soundingPitch(midiNumber(n.pitch), transposition);
          events.push({
            start: seconds(elapsed, phrase.time.beatUnit, bpm),
            duration: seconds(length, phrase.time.beatUnit, bpm),
            midi,
            frequency: frequency(midi),
            bar: b,
            note: i,
          });
        }
      }
      tied = n.pitch !== null && n.tie;
      elapsed = add(elapsed, length);
    });
  });
  return events;
}

/** What a practice pass sounds and lights, timed in seconds from its start. */
export interface PassEvents {
  /** A click on every beat, in both phases, only with the click on. */
  clicks: ClickEvent[];
  /** The notes, sounding only while the learner listens. */
  notes: PhraseEvent[];
  /** When each beat's marker is lit, numbered from 0 across the bars, in both phases. */
  markers: { beat: number; start: number }[];
  /** When each note's head is lit, in both phases. */
  heads: { bar: number; note: number; start: number }[];
  /** The pass's length. */
  end: number;
}

/**
 * One practice pass of a phrase (a group's bars) in a phase, clicking each
 * beat when `click` is on, at `bpm` beats of the time signature's beat unit,
 * at sounding pitch.
 */
export function passEvents(phrase: Phrase, phase: Phase, click: boolean, transposition: number, bpm: number): PassEvents {
  const beats = clickEvents(phrase.time, phrase.bars.length, bpm);
  const events = phraseEvents(phrase, transposition, bpm);
  return {
    clicks: click ? beats : [],
    notes: phase === "listen" ? events : [],
    markers: beats.map((c, beat) => ({ beat, start: c.start })),
    heads: events.map(({ bar, note, start }) => ({ bar, note, start })),
    end: (phrase.bars.length * phrase.time.beats * 60) / bpm,
  };
}

/** One click a beat for `bars` bars at `bpm`, the first beat of each bar accented. */
export function clickEvents(time: TimeSignature, bars: number, bpm: number): ClickEvent[] {
  return Array.from({ length: bars * time.beats }, (_, i) => ({
    start: (i * 60) / bpm,
    accent: i % time.beats === 0,
  }));
}
