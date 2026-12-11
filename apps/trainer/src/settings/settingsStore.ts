import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  curriculum,
  generateExercise,
  mandolin,
  NOTE_COMB_LOWEST,
  piano,
  programPlaces,
  seriesGroups,
  songParts,
  songs,
  type ExerciseParams,
  type Instrument,
  type LeadIn,
  type Part,
  type PitchRange,
  type Place,
  type TouchFace,
} from '@cnt/core';
import { useSyncExternalStore } from 'react';

import { RANGE, songKeys, SPEEDS, type Rhythm, type Speed } from '@/player/exercisePlayer';
import type { TouchMode } from '@/player/touches';

/** The instruments with their own banks. */
export const INSTRUMENTS: readonly Instrument[] = [piano, mandolin];

/** The touch instrument's choice: an instrument played on the screen. */
export const TOUCH = 'touch';

/** The instrument list's choices: each instrument, then Touch. */
export const CHOICES: readonly { id: string; name: string }[] = [
  ...INSTRUMENTS.map(({ id, name }) => ({ id, name })),
  { id: TOUCH, name: 'Touch' },
];

/** The instrument a choice plays: the one with that id, else the piano, whose bank and keys Touch takes. */
export const playedInstrument = (id: string): Instrument => INSTRUMENTS.find((i) => i.id === id) ?? piano;

/** Touch's range, the NoteComb's five rows: F#3 to B5, thirty notes. */
export const TOUCH_RANGE: PitchRange = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };

/** The range a choice's student plays in, apart from its instrument's own: Touch's for Touch, else none. */
export const playedRange = (id: string): PitchRange | undefined => (id === TOUCH ? TOUCH_RANGE : undefined);

const TOUCH_FACES: readonly TouchFace[] = ['staff', 'letters', 'heads'];

/**
 * How the PitchOct plays, each named by what the thumbs do and listed in the instrument list with what it is like (the
 * operator's choice of 2026-12-08); each keeps its stored id, so a mode already kept reads back the same.
 */
export const TOUCH_MODES: readonly { id: TouchMode; name: string; like: string }[] = [
  { id: 'piano', name: 'Strike', like: 'like a piano, one note at a time' },
  { id: 'guitar', name: 'Pluck', like: 'like a unitar: fret a note, pluck a string' },
  { id: 'guitar-chords', name: 'Strum', like: 'like a guitar: fret a chord, strum it' },
];

/**
 * What the PitchOct's buttons give in Your turn (session 91): every button, as before; the key's scale, the others
 * dimmed and still sounding; the next note's button ringed; or the next note's button alone, every other dimmed and
 * silent, for rhythm practice. No touch is ever moved to another button.
 */
export type TouchButtons = 'all' | 'key' | 'marked' | 'only';
export const TOUCH_BUTTONS: readonly { id: TouchButtons; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'key', name: 'In the key' },
  { id: 'marked', name: 'Next note marked' },
  { id: 'only', name: 'Next note only (rhythm practice)' },
];

/**
 * How the PitchOct's octave is set (session 91), in the order a learner moves through them: from the next note, as
 * LilyPond's relative pitches read an octave from context, the strings off (in Pluck and Strum one strum line); by
 * hand with the next note's string ringed when its octave is not the one set, the default; or by hand alone.
 */
export type TouchOctave = 'automatic' | 'hinted' | 'manual';
export const TOUCH_OCTAVES: readonly { id: TouchOctave; name: string }[] = [
  { id: 'automatic', name: 'Automatic' },
  { id: 'hinted', name: 'Hinted' },
  { id: 'manual', name: 'By hand' },
];

/**
 * How Your turn keeps time on the PitchOct (session 92): on the clock, as before; or adaptive, waiting on each note
 * until it is played. Nothing is scored.
 */
export const TOUCH_RHYTHMS: readonly { id: Rhythm; name: string }[] = [
  { id: 'fixed', name: 'Fixed rhythm' },
  { id: 'adaptive', name: 'Adaptive rhythm' },
];

/** Follow the training program's series, or set the exercise's parameters directly. */
export type Mode = 'program' | 'a-la-carte';
const MODES: readonly Mode[] = ['program', 'a-la-carte'];
const LEAD_INS: readonly LeadIn[] = ['full', 'two'];
const PARTS: readonly Part[] = ['root', 'root-and-fifth', 'roots', 'melody'];

/** A place's name in the dropdown and the map: "Series 12 · Two halves, two pitches", or a song's "Song · Frère Jacques". */
export const placeLabel = (place: Place) =>
  place.song ? `Song · ${place.name}` : `Series ${place.series} · ${place.name}`;

