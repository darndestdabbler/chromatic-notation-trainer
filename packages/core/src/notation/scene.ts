// One written pitch at a quarter, laid out on the notation's staff. Every
// vertical position is in semitones above the staff midpoint (up is
// positive); horizontal positions are in semitones from the head's centre.
//
// Sizes the engine fixes rather than the config (stem length, and the line
// thicknesses svg.ts draws) are LilyPond's defaults in staff spaces, as the
// Configurator's own preview draws them: its display.stemExtension and
// lineDefaults change none of them.
import type { Notation, LedgerTemplate } from "../pack/notation";

/** MIDI number of middle C, which sits at semitone 12 of the config's grid. */
const MIDDLE_C_MIDI = 60;
const MIDDLE_C_SEMI = 12;
/** LilyPond's crotchet stem: 3.5 staff spaces from the head's position. */
const STEM_LENGTH_SPACES = 3.5;

export interface ResolvedHead {
  shape: string;
  hollow: boolean;
  color: string;
}

export interface SceneHead extends ResolvedHead {
  /** The head's centre, in semitones above the staff midpoint. */
  y: number;
}

export interface SceneStem {
  direction: "up" | "down";
  /** The stem's centre line, in semitones from the head's centre. */
  x: number;
  /** Where it leaves the head (the shape's anchor) and where it ends. */
  y1: number;
  y2: number;
}

export interface Scene {
  staffLines: number[];
  ledgers: number[];
  head: SceneHead;
  stem: SceneStem | null;
}

/**
 * The shape, hollowness and colour of a head: the duration's defaults, black,
 * then each matching notehead rule in ascending priority, a later rule
 * overriding the fields it sets.
 */
export function resolveHead(notation: Notation, pitchClass: number, duration: string): ResolvedHead {
  const definition = notation.durations.definitions.find((d) => d.name === duration);
  if (!definition) throw new RangeError(`no duration named "${duration}"`);
  const head: ResolvedHead = {
    shape: definition.defaultShape,
    hollow: definition.defaultHollow,
    color: "#000000",
  };
  for (const rule of notation.noteheadRules) {
    const { pitchClasses, durations } = rule.match;
    if (pitchClasses !== "all" && !pitchClasses.includes(pitchClass)) continue;
    if (durations !== "all" && !durations.includes(duration)) continue;
    Object.assign(head, rule.apply);
  }
  return head;
}

/** The staff's lines: the pattern over the 24 semitones centred on the midpoint. */
function staffSemitones(notation: Notation): number[] {
  const { semitonePattern, midpoint } = notation.staff;
  const lines: number[] = [];
  for (let octave = Math.floor((midpoint - 12) / 12); octave * 12 < midpoint + 12; octave++) {
    for (const s of semitonePattern) {
      const semi = s + octave * 12;
      if (semi >= midpoint - 12 && semi < midpoint + 12) lines.push(semi);
    }
  }
  return lines.sort((a, b) => a - b);
}

/**
 * True when the ledger lies on the way from the note to the staff: no staff
 * line between them (either included) and a staff line beyond the ledger.
 */
function isBetweenNoteAndStaff(note: number, ledger: number, staff: number[]): boolean {
  const lo = Math.min(note, ledger);
  const hi = Math.max(note, ledger);
  if (staff.some((s) => s >= lo && s <= hi)) return false;
  if (note < ledger) return staff.some((s) => s > ledger);
  if (note > ledger) return staff.some((s) => s < ledger);
  return true;
}

/**
 * The ledgers the templates call for under a note, as the Configurator
 * resolves them (CNBLedgerSet.ledgersFor at the pinned tag): templates and
 * staff pattern repeated every octave within two octaves of the note. The
 * Configurator's export hands the engine exactly these for semitones 0-24
 * (MIDI 48-72), the range the app steps through.
 */
function ledgerSemitones(notation: Notation, note: number): number[] {
  const { templates, proximityRule } = notation.ledgers;
  const min = note - 24;
  const max = note + 24;
  const staff: number[] = [];
  for (let octave = Math.floor(min / 12) - 1; octave <= Math.floor(max / 12) + 1; octave++) {
    for (const s of notation.staff.semitonePattern) {
      const semi = s + octave * 12;
      if (semi >= min && semi <= max) staff.push(semi);
    }
  }
  const pc = ((note % 12) + 12) % 12;
  const nearestStaff = Math.min(...staff.map((s) => Math.abs(note - s)));
  const shows = (t: LedgerTemplate, semi: number) =>
    t.triggerMode === "override"
      ? t.triggerPCs.includes(pc)
      : proximityRule && Math.abs(note - semi) < nearestStaff;
  const ledgers = new Set<number>();
  for (let octave = Math.floor(min / 12); octave <= Math.floor(max / 12); octave++) {
    for (const t of templates) {
      const semi = t.semiWithinOctave + octave * 12;
      if (semi < min || semi > max) continue;
      if (shows(t, semi) && isBetweenNoteAndStaff(note, semi, staff)) ledgers.add(semi);
    }
  }
  return [...ledgers].sort((a, b) => a - b);
}

/** One written pitch (a MIDI number) as a quarter note on the notation's staff. */
export function quarterNoteScene(notation: Notation, writtenMidi: number): Scene {
  const { midpoint, semitonesPerStaffSpace } = notation.staff;
  const semi = writtenMidi - MIDDLE_C_MIDI + MIDDLE_C_SEMI;
  const pitchClass = ((writtenMidi % 12) + 12) % 12;
  const resolved = resolveHead(notation, pitchClass, "crotchet");
  const staff = staffSemitones(notation);
  const y = semi - midpoint;

  let stem: SceneStem | null = null;
  const hasStem = notation.durations.definitions.find((d) => d.name === "crotchet")?.hasStem;
  if (hasStem) {
    const shape = notation.shapes[resolved.shape];
    const scale = shape.semitoneHeight / shape.naturalHeight;
    const direction = semi < midpoint ? "up" : "down";
    const anchor = direction === "up" ? shape.anchors.crotchetUp : shape.anchors.crotchetDown;
    const length = STEM_LENGTH_SPACES * semitonesPerStaffSpace;
    stem = {
      direction,
      x: anchor.x * scale,
      y1: y - anchor.y * scale,
      y2: direction === "up" ? y + length : y - length,
    };
  }

  return {
    staffLines: staff.map((s) => s - midpoint),
    ledgers: ledgerSemitones(notation, semi).map((s) => s - midpoint),
    head: { ...resolved, y },
    stem,
  };
}
