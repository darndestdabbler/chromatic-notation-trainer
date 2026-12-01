// A phrase as timed sounding events, and the metronome's clicks. The beat is
// the time signature's beat unit; changing the bpm changes only the timing,
// never a pitch.
import { add, duration, type Duration } from "../music/duration";
import { midiNumber, noteDuration, type Phrase, type TimeSignature } from "../music/phrase";
import { frequency, soundingPitch, type NoteEvent } from "./note";
import type { Phase } from "../curriculum/practice";

/** A note event with the bar and the note within the bar it was written at. */
export type PhraseEvent = NoteEvent & { bar: number; note: number };

/** A metronome click, timed in seconds from the start: its beat in the bar, from 1, and `accent` on each downbeat. */
export type ClickEvent = { start: number; accent: boolean; count: number };

/** How long the count-in before a pass is: a full bar, or the bar's last two beats. */
export type LeadIn = "full" | "two";

/** The beats of a count-in of `length` in the time signature: its beats for a full bar, else two (no more than a bar). */
export function leadInBeats(time: TimeSignature, length: LeadIn): number {
  return length === "full" ? time.beats : Math.min(2, time.beats);
}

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
  /** Only with the click on, in both phases: the count-in's clicks, then a click on every beat of the bars. */
  clicks: ClickEvent[];
  /** The notes, sounding only while the learner listens. */
  notes: PhraseEvent[];
  /** When each note's head is lit, in both phases. */
  heads: { bar: number; note: number; start: number }[];
  /** The pass's length, its count-in included. */
  end: number;
}

/**
 * One practice pass of a phrase (a group's bars) in a phase, at `bpm` beats
 * of the time signature's beat unit, at sounding pitch. It opens with a
 * count-in of `leadIn` beats, counted as the bar's last beats (in 4/4,
 * 1 2 3 4 or 3 4), then the bars. With `click` on, every beat clicks, the
 * count-in's and the bars'; with it off nothing clicks, and the count-in's
 * beats still come before the bars. The beats are shown by the rhythm graph
 * (notation/rhythmGraph.ts), which replaces the beat markers.
 */
export function passEvents(
  phrase: Phrase,
  phase: Phase,
  click: boolean,
  transposition: number,
  bpm: number,
  leadIn: number,
): PassEvents {
  const { beats } = phrase.time;
  const offset = (leadIn * 60) / bpm;
  const countIn = Array.from({ length: leadIn }, (_, i) => {
    const count = beats - leadIn + 1 + i;
    return { start: (i * 60) / bpm, accent: count === 1, count };
  });
  const bars = clickEvents(phrase.time, phrase.bars.length, bpm).map((c) => ({ ...c, start: offset + c.start }));
  const events = phraseEvents(phrase, transposition, bpm).map((e) => ({ ...e, start: offset + e.start }));
  return {
    clicks: click ? [...countIn, ...bars] : [],
    notes: phase === "listen" ? events : [],
    heads: events.map(({ bar, note, start }) => ({ bar, note, start })),
    end: offset + (phrase.bars.length * beats * 60) / bpm,
  };
}

/** One click a beat for `bars` bars at `bpm`, counted in each bar, the first beat of each bar accented. */
export function clickEvents(time: TimeSignature, bars: number, bpm: number): ClickEvent[] {
  return Array.from({ length: bars * time.beats }, (_, i) => ({
    start: (i * 60) / bpm,
    accent: i % time.beats === 0,
    count: (i % time.beats) + 1,
  }));
}
