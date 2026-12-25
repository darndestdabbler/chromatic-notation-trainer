// The NoteComb's touches, in three modes, the operator's (session 106, parted again in session 127).
//
// Strike (session 105): a touch that lands on a hexagon strikes its pitch at
// once as the Piano plays it, through playNote: the piano's sample alone
// (session 115's tone went in session 118), sounded once and left to ring and
// fade as the sample does. It used to be held through the port and cut dead
// when the touch lifted (Demo 15's "Strike doesn't sound like a piano"); since
// session 126 a lift only ends the hexagon's pressed mark, so the note is the
// Piano's whether the touch is held or released. Any
// number of touches are pressed at once, each bound to the hexagon it landed on; none is
// ignored for the side it is on (no lockout, the operator's choice on Sol's
// and Argon's advice), and there is no octave to set: every hexagon is its
// own pitch. A touch that moves strikes nothing more.
//
// Pluck (session 127): a touch that lands sounds nothing; pulled PULL_POINTS from
// where it landed it sounds its own note alone, once, from the guitar's bank,
// ringing until its sample ends or the next pull sounds. A tap chooses nothing
// and none is drawn chosen, stopped or playing: what Strum does while a passage
// plays, so a student playing single notes is never tripped by a chord.
//
// Strum (Pluck/Strum from session 106 to 126): a touch that lands sounds nothing. Pulled PULL_POINTS from where
// it landed, in any direction, as a finger pulls a string, it sounds once: the
// chosen notes and its own, from the guitar's bank, STRUM_MS apart, ringing
// until their samples end or the next pull sounds. The strum follows the pull
// (session 114): pulled down the screen or sideways it sounds lowest first,
// pulled up highest first. A touch lifted before it has pulled is a tap, which
// chooses its note, up to three, or takes a chosen one out. A set that has
// sounded stays chosen, so a pull on any of its notes strums it again; a tap
// outside it starts a new set, and a pull outside it sounds that note alone as
// a new set. Each touch stays bound to the hexagon it landed on, however far
// it is pulled. While a passage plays (session 114) it only plucks: a tap
// chooses nothing, none is drawn chosen, and a pull sounds its own note alone,
// so a wrong tap cannot spoil the next note. Whether a passage plays is asked as each pull sounds
// and each tap lands (session 118), so a pull begun stopped and finished after
// Play still plucks.
//
// Assistance: Adaptive rhythm (session 92) is told the notes of each strike or
// pull as they sound, a chord as one. No hexagon is silenced (Next note only
// went in session 114).
import { NOTE_COMB_PULL } from '@cnt/core';
import type { AudioPort, Stop } from '@/audio/AudioPort';
import { bankSample, playNote } from '@/audio/soundBank';

/** How far a touch is pulled before its note sounds, in points: the core's 12 (Sol's and Argon's 10 to 14). */
export const PULL_POINTS = NOTE_COMB_PULL;
/** The time between a strum's notes, lowest first, in milliseconds. */
export const STRUM_MS = 30;
/** The most notes a tap chooses. */
export const MOST_CHOSEN = 3;

/** How the NoteComb plays: struck like a piano, plucked like a guitar by pulling a note, or strummed by pulling one of the notes tapped. */
export type NoteCombMode = 'strike' | 'pluck' | 'strum';

/** A point on the screen, in points. */
export interface TouchPoint {
  x: number;
  y: number;
}

/** What the touches tell the screen as they sound. */
export interface NoteCombAssist {
  /** Told the MIDI notes of each strike or pull, as they sound. */
  played?: (midis: number[]) => void;
}

/** The NoteComb's touches, each by its identifier, sounding through the port. */
export interface NoteCombTouches {
  /** A touch lands on a hexagon, by its pitch, as noteCombAt gives it, at a point: Strike sounds its note. */
  down(id: number, pitch: number, point?: TouchPoint): void;
  /** A touch moves to a point: in Pluck and Strum, once PULL_POINTS from where it landed, it pulls. */
  move(id: number, point: TouchPoint): void;
  /** A touch lifts: in Strike its hexagon is no longer pressed, its note ringing on; in Pluck and Strum, if it has not pulled, it is a tap. */
  up(id: number): void;
  /** The pitches touched, as noteCombMarks' pressed option takes them. */
  pressed(): number[];
  /** The chosen pitches, as noteCombMarks' chosen option takes them. */
  chosen(): number[];
  /** The line of a touch not yet pulled, from where it landed to where it is, in points. */
  pull(): { from: TouchPoint; to: TouchPoint } | undefined;
}

