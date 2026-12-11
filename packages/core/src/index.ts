/** The app's name, shown on its first screen. */
export const appTitle = "Chromatic Notation Trainer";

export { loadNotation, NotationError } from "./pack/notation";
export type {
  Clef,
  DurationDefinition,
  Durations,
  KeySignature,
  LedgerTemplate,
  Ledgers,
  Notation,
  NoteheadRule,
  Point,
  Shape,
  Staff,
} from "./pack/notation";
export { loadManifest, packLoader, PackError } from "./pack/pack";
export type { Fetch, Manifest, Pack } from "./pack/pack";

export { add, compare, duration, noteValue, BASES } from "./music/duration";
export type { Duration } from "./music/duration";
export { barLength, barTime, midiNumber, noteDuration, STEP_SEMITONES } from "./music/phrase";
export type { Key, Note, Phrase, Pitch, Step, TimeSignature } from "./music/phrase";
export { LilyPondError, parsePhrase, printPhrase } from "./music/lilypond";

export { generateExercise, paramsInWords } from "./curriculum/generator";
export type { ExerciseParams, PitchRange, Rhythm, SequenceType } from "./curriculum/generator";
export {
  barGroups,
  cardBefore,
  curriculum,
  groupInWords,
  nextGroup,
  programPlaces,
  seriesGroups,
  songGroups,
} from "./curriculum/curriculum";
export { chromaticPitches, keyLesson, majorKey, scaleOctave, scalePhrase, scalePitches } from "./curriculum/key";
export { practicePass } from "./curriculum/practice";
export type { Pass, Phase } from "./curriculum/practice";
export type { BarGroup, Curriculum, Place, Series, SongGroup } from "./curriculum/curriculum";
export { song, songIn, songParts, songs } from "./curriculum/songs";
export type { Accompaniment, ParsedSong, Part, Song } from "./curriculum/songs";

export { phraseScene, quarterNoteScene, repeatedHeadOffsets, resolveHead } from "./notation/scene";
export type {
  Beam,
  ClefDigit,
  PhraseHead,
  PhraseLine,
  PhraseRest,
  PhraseScene,
  ResolvedHead,
  Scene,
  SceneClef,
  SceneHead,
  SceneKeySignature,
  SceneStem,
  Separator,
  SignatureHead,
  Tie,
} from "./notation/scene";
export { phraseSceneToSvg, sceneToSvg } from "./notation/svg";
export { tape } from "./notation/tape";
export type { Tape } from "./notation/tape";
export { colourblindSafe, OKABE_ITO } from "./notation/palette";
export {
  BAR_PITCH,
  DOWNBEAT_PEAK,
  GRAPH_FLASH,
  GRAPH_GREY,
  GRAPH_LIT,
  HELD_PEAK,
  NUMBER_ROW,
  rhythmGraph,
  rhythmGraphSvg,
  START_PEAK,
  SUSTAIN_HEIGHT,
} from "./notation/rhythmGraph";
export type { RhythmGraph } from "./notation/rhythmGraph";

export { frequency, noteEvents, soundingPitch } from "./playback/note";
export type { NoteEvent } from "./playback/note";
export { clickEvents, leadInBeats, passEvents, phraseEvents } from "./playback/phrase";
export type { ClickEvent, LeadIn, PassEvents, PhraseEvent } from "./playback/phrase";

export { fingeringSvg, InstrumentError, loadInstrument, mandolin, piano } from "./instruments/instrument";
export type { Instrument, Template } from "./instruments/instrument";
export { isBlackKey, KEY_COLOURS, keyboardSvg, PRESSED_STROKE } from "./instruments/keyboard";
export { fretboardSvg, fretPosition, MARK_COLOUR } from "./instruments/fretboard";
export { PITCH_OCT_STRINGS, pitchOctAt, pitchOctLayout, pitchOctMarks, pitchOctSvg, KITE_SEQUENCE, touchLetters } from "./instruments/touch";
export type { PitchOct, PitchOctSide, TouchFace } from "./instruments/touch";
export { NOTE_COMB_LOWEST, NOTE_COMB_PULL, noteCombAt, noteCombLayout, noteCombMarks, noteCombSvg } from "./instruments/noteComb";
export type { NoteComb } from "./instruments/noteComb";
export { nextNote, relativePitch, scalePitchClasses } from "./instruments/assist";
