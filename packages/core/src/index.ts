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
  LineStyle,
  Notation,
  NoteheadRule,
  Point,
  Shape,
  Staff,
  StemPlace,
} from "./pack/notation";
export { loadManifest, packFromFiles, packLoader, PackError } from "./pack/pack";
export type { Fetch, Manifest, Pack, PackFile } from "./pack/pack";

export { add, compare, duration, noteValue, BASES } from "./music/duration";
export type { Duration } from "./music/duration";
export { barLength, barTime, midiNumber, noteDuration, STEP_SEMITONES } from "./music/phrase";
export type { Key, Note, Phrase, Pitch, Step, TimeSignature } from "./music/phrase";
export { LilyPondError, parsePhrase, printPhrase } from "./music/lilypond";
export { AbcError, parseAbc } from "./music/abc";
export { constructs, directives, musicRefusals, programRefusals } from "./music/programFormat";
export type { Construct, Refusal } from "./music/programFormat";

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
export type { BarGroup, Curriculum, Place, Series } from "./curriculum/curriculum";
export { octaveIn, song, songIn, songs } from "./curriculum/songs";
export { parseProgram, programGroups, ProgramError, readProgram } from "./curriculum/program";
export type { Program, ProgramSeries, SeriesKind } from "./curriculum/program";
export type { ParsedSong, Song } from "./curriculum/songs";

export {
  continuedRuns,
  linesBeyondStaff,
  nominalHead,
  phraseScene,
  quarterNoteScene,
  repeatedHeadOffsets,
  resolveHead,
  staffSpan,
} from "./notation/scene";
export type {
  Beam,
  ClefDigit,
  ContinuedRun,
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
export { rhythmGraph } from "./notation/rhythmGraph";
export type { RhythmGraph } from "./notation/rhythmGraph";

export { frequency, noteEvents, soundingPitch } from "./playback/note";
export type { NoteEvent } from "./playback/note";
export { clickEvents, leadInBeats, passEvents, phraseEvents } from "./playback/phrase";
export type { ClickEvent, LeadIn, PassEvents, PhraseEvent } from "./playback/phrase";

export { fingeringSvg, InstrumentError, loadInstrument, mandolin, piano, recorder, ukulele } from "./instruments/instrument";
export { holesSvg, isFingering } from "./instruments/holes";
export type { Fingering } from "./instruments/holes";
export type { Instrument, Template } from "./instruments/instrument";
export { isBlackKey, KEY_COLOURS, keyboardSvg, PRESSED_STROKE } from "./instruments/keyboard";
export { fretboardSvg, fretPosition, MARK_COLOUR } from "./instruments/fretboard";
export { KITE_SEQUENCE, touchLetters } from "./instruments/touch";
export type { TouchFace } from "./instruments/touch";
export { NOTE_COMB_LOWEST, NOTE_COMB_PULL, noteCombAt, noteCombLayout, noteCombMarks, noteCombSvg } from "./instruments/noteComb";
export type { NoteComb } from "./instruments/noteComb";
export { nextNote, scalePitchClasses } from "./instruments/assist";
