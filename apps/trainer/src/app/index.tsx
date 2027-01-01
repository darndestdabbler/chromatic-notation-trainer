import {
  barTime,
  cardBefore,
  colourblindSafe,
  continuedRuns,
  curriculum,
  fingeringSvg,
  generateExercise,
  groupInWords,
  keyLesson,
  midiNumber,
  nextGroup,
  paramsInWords,
  phraseEvents,
  phraseScene,
  phraseSceneToSvg,
  piano,
  programPlaces,
  songs,
  staffSpan,
  noteCombAt,
  noteCombLayout,
  noteCombMarks,
  noteCombSvg,
  nextNote,
  scalePitchClasses,
  type ExerciseParams,
  type Instrument,
  type Notation,
  type Pack,
  type Phrase,
  type PhraseLine,
  type PitchRange,
  type Place,
  type Rhythm,
  type StemPlace,
} from '@cnt/core';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  Vibration,
  View,
  type GestureResponderEvent,
  type HostInstance,
  type PointerEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { LEAD as AUDIO_LEAD, type Cancel } from '@/audio/AudioPort';
import { audioApiPort } from '@/audio/audioApiPort';
import { bankSamples, playClick, playNote } from '@/audio/soundBank';
import { centreBar } from '@/layout/centreBar';
import { appIconSvg } from '@/icons/appIcon';
import { METRONOME_OFF, metronomeSvg } from '@/icons/metronome';
import {
  landscapeSemitonePixels,
  fittedSemitonePixels,
  PLAY_AREA_LEAST,
  playArea,
  scoreRoom,
  semitonePixels,
  STAFF_SHARE,
  TWO_BAR_SHARE,
} from '@/layout/fitMeasure';
import { isLandscape, landscapeRegions } from '@/layout/landscape';
import { playheadX, Tape } from '@/layout/Tape';
import { BUNDLED_PACKS, packs, usePack } from '@/pack/packStore';
import {
  adaptive,
  BASE_BPM,
  countIn,
  DIGIT_FADE,
  groups as playerGroups,
  initialState,
  PASS_COUNTS,
  playhead as playheadAt,
  practice,
  programFit,
  RANGE,
  reached,
  reduce,
  songKeyOf,
  songKeys,
  soundAt,
  spanOf,
  SPEEDS,
  timeline,
  type Cursor,
  type Entry,
  type PassCount,
  type Speed,
} from '@/player/exercisePlayer';
import { noteCombTouches, type NoteCombMode, type TouchPoint } from '@/player/noteCombTouches';
import { programs, useProgram } from '@/program/programStore';
import {
  CHOICES,
  isGotIt,
  NEW_PROGRESS,
  placeLabel,
  playedInstrument,
  playedRange,
  programProgress,
  settings,
  stemPlaceOf,
  TOUCH,
  useSettings,
  type Mode,
} from '@/settings/settingsStore';

import { AboutText } from './about';
import { ProgressGroups } from './progress';
import { Choice, GeneralGroups, Groups, OptionGroup, PractiseGroup } from './settings';

/** The settings popup's tabs (session 117, the operator's order), General shown first. */
const TABS = ['General', 'Series', 'Progress', 'About'] as const;
type Tab = (typeof TABS)[number];

/** The widest the column is drawn, so a wide window shows the screen at a phone's width. */
export const COLUMN_PIXELS = 480;
const PAD = 16;
/** The practice screen's colour, and the scale card's: the surface every score is drawn on, which fills a hollow head. */
const SURFACE = '#f2f2f2';
/** The metronome icon's size in the strip, in a touch target a little larger. */
const METRONOME_PIXELS = 32;
/** The gear, first on the chips line, which opens the series' settings (session 99; session 116): eight teeth round a ring. */
const GEAR_PIXELS = 24;
const GEAR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="#333333">' +
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map((a) => `<rect x="10" y="1.5" width="4" height="5" rx="1" transform="rotate(${a} 12 12)"/>`)
    .join('') +
  '</g><circle cx="12" cy="12" r="6" fill="none" stroke="#333333" stroke-width="3.5"/></svg>';
