import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  curriculum,
  generateExercise,
  mandolin,
  NOTE_COMB_LOWEST,
  piano,
  programPlaces,
  recorder,
  seriesGroups,
  songs,
  type ExerciseParams,
  type Instrument,
  type LeadIn,
  type Pack,
  type PitchRange,
  type Place,
  type StemPlace,
  type TouchFace,
  ukulele,
} from '@cnt/core';
import { useSyncExternalStore } from 'react';

import { RANGE, songKeys, SPEEDS, type Rhythm, type Speed } from '@/player/exercisePlayer';

/** The instruments with their own banks, in alphabetical order. */
export const INSTRUMENTS: readonly Instrument[] = [mandolin, piano, recorder, ukulele];

/** The touch instrument's choice: an instrument played on the screen. */
export const TOUCH = 'touch';

/**
 * The instrument list's choices, as session 121's form approved them (the operator, 2026-12-16): Touch first, then
 * the instruments in alphabetical order, Mandolin, Piano, Recorder, Ukulele. The default is still the piano.
 */
export const CHOICES: readonly { id: string; name: string }[] = [
  { id: TOUCH, name: 'Touch' },
  ...INSTRUMENTS.map(({ id, name }) => ({ id, name })),
];

/** The instrument a choice plays: the one with that id, else the piano, whose bank and keys Touch takes. */
export const playedInstrument = (id: string): Instrument => INSTRUMENTS.find((i) => i.id === id) ?? piano;

/** Touch's range, the NoteComb's five rows: F#3 to B5, thirty notes. */
export const TOUCH_RANGE: PitchRange = { lowest: NOTE_COMB_LOWEST, highest: NOTE_COMB_LOWEST + 29 };

/** The range a choice's student plays in, apart from its instrument's own: Touch's for Touch, else none. */
export const playedRange = (id: string): PitchRange | undefined => (id === TOUCH ? TOUCH_RANGE : undefined);

const TOUCH_FACES: readonly TouchFace[] = ['staff', 'letters', 'heads'];

/** How Touch plays: struck like a piano, plucked like a guitar by pulling a note, or strummed (session 127). */
export type TouchMode = 'piano' | 'guitar' | 'guitar-chords';

/**
 * How the NoteComb plays, each named as the operator named it (2026-12-10) and listed in the instrument list with what
 * it is like; three again since session 127, each by its stored id of before session 106, so the Pluck/Strum of
 * sessions 106 to 126 (guitar) reads as Pluck.
 */
export const TOUCH_MODES: readonly { id: TouchMode; name: string; like: string }[] = [
  { id: 'piano', name: 'Strike', like: 'like a piano, one note at a time' },
  { id: 'guitar', name: 'Pluck', like: 'like a guitar: pull a note to pluck it' },
  {
    id: 'guitar-chords',
    name: 'Strum',
    like: 'like a guitar: tap notes first, then pull one to strum the chord; for playing freely, the exercises have no chords yet',
  },
];

/**
 * What the NoteComb's hexagons give (session 91, three since session 114): every hexagon, as before; the key's
 * scale, the others dimmed and still sounding, in Listen, in Your turn and stopped; or in Your turn the next note's
 * own hexagon ringed. No touch is ever moved to another hexagon.
 */
export type TouchButtons = 'all' | 'key' | 'marked';
export const TOUCH_BUTTONS: readonly { id: TouchButtons; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'key', name: 'In the key' },
  { id: 'marked', name: 'Next note marked' },
];

/**
 * How Your turn keeps time on the NoteComb (session 92): on the clock, as before; or adaptive, waiting on each note
 * until it is played. Nothing is scored.
 */
export const TOUCH_RHYTHMS: readonly { id: Rhythm; name: string }[] = [
  { id: 'fixed', name: 'Fixed rhythm' },
  { id: 'adaptive', name: 'Adaptive rhythm' },
];

/**
 * Follow the training program's series, set the exercise's parameters directly, or follow the teacher's program open
 * (session 130).
 */
