/** The app's name, shown on its first screen. */
export const appTitle = "Chromatic Notation Trainer";

export { loadNotation, NotationError } from "./pack/notation";
export type {
  DurationDefinition,
  Durations,
  LedgerTemplate,
  Ledgers,
  Notation,
  NoteheadRule,
  Point,
  Shape,
  Staff,
} from "./pack/notation";

export { add, compare, duration, noteValue, BASES } from "./music/duration";
export type { Duration } from "./music/duration";
export { barLength, midiNumber, noteDuration, STEP_SEMITONES } from "./music/phrase";
export type { Key, Note, Phrase, Pitch, Step, TimeSignature } from "./music/phrase";
export { LilyPondError, parsePhrase, printPhrase } from "./music/lilypond";

export { phraseScene, quarterNoteScene, resolveHead } from "./notation/scene";
export type {
  Beam,
  PhraseHead,
  PhraseLine,
  PhraseScene,
  ResolvedHead,
  Scene,
  SceneHead,
  SceneStem,
} from "./notation/scene";
export { phraseSceneToSvg, sceneToSvg } from "./notation/svg";

export { frequency, noteEvents, soundingPitch } from "./playback/note";
export type { NoteEvent } from "./playback/note";
