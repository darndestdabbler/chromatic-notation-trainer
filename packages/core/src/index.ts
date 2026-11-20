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

export { quarterNoteScene, resolveHead } from "./notation/scene";
export type { ResolvedHead, Scene, SceneHead, SceneStem } from "./notation/scene";
export { sceneToSvg } from "./notation/svg";

export { frequency, noteEvents, soundingPitch } from "./playback/note";
export type { NoteEvent } from "./playback/note";