/** A place the learner has marked "got it": a series, or a song after it. */
export interface Mark {
  series: number;
  song: string | null;
}

/** Whether `place` is among the marks. */
export const isGotIt = (marks: readonly Mark[], place: { series: number; song?: string | null }) =>
  marks.some((m) => m.series === place.series && m.song === (place.song ?? null));

/** The kept marks: each of a place the program has, once, in the program's order; anything else is dropped. */
function readMarks(value: unknown): Mark[] {
  const kept = Array.isArray(value) ? value : [];
  return programPlaces()
    .map((p) => ({ series: p.series, song: p.song ?? null }))
    .filter((place) => kept.some((m) => typeof m === 'object' && m !== null && isGotIt([m as Mark], place)));
}

/** Whether the curriculum has this series. */
const hasSeries = (series: unknown) => curriculum.series.some((s) => s.id === series);

/**
 * The kept group of a series, or of its song: a group of its run as kept, else its first; a song, played whole,
 * is one group. The groups' places do not depend on the seed or the range.
 */
function keptGroup(series: number, song: string | null, group: unknown): number {
  const count = song ? 1 : seriesGroups(series, 0, RANGE).length;
  return Number.isInteger(group) && (group as number) >= 0 && (group as number) < count ? (group as number) : 0;
}

export interface Settings {
  /** Whether the practice screen follows the training program or the learner's own parameters. */
  mode: Mode;
  /** The parameters the exercise is generated from in à la carte. */
  alaCarte: ExerciseParams;
  /** The series the learner is on in the training program. */
  series: number;
  /** The song after that series the learner is on, or none. */
  song: string | null;
  /** The group of that series' (or song's) bars the learner is on, from 0. */
  group: number;
  /** The song's key, by tonic: one of the instrument's beginner keys. */
  songKey: string;
  /** The student's part of the song. */
  songPart: Part;
  /** The exercise player's speed. */
  speed: Speed;
  /** Whether noteheads are drawn in the colourblind-safe palette rather than the pack's own colours. */
  colourblindSafe: boolean;
  /** Whether the metronome clicks each beat as the bars are played; off unless the learner turns it on. */
  click: boolean;
  /** The count-in before every pass: a full bar, unless the learner chooses the bar's last two beats. */
  leadIn: LeadIn;
  /** The chosen instrument's id, or TOUCH. */
  instrument: string;
  /** The touch instrument's face: heads on a staff, letters or large heads. */
  touchFace: TouchFace;
  /** How the PitchOct plays: Strike, one note at a time; Pluck, a note fretted and plucked; or Strum, a chord fretted and strummed. */
  touchMode: TouchMode;
  /** What the PitchOct's buttons give in Your turn: all of them, unless the learner chooses an aid. */
  touchButtons: TouchButtons;
  /** How the PitchOct's octave is set: Hinted unless the learner chooses otherwise. */
  touchOctave: TouchOctave;
  /** How Your turn keeps time on the PitchOct: fixed unless the learner chooses adaptive. */
  touchRhythm: Rhythm;
  /** The places the learner has marked "got it", in the program's order. */
  gotIt: Mark[];
}

/**
 * A new learner's settings: the training program from its first bar, à la
 * carte ready with the chromatic sequence in four beamed eighths, the click
 * off and a full bar's count-in; a song in the piano's first key, on its root.
 */
export const DEFAULT_SETTINGS: Settings = {
  mode: 'program',
  alaCarte: { notesPerMeasure: 4, rhythm: 'eighth', pitchDomain: 'chromatic', sequenceType: 'chromatic', rhythmType: 'uniform' },
  series: curriculum.series[0].id,
  song: null,
  group: 0,
  songKey: piano.keys[0],
  songPart: 'root',
  speed: 1,
  colourblindSafe: false,
  click: false,
  leadIn: 'full',
  instrument: piano.id,
  touchFace: 'staff',
  touchMode: 'piano',
  touchButtons: 'all',
  touchOctave: 'hinted',
  touchRhythm: 'fixed',
  gotIt: [],
};