export type Mode = 'program' | 'a-la-carte' | 'teacher';
const MODES: readonly Mode[] = ['program', 'a-la-carte', 'teacher'];
const LEAD_INS: readonly LeadIn[] = ['full', 'two'];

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

/**
 * A teacher's program's progress (session 130), kept by the program's title: the series the learner is on, by its X:
 * number (none until one is chosen: the program's first), the group of it, and the X: numbers marked "got it".
 */
export interface ProgramProgress {
  series: number | null;
  group: number;
  gotIt: number[];
}

/** A teacher's program not yet practised: from its first series' first group, nothing got. */
export const NEW_PROGRESS: ProgramProgress = { series: null, group: 0, gotIt: [] };

const isCount = (value: unknown, least: number) => Number.isInteger(value) && (value as number) >= least;

/** The kept teacher's programs' progress: each entry that is an object, each of its values good or the default. */
function readPrograms(value: unknown): Record<string, ProgramProgress> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const kept: Record<string, ProgramProgress> = {};
  for (const [title, progress] of Object.entries(value)) {
    if (typeof progress !== 'object' || progress === null || Array.isArray(progress)) continue;
    const { series, group, gotIt } = progress as Record<string, unknown>;
    kept[title] = {
      series: isCount(series, 0) ? (series as number) : null,
      group: isCount(group, 0) ? (group as number) : 0,
      gotIt: Array.isArray(gotIt) ? [...new Set(gotIt.filter((n) => isCount(n, 0)) as number[])] : [],
    };
  }
  return kept;
}

/** The progress kept for the teacher's program of that title, or a new program's. */
export const programProgress = (s: Settings, title: string): ProgramProgress => s.programs[title] ?? NEW_PROGRESS;

const STEM_PLACES: readonly StemPlace[] = ['middle', 'side'];

/** The kept stems' places, by pack: each that is a place. */
function readStems(value: unknown): Record<string, StemPlace> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, place]) => STEM_PLACES.includes(place)));
}

/**
 * Where a pack's stems stand (session 134): where it offers the choice the place kept for it, or the side if none is
 * (session 148); else its own, or none where its heads have no one place of their own.
 */
export const stemPlaceOf = (s: Settings, { manifest, notation: { stems } }: Pack): StemPlace | undefined =>
  stems.choosable ? (s.stems[manifest.id] ?? 'side') : (stems.own ?? undefined);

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
  /** The exercise player's speed. */
  speed: Speed;
  /** Whether noteheads are drawn in the colourblind-safe palette rather than the pack's own colours. */
  colourblindSafe: boolean;
  /** The stem's place chosen for a pack, by the pack's id; none until one is chosen (stemPlaceOf). */
  stems: Record<string, StemPlace>;
  /** Whether the metronome clicks each beat as the bars are played; off unless the learner turns it on. */
  click: boolean;
  /** The count-in before every pass: a full bar, unless the learner chooses the bar's last two beats. */
  leadIn: LeadIn;
  /** The chosen instrument's id, or TOUCH. */
  instrument: string;
  /** The touch instrument's face: heads on a staff, letters or large heads. */
  touchFace: TouchFace;
  /** How the NoteComb plays: Strike, one note at a time; Pluck, a note pulled; or Strum, a chord tapped and strummed. */
  touchMode: TouchMode;
  /** What the NoteComb's hexagons give in Your turn: all of them, unless the learner chooses an aid. */
  touchButtons: TouchButtons;
  /** How Your turn keeps time on the NoteComb: fixed unless the learner chooses adaptive. */
  touchRhythm: Rhythm;
  /** The places the learner has marked "got it", in the program's order. */
  gotIt: Mark[];
  /** Each teacher's program's progress, by its title, apart from the training program's above (session 130). */
  programs: Record<string, ProgramProgress>;
}

/**
 * A new learner's settings: the training program from its first bar, à la
 * carte ready with the chromatic sequence in four beamed eighths, the click
 * off and a full bar's count-in; a song in the piano's first key.
 */