/** The app's icon (session 116), first on the top line, where it opens the About popup, and larger in the popup. */
const APP_ICON_SVG = appIconSvg();
const APP_ICON_PIXELS = 32;
const APP_ICON_COMPACT_PIXELS = 28;
const ABOUT_ICON_PIXELS = 120;
/** Got it's check mark (session 116): light grey until the place is got, blue-green once it is. */
export const GOT_IT_OFF = METRONOME_OFF;
export const GOT_IT_ON = '#00897b';
const GOT_IT_PIXELS = 28;
const gotItSvg = (got: boolean) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" ' +
  `stroke="${got ? GOT_IT_ON : GOT_IT_OFF}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** The chips line's scroll mark: the chips fading under white at the right edge, an ellipsis over it. */
const CHIPS_FADE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 48" preserveAspectRatio="none"><defs>' +
  '<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
  '<stop offset="0.55" stop-color="#ffffff"/></linearGradient></defs><rect width="52" height="48" fill="url(#fade)"/></svg>';
/** The Listen/Your turn toggle's icons, and the colour of the half that is off. */
const TOGGLE_ICON_PIXELS = 24;
const TOGGLE_OFF = '#6b6a65';
/** The portrait screen's top line and chips line, stopped: 48 each (styles.topLine, styles.chipsLine). */
const TOP_LINES_PIXELS = 48 + 48;
/** The instruction's line (styles.instruction's line height). */
const INSTRUCTION_PIXELS = 22;
/** The transport in portrait: its padding above and below, the large round, the gap and the caption's line. */
const TRANSPORT_PIXELS = 2 * 12 + 64 + 4 + 16;
/** The smaller transport with Touch in portrait (session 95). */
const TRANSPORT_SMALL_PIXELS = 2 * 6 + 52 + 4 + 16;
/**
 * Presentation mode's one top line in portrait (session 110; its buttons since session 116, frames 4 and 5 of
 * docs/planning/mockups/top-line-and-chips.svg): its exit and its Play/Pause 40 across, Passes, Back and Next 36.
 */
const PLAYING_LINE_PIXELS = 48;
const PRESENT_ROUND_PIXELS = 36;
const PRESENT_MAIN_PIXELS = 40;
/** Presentation mode's exit: four corners turned inward, as a full screen is left (the operator's choice). */
const EXIT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" ' +
  'fill="none" stroke="#1d1f22" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** The scale card's padding. */
const CARD_PAD = 12;
/** The landscape sheet's share of the window's width: frame 10 of docs/planning/mockups/landscape.svg, 280 of 640 pixels. */
export const SHEET_SHARE = 280 / 640;
/**
 * The spacing a two-bar group's notes are set at, a series' (Demo 7) or a song's (Demo 9), a fraction of a one-bar
 * group's: closer, so its two bars are drawn larger in the room. The core holds it no closer than keeps the notes clear
 * of each other.
 */
export const TWO_BAR_SPACING = 0.6;

/** The training program's places, in its order: the place dropdown's list. */
const PLACES = programPlaces();

/** The loop button's caption for a pass count: ∞ loops until Next. */
const passesCaption = (passes: PassCount) => (passes === null ? '∞' : `${passes}`);
const SEQUENCES: [ExerciseParams['sequenceType'], string][] = [
  ['one-pitch', 'One pitch'],
  ['chromatic', 'Chromatic sequence'],
];
/** The sequences each beginner key offers, captioned after the key: "G major scale", "G major random". */
const KEY_SEQUENCES: [ExerciseParams['sequenceType'], string][] = [
  ['scale', 'scale'],
  ['random', 'random'],
];
/** Each rhythm's caption and note value. */
const RHYTHMS: [Rhythm, string, number][] = [
  ['whole', 'Whole', 1],
  ['half', 'Half', 2],
  ['quarter', 'Quarter', 4],
  ['eighth', 'Beamed eighths', 8],
];
/** The rhythm types past the uniform one, each with its caption: a 4/4 bar of four quarters' pitches in a pattern. */
const RHYTHM_TYPES: [ExerciseParams['rhythmType'], string][] = [
  ['eighths', 'Eighths'],
  ['rests', 'With rests'],
  ['dotted', 'Dotted'],
  ['sixteenths', 'Sixteenths'],
  ['syncopated', 'Syncopation'],
];
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** Nothing changes between a page's first drawing and the next: only which of the two it is. */
const never = () => () => {};

/**
 * The practice screen, once there is a window to lay it out in. The web export draws every page ahead with no window, 0
 * across, and a browser keeps those sizes when it takes the page over (session 135); so the exported page holds nothing
 * here, and the browser draws the screen. On the phone it is drawn at once.
 */
export default function PracticeRoute() {
  const windowed = useSyncExternalStore(never, () => true, () => false);
  return windowed ? <PracticeScreen /> : null;
}

/**
 * The practice screen (session 116, docs/planning/mockups/top-line-and-chips.svg): the top line, the app's icon (which
 * opens the About popup), the series' dropdown (its bars in its name) and the Listen/Your turn toggle; the chips line,
 * the gear, the instrument, a song's Key, Got it and the Metronome, scrolling with a mark on the right where it is
 * wider; then the group's measure, the instrument's fingering picture (or, with Touch chosen, the NoteComb in
 * portrait) marking the lit note in Listen and not in Your turn, and the transport. A song after its series runs
 * whole on the tape, its melody alone, placed with the most notes on the pack's staff. In a landscape window
 * (session 75) the same parts are laid out by layout/landscape.ts's regions: the top line and the chips on one line,
 * the measure, the fingering picture in the instrument's strip, and the transport a column down the right. Playing
 * in portrait (session 110, docs/planning/mockups/presentation-mode.svg) the screen is one line, the series' short
 * title, the toggle and Pause, then the staff and the strip, as a presentation is; stopped, the rest comes back.
 */
function PracticeScreen() {
  const stored = useSettings();
  const { pack, own } = usePack();
  // The instrument played: Touch plays as the piano, its bank and keys, in its own range, F#3 to B5.
  const instrument = playedInstrument(stored.instrument);
  const partRange = playedRange(stored.instrument);
  const touch = stored.instrument === TOUCH;
  const choice = CHOICES.find((c) => c.id === stored.instrument) ?? instrument;
  // The rhythm is offered with Touch alone (session 92): the piano and the mandolin keep time on the clock.
  const rhythm = touch ? stored.touchRhythm : 'fixed';
  const notation = useMemo(
    () => (stored.colourblindSafe ? colourblindSafe(pack.notation) : pack.notation),
    [pack, stored.colourblindSafe],
  );
  const stemPlace = stemPlaceOf(stored, pack);
  // The pack's staff, its outer lines' pitches: a song is placed with the most notes on it.
  const staff = useMemo(() => staffSpan(pack.notation), [pack]);
  // The teacher's program (session 130): practised when it is chosen under Practise, open, and has a series the
  // instrument plays; else the training program. Its place is the one kept for it where that series fits, else its
  // first series that does.
  const { open } = useProgram();
  const fit = useMemo(() => (open ? programFit(open.program, instrument, partRange) : []), [open, instrument, partRange]);
  const teaching = stored.mode === 'teacher' && fit.some((f) => f.reason === null);
  const playMode: Mode = teaching ? 'teacher' : stored.mode === 'teacher' ? 'program' : stored.mode;
  const kept = open ? programProgress(stored, open.program.title) : NEW_PROGRESS;
  const teacherPlace = useMemo(() => {
    if (!open || !teaching) return { series: 0, group: 0 };
    const fits = fit.some((f) => f.number === kept.series && f.reason === null);
    const series = fits ? kept.series! : fit.find((f) => f.reason === null)!.number;
    const at = initialState(0, { mode: 'teacher', program: open.program, series, instrument, partRange, staff });
    return { series, group: fits && kept.group < playerGroups(at, RANGE).length ? kept.group : 0 };
  }, [open, teaching, fit, kept.series, kept.group, instrument, partRange, staff]);
  const [state, dispatch] = useReducer(reduce, undefined, () =>
    initialState(newSeed(), {
      speed: stored.speed,
      click: stored.click,
      leadIn: stored.leadIn,
      rhythm,
      mode: playMode,
      params: stored.alaCarte,
      program: teaching ? open!.program : null,
      series: teaching ? teacherPlace.series : stored.series,
      song: teaching ? null : stored.song,
      // The kept group is the program's place, or the teacher's program's; à la carte starts on its exercise's first.
      group: playMode === 'program' ? stored.group : teaching ? teacherPlace.group : 0,
      instrument,
      partRange,
      songKey: stored.songKey,
      staff,
    }),
  );
  /** Whether the settings popup is open (session 117), from the gear, the app's icon or à la carte's dropdown. */
  const [menuOpen, setMenuOpen] = useState(false);
  /** The popup's tab: General at first, then the one last shown. */
  const [tab, setTab] = useState<Tab>('General');
  /** Whether the pack screen was opened from the popup, so Back from it opens the popup again (session 148). */
  const backToPopup = useRef(false);
  const [choosingInstrument, setChoosingInstrument] = useState(false);
  /** Whether the program's places are open, from the strip's place. */
  const [choosingPlace, setChoosingPlace] = useState(false);
  /**
   * The series the scale card open leads into, else none: open on the program's opening on the first group of a
   * series a card comes before (1 and 8), and on the way into one by Next.
   */
  const [card, setCard] = useState(() =>
    playMode === 'program' && !stored.song && stored.group === 0 && cardBefore(stored.series, RANGE)
      ? stored.series
      : undefined,
  );
  /** The beats of the pass heard so far, a song's tape's playhead; none before a pass is heard or out of one. */
  const [clockPlayhead, setPlayhead] = useState<number | null>(null);
  /** The count-in digit at the playhead: the count heard and the beats since its click; none outside the count-in. */
  const [digit, setDigit] = useState<{ count: number; since: number } | null>(null);
  /** Whether a pull has sounded since the screen opened: until then Pluck's and Strum's instruction says how to play it. */
  const [pulledOnce, setPulledOnce] = useState(false);
  /** Whether the popup's Series tab has the program's places open under its place dropdown (session 110). */
  const [placesShown, setPlacesShown] = useState(false);
  /** A loop's next pass, its sounds started a pass ahead by the pass before, so it begins on the beat that one ends on. */
  const ahead = useRef<{ pass: number; start: number; sounds: Cancel[] }>(undefined);

  const windowSize = useWindowDimensions();
  // The screen's own size once laid out (inside the safe area), else the window's.
  const [view, setView] = useState<{ width: number; height: number }>();
  /** A landscape window: the screen laid out by its regions, the transport a column down the right (frame 1 of the mockup). */
  const wide = isLandscape(windowSize);
  const regions = wide ? landscapeRegions(view ?? windowSize) : undefined;
  // In landscape the staff region is the column the bars are fitted to.
  const column = regions ? regions.staff.width : Math.min(windowSize.width, COLUMN_PIXELS);
  const height = view?.height ?? windowSize.height;

  // The exercises' range, kept to what the instrument plays, so every note has a fingering, and to Touch's range;
  // the keyboard spans it.
  const span = useMemo(() => spanOf(instrument, partRange), [instrument, partRange]);
  // Every exercise, the program's series and their scale cards too, is drawn from the span: each scale from C4.
  const range = span;
  const groups = useMemo(
    () => playerGroups(state, range),
    [state.mode, state.params, state.series, state.song, state.songKey, state.instrument, state.partRange, state.staff, state.seed, range],
  );
  const group = groups[state.group];
  const phrase = group.phrase;
  // In an adaptive Your turn there is no clock: the playhead, and a song's tape with it, stands at the note waited for.
  const playhead = adaptive(state) ? playheadAt(state, range, 0) : clockPlayhead;
  /** The song played, in the program: its whole melody runs past on the tape. */
  const song = state.mode === 'program' && state.song ? songs.find((s) => s.id === state.song) : undefined;
  // A group of two bars, a series', or a song, is set closer and drawn wider than a bar, so it is drawn larger.
  const twoBars = phrase.bars.length > 1;
  // With Touch in portrait the transport is smaller, so the NoteComb has its room (session 95); the piano and the
  // mandolin keep it, as landscape does. The rhythm graph, which Touch gave up first, is gone everywhere (session 115).
  const combRoom = touch && !wide;
  // The NoteComb (session 105), with Touch chosen, in portrait only (the operator's choice of 2026-12-06): across the column's whole width, as a keyboard is, its thirty hexagons each one real pitch, F#3 to
  // B5, the range every song is moved into (session 104). Its height is what the hexagons take at that width (the
  // column is never wider than a portrait column, COLUMN_PIXELS).
  const combWidth = column;
  const comb = useMemo(() => (combRoom ? noteCombLayout(combWidth) : undefined), [combRoom, combWidth]);
  // The NoteComb's drawing stands, made anew only for its layout, pack, face or key; what is pressed and ringed is
  // drawn over it, a small drawing of its own, so as a head is lit the ring moves in the note's own time (Demo 11).
  const touchXml = useMemo(
    () => comb && noteCombSvg(comb, notation, stored.touchFace, { key: phrase.key }),
    [comb, notation, stored.touchFace, phrase.key],
  );
  // The pass played, or to be played: its instruction is shown under the measure, or Manual Touch's while in it.
  const pass = practice(state);
  const words = state.status === 'touch' ? MANUAL_TOUCH : pass.words;
  // The note lit when it is a note of the group, else the group's first note (not a rest): the fingering
  // picture marks it, and the touch instrument rings its button, as a hint in Listen and in
  // Manual Touch, where it sounds; in Your turn nothing is marked, so the staff is what is read, but for the NoteComb's
  // aids the learner chooses.
  const hint = pass.phase === 'listen' || state.status === 'touch';
  const lit = state.head && phrase.bars[state.head.bar]?.[state.head.note]?.pitch;
  const cursor = lit ? state.head! : { bar: 0, note: phrase.bars[0].findIndex((n) => n.pitch !== null) };
  const written = midiNumber(phrase.bars[cursor.bar][cursor.note].pitch!);
  // A song's keyboard spans the whole song, whose octave the instrument's range decides.
  const keys = useMemo(() => {
    if (!song) return span;
    const midis = groups.flatMap((g) => g.phrase.bars.flat().map((n) => midiNumber(n.pitch!)));
    return { lowest: Math.min(...midis), highest: Math.max(...midis) };
  }, [song, groups, span]);
  const fingering = useMemo(
    () => fingeringSvg(instrument, hint ? written : undefined, keys),
    [instrument, hint, written, keys],
  );
  // In landscape the fingering picture is fitted to the instrument's strip, its width and its height.
  const fingeringWidth = regions
    ? Math.max(0, Math.min(regions.instrument.width - 2 * PAD, (regions.instrument.height - PAD) / aspect(fingering)))
    : column - 2 * PAD;

  /**
   * Presentation mode in portrait (session 110; since session 116 a mode of its own): the screen is its one top line,
   * the staff and the strip. Play enters it; Pause keeps it, its round turning to Play; only its exit leaves it, as does
   * a scale card or turning the phone.
   */
  const [presentation, setPresentation] = useState(false);
  const presenting = !wide && card === undefined && (state.status === 'playing' || presentation);
  useEffect(() => {
    if (state.status === 'playing' && !wide && card === undefined) setPresentation(true);
  }, [state.status, wide, card]);
  useEffect(() => {
    if (wide || card !== undefined) setPresentation(false);
  }, [wide, card]);
  // The instruction's line in portrait, since session 110 shown only while it says how to play: in Manual Touch, and in
  // Pluck and Strum on the NoteComb until the first pull since the screen opened. The pass is the top line's toggle.
  // The NoteComb struck, plucked or strummed (session 127), by the mode's stored id.
  const combMode: NoteCombMode = stored.touchMode === 'guitar' ? 'pluck' : stored.touchMode === 'guitar-chords' ? 'strum' : 'strike';
  const pulls = combMode !== 'strike';
  const saysHow = state.status === 'touch' || (combRoom && pulls && !pulledOnce);
  // The instrument's part of the Play Area (session 125): its picture, and in portrait the instruction's line over it
  // where it shows; in landscape, where that line is the top bar's, the picture or Touch's word to turn the phone.
  const stripPixels = touchXml ? column * aspect(touchXml) : fingeringWidth * aspect(fingering);
  const instrumentPixels = regions
    ? touch
      ? INSTRUCTION_PIXELS
      : stripPixels
    : (saysHow ? INSTRUCTION_PIXELS : 0) + stripPixels;
  // The Play Area's room (session 125): in portrait from the line above it (the top line and the chips line, or
  // presentation mode's one line) to the transport, or presenting to the screen's foot; in landscape, under the top bar.
  const room = regions
    ? { height: regions.staff.height + regions.instrument.height }
    : scoreRoom(
        height,
        presenting ? PLAYING_LINE_PIXELS : TOP_LINES_PIXELS,
        presenting ? 0 : combRoom ? TRANSPORT_SMALL_PIXELS : TRANSPORT_PIXELS,
      );
  // Every staff is drawn at one scale, its pixels to a semitone, whatever its notation and wherever in the program: a
  // staff of one configuration is one height on a window, and a semitone one height in every configuration. Stopped in
  // portrait (session 110), smaller only where the place's staff and its lines beyond the staff would not fit the
  // room the instrument and the least margin leave, its padding inside it; in presentation mode there is room.
  const unit = regions
    ? landscapeSemitonePixels(regions.staff, PAD)
    : presenting
      ? semitonePixels({ width: column, height }, PAD)
      : fittedSemitonePixels(
          { width: column, height },
          PAD,
          room.height - instrumentPixels - PLAY_AREA_LEAST - 2 * PAD,
          phraseSemitones(notation, phrase),
        );
  const atUnit = (aspect: number, units: number) => ({ width: units * unit, height: units * unit * aspect });
  // The staff's spacing. A group's bars meet the share of the column they have by their spacing, set closer where they
  // would be wider, never by a smaller staff: a one-bar group's STAFF_SHARE, two bars' TWO_BAR_SHARE, or more where their
  // notes need more room than that at a bar's, up to the whole column, less the clef and key signature before them
  // where the notes can stand that close; where they cannot, the measure scrolls. A song runs past on the tape at a two-bar
  // group's spacing; in portrait closer, as close as it must be and no closer, so that the room right of the playhead
  // holds its widest bar: one full bar ahead is in view (the operator's goal, 2026-12-06), save where its notes cannot
  // stand that close, as Oval-4-48's eighths, whose wide clef sets the playhead further right.
  const spacing = useMemo(() => {
    if (song && wide) return TWO_BAR_SPACING;
    if (song) {
      const line = phraseScene(notation, phrase, Infinity, TWO_BAR_SPACING, { signature: true }).lines[0];
      return songSpacing(notation, phrase, (column - playheadX(notation, line, unit, column)) / unit);
    }
    const units = (spacing: number) => barsUnits(notation, phrase, spacing);
    const base = twoBars ? TWO_BAR_SPACING : 1;
    const share = twoBars
      ? Math.min(1, Math.max(TWO_BAR_SHARE, (STAFF_SHARE * units(base)) / oneBarUnits(notation, phrase)))
      : STAFF_SHARE;
    const inner = (column - 2 * PAD) / unit;
    // The clef and key signature's room, which a spacing does not change.
    const lead =
      phraseScene(notation, phrase, Infinity, 1, { signature: true }).lines[0].width -
      phraseScene(notation, phrase, Infinity).lines[0].width;
    const left = Math.min(share * inner, inner - lead);
    return fitSpacing(units, base, units(0) <= left ? left : share * inner);
  }, [notation, phrase, song, wide, twoBars, column, unit]);
  const measure = useMemo(
    () => staffMeasure(notation, phrase, stemPlace, atUnit, true, spacing),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notation, phrase, stemPlace, unit, spacing],
  );
  // The Play Area (session 125, docs/planning/mockups/play-area.svg as the operator approved it): the score or bars, a
  // margin and the instrument as one block, centred in its room, the margin at most PLAY_AREA_MOST and shrunk where the
  // block would not fit, never under PLAY_AREA_LEAST. The score is its staff, in portrait with the measure's padding
  // above and below (a song's tape has none); in landscape no taller than the instrument and the least margin leave,
  // its staff scrolling there as before.
  const scorePixels = regions
    ? Math.max(0, Math.min(measure.height, room.height - instrumentPixels - PLAY_AREA_LEAST))
    : measure.height + (song ? 0 : 2 * PAD);
  const area = playArea(room.height, scorePixels, instrumentPixels);

  // The aids (session 91; session 114): In the key dims every hexagon off the key's scale, which still sound, in
  // Listen, in Your turn and stopped, never Your turn's next note's; Next note marked rings the next note's own hexagon
  // in Your turn. The next note is the one whose start is nearest the playhead, so a tap a little early or late
  // belongs to it; in an adaptive Your turn, the note waited for.
  const yourTurn = !hint;
  const waitedFor = adaptive(state) && state.status === 'playing' ? state.head : undefined;
  const coming = yourTurn ? (waitedFor ?? nextNote(phrase, playhead)) : undefined;
  const nextPitch = coming && midiNumber(phrase.bars[coming.bar][coming.note].pitch!);
  const buttonsAid = touch ? stored.touchButtons : 'all';
  const dimmed = useMemo(() => {
    if (!comb || buttonsAid !== 'key') return undefined;
    const kept = scalePitchClasses(phrase.key);
    return comb.cells.map((c) => c.pitch).filter((p) => p !== nextPitch && !kept.includes(p % 12));
  }, [comb, buttonsAid, nextPitch, phrase.key]);
  // The NoteComb struck, or plucked or strummed by pulling a note (src/player/noteCombTouches.ts): what is touched is
  // drawn pressed, the notes tapped for a strum chosen, and nothing of it is graded.
  // While a passage plays Strum only plucks (session 114). The touches are made once for a mode, so a pull under
  // way when a passage starts or stops is kept, and whether one plays is read as each pull sounds (session 118).
  const passagePlays = useRef(false);
  passagePlays.current = state.status === 'playing';
  const touches = useMemo(
    () =>
      noteCombTouches(
        audioApiPort,
        {
          // Each note sounded is given to the player: in an adaptive Your turn the note waited for moves it on.
          played: (midis) => {
            dispatch({ type: 'played', midis });
            // A pull sounds with a short tick, where the phone can.
            if (pulls) {
              Vibration.vibrate(PULL_TICK_MS);
              setPulledOnce(true);
            }
          },
        },
        combMode,
        () => passagePlays.current,
      ),
    [combMode, pulls],
  );
  const touchedNow = () => ({ pressed: touches.pressed(), chosen: touches.chosen(), pull: touches.pull() });
  const [touched, setTouched] = useState(touchedNow);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setTouched(touchedNow()), [touches, state.status]);
  // The hint rings the lit note's own hexagon; in Your turn, Next note marked rings the next note's.
  const touchHint = hint ? written : buttonsAid === 'marked' ? nextPitch : undefined;
  // The drawing's frame, which has a margin round the layout for a pressed outline, and its units per pixel.
  const [left, top, frame] = touchXml ? viewBox(touchXml) : [0, 0, combWidth];
  const units = frame / combWidth;
  /** A point on the NoteComb, in pixels from its top left, in the drawing's units. */
  const inDrawing = (p: TouchPoint) => ({ x: left + p.x * units, y: top + p.y * units });
  const marksXml = useMemo(
    () =>
      comb &&
      noteCombMarks(comb, {
        pressed: touched.pressed,
        chosen: touched.chosen,
        hint: touchHint,
        dimmed,
        // In the drawing's own frame, which the pack's lines may grow.
        notation,
        // The pull's line, until it sounds, in the drawing's units.
        pull: touched.pull && { from: inDrawing(touched.pull.from), to: inDrawing(touched.pull.to) },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [comb, touched, touchHint, dimmed, notation, left, top, units],
  );
  /**
   * Each finger that lands on the NoteComb, moves on it or lifts from it, or the mouse, by its identifier, its place in
   * pixels from the NoteComb's top left: its place on the page less that corner's, as a browser's touch has no location
   * of its own.
   */
  const touchComb = (view: HostInstance, hands: Iterable<Hand>, how: 'down' | 'move' | 'up') => {
    if (!comb || !touchXml) return;
    fromCorner(view, (left, top) => {
      for (const t of hands) {
        const id = Number(t.identifier);
        const point = { x: t.pageX - left, y: t.pageY - top };
        if (how === 'up') touches.up(id);
        else if (how === 'move') touches.move(id, point);
        else {
          const pitch = noteCombAt(comb, inDrawing(point));
          if (pitch !== undefined) touches.down(id, pitch, point);
        }
      }
      setTouched(touchedNow());
    });
  };
  const fingers = (how: 'down' | 'move' | 'up') => (e: GestureResponderEvent) =>
    touchComb(e.currentTarget as HostInstance, e.nativeEvent.changedTouches, how);
  /**
   * In a browser the mouse, its main button pressed, plays as a finger does; captured as it lands, so its move and its
   * release off the NoteComb still come here. A finger's own pointer events, and the mouse events a browser sends after
   * its touch, are not the mouse's. The phone gives a mouse's press as a touch.
   */
  const mouse = (how: 'down' | 'move' | 'up') => (e: PointerEvent) => {
    const { pointerType, pointerId, button, buttons, pageX, pageY } = e.nativeEvent;
    if (pointerType !== 'mouse') return;
    if (how === 'down' && button !== 0) return;
    if (how === 'move' && !(buttons & 1)) return;
    const view = e.currentTarget as HostInstance;
    if (how === 'down') view.setPointerCapture(pointerId);
    touchComb(view, [{ identifier: MOUSE, pageX, pageY }], how);
  };

  // Decode every sample of the instrument's bank now, and again for a new instrument, so its first note sounds without a load.
  useEffect(() => audioApiPort.preload(bankSamples(instrument.id)), [instrument.id]);

  // Start and prime the audio output on opening, so the first tap and the first pass pay no start-up. A browser
  // keeps it suspended until the page is touched: the port resumes it on the first touch.
  useEffect(() => audioApiPort.prime(), []);

  // A new instrument, or Touch for the piano, can mean a new exercise (a song moved to its range and keys) and a new
  // bank: pause, which ends the pass scheduled with the old one.
  useEffect(() => {
    dispatch({ type: 'pause' });
    if (instrument !== state.instrument || partRange !== state.partRange) {
      dispatch({ type: 'setInstrument', instrument, partRange });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored.instrument]);

  // A link to a program tapped on the phone (+native-intent.tsx, session 130): opened, and shown on the Series tab,
  // the program or its fault; the link is then cleared, so the same link tapped again opens it again.
  const { program: tappedLink } = useLocalSearchParams<{ program?: string }>();
  useEffect(() => {
    if (!tappedLink) return;
    openSettings('Series');
    void openAndPractise(() => programs.openLink(tappedLink));
    router.setParams({ program: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tappedLink]);

  // Another pack's staff places a song anew.
  useEffect(() => {
    if (staff !== state.staff) dispatch({ type: 'setStaff', staff });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff]);

  // Another screen opened over this one leaves it mounted beneath: pause on leaving, which cancels the pass's sounds,
  // and back from the pack screen opened from the settings popup, open the popup again on its tab.
  useFocusEffect(
    useCallback(() => {
      if (backToPopup.current) setMenuOpen(true);
      backToPopup.current = false;
      return () => dispatch({ type: 'pause' });
    }, []),
  );

  // Follow the stored speed, click and lead-in when they change.
  useEffect(() => {
    if (stored.speed !== state.speed) dispatch({ type: 'setSpeed', speed: stored.speed });
    if (stored.click !== state.click) dispatch({ type: 'setClick', click: stored.click });
    if (stored.leadIn !== state.leadIn) dispatch({ type: 'setLeadIn', leadIn: stored.leadIn });
    if (stored.songKey !== state.songKey) dispatch({ type: 'setSongKey', key: stored.songKey });
    if (rhythm !== state.rhythm) dispatch({ type: 'setRhythm', rhythm });
    // Only a change of the stored values is followed; the player's own changes are stored first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored.speed, stored.click, stored.leadIn, stored.songKey, rhythm]);

  // Follow the stored mode, à la carte parameters and program's place, or the teacher's program's: each is stored
  // first, then followed here.
  useEffect(() => {
    let changed = false;
    if (playMode !== state.mode) {
      dispatch({ type: 'setMode', mode: playMode });
      changed = true;
    }
    if (stored.alaCarte !== state.params) {
      dispatch({ type: 'setParams', params: stored.alaCarte });
      changed = true;
    }
    // Either change starts on the first group: in the program, go back to the kept one.
    const moved = stored.series !== state.series || stored.song !== state.song || stored.group !== state.group;
    if (playMode === 'program' && (changed || moved)) {
      dispatch({ type: 'goTo', series: stored.series, group: stored.group, song: stored.song });
      // The kept place read back after the screen opened on a scale card (session 135): the card goes, or is that place's.
      if (moved && card !== undefined) {
        setCard(!stored.song && stored.group === 0 && cardBefore(stored.series, RANGE) ? stored.series : undefined);
      }
    }
    const elsewhere = state.program !== open?.program || teacherPlace.series !== state.series || teacherPlace.group !== state.group;
    if (playMode === 'teacher' && (changed || elsewhere)) {
      dispatch({ type: 'setProgram', program: open!.program, series: teacherPlace.series, group: teacherPlace.group });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playMode, stored.alaCarte, stored.series, stored.song, stored.group, open, teacherPlace]);

  // A scale card leads into a series of the program: leaving the program for à la carte closes it.
  useEffect(() => {
    if (state.mode !== 'program') setCard(undefined);
  }, [state.mode]);

  // Keep the program's place: each move by group is stored, so the store and the screen agree.
  useEffect(() => {
    if (
      state.mode === 'program' &&
      (state.series !== stored.series || state.song !== stored.song || state.group !== stored.group)
    ) {
      void settings.update({ series: state.series, song: state.song, group: state.group });
    }
    if (
      state.mode === 'teacher' &&
      open &&
      state.program === open.program &&
      (state.series !== kept.series || state.group !== kept.group)
    ) {
      void settings.updateProgram(open.program.title, { series: state.series, group: state.group });
    }
    // Only the player's own moves are stored; the store's changes are followed above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mode, state.series, state.song, state.group]);

  /** Starts a pass's sounds on the audio clock, each at its time, shifted by `shift` seconds from the port's start for a pass. */
  const soundPass = (entries: Entry[], shift: number): Cancel[] =>
    entries.flatMap(({ sound, at }) =>
      sound?.kind === 'note'
        ? [playNote(audioApiPort, instrument.id, sound.midi, at + shift, sound.length)]
        : sound?.kind === 'click'
          ? [playClick(audioApiPort, sound.accent, at + shift)]
          : [],
    );

  // Run the current pass on the audio clock: every sound is started now at its time after the pass's start, and
  // each frame ticks the entries the clock has reached, less the output latency, so a head is lit when it is heard,
  // and moves a song's tape's playhead to the same time.
  useEffect(() => {
    setPlayhead(null);
    setDigit(null);
    const entries = timeline(state, instrument, range);
    // A pass a loop started ahead is taken over when it is this one, and silenced otherwise.
    const early = ahead.current;
    ahead.current = undefined;
    const taken = early?.pass === state.pass && entries.length > 0 ? early : undefined;
    if (early && !taken) early.sounds.forEach((cancel) => cancel());
    if (entries.length === 0) return;
    const now = audioApiPort.now();
    const start = taken?.start ?? now + AUDIO_LEAD;
    const sounds = taken?.sounds ?? soundPass(entries, 0);
    // What the pass's end leads to: a loop's next pass, its sounds started now at this pass's end,
    // a whole pass ahead, so no late frame can delay them.
    const end = entries[entries.length - 1];
    const next = reduce(state, { type: 'tick', entry: end });
    if (next.status === 'playing') {
      const nextStart = start + end.at;
      const nextSounds = soundPass(timeline(next, instrument, range), nextStart - now - AUDIO_LEAD);
      ahead.current = { pass: next.pass, start: nextStart, sounds: nextSounds };
    }
    let ticked = 0;
    const follow = () => {
      const position = audioApiPort.now() - audioApiPort.latency() - start;
      const due = reached(entries, position);
      setPlayhead(playheadAt(state, range, position));
      setDigit(countIn(state, range, position));
      for (; ticked < due; ticked++) dispatch({ type: 'tick', entry: entries[ticked] });
      if (ticked < entries.length) frame = requestAnimationFrame(follow);
    };
    let frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      setPlayhead(null);
      setDigit(null);
      sounds.forEach((cancel) => cancel());
      // A pass left before its end silences the pass it started ahead; one that ended hands it on.
      if (ticked < entries.length && ahead.current) {
        ahead.current.sounds.forEach((cancel) => cancel());
        ahead.current = undefined;
      }
    };
    // A pass starts only when `pass` changes; ticks within it must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pass]);

  // A pass count set mid-pass can make this pass the last: silence the next one, started ahead, before it sounds.
  useEffect(() => {
    const end = timeline(state, instrument, range).at(-1);
    if (!ahead.current || !end || reduce(state, { type: 'tick', entry: end }).status === 'playing') return;
    ahead.current.sounds.forEach((cancel) => cancel());
    ahead.current = undefined;
    // Only a change of the count can end the loop sooner than the pass started ahead expected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.passes]);

  const running = state.status === 'playing';
  // The training program's series: its first while another program is played.
  const series = curriculum.series.find((s) => s.id === state.series) ?? curriculum.series[0];
  const alaCarte = state.mode === 'a-la-carte';
  /** The teacher's program's series played, in its mode. */
  const taught = state.mode === 'teacher' ? state.program?.series.find((s) => s.number === state.series) : undefined;
  /** Whether the learner has marked the place they are on "got it": in the teacher's program, its series in its own progress. */
  const gotIt = taught ? kept.gotIt.includes(taught.number) : isGotIt(stored.gotIt, state);
  /** The group's place in words: a song's after its title, "Frère Jacques · bars 1–2 of 8". */
  const bar = taught
    ? groupInWords(groups, state.group, taught.number)
    : song
    ? `${song.title} · ${groupInWords(groups, state.group).replace(/^B/, 'b')}`
    : groupInWords(groups, state.group, alaCarte ? undefined : series.id);
  const songKey = songKeyOf(state);
  // The Key chip steps on through the keys in which the song fits.
  const fitting = useMemo(() => songKeys(song?.id ?? null, instrument, partRange), [song, instrument, partRange]);
  const nextKey = fitting[(fitting.indexOf(songKey) + 1) % fitting.length];
  /** Out of the scale card into its series from its first group, which the player follows. */
  const startSeries = () => {
    setCard(undefined);
    if (card !== undefined) void settings.update({ series: card, song: null, group: 0 });
  };
  const into = state.mode === 'program' ? nextGroup(state.series, state.group, groups.length, state.song ?? undefined) : undefined;
  /** Whether a series of the teacher's program after the one played fits the instrument, for Next to go on to. */
  const laterFits = fit.slice(fit.findIndex((f) => f.number === state.series) + 1).some((f) => f.reason === null);
  /** The program's last group, or the teacher's program's last that fits: Next has nowhere to go. */
  const atEnd = taught ? state.group + 1 >= groups.length && !laterFits : !alaCarte && !into;
  /** Next: on to the next group, except into a series a scale card comes before, which goes through the card. */
  const next = () => {
    if (into && into.series !== state.series && cardBefore(into.series, range)) {
      dispatch({ type: 'pause' });
      setCard(into.series);
    } else dispatch({ type: 'next' });
  };
  /**
   * A place chosen in the dropdown: paused, on to its first group, which the player follows — through the scale card
   * where one comes before it, as Next goes. The song's key and part are kept.
   */
  const goToPlace = (place: Place) => {
    dispatch({ type: 'pause' });
    if (!place.song && cardBefore(place.series, range)) setCard(place.series);
    else {
      // The top line's dropdown is there while a card is open: a place chosen from it leaves the card.
      setCard(undefined);
      void settings.update({ series: place.series, song: place.song ?? null, group: 0 });
    }
  };
  /** In a song, the bar the playhead is in (from 0), the bar the pass starts from through its count-in; else none. */
  const barHeard = () =>
    song && playhead !== null ? Math.max(state.from, Math.floor(playhead / phrase.time.beats)) : undefined;
  const replayNote = (cursor: Cursor) => {
    dispatch({ type: 'replayNote', cursor });
    playNote(audioApiPort, instrument.id, soundAt(state, range, cursor));
  };
  /** A new seed for New: two seeds can draw the same exercise, so draw again (a bounded few times) until it differs. */
  const newExercise = () => {
    const shown = JSON.stringify(groups);
    let seed = newSeed();
    for (let i = 0; i < 20 && JSON.stringify(playerGroups({ ...state, seed }, range)) === shown; i++) seed = newSeed();
    dispatch({ type: 'newSeed', seed });
  };
  const nextPasses = PASS_COUNTS[(PASS_COUNTS.indexOf(state.passes) + 1) % PASS_COUNTS.length];
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length];
  /**
   * Opens the settings popup, the instruments or the places by `show`. In landscape they open one at a time, over a
   * stopped screen: opening one pauses and closes any other.
   */
  const openList = (show: () => void) => {
    if (wide) {
      dispatch({ type: 'pause' });
      closeSheet();
    }
    show();
  };
  /** Closes the sheet or the popup, whichever is open, leaving the place where it was. */
  const closeSheet = () => {
    setMenuOpen(false);
    setChoosingInstrument(false);
    setChoosingPlace(false);
    setPlacesShown(false);
  };
  /** Closes the popup as the pack screen is opened from it, to be open again on the way back. */
  const leaveForPacks = () => {
    closeSheet();
    backToPopup.current = true;
  };
  /** Opens the settings popup on the tab given, else on the one last shown. */
  const openSettings = (on?: Tab) =>
    openList(() => {
      if (on) setTab(on);
      setMenuOpen(true);
    });

  // The screen's parts, laid out as a column in portrait and by the landscape regions in a wide window.
  // In landscape the gear, on the one top line, opens the settings popup.
  const menuButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      accessibilityState={{ expanded: menuOpen }}
      onPress={() => (menuOpen ? closeSheet() : openSettings())}
      style={[styles.menuButton, wide && styles.compactButton]}>
      <SvgXml testID="gear" xml={GEAR_SVG} width={GEAR_PIXELS} height={GEAR_PIXELS} />
    </Pressable>
  );
  // The series' title, and its words read with it on the dropdown. À la carte's is its exercise in the Series tab's
  // words, the sequence then the rhythm (session 125, the operator's choice over the pack's name): by default
  // "Chromatic sequence · 4 beamed eighths". It opens the Series tab's rows.
  const titleWords = taught
    ? taught.kind === 'bars'
      ? 'a bar at a time'
      : 'two bars at a time'
    : song
    ? `The song after series ${series.id}: play its melody, in ${songKey} major`
    : paramsInWords(alaCarte ? stored.alaCarte : series.params);
  const exercise = titleWords.charAt(0).toUpperCase() + titleWords.slice(1);
  // A teacher's program's series by the program's title, its number and its name (session 130).
  const taughtTitle = taught && `${state.program!.title} ${taught.number} · ${taught.name}`;
  const title = taughtTitle || (song ? song.title : alaCarte ? exercise : `Series ${series.id} · ${series.name}`);
  // The short title, on the top line's dropdown.
  const shortTitle = taughtTitle || (song ? song.title : alaCarte ? exercise : `S${series.id} · ${series.name}`);
  // The app's icon, which opens the settings popup on its About tab (session 117, the operator's choice).
  const appIcon = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="About"
      accessibilityHint="Opens about the trainer"
      accessibilityState={{ expanded: menuOpen && tab === 'About' }}
      onPress={() => openSettings('About')}
      style={[styles.iconButton, wide && styles.compactButton]}>
      <SvgXml
        testID="app-icon"
        xml={APP_ICON_SVG}
        width={wide ? APP_ICON_COMPACT_PIXELS : APP_ICON_PIXELS}
        height={wide ? APP_ICON_COMPACT_PIXELS : APP_ICON_PIXELS}
      />
    </Pressable>
  );
  // The series' dropdown in the description's place (session 116): its short title. The bars are off the screen (the
  // operator's choice), read with it as its value. It opens the program's series and songs; à la carte, its exercise,
  // which opens the exercise's rows on the settings popup's Series tab.
  const seriesDropdown = (
    <Pressable
      testID="series-dropdown"
      accessibilityRole="button"
      accessibilityValue={{ text: bar }}
      accessibilityLabel={alaCarte ? `Exercise: ${title}` : `Place: ${bar}`}
      accessibilityHint={
        alaCarte ? "Opens the exercise's rows" : taught ? "Opens the teacher's program's series" : "Opens the program's series and songs"
      }
      accessibilityState={{ expanded: alaCarte ? menuOpen && tab === 'Series' : choosingPlace }}
      onPress={alaCarte ? () => openSettings('Series') : () => openList(() => setChoosingPlace(true))}
      style={[styles.seriesDropdown, wide && styles.seriesCompact]}>
      <Text testID="series" numberOfLines={1} style={styles.seriesText}>
        {shortTitle}
      </Text>
      <Text style={styles.seriesText}>▾</Text>
    </Pressable>
  );
  const instrumentChip = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Instrument: ${choice.name}`}
      accessibilityState={{ expanded: choosingInstrument }}
      onPress={() => (choosingInstrument ? setChoosingInstrument(false) : openList(() => setChoosingInstrument(true)))}
      style={[styles.chip, wide && styles.chipCompact]}>
      <Text style={styles.chipText}>{choice.name} ▾</Text>
    </Pressable>
  );
  // The metronome beside the instrument: it governs every click, clicking the count-in and the bars' beats while on, nothing while off.
  const metronome = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state.click ? 'Metronome on' : 'Metronome off'}
      accessibilityState={{ selected: state.click }}
      onPress={() => void settings.update({ click: !state.click })}
      style={[styles.metronome, wide && styles.compactButton]}>
      <SvgXml testID="metronome" xml={metronomeSvg(state.click)} width={METRONOME_PIXELS} height={METRONOME_PIXELS} />
    </Pressable>
  );
  // While the scale card is open, Next moves on from it, in Got it's place.
  const nextChip = card !== undefined && <Chip label="Next" name="Next" compact={wide} onPress={startSeries} />;
  // Got it marks the place the learner is on: a check mark, light grey until it is marked, blue-green once it is.
  const gotItChip = card === undefined && !alaCarte && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Got it"
      accessibilityHint={gotIt ? undefined : 'Marks this place got'}
      accessibilityState={{ selected: gotIt }}
      onPress={() => {
        if (gotIt) return;
        if (taught && open) void settings.updateProgram(open.program.title, { gotIt: [...kept.gotIt, taught.number] });
        else void settings.update({ gotIt: [...stored.gotIt, { series: state.series, song: state.song ?? null }] });
      }}
      style={[styles.chipIcon, wide && styles.compactButton]}>
      <SvgXml testID="got-it" xml={gotItSvg(gotIt)} width={GOT_IT_PIXELS} height={GOT_IT_PIXELS} />
    </Pressable>
  );
  const newChip = alaCarte && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New"
      accessibilityHint="A new exercise of the same parameters"
      onPress={newExercise}
      style={[styles.chip, wide && styles.chipCompact]}>
      <Text style={styles.chipText}>New</Text>
    </Pressable>
  );
  // A song's key, stepping on with a tap and kept.
  const songChips = song && (
    <Chip label={`Key: ${songKey}`} compact={wide} onPress={() => void settings.update({ songKey: nextKey })} />
  );
  // The instruments and Touch; Touch's own choices are the settings popup's General tab's (session 117).
  const instrumentList = choosingInstrument && (
    <View style={styles.list}>
      {CHOICES.map((i) => (
        <ListItem
          key={i.id}
          label={i.name}
          selected={i.id === stored.instrument}
          onPress={() => {
            setChoosingInstrument(false);
            void settings.update({ instrument: i.id });
          }}
        />
      ))}
    </View>
  );
  const scaleCard = card !== undefined && (
    <ScaleCard
      notation={notation}
      stemPlace={stemPlace}
      instrument={instrument}
      series={card}
      range={range}
      speed={state.speed}
      // In landscape the card fills the window.
      width={(regions ? (view ?? windowSize).width : column) - 2 * PAD}
      unit={unit}
      onStart={startSeries}
    />
  );
  // A song: its melody on the tape, run past a fixed playhead, the count-in digit over the line.
  const tapeWidth = regions ? regions.staff.width : column;
  const songTape = song && (
    <View style={{ width: tapeWidth }}>
      <Tape
        notation={notation}
        phrase={phrase}
        spacing={spacing}
        stemPlace={stemPlace}
        surface={SURFACE}
        scale={unit}
        width={tapeWidth}
        playhead={playhead}
        cursor={state.head}
      />
      {digit && (
        <View pointerEvents="none" style={styles.digitBox}>
          <CountInDigit {...digit} left={0} width={tapeWidth} height={measure.height} />
        </View>
      )}
    </View>
  );
  // Every staff at one scale: a group wider than the column scrolls sideways.
  const staves = songTape || (
    // In portrait as tall as the staff, so the score's room centres it (session 116).
    <ScrollView horizontal style={!wide && styles.stavesFit} contentContainerStyle={styles.measureRow}>
      <View testID="measure-box" style={[styles.measure, wide && styles.measureWide]}>
        <View>
          {/* Only the drawn measure takes the tap, so a tap's x is from the measure's left. The note sounds on the
              touch's down: taken on the release, the finger's whole stay on the glass was on the tap to sound. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${bar}: tap a note to hear it`}
            onPressIn={(e) => tapX(e, (x) => replayNote(measure.noteAt(x)))}>
            {/* A head is lit in its note's time, in Listen and in Your turn. */}
            <SvgXml testID="measure" xml={measure.svg(state.head)} width={measure.width} height={measure.height} />
          </Pressable>
          {/* The count-in digit over the bars. */}
          {digit && (
            <View pointerEvents="none" style={styles.digitBox}>
              <CountInDigit {...digit} left={0} width={measure.width} height={measure.height} />
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
  // The Listen/Your turn toggle changes the pass at a tap (session 116): music playing plays on, the other pass from
  // its count-in; stopped, it stays stopped, and Play plays the pass chosen.
  const other = practice(reduce(state, { type: 'togglePass' })).words;
  // In Pluck and Strum on the NoteComb, until the first pull since the screen opened, the line says how to play it.
  const howTo = combMode === 'strum' ? STRUM_HOW : PULL_HOW;
  const said = combRoom && pulls && !pulledOnce && state.status !== 'touch' ? howTo : words;
  const togglePass = () => {
    dispatch({ type: 'togglePass' });
    if (running) dispatch({ type: 'play' });
  };
  const passToggle = <PassToggle phase={pass.phase} onToggle={togglePass} />;
  const instruction = (
    <Pressable accessibilityRole="button" accessibilityLabel={said} accessibilityHint={`Changes to ${other}`} onPress={togglePass}>
      <Text testID="instruction" style={styles.instruction}>{said}</Text>
    </Pressable>
  );
  /** Leaves presentation mode for the stopped screen, pausing what plays. */
  const leavePresentation = () => {
    dispatch({ type: 'pause' });
    setPresentation(false);
  };
  // Presentation mode's one top line (session 116, frames 4 and 5): its exit, Passes, Back, Play/Pause and Next, then
  // the Listen/Your turn toggle. Pause stays in presentation mode; only the exit leaves it.
  const playingLine = (
    <View testID="playing-line" style={styles.playingLine}>
      <PresentRound label="Leave presentation mode" xml={EXIT_SVG} testID="present-exit" main onPress={leavePresentation} />
      <PresentRound
        label={`Passes: ${passesCaption(state.passes)}`}
        xml={transportIconSvg('passes', state.passes !== null ? '#ffffff' : '#1d1f22')}
        testID="present-passes"
        on={state.passes !== null}
        onPress={() => dispatch({ type: 'setPasses', passes: nextPasses })}
      />
      <PresentRound
        label="Back"
        hint="Hold to go to the first bars"
        xml={transportIconSvg('back', '#1d1f22')}
        testID="present-back"
        onPress={() => dispatch({ type: 'back', bar: barHeard() })}
        onLongPress={() => dispatch({ type: 'toStart' })}
      />
      <PresentRound
        label={running ? 'Pause' : 'Play'}
        xml={transportIconSvg(running ? 'pause' : 'play', '#ffffff')}
        testID={running ? 'present-pause' : 'present-play'}
        main
        on
        onPress={() => dispatch({ type: running ? 'pause' : 'play' })}
      />
      <PresentRound
        label="Next"
        xml={transportIconSvg('next', '#1d1f22')}
        testID="present-next"
        disabled={atEnd}
        onPress={next}
      />
      <View style={styles.playingSpace} />
      {passToggle}
    </View>
  );
  const fingeringPicture = (
    <View style={styles.fingering}>
      <SvgXml
        testID="fingering"
        accessibilityLabel={
          instrument.template === 'fretboard'
            ? `${instrument.name} fretboard: in Listen the string and fret of the note heard are marked`
            : instrument.template === 'holes'
              ? `${instrument.name} holes: in Listen the holes covered for the note heard are marked`
              : `${instrument.name} keyboard: in Listen the key of the note heard is filled and outlined`
        }
        xml={fingering}
        width={fingeringWidth}
        height={fingeringWidth * aspect(fingering)}
      />
    </View>
  );
  // With Touch chosen, the NoteComb in the fingering picture's place in portrait, across the whole column; in landscape,
  // the word to turn the phone.
  const touchPicture = touchXml ? (
    <View style={styles.noteComb}>
      {/* The view takes every finger's touch itself, not the drawings in it. It claims
          the touch it starts and keeps it until the finger lifts, the scroll view round the screen blocked from taking
          it, so a pull up or down the comb is never cancelled before it has pulled (session 118). */}
      <View
        testID="noteComb"
        style={combStill}
        pointerEvents="box-only"
        onStartShouldSetResponder={() => true}
        onResponderGrant={() => true}
        onResponderTerminationRequest={() => false}
        onTouchStart={fingers('down')}
        onTouchMove={fingers('move')}
        onTouchEnd={fingers('up')}
        onTouchCancel={fingers('up')}
        {...(Platform.OS === 'web' && {
          onPointerDown: mouse('down'),
          onPointerMove: mouse('move'),
          onPointerUp: mouse('up'),
          onPointerCancel: mouse('up'),
        })}>
        <SvgXml
          testID="touch"
          accessibilityLabel="Touch: thirty note hexagons, F sharp 3 to B 5, climbing a staff in five rows of six"
          xml={touchXml}
          width={combWidth}
          height={combWidth * aspect(touchXml)}
        />
        {/* The marks over the drawing, the same frame and size; the view above takes their touches. */}
        <SvgXml
          testID="touch-marks"
          style={styles.touchMarks}
          xml={marksXml!}
          width={combWidth}
          height={combWidth * aspect(touchXml)}
        />
      </View>
    </View>
  ) : (
    <Text testID="touch-turn" style={[styles.instruction, styles.fingering]}>
      Turn the phone to portrait to play Touch
    </Text>
  );
  const stripPicture = touch ? touchPicture : fingeringPicture;
  const transport = (
    <View style={wide ? styles.transportColumn : [styles.transport, combRoom && styles.transportSmall]}>
      {/* The pass is the top line's toggle since session 116, in portrait and in landscape. */}
      <TransportButton
        label={`Passes: ${passesCaption(state.passes)}`}
        icon="passes"
        caption={passesCaption(state.passes)}
        on={state.passes !== null}
        small={combRoom}
        onPress={() => dispatch({ type: 'setPasses', passes: nextPasses })}
      />
      <TransportButton
        label="Back"
        hint="Hold to go to the first bars"
        icon="back"
        caption="Back"
        small={combRoom}
        onPress={() => dispatch({ type: 'back', bar: barHeard() })}
        onLongPress={() => dispatch({ type: 'toStart' })}
      />
      <TransportButton
        label={running ? 'Pause' : 'Play'}
        icon={running ? 'pause' : 'play'}
        caption={running ? 'Pause' : 'Play'}
        large={!wide}
        small={combRoom}
        onPress={() => dispatch({ type: running ? 'pause' : 'play' })}
      />
      <TransportButton label="Next" icon="next" caption="Next" disabled={atEnd} small={combRoom} onPress={next} />
      <TransportButton
        label={`Speed ${state.speed}x`}
        glyph={`${state.speed}x`}
        caption="Speed"
        small={combRoom}
        onPress={() => void settings.update({ speed: nextSpeed })}
      />
    </View>
  );
  /** A series of the teacher's program chosen: paused, on to its first group, which the player follows. */
  const goToSeries = (number: number) => {
    dispatch({ type: 'pause' });
    if (open) void settings.updateProgram(open.program.title, { series: number, group: 0 });
  };
  /** What a series too wide for the instrument says, short in the dropdown and saying what to do on the Series tab. */
  const tooWide = `Too wide for ${touch ? 'Touch' : `the ${choice.name.toLowerCase()}`}`;
  /**
   * The teacher's program's series (session 130, frames 3 and 4 of docs/planning/mockups/program-files.svg), by number
   * and name, the current one marked and a check on each got; one too wide for the instrument grey, with why, and not
   * chosen. In the dropdown they come under the program's title, and a last line opens the Series tab.
   */
  const seriesList = (inDropdown: boolean) =>
    taught &&
    open && [
      inDropdown && (
        <View key="heading" style={[styles.listItem, styles.programHeading]}>
          <Text style={[styles.listText, styles.listTextSelected]}>{open.program.title}</Text>
          <Text style={styles.programNote}>a teacher's program</Text>
        </View>
      ),
      ...open.program.series.map((s, i) => (
        <ListItem
          key={s.number}
          label={`${s.number} · ${s.name}`}
          selected={s.number === taught.number}
          marked={kept.gotIt.includes(s.number)}
          note={fit[i]?.reason ? (inDropdown ? tooWide : `${tooWide}: choose another instrument`) : undefined}
          blue
          onPress={() => {
            setChoosingPlace(false);
            setPlacesShown(false);
            goToSeries(s.number);
          }}
        />
      )),
      inDropdown && (
        <Pressable
          key="change"
          accessibilityRole="button"
          accessibilityLabel={`Training program, ${open.program.title} or À la carte: change on the Series tab`}
          onPress={() => {
            setChoosingPlace(false);
            openSettings('Series');
          }}
          style={[styles.listItem, styles.programChange]}>
          <Text style={styles.programNote}>Training program, {open.program.title} or À la carte:</Text>
          <Text style={[styles.programNote, styles.webLink]}>change on the Series tab ›</Text>
        </Pressable>
      ),
    ];
  // The program's places, the current one marked; or the teacher's program's series.
  const placeList = seriesList(true) || PLACES.map((place) => (
    <ListItem
      key={placeLabel(place)}
      label={placeLabel(place)}
      selected={place.series === state.series && (place.song ?? null) === (state.song ?? null)}
      marked={isGotIt(stored.gotIt, place)}
      onPress={() => {
        // The list folds, and the popup it may be in stays open.
        setChoosingPlace(false);
        setPlacesShown(false);
        goToPlace(place);
      }}
    />
  ));
  // In portrait the places open over the screen; a press outside the list closes it. In landscape they open in the sheet.
  const places = (
    <Modal transparent visible={choosingPlace && !wide} animationType="none" onRequestClose={() => setChoosingPlace(false)}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the places"
          onPress={() => setChoosingPlace(false)}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.places, { width: Math.min(column, COLUMN_PIXELS) - 2 * PAD }]}>
          <ScrollView>{placeList}</ScrollView>
        </View>
      </View>
    </Modal>
  );
  // The settings popup (session 117, docs/planning/mockups/settings-tabs.svg as the operator approved it): large tabs,
  // General, Series, Progress and About, each its groups of option buttons between rules. A choice is stored at once
  // and shown chosen, the popup staying open; its ✕, a press outside it or the back button closes it. In portrait the
  // title and ✕ head the tabs; in landscape the tabs and ✕ share one line.
  const current = PLACES.find((p) => p.series === state.series && (p.song ?? null) === (state.song ?? null));
  const currentLabel = taught ? `${taught.number} · ${taught.name}` : current ? placeLabel(current) : bar;
  const placeGroup = (
    <OptionGroup label="Place" under={`${bar} · ${titleWords}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${taught ? 'Series' : 'Series and songs'}: ${currentLabel}`}
        accessibilityState={{ expanded: placesShown }}
        onPress={() => setPlacesShown(!placesShown)}
        style={styles.dropdown}>
        <Text numberOfLines={1} style={[styles.listText, styles.dropdownText]}>
          {currentLabel}
        </Text>
        <Text style={styles.listText}>▾</Text>
      </Pressable>
      {placesShown && <View style={styles.popupList}>{seriesList(false) || placeList}</View>}
    </OptionGroup>
  );
  const tabBody =
    tab === 'General' ? (
      <GeneralGroups onLeave={leaveForPacks} />
    ) : tab === 'Series' ? (
      <Groups>
        <PractiseGroup />
        {alaCarte ? rowGroups(pack, own, stored.alaCarte, instrument.keys, leaveForPacks) : placeGroup}
        <TeacherProgramGroup />
      </Groups>
    ) : tab === 'Progress' ? (
      <ProgressGroups onGo={goToPlace} />
    ) : (
      // The icon large enough to show the mortarboard and its tassels, beamed notes, then the About page's words.
      <View style={styles.aboutBody}>
        <View style={styles.aboutIcon}>
          <SvgXml testID="about-icon" xml={APP_ICON_SVG} width={ABOUT_ICON_PIXELS} height={ABOUT_ICON_PIXELS} />
        </View>
        <AboutText />
      </View>
    );
  const tabBar = (
    <View testID="tabs" accessibilityRole="tablist" style={[styles.tabs, wide && styles.tabsWide]}>
      {TABS.map((t) => (
        <Pressable
          key={t}
          accessibilityRole="tab"
          accessibilityLabel={t}
          accessibilityState={{ selected: t === tab }}
          onPress={() => setTab(t)}
          style={[styles.tab, t === tab && styles.tabOn]}>
          <Text style={[styles.tabText, t === tab && styles.tabTextOn]}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
  const closePopup = (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={closeSheet} style={styles.sheetClose}>
      <Text style={styles.glyph}>✕</Text>
    </Pressable>
  );
  const popup = (
    <Modal transparent visible={menuOpen} animationType="none" onRequestClose={closeSheet}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the settings"
          onPress={closeSheet}
          style={StyleSheet.absoluteFill}
        />
        <View
          testID="popup"
          style={[
            styles.popup,
            { width: wide ? windowSize.width - 3 * PAD : Math.min(windowSize.width, COLUMN_PIXELS) - 2 * PAD },
            wide && styles.popupWide,
          ]}>
          {wide ? (
            <View style={styles.popupHeader}>
              {tabBar}
              {closePopup}
            </View>
          ) : (
            <>
              <View style={styles.sheetHeader}>
                <Text testID="popup-title" style={styles.popupTitle}>
                  Settings
                </Text>
                {closePopup}
              </View>
              {tabBar}
            </>
          )}
          <ScrollView testID={`tab-${tab.toLowerCase()}`} contentContainerStyle={styles.tabBody}>
            {tabBody}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (regions) {
    const { topBar, transport: side } = regions;
    // The one sheet and what is open in it: the instruments or the program's places. The settings are the popup's.
    const [sheetTitle, sheetBody] = choosingInstrument
      ? ['Instrument', instrumentList]
      : choosingPlace
        ? ['Places', placeList]
        : [undefined, undefined];
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.wide} onLayout={(e) => setView(e.nativeEvent.layout)}>
          {card !== undefined ? (
            // The scale card fills the window; its own start moves on from it.
            <ScrollView contentContainerStyle={styles.cardWide}>{scaleCard}</ScrollView>
          ) : (
            <>
              <View style={{ width: topBar.width }}>
                {/* One line (session 116, frame 7): the icon, the series and the toggle, then the gear, the instrument,
                    Key, Got it or New and the Metronome, scrolling sideways with the mark where it is wider. */}
                <ChipsScroll testID="top-bar" style={{ height: topBar.height, flexGrow: 0 }} contentContainerStyle={styles.topBar}>
                  {appIcon}
                  {seriesDropdown}
                  {passToggle}
                  {saysHow && instruction}
                  <View style={styles.divider} />
                  {menuButton}
                  {instrumentChip}
                  {songChips}
                  {gotItChip}
                  {newChip}
                  {metronome}
                </ChipsScroll>
                {/* The Play Area (session 125): the staff, or a song's tape, the margin and the strip, centred. */}
                <View testID="play-area" style={{ height: room.height, paddingTop: area.top }}>
                  <ScrollView
                    testID="score"
                    style={{ height: scorePixels, flexGrow: 0 }}
                    contentContainerStyle={styles.stavesWide}>
                    {staves}
                  </ScrollView>
                  <View testID="play-area-margin" style={{ height: area.margin }} />
                  <View style={[styles.strip, styles.stripWide, { height: instrumentPixels }]}>{stripPicture}</View>
                </View>
              </View>
              <View style={{ width: side.width }}>{transport}</View>
            </>
          )}
          {/* The sheet from the right over the stopped screen, the transport too (the mockup's frame 10). */}
          {sheetTitle && (
            <>
              <View style={styles.scrim} />
              <View testID="sheet" style={[styles.sheet, { width: (view ?? windowSize).width * SHEET_SHARE }]}>
                <View style={styles.sheetHeader}>
                  <Text testID="sheet-title" style={styles.sheetTitle}>
                    {sheetTitle}
                  </Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={closeSheet} style={styles.sheetClose}>
                    <Text style={styles.glyph}>✕</Text>
                  </Pressable>
                </View>
                <ScrollView>{sheetBody}</ScrollView>
              </View>
            </>
          )}
        </View>
        {places}
        {popup}
      </SafeAreaView>
    );
  }

  // The top line (session 116): the app's icon, the series' dropdown in the description's place, and the toggle.
  const topLine = (
    <View testID="top-line" style={styles.topLine}>
      {appIcon}
      {seriesDropdown}
      {passToggle}
    </View>
  );
  // The gear, first on the chips line, opens the settings popup.
  const gear = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      accessibilityState={{ expanded: menuOpen }}
      onPress={() => (menuOpen ? closeSheet() : openSettings())}
      style={styles.chipIcon}>
      <SvgXml testID="gear" xml={GEAR_SVG} width={GEAR_PIXELS} height={GEAR_PIXELS} />
    </Pressable>
  );

  // The Play Area in portrait (session 125): the score, the margin and the instrument (the instruction's line over it
  // where it shows), the block centred in its room; taller than the room, at the least margin, the screen scrolls.
  const playAreaView = (
    <View testID="play-area" style={{ minHeight: room.height, paddingTop: area.top }}>
      <View testID="score">{staves}</View>
      <View testID="play-area-margin" style={{ height: area.margin }} />
      <View>
        {saysHow && <View style={styles.instructionRow}>{instruction}</View>}
        {stripPicture}
      </View>
    </View>
  );

  return (
    // With no native header, the screen keeps itself clear of the status bar, a notch and the home indicator.
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.screen} onLayout={(e) => setView(e.nativeEvent.layout)}>
        {presenting ? (
          // Presentation mode (sessions 110 and 116): its one line, then the Play Area (session 125).
          <View style={[styles.column, { width: column }]}>
            {playingLine}
            {playAreaView}
          </View>
        ) : (
          <View style={[styles.column, { width: column }]}>
            <View>
              {topLine}
              {/* The chips on one line (session 116): the gear, the instrument, a song's Key, Got it (or New, or a
                  card's Next) and the Metronome, scrolling sideways with a mark on the right where it is wider. */}
              <ChipsScroll testID="chips" style={styles.chipsLine} contentContainerStyle={styles.chipsRow}>
                {gear}
                {instrumentChip}
                {songChips}
                {gotItChip}
                {nextChip}
                {newChip}
                {metronome}
              </ChipsScroll>
              {instrumentList}
            </View>

            {card !== undefined ? (
              scaleCard
            ) : (
              <>
                {/* The Play Area between the chips line and the transport (session 125, the operator's choice). */}
                {playAreaView}
                {transport}
              </>
            )}
          </View>
        )}
      </ScrollView>
      {places}
      {popup}
    </SafeAreaView>
  );
}

/**
 * A line of chips scrolling sideways (session 116): where it is wider than its room and not scrolled to its end, the
 * chips fade under white at the right edge with an ellipsis over them, so it is plain that the line goes on.
 */
function ChipsScroll({
  testID,
  style,
  contentContainerStyle,
  children,
}: {
  testID: string;
  style: StyleProp<ViewStyle>;
  contentContainerStyle: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [room, setRoom] = useState({ width: 0, content: 0, x: 0 });
  const more = room.content - room.x > room.width + 1;
  return (
    <View>
      <ScrollView
        testID={testID}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          setRoom((r) => ({ ...r, width }));
        }}
        onContentSizeChange={(content) => setRoom((r) => ({ ...r, content }))}
        onScroll={(e) => {
          const x = e.nativeEvent.contentOffset.x;
          setRoom((r) => ({ ...r, x }));
        }}
        style={style}
        contentContainerStyle={contentContainerStyle}>
        {children}
      </ScrollView>
      {more && (
        <View testID={`${testID}-more`} pointerEvents="none" style={styles.chipsMore}>
          <SvgXml xml={CHIPS_FADE_SVG} width={52} height="100%" style={StyleSheet.absoluteFill} />
          <Text style={styles.chipsMoreText}>…</Text>
        </View>
      )}
    </View>
  );
}