/** The part of AsyncStorage the stores use, so a test can hand them a fake. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const KEY = 'settings';

/** Settings from their stored JSON: each value that is missing, unreadable or out of range is the default; a value no longer kept, such as half speed first, is ignored. */
export function readSettings(text: string | null): Settings {
  let stored: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(text ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) stored = parsed;
  } catch {}
  const {
    mode,
    alaCarte,
    series,
    song,
    group,
    songKey,
    songPart,
    speed,
    colourblindSafe,
    click,
    leadIn,
    instrument,
    touchFace,
    touchMode,
    touchButtons,
    touchOctave,
    touchRhythm,
    gotIt,
  } = stored;
  // A series the curriculum does not have is the first; a song is kept only after its own series.
  const kept = hasSeries(series) ? (series as number) : DEFAULT_SETTINGS.series;
  const keptSong = songs.find((s) => s.id === song && s.after === kept)?.id ?? null;
  const chosen = CHOICES.find((c) => c.id === instrument)?.id ?? piano.id;
  // A part the kept song does not offer is its root; with no song, any part is kept for the next.
  const keptPart = (keptSong ? songParts(keptSong) : PARTS).includes(songPart as Part)
    ? (songPart as Part)
    : DEFAULT_SETTINGS.songPart;
  // The keys offered: the instrument's in which the kept song and part fit in the range played.
  const offered = songKeys(keptSong, keptPart, playedInstrument(chosen), playedRange(chosen));
  return {
    mode: MODES.includes(mode as Mode) ? (mode as Mode) : DEFAULT_SETTINGS.mode,
    alaCarte: readParams(alaCarte) ?? DEFAULT_SETTINGS.alaCarte,
    series: kept,
    song: keptSong,
    group: keptGroup(kept, keptSong, group),
    // A key not offered is the first that is.
    songKey: offered.includes(songKey as string) ? (songKey as string) : offered[0],
    songPart: keptPart,
    speed: SPEEDS.includes(speed as Speed) ? (speed as Speed) : DEFAULT_SETTINGS.speed,
    colourblindSafe: typeof colourblindSafe === 'boolean' ? colourblindSafe : DEFAULT_SETTINGS.colourblindSafe,
    click: typeof click === 'boolean' ? click : DEFAULT_SETTINGS.click,
    leadIn: LEAD_INS.includes(leadIn as LeadIn) ? (leadIn as LeadIn) : DEFAULT_SETTINGS.leadIn,
    instrument: chosen,
    touchFace: TOUCH_FACES.includes(touchFace as TouchFace) ? (touchFace as TouchFace) : DEFAULT_SETTINGS.touchFace,
    touchMode: TOUCH_MODES.find((m) => m.id === touchMode)?.id ?? DEFAULT_SETTINGS.touchMode,
    touchButtons: TOUCH_BUTTONS.find((b) => b.id === touchButtons)?.id ?? DEFAULT_SETTINGS.touchButtons,
    touchOctave: TOUCH_OCTAVES.find((o) => o.id === touchOctave)?.id ?? DEFAULT_SETTINGS.touchOctave,
    touchRhythm: TOUCH_RHYTHMS.find((r) => r.id === touchRhythm)?.id ?? DEFAULT_SETTINGS.touchRhythm,
    gotIt: readMarks(gotIt),
  };
}

/** Kept à la carte parameters, or undefined unless the generator accepts them. */
function readParams(value: unknown): ExerciseParams | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { notesPerMeasure, rhythm, pitchDomain, sequenceType, rhythmType, key } = value as ExerciseParams;
  const params: ExerciseParams = { notesPerMeasure, rhythm, pitchDomain, sequenceType, rhythmType };
  if (key !== undefined) params.key = key;
  try {
    generateExercise(params, 0, RANGE);
    return params;
  } catch {
    return undefined;
  }
}

/** The settings, kept in `storage`: the defaults until `restore` reads what was kept. */
export function settingsStore(storage: KeyValueStorage) {
  let current = DEFAULT_SETTINGS;
  /** Counts the updates, so a restore that an update overtook does not undo it. */
  let updates = 0;
  const listeners = new Set<() => void>();
  const set = (next: Settings) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  /** Changes some settings now and keeps them; a storage failure loses only the keeping. */
  const update = async (change: Partial<Settings>) => {
    updates++;
    set({ ...current, ...change });
    try {
      await storage.setItem(KEY, JSON.stringify(current));
    } catch {}
  };
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Reads the kept settings; if storage fails, or an update came first, the current ones stay. */
    async restore() {
      const before = updates;
      try {
        const kept = readSettings(await storage.getItem(KEY));
        if (updates === before) set(kept);
      } catch {}
    },
    update,
    /** Clears the "got it" marks and puts the learner back at series 1's first group; every other setting stays. */
    resetProgress: () => update({ gotIt: [], series: DEFAULT_SETTINGS.series, song: null, group: 0 }),
  };
}

/** The app's settings, kept on the device. */
export const settings = settingsStore(AsyncStorage);

/** The current settings, re-rendering when they change. */
export function useSettings(): Settings {
  return useSyncExternalStore(settings.subscribe, settings.get, settings.get);
}