export const DEFAULT_SETTINGS: Settings = {
  mode: 'program',
  alaCarte: { notesPerMeasure: 4, rhythm: 'eighth', pitchDomain: 'chromatic', sequenceType: 'chromatic', rhythmType: 'uniform' },
  series: curriculum.series[0].id,
  song: null,
  group: 0,
  songKey: piano.keys[0],
  speed: 1,
  colourblindSafe: false,
  stems: {},
  click: false,
  leadIn: 'full',
  instrument: piano.id,
  touchFace: 'staff',
  touchMode: 'piano',
  touchButtons: 'all',
  touchRhythm: 'fixed',
  gotIt: [],
  programs: {},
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
    speed,
    colourblindSafe,
    stems,
    click,
    leadIn,
    instrument,
    touchFace,
    touchMode,
    touchButtons,
    touchRhythm,
    gotIt,
    programs,
  } = stored;
  // A series the curriculum does not have is the first; a song is kept only after its own series.
  const kept = hasSeries(series) ? (series as number) : DEFAULT_SETTINGS.series;
  const keptSong = songs.find((s) => s.id === song && s.after === kept)?.id ?? null;
  const chosen = CHOICES.find((c) => c.id === instrument)?.id ?? piano.id;
  // The keys offered: the instrument's in which the kept song fits in the range played.
  const offered = songKeys(keptSong, playedInstrument(chosen), playedRange(chosen));
  return {
    mode: MODES.includes(mode as Mode) ? (mode as Mode) : DEFAULT_SETTINGS.mode,
    alaCarte: readParams(alaCarte) ?? DEFAULT_SETTINGS.alaCarte,
    series: kept,
    song: keptSong,
    group: keptGroup(kept, keptSong, group),
    // A key not offered is the first that is.
    songKey: offered.includes(songKey as string) ? (songKey as string) : offered[0],
    speed: SPEEDS.includes(speed as Speed) ? (speed as Speed) : DEFAULT_SETTINGS.speed,
    colourblindSafe: typeof colourblindSafe === 'boolean' ? colourblindSafe : DEFAULT_SETTINGS.colourblindSafe,
    stems: readStems(stems),
    click: typeof click === 'boolean' ? click : DEFAULT_SETTINGS.click,
    leadIn: LEAD_INS.includes(leadIn as LeadIn) ? (leadIn as LeadIn) : DEFAULT_SETTINGS.leadIn,
    instrument: chosen,
    touchFace: TOUCH_FACES.includes(touchFace as TouchFace) ? (touchFace as TouchFace) : DEFAULT_SETTINGS.touchFace,
    // The Pluck/Strum of sessions 106 to 126 (guitar) is Pluck.
    touchMode: TOUCH_MODES.find((m) => m.id === touchMode)?.id ?? DEFAULT_SETTINGS.touchMode,
    // Next note only of before is Next note marked.
    touchButtons: TOUCH_BUTTONS.find((b) => b.id === (touchButtons === 'only' ? 'marked' : touchButtons))?.id ?? DEFAULT_SETTINGS.touchButtons,
    touchRhythm: TOUCH_RHYTHMS.find((r) => r.id === touchRhythm)?.id ?? DEFAULT_SETTINGS.touchRhythm,
    gotIt: readMarks(gotIt),
    programs: readPrograms(programs),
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
    /** Changes the progress kept for the teacher's program of that title, and keeps it. */
    updateProgram: (title: string, change: Partial<ProgramProgress>) =>
      update({ programs: { ...current.programs, [title]: { ...programProgress(current, title), ...change } } }),
    /**
     * Clears the chosen program's progress, every other setting staying: given a teacher's program's title, that
     * program's alone; else the training program's marks, putting the learner back at series 1's first group.
     */
    resetProgress: (title?: string) => {
      if (title === undefined) return update({ gotIt: [], series: DEFAULT_SETTINGS.series, song: null, group: 0 });
      const { [title]: _cleared, ...programs } = current.programs;
      return update({ programs });
    },
  };
}

/** The app's settings, kept on the device. */
export const settings = settingsStore(AsyncStorage);

/** The current settings, re-rendering when they change. */
export function useSettings(): Settings {
  return useSyncExternalStore(settings.subscribe, settings.get, settings.get);
}