/**
 * The Listen/Your turn toggle (session 116): two halves, an ear and a hand, the pass on filled dark. A tap on the
 * other half changes the pass; a tap on the half on changes nothing.
 */
function PassToggle({ phase, onToggle }: { phase: 'listen' | 'your-turn'; onToggle: () => void }) {
  return (
    <View testID="pass-toggle" style={styles.toggle}>
      {(['listen', 'your-turn'] as const).map((half) => {
        const on = half === phase;
        const name = half === 'listen' ? 'Listen' : 'Your turn';
        return (
          <Pressable
            key={half}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityHint={on ? undefined : `Changes to ${name}`}
            accessibilityState={{ selected: on }}
            onPress={on ? undefined : onToggle}
            style={[styles.toggleHalf, on && styles.toggleOn]}>
            <SvgXml
              testID={`pass-${half}`}
              xml={transportIconSvg(half === 'listen' ? 'listen' : 'turn', on ? '#ffffff' : TOGGLE_OFF)}
              width={TOGGLE_ICON_PIXELS}
              height={TOGGLE_ICON_PIXELS}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/** A round of presentation mode's top line (session 116): an icon in a circle, 40 across for the main ones, else 36. */
function PresentRound({
  label,
  hint,
  xml,
  testID,
  main = false,
  on = false,
  disabled = false,
  onPress,
  onLongPress,
}: {
  label: string;
  hint?: string;
  xml: string;
  testID: string;
  main?: boolean;
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const pixels = main ? PRESENT_MAIN_PIXELS : PRESENT_ROUND_PIXELS;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.round,
        { width: pixels, height: pixels, borderRadius: pixels / 2 },
        on && styles.roundOn,
        disabled && styles.disabled,
      ]}>
      <SvgXml testID={testID} xml={xml} width={pixels / 2} height={pixels / 2} />
    </Pressable>
  );
}

/**
 * The à la carte rows, the settings popup's Series tab's groups (session 117): the notation, the sequence, the rhythm
 * and the note count with the bar it makes. The rhythm is a note value, every note of the bar alike, or one of the
 * later series' rhythm types, a 4/4 bar whose note count is fixed. Each change is stored, and the screen follows it.
 * `keys` are the instrument's beginner keys, each offering its scale and random notes from it; `onLeave` is called as
 * the pack screen is opened.
 */
function rowGroups(
  pack: Pack,
  own: readonly Pack[],
  params: ExerciseParams,
  keys: string[],
  onLeave: () => void,
): ReactNode[] {
  const change = (next: Partial<ExerciseParams>) => void settings.update({ alaCarte: { ...params, ...next } });
  const count = params.notesPerMeasure;
  // Every note of the bar alike: the note count may change.
  const uniform = params.rhythmType === 'uniform';
  const base = RHYTHMS.find(([r]) => r === params.rhythm)![2];
  const time = barTime(count, base);
  return [
    <OptionGroup key="notation" label="Notation">
      {/* The bundled packs, then the learner's own, opened from a file or loaded by URL. */}
      {[...BUNDLED_PACKS, ...own].map((p) => (
        <Chip key={p.url} label={p.manifest.name} selected={p.url === pack.url} onPress={() => void packs.choose(p)} />
      ))}
      <Chip
        label="Open or load…"
        onPress={() => {
          onLeave();
          router.push('/pack');
        }}
      />
    </OptionGroup>,
    <OptionGroup key="sequence" label="Sequence">
      {SEQUENCES.map(([value, label]) => (
        <Chip
          key={value}
          label={label}
          selected={params.sequenceType === value}
          onPress={() => change({ pitchDomain: 'chromatic', sequenceType: value })}
        />
      ))}
      {keys.flatMap((key) =>
        KEY_SEQUENCES.map(([value, words]) => (
          <Chip
            key={`${key} ${value}`}
            label={`${key} major ${words}`}
            selected={params.sequenceType === value && params.key === key}
            onPress={() => change({ pitchDomain: 'scale', sequenceType: value, key })}
          />
        )),
      )}
    </OptionGroup>,
    <OptionGroup key="rhythm" label="Rhythm">
      {RHYTHMS.map(([value, label]) => (
        <Chip
          key={value}
          label={label}
          selected={uniform && params.rhythm === value}
          onPress={() => change({ rhythm: value, rhythmType: 'uniform' })}
        />
      ))}
      {RHYTHM_TYPES.map(([value, label]) => (
        <Chip
          key={value}
          label={label}
          selected={params.rhythmType === value}
          onPress={() => change({ notesPerMeasure: 4, rhythm: 'quarter', rhythmType: value })}
        />
      ))}
    </OptionGroup>,
    <OptionGroup key="count" label="Note count">
      <Chip
        label="−"
        name="Fewer notes"
        disabled={!uniform || count <= 1}
        onPress={() => change({ notesPerMeasure: count - 1 })}
      />
      <Text style={styles.count} accessibilityLabel={`Note count: ${count}`}>
        {count}
      </Text>
      <Chip
        label="+"
        name="More notes"
        disabled={!uniform || count >= 8}
        onPress={() => change({ notesPerMeasure: count + 1 })}
      />
      <Text style={styles.rowNote}>
        = one {time.beats}/{time.beatUnit} bar
      </Text>
    </OptionGroup>,
  ];
}

/** The scale card's tonic, the scale's first note. */
const TONIC: Cursor = { bar: 0, note: 0 };

/**
 * The scale card, on the way into a series a card comes before (1, C major,
 * and 8, chromatic): the series' scale from C4, drawn no smaller than the
 * practice measure, as one bar where that fits the card's width and else as
 * the whole-scale series' bars of four quarters, one above the other, a lone
 * upper C a whole note; played when the card opens and again on request, the
 * band following each note as it is heard and back on the tonic at the end;
 * a tap on a note plays it. Grown into the key lesson: the scale drawn with
 * the pack's clef and key signature, and under it the same tune, Frère
 * Jacques' first four bars, in the key and in the instrument's key after it
 * (keyLesson), each with its signature; a tap on either stops the scale and
 * plays that tune from its start.
 */
function ScaleCard({
  notation,
  stemPlace,
  instrument,
  series,
  range,
  speed,
  width,
  unit,
  onStart,
}: {
  notation: Notation;
  stemPlace: StemPlace | undefined;
  instrument: Instrument;
  /** The series the card leads into. */
  series: number;
  range: PitchRange;
  speed: Speed;
  /** The card's width, which the staff takes edge to edge. */
  width: number;
  /** The practice measure's pixels per staff unit: the scale is drawn at no less. */
  unit: number;
  onStart: () => void;
}) {
  const { params } = curriculum.series.find((s) => s.id === series)!;
  const major = params.pitchDomain === 'scale';
  const tonic = params.key ?? 'C';
  const name = major ? `${tonic} major scale` : 'chromatic scale';
  // The run the card leads into: its series up to the one before the next card's, or the last.
  const ids = curriculum.series.map((s) => s.id);
  let last = ids.indexOf(series);
  while (last + 1 < ids.length && !cardBefore(ids[last + 1], range)) last++;
  // The scale's phrase, one bar or its bars of four, and each bar's drawing, a line of its own.
  const { phrase, lines } = useMemo(() => {
    const scale = cardBefore(series, range)!;
    // At the practice measure's size, or the card's width where a bar of four is wider still.
    const draw = (p: Phrase, b: number) =>
      staffMeasure(notation, { ...p, bars: [p.bars[b]] }, stemPlace, (aspect, units) => {
        const px = Math.min(units * unit, width);
        return { width: px, height: px * aspect };
      });
    // One bar where it fits at the practice measure's size, unclamped.
    const one = staffMeasure(notation, scale, stemPlace, (aspect, units) => ({ width: units * unit, height: units * unit * aspect }));
    if (one.width <= width) return { phrase: scale, lines: [one] };
    const bars = generateExercise(
      { ...params, notesPerMeasure: 4, rhythm: 'quarter', sequenceType: 'whole-scale', rhythmType: 'uniform' },
      0,
      range,
    );
    return { phrase: bars, lines: bars.bars.map((_, b) => draw(bars, b)) };
  }, [notation, stemPlace, series, params, range, unit, width]);
  const events = useMemo(
    () => phraseEvents(phrase, instrument.transposition, BASE_BPM * speed),
    [phrase, instrument, speed],
  );
  const [lit, setLit] = useState(TONIC);
  const light = (cursor: Cursor) =>
    setLit((was) => (was.bar === cursor.bar && was.note === cursor.note ? was : cursor));
  // Counts the times the scale is asked for: once when the card opens, again for each "Hear the scale".
  const [plays, setPlays] = useState(1);
  /** Stops the scale playing: its sounds and the frames that light its notes. */
  const stopScale = useRef<() => void>(undefined);
  // Play the scale on the audio clock, every note started now at its time, and light each note in the frame the
  // clock, less the output latency, reaches it, as a pass's heads are; back on the tonic when the last note ends.
  useEffect(() => {
    const start = audioApiPort.now() + AUDIO_LEAD;
    const sounds = events.map((e) => playNote(audioApiPort, instrument.id, e.midi, e.start, e.duration));
    const last = events[events.length - 1];
    light(TONIC);
    const follow = () => {
      const position = audioApiPort.now() - audioApiPort.latency() - start;
      if (position >= last.start + last.duration) return light(TONIC);
      const heard = events.filter((e) => e.start <= position).at(-1);
      if (heard) light({ bar: heard.bar, note: heard.note });
      frame = requestAnimationFrame(follow);
    };
    let frame = requestAnimationFrame(follow);
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      sounds.forEach((cancel) => cancel());
    };
    stopScale.current = stop;
    return stop;
    // A new ask plays the scale again, as a new scale (another instrument's) does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays, events]);
  // The same tune in two keys, each across the card's width.
  const tunes = useMemo(
    () =>
      keyLesson(tonic, instrument, range).tunes.map(({ key, melody }) => ({
        key,
        events: phraseEvents(melody, instrument.transposition, BASE_BPM * speed),
        staff: staffMeasure(notation, melody, stemPlace, (aspect) => ({ width, height: width * aspect })),
      })),
    [notation, stemPlace, tonic, instrument, range, speed, width],
  );
  /** The sounds of the tune playing, to stop it when another sound starts or the lesson closes. */
  const tuneSounds = useRef<Cancel[]>([]);
  const stopTune = () => {
    tuneSounds.current.forEach((cancel) => cancel());
    tuneSounds.current = [];
  };
  useEffect(() => stopTune, []);
  /** A tap on a tune stops the scale and any tune playing, and plays the tune from its start. */
  const playTune = (events: typeof tunes[number]['events']) => {
    stopScale.current?.();
    stopTune();
    tuneSounds.current = events.map((e) => playNote(audioApiPort, instrument.id, e.midi, e.start, e.duration));
  };
  /** A tap on a note stops the scale and any tune playing, and lights the note and plays it. */
  const tap = (cursor: Cursor) => {
    stopScale.current?.();
    stopTune();
    light(cursor);
    const event = events.find((e) => e.bar === cursor.bar && e.note === cursor.note)!;
    playNote(audioApiPort, instrument.id, event.midi);
  };
  return (
    <View style={[styles.card, { width }]}>
      <Text style={styles.bannerTitle}>{`The ${name}`}</Text>
      <Text style={styles.bannerWords}>
        {`Series ${series} to ${ids[last]} are in this scale: these ${major ? 'eight' : 'thirteen'} notes, ` +
          `${major ? 'from the tonic' : 'every semitone from C'} up to the ${tonic} an octave higher.`}
      </Text>
      {/* The staff takes the card's width; only a drawn bar takes the tap, so a tap's x is from the bar's left. The
          note sounds on the touch's down, not its release, which put the finger's stay on the glass on its path. */}
      <View style={styles.cardStaff}>
        {lines.map((line, b) => (
          <Pressable
            key={b}
            accessibilityRole="button"
            accessibilityLabel={`The ${name}${lines.length > 1 ? `, bar ${b + 1}` : ''}: tap a note to hear it`}
            onPressIn={(e) => tapX(e, (x) => tap({ bar: b, note: line.noteAt(x).note }))}>
            <SvgXml
              testID={`scale-card-${b + 1}`}
              xml={line.svg(lit.bar === b ? { bar: 0, note: lit.note } : null)}
              width={line.width}
              height={line.height}
            />
          </Pressable>
        ))}
      </View>
      {major && <Text style={styles.cardTonic}>{`The tonic of ${tonic} major is ${tonic}`}</Text>}
      {/* The same tune in two keys, each with its key signature; a tap plays it from its start. */}
      {tunes.map((tune, t) => (
        <View key={tune.key}>
          <Text style={styles.bannerWords}>{`Frère Jacques in ${tune.key} major`}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Frère Jacques in ${tune.key} major: tap to hear it`}
            onPress={() => playTune(tune.events)}>
            <SvgXml
              testID={`lesson-tune-${t + 1}`}
              xml={tune.staff.svg(null)}
              width={tune.staff.width}
              height={tune.staff.height}
            />
          </Pressable>
        </View>
      ))}
      <View style={styles.rowChoices}>
        <Chip
          label="Hear the scale"
          onPress={() => {
            stopTune();
            setPlays(plays + 1);
          }}
        />
        <Chip label={`Start series ${series}`} onPress={onStart} />
      </View>
    </View>
  );
}

function Chip({
  label,
  name = label,
  selected = false,
  disabled = false,
  compact = false,
  onPress,
}: {
  label: string;
  name?: string;
  selected?: boolean;
  disabled?: boolean;
  /** Drawn a line high, for the landscape screen's top line. */
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, compact && styles.chipCompact, selected && styles.chipSelected, disabled && styles.disabled]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

type Measure = {
  width: number;
  height: number;
  /** Pixels per unit of the drawing: the size it is drawn at. */
  unit: number;
  /** The measure drawn with a band behind the cursor's heads, or with none. */
  svg: (cursor: Cursor | null) => string;
  /** The note whose heads are nearest a tap this many pixels from the measure's left. */
  noteAt: (pixels: number) => Cursor;
};

/**
 * The phrase's bars on one line, the pack's clef and key signature before
 * them where it enables them, its notes centred in each bar unless not
 * `centred` and set apart at `spacing` (phraseScene's, 1 unless given), its
 * stems at `stemPlace` and its hollow heads filled with SURFACE,
 * drawn at the size `fit` gives for its aspect and its width in units, with
 * an outlined band behind the heads of the note at the cursor.
 */
function staffMeasure(
  notation: Notation,
  phrase: Phrase,
  stemPlace: StemPlace | undefined,
  fit: (aspect: number, units: number) => { width: number; height: number },
  centred = true,
  spacing = 1,
): Measure {
  const space = notation.staff.semitonesPerStaffSpace;
  // An unbounded width lays the phrase out on one line, its notes where their time puts them.
  const laid = phraseScene(notation, phrase, Infinity, spacing, { signature: true, stemPlace }).lines[0];
  // The room the clef and key signature take: how much wider the line is than without them.
  const lead = laid.width - phraseScene(notation, phrase, Infinity, spacing).lines[0].width;
  // Centring moves each bar's heads by its own amount, so the continued lines joined across them are taken anew.
  const moved = centred ? centreBar(laid, lead) : laid;
  const line = centred ? { ...moved, continuedRuns: continuedRuns(notation, moved) } : laid;
  const svg = phraseSceneToSvg({ lines: [line] }, notation, SURFACE);
  const [left, y, w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const fitted = fit(h / w, w);
  const scale = fitted.width / w;
  return {
    width: fitted.width,
    height: h * scale,
    unit: scale,
    svg: (cursor) => withBand(svg, line, cursor, space, y, h),
    noteAt: (px) => {
      const x = left + px / scale;
      const nearest = line.heads.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      return { bar: nearest.bar, note: nearest.note };
    },
  };
}

/**
 * A one-bar group's width in units, its clef and key signature left out: a 4/4 bar of four quarters (series 4's), in
 * the phrase's key, of one of its pitches.
 */
function oneBarUnits(notation: Notation, phrase: Phrase): number {
  const quarter = { pitch: phrase.bars.flat().find((n) => n.pitch)?.pitch ?? null, base: 4, dots: 0, tie: false };
  return barsUnits(notation, { ...phrase, time: { beats: 4, beatUnit: 4 }, bars: [[quarter, quarter, quarter, quarter]] });
}

/**
 * The phrase's bars' width in units at `spacing` (1 unless given), laid on one line, the room the drawing leaves either
 * side of them (a staff space) too, the clef and key signature left out: its drawing's width less theirs.
 */
function barsUnits(notation: Notation, phrase: Phrase, spacing = 1): number {
  return phraseScene(notation, phrase, Infinity, spacing).lines[0].width + 2 * notation.staff.semitonesPerStaffSpace;
}

/**
 * A song's spacing on the tape in portrait: the largest, up to TWO_BAR_SPACING, at which its widest bar (each bar's
 * width as barsUnits gives it) fits in `room` units, the room right of the playhead, so one full bar ahead is in view.
 */
export function songSpacing(notation: Notation, phrase: Phrase, room: number): number {
  const widest = (s: number) => Math.max(...phrase.bars.map((bar) => barsUnits(notation, { ...phrase, bars: [bar] }, s)));
  return fitSpacing(widest, TWO_BAR_SPACING, room);
}

/**
 * The largest spacing, up to `spacing`, at which `units` (a width at a spacing, which grows with it) is no more than
 * `room`: `spacing` itself where it fits, else found by halving, to a millionth of it. Where the notes are wider than
 * `room` even as close as they can stand (a song's eighths), `spacing` itself: closer would not make them fit.
 */
function fitSpacing(units: (spacing: number) => number, spacing: number, room: number): number {
  if (units(spacing) <= room || units(0) > room) return spacing;
  let [fits, wide] = [0, spacing];
  while (wide - fits > spacing / 1e6) {
    const mid = (fits + wide) / 2;
    if (units(mid) <= room) fits = mid;
    else wide = mid;
  }
  return fits;
}

/** The line's SVG with an outlined, full-height band behind the cursor's heads, `pad` either side; with no cursor, none. */
function withBand(svg: string, line: PhraseLine, cursor: Cursor | null, pad: number, y: number, h: number) {
  if (!cursor) return svg;
  const xs = line.heads.filter((head) => head.bar === cursor.bar && head.note === cursor.note).map((head) => head.x);
  if (xs.length === 0) return svg;
  const left = Math.min(...xs) - pad;
  const width = Math.max(...xs) + pad - left;
  const rect =
    `<rect x="${left}" y="${y}" width="${width}" height="${h}" fill="#ffd54f" fill-opacity="0.45" ` +
    `stroke="#8a6d00" stroke-width="${pad / 6}"/>`;
  return svg.replace(/^(<svg[^>]*>)/, `$1${rect}`);
}

/**
 * A tap's x from the left of what took it, handed to `use`: its page x less that left on the page, read as the tap
 * lands. Not the event's own location x, which the web's click carries none of and the phone takes from the shape
 * under the tap.
 */
function tapX(e: GestureResponderEvent, use: (x: number) => void) {
  const { pageX } = e.nativeEvent;
  (e.currentTarget as HostInstance).measure((_x, _y, _width, _height, left) => use(pageX - left));
}

/** In a browser a pull that starts on the NoteComb neither scrolls the page nor selects anything; `touchAction` is the web's alone. */
const combStill = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as ViewStyle) : undefined;

/** A finger or the mouse on the NoteComb: its identifier and its place on the page. */
type Hand = { identifier: string | number; pageX: number; pageY: number };
/** The mouse's identifier, apart from the fingers'. */
const MOUSE = -1;

/**
 * A view's left and top on the page, handed to `use`, one call's before the next's. The phone's `measure` answers
 * before it returns; the web's only after a timeout, too late for a note struck, so there the element is asked itself.
 */
function fromCorner(view: HostInstance, use: (left: number, top: number) => void) {
  if (Platform.OS === 'web') {
    const { left, top } = view.getBoundingClientRect();
    use(left + window.scrollX, top + window.scrollY);
  } else view.measure((_x, _y, _width, _height, left, top) => use(left, top));
}

/** A phrase's drawing's height in semitones, on one line with its clef and key signature, as staffMeasure draws it. */
function phraseSemitones(notation: Notation, phrase: Phrase): number {
  return viewBox(phraseSceneToSvg(phraseScene(notation, phrase, Infinity, 1, { signature: true }), notation))[3];
}

/** An SVG's height over its width, from its viewBox. */
function aspect(svg: string): number {
  const [, , w, h] = viewBox(svg);
  return h / w;
}

/** An svg's frame: its viewBox's left, top, width and height. */
function viewBox(svg: string): number[] {
  return svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
}

/** The transport's icons (session 99), drawn in place of the system's emoji: each its shapes in a 24-unit square. */
type TransportIcon = 'passes' | 'back' | 'play' | 'pause' | 'next' | 'listen' | 'turn';
const TRANSPORT_ICONS: Record<TransportIcon, (colour: string) => string> = {
  // A loop: a ring three quarters and more round, its arrowhead at its end.
  passes: (c) =>
    `<path d="M19 12a7 7 0 1 1-2.05-4.95" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M19.5 4v5h-5z" fill="${c}"/>`,
  back: (c) => `<rect x="6" y="6" width="2.2" height="12" fill="${c}"/><path d="M9.5 12l8.5 6V6z" fill="${c}"/>`,
  play: (c) => `<path d="M8 5v14l11-7z" fill="${c}"/>`,
  pause: (c) => `<rect x="6" y="5" width="4" height="14" fill="${c}"/><rect x="14" y="5" width="4" height="14" fill="${c}"/>`,
  next: (c) => `<path d="M6 18l8.5-6L6 6z" fill="${c}"/><rect x="15.8" y="6" width="2.2" height="12" fill="${c}"/>`,
  // The pass's round (session 110, docs/planning/mockups/presentation-mode.svg): an ear for Listen, a hand with its
  // finger raised for Your turn.
  listen: (c) =>
    `<path d="M8 10a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M11 10a2 2 0 0 1 4 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
  turn: (c) =>
    `<path d="M9 20v-9a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v8l2.5-1.5a1.5 1.5 0 0 1 2 2L15 20z" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`,
};
const transportIconSvg = (icon: TransportIcon, colour: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${TRANSPORT_ICONS[icon](colour)}</svg>`;

/** A transport button: its icon, or (Speed) its glyph's text, in a round, with its caption under it. */
function TransportButton({
  label,
  hint,
  icon,
  glyph,
  caption,
  on = false,
  large = false,
  small = false,
  disabled = false,
  onPress,
  onLongPress,
}: {
  label: string;
  hint?: string;
  icon?: TransportIcon;
  glyph?: string;
  caption: string;
  on?: boolean;
  large?: boolean;
  /** Smaller, with Touch in portrait (session 95): 40 across, the large one 52. */
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  // The icon half the round's width: 24 in 48, 32 in the large 64, 20 and 26 with Touch in portrait.
  const iconPixels = (small ? (large ? 52 : 40) : large ? 64 : 48) / 2;
  return (
    <View style={[styles.transportItem, disabled && styles.disabled]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ selected: on, disabled }}
        disabled={disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        style={[
          styles.round,
          small && styles.roundSmall,
          large && (small ? styles.roundLargeSmall : styles.roundLarge),
          on && styles.roundOn,
        ]}>
        {icon ? (
          <SvgXml
            testID={`transport-${icon}`}
            xml={transportIconSvg(icon, on ? '#ffffff' : '#1d1f22')}
            width={iconPixels}
            height={iconPixels}
          />
        ) : (
          <Text style={[styles.glyph, on && styles.glyphOn]}>{glyph}</Text>
        )}
      </Pressable>
      <Text style={styles.caption}>{caption}</Text>
    </View>
  );
}

/** The instruction line in Manual Touch, a tap on a note's mode: no pass is played, and Play goes back to Play mode. */
export const MANUAL_TOUCH = 'Manual Touch: tap any note to hear it, or Play';

/** The instruction line in Pluck until the first pull: how a note is pulled. */
export const PULL_HOW = 'Touch a note and pull it a little';
/** The instruction line in Strum until the first pull: how a note is pulled, and the notes of a chord tapped first. */
export const STRUM_HOW = 'Tap one or two notes, then touch another and pull it a little';

/** A pull's haptic tick, in milliseconds. */
const PULL_TICK_MS = 10;

/** How much larger the count-in digit is drawn as its click is heard, and the beats it takes to settle. */
const DIGIT_POP = 0.28;
/** The digit's width against its height's, so it is narrow. */
const DIGIT_NARROW = 0.7;
const DIGIT_SETTLE = 0.12;

/**
 * The count-in digit: a single large, narrow numeral centred over the staff's
 * box (`left`, `width`, `height` in pixels), as high as the staff,
 * popping on each count as its click is heard and fading as the bars begin.
 */
function CountInDigit({
  count,
  since,
  left,
  width,
  height,
}: {
  count: number;
  since: number;
  left: number;
  width: number;
  height: number;
}) {
  const pop = 1 + DIGIT_POP * Math.exp(-Math.min(since, 1) / DIGIT_SETTLE);
  const opacity = Math.max(0, Math.min(1, (1 + DIGIT_FADE - since) / DIGIT_FADE));
  return (
    <Text
      testID="count-in"
      style={[
        styles.digit,
        {
          left,
          width,
          fontSize: height,
          lineHeight: height,
          opacity,
          transform: [{ scaleX: DIGIT_NARROW * pop }, { scaleY: pop }],
        },
      ]}>
      {count}
    </Text>
  );
}

/** The guide's page on program files: how to write one, examples to copy, and what to write instead of what is refused. */
export const PROGRAMS_GUIDE = 'https://notationtrainer.darndestdabbler.org/guide/program-files.html';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A day in words: "19 December". */
const dayOf = (ms: number) => `${new Date(ms).getDate()} ${MONTHS[new Date(ms).getMonth()]}`;

/** Opens a teacher's program one way, and once one opens, practises it: whether one opened. */
async function openAndPractise(how: () => Promise<void>): Promise<boolean> {
  const before = programs.get().open;
  await how();
  if (programs.get().open === before) return false;
  await settings.update({ mode: 'teacher' });
  return true;
}

/** Words that open a page in the browser. */
function WebLink({ label, url }: { label: string; url: string }) {
  return (
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={[styles.programText, styles.webLink]}>
      {label}
    </Text>
  );
}

/**
 * The Series tab's Teacher's program group (session 130, frames 1, 2, 3 and 5 of
 * docs/planning/mockups/program-files.svg): with no program, what one is and the ways to open it, from a file or a
 * link, and where to learn to write one; with one, its title, its series, its file and the day it was opened, Open
 * another and Remove. A program opened is practised; one that cannot be opened shows its fault, its line between its
 * neighbours, the program open staying.
 */
function TeacherProgramGroup() {
  const { open, fault, opening } = useProgram();
  const { mode } = useSettings();
  /** Whether Open another has shown the ways to open a program. */
  const [another, setAnother] = useState(false);
  const [linkShown, setLinkShown] = useState(false);
  const [link, setLink] = useState('');
  /** Opens a program one way, and once one opens, folds the ways to open another. */
  const openWith = async (how: () => Promise<void>) => {
    if (!(await openAndPractise(how))) return;
    setAnother(false);
    setLinkShown(false);
    setLink('');
  };
  const remove = async () => {
    setAnother(false);
    await programs.remove();
    if (mode === 'teacher') await settings.update({ mode: 'program' });
  };
  return (
    <OptionGroup label="Teacher's program">
      {open ? (
        <View style={styles.programLines}>
          <Text style={[styles.programText, styles.programTitle]}>
            {open.program.title} · {open.program.series.length} series
          </Text>
          <Text style={styles.programText}>
            {open.name}, opened {dayOf(open.opened)}
          </Text>
        </View>
      ) : (
        <Text style={[styles.programText, styles.programLines]}>A program your teacher wrote: an ABC file.</Text>
      )}
      {open && <Choice label="Open another" selected={another} onPress={() => setAnother(!another)} />}
      {open && <Choice label="Remove" onPress={() => void remove()} />}
      {(!open || another) && <Choice label="Open a file" onPress={() => void openWith(programs.openFile)} />}
      {(!open || another) && <Choice label="Open a link" selected={linkShown} onPress={() => setLinkShown(!linkShown)} />}
      {(!open || another) && linkShown && (
        <View style={styles.programLines}>
          <View style={styles.linkRow}>
            <TextInput
              accessibilityLabel="The program's link"
              value={link}
              onChangeText={setLink}
              placeholder="https://…/programs/octaves.abc"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.linkField}
            />
            <Choice
              label={opening ? 'Opening…' : 'Open'}
              onPress={() => {
                if (link.trim() && !opening) void openWith(() => programs.openLink(link));
              }}
            />
          </View>
          <Text style={styles.programNote}>
            Paste the link your teacher sent.{Platform.OS === 'web' ? '' : ' A link to a .abc file tapped on this phone opens it here too.'}
          </Text>
        </View>
      )}
      {!open && (
        <Text style={[styles.programText, styles.programLines]}>
          How to write one, and examples to copy: <WebLink label="notationtrainer.darndestdabbler.org" url={PROGRAMS_GUIDE} />
        </Text>
      )}
      {fault && (
        <View testID="program-fault" style={styles.fault}>
          <Text style={[styles.programText, styles.programTitle]}>{fault.name} was not opened</Text>
          <Text style={styles.programText}>
            {fault.line === null
              ? fault.words.charAt(0).toUpperCase() + fault.words.slice(1)
              : `Line ${fault.line}: ${fault.words}`}
          </Text>
          {fault.lines.length > 0 && (
            <View style={styles.faultLines}>
              {fault.lines.map((l) => (
                <Text key={l.number} style={[styles.faultLine, l.number === fault.line && styles.faultLineAt]}>
                  {`${l.number} │ ${l.text}`}
                </Text>
              ))}
            </View>
          )}
          {open && <Text style={styles.programText}>{open.program.title} is still open, its progress kept.</Text>}
          <WebLink label="What the trainer reads, and what to write ›" url={PROGRAMS_GUIDE} />
          <Choice label="Dismiss ✕" name="Dismiss" onPress={programs.dismiss} />
        </View>
      )}
    </OptionGroup>
  );
}

/**
 * A choice in a list, `selected` in bold; `marked` (a place the learner has got) with a check after it. With a `note`,
 * why it cannot be chosen, it is grey, the note under it, and not chosen (session 130).
 */
function ListItem({
  label,
  selected = false,
  marked,
  note,
  blue = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  marked?: boolean;
  note?: string;
  /** Whether the selected one is drawn blue, as a teacher's program's current series is. */
  blue?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={note}
      accessibilityState={{ selected, checked: marked, disabled: !!note }}
      disabled={!!note}
      onPress={onPress}
      style={[styles.listItem, blue && selected && styles.listItemSelected]}>
      <View style={styles.listRow}>
        <Text style={[styles.listText, selected && styles.listTextSelected, !!note && styles.listTextGrey]}>{label}</Text>
        {marked && <Text style={styles.listCheck}>✓</Text>}
      </View>
      {note && <Text style={styles.programNote}>{note}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: SURFACE },
  // Scrolls, so a short screen still reaches every control; the column centred on a wide window.
  screen: { flexGrow: 1, alignItems: 'center' },
  column: { flexGrow: 1 },
  // The portrait screen's top (session 116): the top line, the icon, the series' dropdown and the toggle; the chips
  // line under it.
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: PAD },
  iconButton: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  seriesDropdown: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#c8c6bf',
  },
  seriesCompact: { flex: 0, width: 170, height: 30 },
  seriesText: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  toggle: { flexDirection: 'row', height: 36, borderRadius: 18, backgroundColor: '#e8e8e8' },
  toggleHalf: { width: 42, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: '#1d1f22' },
  chipsLine: { height: 48, flexGrow: 0 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: PAD },
  // The gear and Got it on the chips line: an icon in a touch target a chip high.
  chipIcon: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  // The chips line's scroll mark, over the line's right edge.
  chipsMore: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 52, justifyContent: 'center', alignItems: 'flex-end' },
  chipsMoreText: { paddingRight: 10, fontSize: 26, fontWeight: '700', color: '#1d1f22' },
  divider: { width: 1, height: 24, backgroundColor: '#d0d0d0' },
  menuButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  aboutBody: { gap: 12 },
  aboutIcon: { alignItems: 'center' },
  list: { marginHorizontal: PAD, marginBottom: 8, borderRadius: 8, borderWidth: 1, borderColor: '#cccccc' },
  listItem: { paddingHorizontal: 16, paddingVertical: 12 },
  listText: { fontSize: 16 },
  listItemSelected: { backgroundColor: '#e3f0fc' },
  listTextGrey: { color: '#9aa0a6' },
  programHeading: { borderBottomWidth: 1, borderBottomColor: '#d6dade' },
  programChange: { borderTopWidth: 1, borderTopColor: '#d6dade' },
  // The Series tab's Teacher's program group (session 130): its lines across the group, the link's field and Open on
  // one line, and a fault's box, its lines in a fixed width.
  programLines: { width: '100%', gap: 4 },
  programText: { fontSize: 15, color: '#3c4043' },
  programTitle: { fontWeight: '700', color: '#1d1f22' },
  programNote: { fontSize: 13, color: '#5f6368' },
  webLink: { color: '#1e63b5', textDecorationLine: 'underline' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkField: { flex: 1, fontSize: 15, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: '#9aa0a6' },
  fault: { width: '100%', gap: 6, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e0a3a3', backgroundColor: '#fdf0f0' },
  faultLines: { padding: 8, borderRadius: 4, backgroundColor: '#ffffff' },
  faultLine: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13 },
  faultLineAt: { fontWeight: '700', color: '#b3261e' },
  listTextSelected: { fontWeight: '700' },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  listCheck: { fontSize: 16, fontWeight: '700', color: '#2e7d32' },
  bannerTitle: { fontSize: 18, fontWeight: '600' },
  bannerWords: { fontSize: 14, color: '#444444' },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: PAD,
    paddingTop: 12,
  },
  metronome: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#e8e8e8' },
  chipText: { fontSize: 15, fontWeight: '600' },
  chipSelected: { backgroundColor: '#1e88e5' },
  chipTextSelected: { color: '#ffffff' },
  disabled: { opacity: 0.4 },
  card: { alignSelf: 'center', marginTop: 12, padding: CARD_PAD, gap: 10, borderRadius: 8, backgroundColor: SURFACE },
  cardStaff: { marginHorizontal: -CARD_PAD, alignItems: 'center', gap: 8 },
  cardTonic: { fontSize: 16, fontWeight: '600' },
  rowChoices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  count: { minWidth: 24, textAlign: 'center', fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rowNote: { fontSize: 15, color: '#444444' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.3)' },
  places: { maxHeight: '80%', borderRadius: 8, backgroundColor: '#ffffff' },
  // The measure centred in the column where it fits, from the column's left where it is wider.
  measureRow: { flexGrow: 1, justifyContent: 'center' },
  measure: { alignItems: 'center', padding: PAD },
  instructionRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 8, paddingHorizontal: PAD },
  instruction: { fontSize: 16, lineHeight: 22, fontStyle: 'italic' },
  fingering: { alignItems: 'center', paddingHorizontal: PAD },
  noteComb: { alignItems: 'center' },
  touchMarks: { position: 'absolute', left: 0, top: 0 },
  digitBox: { position: 'absolute', top: 0 },
  digit: {
    position: 'absolute',
    top: 0,
    textAlign: 'center',
    fontWeight: '600',
    color: '#1d1f22',
    fontVariant: ['tabular-nums'],
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    paddingHorizontal: PAD,
    paddingVertical: 12,
  },
  // 52 across at least: six rounds fit a 360-wide portrait column (session 110).
  transportItem: { alignItems: 'center', gap: 4, minWidth: 52 },
  // The one line while playing in portrait (session 110): the short title, the pass's words and Pause.
  // 16 + 40 + 36 + 36 + 40 + 36 + 84 (the toggle) + 16 and six gaps of 8: 352, inside a 360 column.
  playingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: PLAYING_LINE_PIXELS,
    paddingHorizontal: PAD,
    backgroundColor: '#f4f6f8',
  },
  playingSpace: { flex: 1 },
  stavesFit: { flexGrow: 0 },
  // The settings popup (session 117): its header, its large tabs, the tab shown underlined in blue, and its column.
  popup: { maxHeight: '90%', borderRadius: 14, backgroundColor: '#ffffff', overflow: 'hidden' },
  popupWide: { maxHeight: '96%' },
  popupHeader: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  popupTitle: { fontSize: 18, fontWeight: '700' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1.5, borderBottomColor: '#d6dade' },
  tabsWide: { flex: 1, borderBottomWidth: 0 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 52, borderBottomWidth: 4, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: '#1e88e5' },
  tabText: { fontSize: 17, fontWeight: '600', color: '#5f6368' },
  tabTextOn: { fontWeight: '700', color: '#1e63b5' },
  tabBody: { padding: PAD },
  popupList: { borderRadius: 8, borderWidth: 1, borderColor: '#cccccc', width: '100%' },
  // The Series tab's place dropdown (session 110).
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#9aa0a6',
  },
  dropdownText: { flex: 1 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8e8e8',
  },
  roundLarge: { width: 64, height: 64, borderRadius: 32 },
  // With Touch in portrait (session 95): the transport smaller, its padding halved, for the NoteComb's room.
  transportSmall: { paddingVertical: 6 },
  roundSmall: { width: 40, height: 40, borderRadius: 20 },
  roundLargeSmall: { width: 52, height: 52, borderRadius: 26 },
  roundOn: { backgroundColor: '#1e88e5' },
  glyph: { fontSize: 18, fontWeight: '600' },
  glyphOn: { color: '#ffffff' },
  caption: { fontSize: 12, lineHeight: 16 },
  // The landscape screen (layout/landscape.ts): the left side's regions in a column, the transport's beside it.
  wide: { flex: 1, flexDirection: 'row' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  chipCompact: { paddingHorizontal: 10, paddingVertical: 4 },
  compactButton: { width: 32, height: 32 },
  measureWide: { paddingVertical: 0 },
  stavesWide: { flexGrow: 1, justifyContent: 'center' },
  stripWide: { alignItems: 'center', justifyContent: 'center' },
  cardWide: { paddingBottom: PAD },
  // The sheet from the right, the window's height, over the screen dimmed by the scrim (the mockup's frame 10).
  scrim: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0, 0, 0, 0.28)' },
  sheet: { position: 'absolute', top: 0, bottom: 0, right: 0, backgroundColor: '#ffffff' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: PAD, paddingRight: 4 },
  sheetTitle: { fontSize: 15, fontWeight: '700' },
  sheetClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  transportColumn: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 4 },
});