/** The touches through the port; in Strum, `playing` says whether a passage plays, when it only plucks, as Pluck always does. */
export function noteCombTouches(
  port: AudioPort,
  assist: NoteCombAssist = {},
  mode: NoteCombMode = 'strike',
  playing: () => boolean = () => false,
): NoteCombTouches {
  if (mode === 'strike') return struck(port, assist);
  return pulled(port, assist, mode === 'pluck' ? () => true : playing);
}

function struck(port: AudioPort, assist: NoteCombAssist): NoteCombTouches {
  /** Each touch's hexagon, by the touch's identifier. */
  const pressed = new Map<number, number>();
  const up = (id: number) => {
    pressed.delete(id);
  };
  return {
    down(id, pitch) {
      // A touch the platform did not lift first is pressed on its new hexagon alone.
      pressed.set(id, pitch);
      playNote(port, 'piano', pitch);
      assist.played?.([pitch]);
    },
    move() {},
    up,
    pressed: () => [...pressed.values()],
    chosen: () => [],
    pull: () => undefined,
  };
}

/** Pluck and Strum: while `playing` says so (always, in Pluck), a pull sounds its own note alone and a tap chooses nothing. */
function pulled(port: AudioPort, assist: NoteCombAssist, playing: () => boolean): NoteCombTouches {
  const touching = new Map<number, { pitch: number; from: TouchPoint; to: TouchPoint; pulled: boolean }>();
  let chosen: number[] = [];
  // Whether the chosen set has sounded: then a note outside it starts a new set.
  let sounded = false;
  // The last pull's notes, ringing, and those still to start.
  let ringing: Stop[] = [];
  let waiting: ReturnType<typeof setTimeout>[] = [];

  /** Sounds the chosen notes with `pitch`, highest first if `upward`, else lowest; while playing, `pitch` alone, choosing nothing. */
  const sound = (pitch: number, upward: boolean) => {
    const plucking = playing();
    if (!plucking) {
      if (sounded && !chosen.includes(pitch)) chosen = [];
      chosen = [...new Set([...chosen, pitch])];
      sounded = true;
    }
    ringing.forEach((stop) => stop());
    waiting.forEach(clearTimeout);
    ringing = [];
    waiting = [];
    const notes = (plucking ? [pitch] : [...chosen]).sort((a, b) => (upward ? b - a : a - b));
    notes.forEach((p, i) => {
      const start = () => {
        const { sample, rate } = bankSample('guitar', p);
        ringing.push(port.hold(sample, rate));
      };
      if (i === 0) start();
      else waiting.push(setTimeout(start, i * STRUM_MS));
    });
    assist.played?.(notes);
  };

  const tap = (pitch: number) => {
    if (playing()) return;
    if (chosen.includes(pitch)) chosen = chosen.filter((p) => p !== pitch);
    else if (sounded) [chosen, sounded] = [[pitch], false];
    else if (chosen.length < MOST_CHOSEN) chosen = [...chosen, pitch];
  };

  return {
    down(id, pitch, point = { x: 0, y: 0 }) {
      touching.set(id, { pitch, from: point, to: point, pulled: false });
    },
    move(id, point) {
      const t = touching.get(id);
      if (!t || t.pulled) return;
      t.to = point;
      const [dx, dy] = [point.x - t.from.x, point.y - t.from.y];
      if (Math.hypot(dx, dy) < PULL_POINTS) return;
      t.pulled = true;
      // Up the screen, more than across: the strum sounds highest first.
      sound(t.pitch, -dy > Math.abs(dx));
    },
    up(id) {
      const t = touching.get(id);
      touching.delete(id);
      if (t && !t.pulled) tap(t.pitch);
    },
    pressed: () => [...touching.values()].map((t) => t.pitch),
    chosen: () => (playing() ? [] : [...chosen]),
    pull() {
      const t = [...touching.values()].find((t) => !t.pulled);
      return t && { from: t.from, to: t.to };
    },
  };
}
