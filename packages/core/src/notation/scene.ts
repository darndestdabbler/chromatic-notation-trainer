// One written pitch at a quarter, laid out on the notation's staff. Every
// vertical position is in semitones above the staff midpoint (up is
// positive); horizontal positions are in semitones from the head's centre.
//
// Sizes the config does not give yet: the stem length is the operator's rule
// by the staff space and the head's size (session 119), until a Configurator
// release carries it in the pack; the ink svg.ts draws is LilyPond's
// defaults at Kite 4-369's staff space (INK_SPACE), equally thick in
// semitones in every pack (session 120). Its display.stemExtension and
// lineDefaults change neither.
import { NotationError, ruleMatches, type Anchors, type Notation, type LedgerTemplate, type Shape, type StemPlace } from "../pack/notation";
import { add, duration } from "../music/duration";
import {
  barLength,
  midiNumber,
  noteDuration,
  STEP_SEMITONES,
  type Key,
  type Note,
  type Phrase,
  type Step,
} from "../music/phrase";

/**
 * MIDI number of middle C, which sits at semitone 0 of the config's grid, as
 * in the engine and the Configurator's .ly export (middle C = 0): Kite's
 * midpoint, 12, is C5, as the engine engraves it (session 13's oracle).
 */
const MIDDLE_C_MIDI = 60;
const MIDDLE_C_SEMI = 0;
/**
 * A stem reaches past its head (from the head's far edge to the tip) by this
 * much of a staff space and this many times the head's size, the square root
 * of its area: the operator's rule 3 (session 119), fitted to the stems
 * judged right in Oval 3-3579 and Kite 4-369, and not rounded, so a larger
 * head takes a longer stem. It replaces LilyPond's 3.5 staff spaces for all.
 */
const STEM_PER_STAFF_SPACE = 0.52;
const STEM_PER_HEAD_SIZE = 1.92;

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
  /** The note's gap ledgers, in semitones from the midpoint (linesBeyondStaff). */
  ledgers: number[];
  /** The note's continued lines, the staff's own lines beyond it, in semitones from the midpoint. */
  continuedLines: number[];
  head: SceneHead;
  stem: SceneStem | null;
}

/**
 * The shape, hollowness and colour of a head: the duration's defaults, black,
 * then each matching notehead rule in ascending priority, a later rule
 * overriding the fields it sets. Throws a NotationError naming the duration's
 * defaultShape when the shape the head ends up with is not in the pack.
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
    if (ruleMatches(rule, pitchClass, duration)) Object.assign(head, rule.apply);
  }
  if (!(head.shape in notation.shapes)) {
    throw new NotationError(`durations.${duration}.defaultShape`, `names no shape: "${head.shape}"`);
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

/** The written MIDI pitches of the staff's lowest and highest lines, as quarterNoteScene draws the staff. */
export function staffSpan(notation: Notation): { lowest: number; highest: number } {
  const lines = staffSemitones(notation);
  return { lowest: lines[0] + MIDDLE_C_MIDI, highest: lines[lines.length - 1] + MIDDLE_C_MIDI };
}

/** The staff's pattern in every octave, from min to max (both included), ascending. */
function patternLines(notation: Notation, min: number, max: number): number[] {
  const lines: number[] = [];
  for (let octave = Math.floor(min / 12) - 1; octave <= Math.floor(max / 12) + 1; octave++) {
    for (const s of notation.staff.semitonePattern) {
      const semi = s + octave * 12;
      if (semi >= min && semi <= max) lines.push(semi);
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
 * (MIDI 60-84).
 */
function ledgerSemitones(notation: Notation, note: number): number[] {
  const { templates, proximityRule } = notation.ledgers;
  const min = note - 24;
  const max = note + 24;
  const staff = patternLines(notation, min, max);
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

/** A head touches a line within half a staff line of its edge (design §1.3), and a thousandth of a semitone more. */
const TOUCH_SPACES = 0.05;
const EPS = 1e-9;

/**
 * The notation's nominal head (the Configurator's lines-beyond-the-staff
 * design §1.2, CNBLedgerSet.nominalHead): the mean bottom and mean top, in
 * semitones about the pitch, of its twelve crotchet heads, each its shape's
 * height centred where its reference point puts it.
 */
export function nominalHead(notation: Notation): { bottom: number; top: number } {
  let bottom = 0;
  let top = 0;
  for (let pc = 0; pc < 12; pc++) {
    const name = resolveHead(notation, pc, "crotchet").shape;
    const half = notation.shapes[name].semitoneHeight / 2;
    const centre = headCentre(notation, name, 0);
    bottom += centre - half;
    top += centre + half;
  }
  return { bottom: bottom / 12, top: top / 12 };
}

/**
 * The lines a note at `semi` (the config's semitones) takes beyond the
 * staff, by the Configurator's lines-beyond-the-staff design §1
 * (CNBLedgerSet.lines at v1.3.0): its continued lines, the staff's own lines
 * beyond the engraved staff, and its gap ledgers, the templates' ledgers,
 * less any at a continued line's height, which is drawn once as that line.
 *
 * Under beyondStaff "octave-pattern" a note beyond the engraved staff takes
 * every continued line between the staff and it and the one it is on, the
 * next one too when between two lines of a group (lines at most a staff
 * space apart), and in a gap the next group (reveal "group") or line
 * ("line") when its nominal head reaches that line or, under floating
 * "next-group", touches neither its last line nor, under gapLedgersHold, a
 * gap ledger in its gap. Under "group" a group drawn at all is drawn whole.
 * Under "ledgers" it takes no continued line.
 */
export function linesBeyondStaff(notation: Notation, semi: number): { continued: number[]; gapLedgers: number[] } {
  const gap = ledgerSemitones(notation, semi);
  const none = { continued: [], gapLedgers: gap };
  const { beyondStaff, reveal, floating, gapLedgersHold } = notation.ledgers;
  if (beyondStaff !== "octave-pattern") return none;
  const engraved = staffSemitones(notation);
  const lo = engraved[0];
  const hi = engraved[engraved.length - 1];
  if (semi >= lo && semi <= hi) return none;

  const dir = semi > hi ? 1 : -1;
  const edge = dir > 0 ? hi : lo;
  const space = notation.staff.semitonesPerStaffSpace;
  const wholeGroup = reveal === "group";

  // The line groups beyond the edge, nearest the staff first, each from the staff outward.
  const groups: number[][] = [];
  for (const l of patternLines(notation, Math.min(semi, edge) - 24, Math.max(semi, edge) + 24)) {
    const g = groups[groups.length - 1];
    if (g && l - g[g.length - 1] <= space + EPS) g.push(l);
    else groups.push([l]);
  }
  const beyond = groups
    .map((g) => g.filter((l) => dir * (l - edge) > 0))
    .filter((g) => g.length)
    .map((g) => (dir > 0 ? g : g.reverse()))
    .sort((a, b) => dir * (a[0] - b[0]));

  const taken = new Set<number>();
  let last = edge;
  let next: number | null = null;
  let nextGroup: number[] = [];
  for (const g of beyond) {
    for (const l of g) {
      if (dir * (l - semi) <= 0) {
        taken.add(l);
        last = l;
      } else if (next === null) {
        next = l;
        nextGroup = g;
      }
    }
    if (wholeGroup && g.some((l) => taken.has(l))) g.forEach((l) => taken.add(l));
  }
  if (next !== null && Math.abs(last - semi) > EPS) {
    const inGroup = Math.abs(next - last) <= space + EPS;
    const head = nominalHead(notation);
    const tol = TOUCH_SPACES * space + 1e-3;
    const bottom = semi + head.bottom;
    const top = semi + head.top;
    const touches = (l: number) => l >= bottom - tol && l <= top + tol;
    const reaches = dir * ((dir > 0 ? top : bottom) - next) >= -tol;
    const landmarks = [last];
    if (gapLedgersHold) landmarks.push(...gap.filter((l) => dir * (l - last) > EPS && dir * (l - next!) < -EPS));
    const floats = floating === "next-group" && !landmarks.some(touches);
    if (inGroup || reaches || floats) {
      if (wholeGroup) nextGroup.forEach((l) => taken.add(l));
      else taken.add(next);
    }
  }
  return {
    continued: [...taken].sort((a, b) => a - b),
    gapLedgers: gap.filter((l) => !taken.has(l)),
  };
}

/** A note's gap ledgers and continued lines (linesBeyondStaff), in semitones from the midpoint. */
function linesFromMidpoint(notation: Notation, semi: number): { ledgers: number[]; continuedLines: number[] } {
  const { continued, gapLedgers } = linesBeyondStaff(notation, semi);
  const { midpoint } = notation.staff;
  return { ledgers: gapLedgers.map((s) => s - midpoint), continuedLines: continued.map((s) => s - midpoint) };
}

/** A written pitch's semitone on the config's grid, where middle C is 0. */
const gridSemitone = (writtenMidi: number) => writtenMidi - MIDDLE_C_MIDI + MIDDLE_C_SEMI;
const pitchClassOf = (writtenMidi: number) => ((writtenMidi % 12) + 12) % 12;
/** Below the midpoint a stem goes up; on it and above, down. */
const stemDirectionAt = (y: number): "up" | "down" => (y < 0 ? "up" : "down");

/**
 * The centre of a head whose pitch is at y: its shape's reference point, the
 * pitch point, sits on the pitch (an Oval-3-3579 head's centre is half a
 * semitone below it); a shape with none is centred on the pitch.
 */
function headCentre(notation: Notation, shapeName: string, y: number): number {
  const shape = notation.shapes[shapeName];
  if (!shape.reference) return y;
  return y + shape.reference.y * (shape.semitoneHeight / shape.naturalHeight);
}

const cross = (a: number[], b: number[]) => a[0] * b[1] - a[1] * b[0];

/**
 * The area inside a head's outline, in its own units: Green's theorem over
 * the absolute M, L, C and Z the Configurator writes, each cubic exactly. An
 * outline with any other command is taken as the ellipse in its box.
 */
function outlineArea(shape: Shape): number {
  const tokens = shape.svgPath.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  if (tokens.some((t) => /[A-Za-z]/.test(t) && !/[MLCZ]/.test(t))) {
    return (Math.PI / 4) * shape.naturalWidth * shape.naturalHeight;
  }
  let twice = 0;
  let command = "";
  let at = [0, 0];
  let start = at;
  for (let i = 0; i < tokens.length; ) {
    if (/[MLCZ]/.test(tokens[i])) command = tokens[i++];
    const point = () => [Number(tokens[i++]), Number(tokens[i++])];
    if (command === "M") {
      at = start = point();
      command = "L";
    } else if (command === "L") {
      const to = point();
      twice += cross(at, to);
      at = to;
    } else if (command === "C") {
      const [p1, p2, p3] = [point(), point(), point()];
      twice += (6 * cross(at, p1) + 3 * cross(at, p2) + cross(at, p3) + 3 * cross(p1, p2) + 3 * cross(p1, p3) + 6 * cross(p2, p3)) / 10;
      at = p3;
    } else if (command === "Z") {
      twice += cross(at, start);
      at = start;
      command = "";
    } else break;
  }
  return Math.abs(twice) / 2;
}

/** A shape's stem length from its head's centre, in semitones (STEM_PER_STAFF_SPACE). */
function stemLength(notation: Notation, shape: Shape): number {
  const scale = shape.semitoneHeight / shape.naturalHeight;
  const size = Math.sqrt(outlineArea(shape)) * scale;
  return STEM_PER_STAFF_SPACE * notation.staff.semitonesPerStaffSpace + STEM_PER_HEAD_SIZE * size + shape.semitoneHeight / 2;
}

/** A shape's anchors at the place asked for, or those in use when none is or the notation cannot offer it. */
function anchorsAt(notation: Notation, shape: Shape, place: StemPlace | undefined): Anchors {
  if (place === undefined || !notation.stems.choosable || shape.anchorsPlace === place) return shape.anchors;
  return shape.otherAnchors ?? shape.anchors;
}

/** A stem from the shape's anchor of a head centred at y, one stem length long. */
function stemFor(notation: Notation, shapeName: string, y: number, direction: "up" | "down", place: StemPlace | undefined): SceneStem {
  const shape = notation.shapes[shapeName];
  const scale = shape.semitoneHeight / shape.naturalHeight;
  const anchors = anchorsAt(notation, shape, place);
  const anchor = direction === "up" ? anchors.crotchetUp : anchors.crotchetDown;
  const length = stemLength(notation, shape);
  return {
    direction,
    x: anchor.x * scale,
    y1: y - anchor.y * scale,
    y2: direction === "up" ? y + length : y - length,
  };
}

function definitionOf(notation: Notation, name: string) {
  const definition = notation.durations.definitions.find((d) => d.name === name);
  if (!definition) throw new RangeError(`no duration named "${name}"`);
  return definition;
}

/**
 * One written pitch (a MIDI number) as a quarter note on the notation's
 * staff, its stem at `stemPlace` where the notation offers it, else at the
 * pack's own place.
 */
export function quarterNoteScene(notation: Notation, writtenMidi: number, stemPlace?: StemPlace): Scene {
  const { midpoint } = notation.staff;
  const semi = gridSemitone(writtenMidi);
  const resolved = resolveHead(notation, pitchClassOf(writtenMidi), "crotchet");
  const pitch = semi - midpoint;
  const y = headCentre(notation, resolved.shape, pitch);
  const hasStem = definitionOf(notation, "crotchet").hasStem;
  return {
    staffLines: staffSemitones(notation).map((s) => s - midpoint),
    ...linesFromMidpoint(notation, semi),
    head: { ...resolved, y },
    stem: hasStem ? stemFor(notation, resolved.shape, y, stemDirectionAt(pitch), stemPlace) : null,
  };
}

// ---- Phrases ---------------------------------------------------------------
//
// A phrase laid out as lines of whole bars. Horizontal positions are in
// semitones from the line's start; vertical ones, as above, in semitones above
// the line's staff midpoint. Heads are spaced by onset: an eighth takes 1.75
// head widths, so a whole note's time is fourteen. An eighth is drawn with the
// crotchet's head; in `repeat` mode a minim or semibreve is drawn as its
// repeat count of heads in one overlapping cluster at its onset, as the engine
// engraves it (repeatedHeadOffsets), a minim's one stem on one of its heads.

/**
 * Head widths per eighth of time: more than the 1.5 head widths a ledger line
 * spans (svg.ts), so two eighths' ledgers, stems and heads never touch.
 */
const EIGHTH_HEADS = 1.75;

/** A head's width, in semitones. */
function headWidth(notation: Notation, shapeName: string): number {
  const shape = notation.shapes[shapeName];
  return shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
}

/**
 * The x offsets, in semitones, of a note's heads from its first head, as the
 * engine engraves them (cnb:build-duration-stencil): in `repeat` mode each
 * head starts (1 - repeatOverlap) of the shape's width after the one before,
 * and a breve is two groups of four, the second starting one staff space
 * after the first group's right edge (cnb:tie-groups). One head, [0], for a
 * duration that is not repeated.
 */
export function repeatedHeadOffsets(notation: Notation, shape: string, durationName: string): number[] {
  const { repeatCounts, repeatOverlap } = notation.durations;
  const count = notation.durations.representationMode === "repeat" ? (repeatCounts[durationName] ?? 1) : 1;
  const width = headWidth(notation, shape);
  const step = (1 - repeatOverlap) * width;
  const group = Math.min(count, 4);
  const offsets = Array.from({ length: group }, (_, i) => i * step);
  const groupStep = (group - 1) * step + width + notation.staff.semitonesPerStaffSpace;
  for (let g = 1; g < count / group; g++) offsets.push(...offsets.slice(0, group).map((x) => x + g * groupStep));
  return offsets;
}

export interface PhraseHead extends SceneHead {
  /** The head's centre, in semitones from the line's start. */
  x: number;
  ledgers: number[];
  continuedLines: number[];
  /** x is from the head's centre, as in a Scene. */
  stem: SceneStem | null;
  /** The flags on its stem: 1 for an eighth with no group to beam to, 2 for such a sixteenth, else 0. */
  flags: number;
  /** The phrase's bar (from 0) and the bar's note (from 0) the head draws. */
  bar: number;
  note: number;
  /** A dotted note's dot, on the last head of its cluster, in the line's coordinates. */
  dot?: Dot;
}

/** A dot's centre, in the line's coordinates. */
export interface Dot {
  x: number;
  y: number;
}

/** A beam from one stem's tip to the other's, in the line's coordinates. */
export interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** The side the stems go, so the beam's thickness lies towards the heads. */
  direction: "up" | "down";
}

/**
 * A rest: never a head, so never lit. y is the staff line a whole rest hangs
 * from or a half rest sits on, or a quarter's or an eighth's centre.
 */
export interface PhraseRest {
  kind: "whole" | "half" | "quarter" | "eighth" | "sixteenth";
  /** Its centre, in semitones from the line's start. */
  x: number;
  y: number;
  /** The phrase's bar (from 0) and the bar's note (from 0) the rest draws. */
  bar: number;
  note: number;
  /** A dotted rest's dot; a rest alone in its bar has none. */
  dot?: Dot;
}

/**
 * A tie from a head (x1) to the next note's head (x2), at y beyond the heads
 * on the side away from the stems, in the line's coordinates: it bows down
 * below them or up above them.
 */
export interface Tie {
  x1: number;
  x2: number;
  y: number;
  direction: "up" | "down";
}

export interface PhraseLine {
  staffLines: number[];
  /** Where the staff ends: the last bar line. */
  width: number;
  /** x of the bar line closing each bar of the line. */
  barLines: number[];
  heads: PhraseHead[];
  beams: Beam[];
  rests: PhraseRest[];
  ties: Tie[];
  /**
   * Each note's and rest's onset, in time order: in beats of the time
   * signature's beat unit from the phrase's start, at the x its first head or
   * the rest is drawn at, and its bar.
   */
  onsets: Onset[];
  /** The pack's clef before the first bar, with `signature: true` where the pack enables it. */
  clef?: SceneClef;
  /** The phrase's key signature after it, with `signature: true` where the pack enables it. */
  keySignature?: SceneKeySignature;
  /** The continued lines as they are drawn: joined across neighbouring notes, or each note's own (continuedRuns). */
  continuedRuns: ContinuedRun[];
}

/** One continued line as drawn: at y (semitones from the midpoint), from x1 to x2, in the line's coordinates. */
export interface ContinuedRun {
  y: number;
  x1: number;
  x2: number;
}

/**
 * The engine's dozenal clef: its two digits side by side, each drawn half as
 * wide as tall, the right one two thirds the height of the left and half a
 * staff space higher.
 */
export interface SceneClef {
  digits: ClefDigit[];
}

/** A clef digit: its left edge and baseline, in the line's coordinates, and its ink height and advance. */
export interface ClefDigit {
  digit: string;
  x: number;
  y: number;
  height: number;
  width: number;
}

/**
 * The engine's notehead-chord key signature: the key's scale from its tonic
 * up an octave, in two columns (even degrees left, odd right), then the
 * separator bar between the columns.
 */
export interface SceneKeySignature {
  heads: SignatureHead[];
  separator: Separator | null;
}

export interface SignatureHead extends SceneHead {
  /** The head's centre, in the line's coordinates. */
  x: number;
  ledgers: number[];
}

/** A bar from y1 up to y2 at x, `thickness` semitones wide, with round ends as LilyPond draws a line. */
export interface Separator {
  x: number;
  y1: number;
  y2: number;
  thickness: number;
  color: string;
}

export interface Onset {
  beat: number;
  x: number;
  bar: number;
}

export interface PhraseScene {
  lines: PhraseLine[];
}

const DURATION_NAMES: Record<number, string> = { 1: "semibreve", 2: "minim", 4: "crotchet", 8: "crotchet", 16: "crotchet" };
const REST_KINDS: Record<number, PhraseRest["kind"]> = { 1: "whole", 2: "half", 4: "quarter", 8: "eighth", 16: "sixteenth" };
/**
 * The staff space, in semitones, at which every pack's ink is sized: Kite
 * 4-369's. svg.ts draws every line, flag, dot, tie and rest at LilyPond's
 * sizes for it, so the ink is equally thick in semitones in every pack, as
 * the operator approved (session 119's second form).
 */
export const INK_SPACE = 3;
/** A second beam's distance from the first, towards the heads: LilyPond's beam spacing, in INK_SPACE staff spaces. */
const SECOND_BEAM_SPACES = 0.75;

/**
 * A rest's y on the staff: a whole rest hangs from the first line above the
 * midpoint, a half rest sits on the highest line at or below it, a quarter, an
 * eighth and a sixteenth are centred on it.
 */
function restY(staffLines: number[], kind: PhraseRest["kind"]): number {
  if (kind === "whole") return Math.min(...staffLines.filter((y) => y > 0));
  if (kind === "half") return Math.max(...staffLines.filter((y) => y <= 0));
  return 0;
}

/** A dot's centre, in staff spaces beyond the right edge of its head or rest. */
const DOT_GAP_SPACES = 0.5;
/** A dot's radius, in INK_SPACE staff spaces, as svg.ts draws it. */
export const DOT_RADIUS_SPACES = 0.25;

/**
 * A dot at x for something at y: at y, or, when y is on one of `lines`, in
 * the middle of the space above (half a staff space up when no line is above).
 */
function dotAt(x: number, y: number, lines: number[], space: number): Dot {
  if (!lines.includes(y)) return { x, y };
  const above = lines.filter((line) => line > y);
  return { x, y: above.length > 0 ? (y + Math.min(...above)) / 2 : y + space / 2 };
}

/** The Configurator's px per semitone, in which a gutter's paddingH is given (display.pxPerSemi). */
const PX_PER_SEMITONE = 16;
/** Staff spaces from the staff's start to the clef's left edge, as the engine engraves it (the Configurator's measurement). */
const CLEF_START_SPACES = 0.75;
/** The dozenal digits' ink height and advance in font units (TeX Gyre Schola Bold, as the Configurator measures them). */
const DIGIT_INK = 722;
const DIGIT_ADVANCE = 574;
/** Staff spaces from a key signature's start to its left column's centre (cnb:keysig-markup-list's base-x-offset). */
const KEY_SIGNATURE_START_SPACES = 1;
const STEPS: Step[] = ["c", "d", "e", "f", "g", "a", "b"];
const MODE_INTERVALS: Record<Key["mode"], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

/**
 * The height a symbol of LilyPond's takes for one of its staff spaces, in
 * semitones (the Configurator's CNBStaff.symbolSpace): the least of the
 * twelve pitch classes' crotchet heads' mean height, a staff space and 3.
 */
function symbolSpace(notation: Notation): number {
  const heights = Array.from({ length: 12 }, (_, pc) => notation.shapes[resolveHead(notation, pc, "crotchet").shape].semitoneHeight);
  return Math.min(heights.reduce((a, b) => a + b, 0) / 12, notation.staff.semitonesPerStaffSpace, 3);
}

/**
 * The engine's dozenal numeral for the staff's register (cnb:dozenal-clef),
 * the midpoint standing for its middle C position: 50 for a midpoint of C5.
 */
function dozenalNumeral(midpoint: number): string {
  const middleCPosition = -midpoint / 2;
  const base = 40 - 5 * Math.floor((middleCPosition + 1) / 3);
  return String(Math.floor(base / 10) * 10 + ((((base % 10) + 10) % 10) * 6) / 5);
}

/**
 * The semitones of the key's scale from its tonic up an octave, as the
 * engine picks them (cnb:keysig-pitches): the tonic in the octave
 * `tonicOctave` names, else the one the staff's middle C position gives
 * (middle C's for a midpoint of C5), each degree spelled as the key spells it.
 */
function keySignatureSemitones(key: Key, midpoint: number, tonicOctave: number | null): number[] {
  const first = STEPS.indexOf(key.tonic.step);
  const tonicClass = STEP_SEMITONES[key.tonic.step] + key.tonic.alter;
  const octave = tonicOctave ?? Math.floor(midpoint / 12) - 1;
  return Array.from({ length: 8 }, (_, t) => {
    const step = STEPS[(first + t) % 7];
    const pitchClass = tonicClass + MODE_INTERVALS[key.mode][t % 7];
    const alter = ((((pitchClass - STEP_SEMITONES[step] + 6) % 12) + 12) % 12) - 6;
    return 12 * (octave + Math.floor((first + t) / 7)) + STEP_SEMITONES[step] + alter;
  });
}

/**
 * What stands before the first bar of every line with `signature: true`:
 * the clef where the pack enables it, its gutter after it, then the key
 * signature where the pack enables it and its gutter, as the engine draws
 * them; `lead` is where the first bar starts.
 */
function lineSignature(notation: Notation, key: Key): { lead: number; clef?: SceneClef; keySignature?: SceneKeySignature } {
  const { midpoint, semitonesPerStaffSpace: space } = notation.staff;
  const out: { lead: number; clef?: SceneClef; keySignature?: SceneKeySignature } = { lead: 0 };
  if (notation.clef.enabled) {
    // cnb:build-dozenal-clef-stencil: the left digit's ink scaled to the
    // clef's height, its baseline 1.5 staff spaces below the middle line and
    // the right one's half a space higher, each digit half as wide and the
    // right one at 2/3 height. The export sizes the numeral
    // (cnb:clef-size-semitones), and the engine scales those offsets about
    // the middle line by its height over 3 staff spaces
    // (cnb:dozenal-clef-offset-scale): so half and a sixth of its height.
    const height = notation.clef.semitoneHeight ?? 3 * symbolSpace(notation);
    const width = (DIGIT_ADVANCE * height) / DIGIT_INK / 2;
    const x = CLEF_START_SPACES * space;
    const y = -height / 2;
    const [left, right] = dozenalNumeral(midpoint);
    out.clef = {
      digits: [
        { digit: left, x, y, height, width },
        { digit: right, x: x + width, y: y + height / 6, height: (2 * height) / 3, width },
      ],
    };
    out.lead = x + 2 * width + notation.clef.paddingH / PX_PER_SEMITONE;
  }
  const signature = notation.keySignature;
  if (signature.enabled) {
    // cnb:keysig-markup-list: even degrees in the left column, odd ones a
    // head's width right, the bar half the widest head left of the right column.
    const start = out.lead + KEY_SIGNATURE_START_SPACES * space;
    const heads = keySignatureSemitones(key, midpoint, signature.tonicOctave).map((semi, i): SignatureHead => {
      const resolved = resolveHead(notation, pitchClassOf(semi), "crotchet");
      return {
        ...resolved,
        x: start + (i % 2 === 1 ? headWidth(notation, resolved.shape) : 0),
        y: headCentre(notation, resolved.shape, semi - midpoint),
        // A signature's marks take their continued lines as ledgers (design §6.1).
        ledgers: Object.values(linesFromMidpoint(notation, semi))
          .flat()
          .sort((a, b) => a - b),
      };
    });
    const widest = Math.max(...heads.map((h) => headWidth(notation, h.shape)));
    const { separator: bar } = signature;
    const thickness = bar.thicknessPct / 100;
    out.keySignature = {
      heads,
      separator:
        bar.enabled && thickness > 0
          ? {
              x: Math.max(...heads.map((h) => h.x)) - widest / 2,
              y1: -bar.extentSemis,
              y2: bar.extentSemis,
              thickness,
              color: bar.color,
            }
          : null,
    };
    out.lead = Math.max(...heads.map((h) => h.x + headWidth(notation, h.shape) / 2)) + signature.paddingH / PX_PER_SEMITONE;
  }
  return out;
}

/**
 * A phrase laid out in lines no wider than `width` semitones, breaking only
 * at bar lines (a bar wider than `width` takes a line of its own). Eighth and
 * sixteenth notes (dotted or not) that start on a quarter beat and fill it,
 * two or more, are beamed as a group: one beam over all of them and a second
 * over each run of sixteenths, a sixteenth alone in its group taking a stub;
 * any other eighth carries a flag, and a sixteenth two. A rest takes its time as a
 * note of its value does, one head wide; a rest alone in its bar is a whole
 * rest centred in the bar. A dotted note or rest is set apart by its dotted
 * length, its dot right of its last head (or the rest) and clear of the next.
 * A tied note is tied from its cluster's last head to the next note's first,
 * on the side away from its stem, in two pieces across a line break.
 *
 * `spacing` sets the notes closer (under 1) or further apart: the fraction of
 * the distance their time sets them apart by at 1. A note's last head stands
 * at least the distance an eighth is set from an eighth at 1 before the next
 * note, so no head, stem or ledger of one note touches the next's: a note
 * whose time gives it less (a sixteenth's) takes that much, and its bar's
 * longer notes give it back as far as their own need allows, so the bar
 * keeps its width. A phrase with no such note is set apart by time alone.
 *
 * With `signature: true` every line opens with the pack's clef and the
 * phrase's key signature where the pack enables them (lineSignature), and
 * all the line draws after them moves on by their width. Every stem stands at
 * `stemPlace` where the notation offers it, else at the pack's own place.
 */
export function phraseScene(
  notation: Notation,
  phrase: Phrase,
  width: number,
  spacing = 1,
  options: { signature?: boolean; stemPlace?: StemPlace } = {},
): PhraseScene {
  const { lead, ...opening } = options.signature ? lineSignature(notation, phrase.key) : { lead: 0 };
  const { stemPlace } = options;
  const { midpoint } = notation.staff;
  const unitShape = notation.shapes[resolveHead(notation, 0, "crotchet").shape];
  const unit = unitShape.naturalWidth * (unitShape.semitoneHeight / unitShape.naturalHeight);
  const bar = barLength(phrase.time);
  const offsetsOf = (midi: number, name: string) =>
    repeatedHeadOffsets(notation, resolveHead(notation, pitchClassOf(midi), name).shape, name);
  const space = notation.staff.semitonesPerStaffSpace;
  // The x of a note's last head from its first (a rest is one head), and a dot's room past it.
  const lastOffset = (note: Note) =>
    (note.pitch === null ? 0 : offsetsOf(midiNumber(note.pitch), DURATION_NAMES[note.base]).at(-1)!) +
    (note.dots > 0 ? DOT_GAP_SPACES * space + DOT_RADIUS_SPACES * INK_SPACE : 0);

  const wholeWidth = spacing * 8 * EIGHTH_HEADS * unit;
  const barTime = (bar.num / bar.den) * wholeWidth;

  // Each note's x from its bar's first head. A note stands its time's room at
  // the spacing after the note before, or, where that note's heads and dot
  // and an eighth's gap need more (a short note), that need. The bar's other
  // notes give that room back, each in proportion to what its time gives it
  // past its own need, as far as the bar's time allows, so the bar keeps its
  // width; what they cannot give back widens the bar.
  const places = phrase.bars.map((notes) => {
    const steps = notes.slice(0, -1).map((note) => {
      const value = noteDuration(note);
      return { time: (value.num / value.den) * wholeWidth, need: lastOffset(note) + EIGHTH_HEADS * unit };
    });
    const sizes = steps.map(({ time, need }) => Math.max(time, need));
    if (steps.some(({ time, need }) => need > time)) {
      // The steps' room within the bar's time, a head width each side of its notes.
      const room = barTime - 2 * unit - lastOffset(notes.at(-1)!);
      const excess = sizes.reduce((a, b) => a + b, 0) - room;
      const surplus = steps.reduce((sum, { time, need }) => sum + Math.max(0, time - need), 0);
      const k = excess <= 0 || surplus === 0 ? 0 : Math.min(1, excess / surplus);
      steps.forEach(({ time, need }, i) => {
        if (time > need) sizes[i] = time - k * (time - need);
      });
    }
    let x = 0;
    return notes.map((_, n) => {
      const at = x;
      x += sizes[n] ?? 0;
      return at;
    });
  });

  // Every bar is as wide as its time at the spacing, or as its notes' places
  // and clusters, a head width from the last head of each to the bar line, as
  // the first head stands a head width from the bar's start.
  let barWidth = barTime;
  phrase.bars.forEach((notes, b) => {
    notes.forEach((note, n) => {
      barWidth = Math.max(barWidth, unit + places[b][n] + lastOffset(note) + unit);
    });
  });

  const barsPerLine = Math.max(1, Math.floor((width - lead) / barWidth));
  const staffLines = staffSemitones(notation).map((s) => s - midpoint);
  const lines: PhraseLine[] = [];

  // A tied note's last head and its line, the side its tie takes and the y
  // it is drawn at, until the next note's first head is placed.
  let tied: { head: PhraseHead; line: PhraseLine; direction: "up" | "down"; y: number } | null = null;
  // Ties the tied note to `first`, the next note's first head, and keeps
  // `last`, this note's last head, when this note is tied on.
  const tie = (note: Note, y: number, first: PhraseHead, last: PhraseHead) => {
    const line = lines[lines.length - 1];
    if (tied) {
      const { head, direction } = tied;
      const x1 = head.x + headWidth(notation, head.shape) / 3;
      const x2 = first.x - headWidth(notation, first.shape) / 3;
      if (tied.line === line) line.ties.push({ x1, x2, y: tied.y, direction });
      else {
        tied.line.ties.push({ x1, x2: tied.line.width, y: tied.y, direction });
        line.ties.push({ x1: lead, x2, y: tied.y, direction });
      }
    }
    tied = null;
    if (!note.tie) return;
    // Away from the stem: below an up stem, above a down one.
    const direction = (last.stem?.direction ?? stemDirectionAt(y)) === "up" ? "down" : "up";
    const reach = notation.shapes[last.shape].semitoneHeight / 2 + space / 4;
    tied = { head: last, line, direction, y: direction === "down" ? last.y - reach : last.y + reach };
  };

  phrase.bars.forEach((notes, b) => {
    if (b % barsPerLine === 0) {
      lines.push({ staffLines, width: lead, barLines: [], heads: [], beams: [], rests: [], ties: [], onsets: [], continuedRuns: [], ...opening });
    }
    const line = lines[lines.length - 1];
    const start = line.width;
    let onset = duration(0, 1);
    let beat = b * phrase.time.beats;
    notes.forEach((note, n) => {
      // A rest alone in its bar is centred in it, as it is drawn.
      const lone = notes.length === 1 && note.pitch === null;
      line.onsets.push({ beat, x: lone ? start + barWidth / 2 : start + unit + places[b][n], bar: b });
      const value = noteDuration(note);
      beat += (value.num * phrase.time.beatUnit) / value.den;
    });

    for (let n = 0; n < notes.length; n++) {
      const note = notes[n];
      const value = noteDuration(note);
      const xAt = (m: number) => start + unit + places[b][m];

      if (note.pitch === null) {
        const lone = notes.length === 1;
        const kind = lone ? "whole" : REST_KINDS[note.base];
        const x = lone ? start + barWidth / 2 : xAt(n);
        const rest: PhraseRest = { kind, x, y: restY(staffLines, kind), bar: b, note: n };
        if (note.dots > 0 && !lone) rest.dot = dotAt(x + unit / 2 + DOT_GAP_SPACES * space, rest.y, staffLines, space);
        line.rests.push(rest);
        tied = null;
        onset = add(onset, value);
        continue;
      }
      const midi = midiNumber(note.pitch);
      const y = gridSemitone(midi) - midpoint;
      // A dotted note's dot, right of the head given (its cluster's last), off the lines.
      const dotOn = (head: PhraseHead, dots: number, pitchY: number): PhraseHead =>
        dots === 0
          ? head
          : {
              ...head,
              dot: dotAt(head.x + headWidth(notation, head.shape) / 2 + DOT_GAP_SPACES * space, pitchY, [...staffLines, ...head.ledgers, ...head.continuedLines], space),
            };
      const dotted = (head: PhraseHead) => dotOn(head, note.dots, y);

      if (note.base === 8 || note.base === 16) {
        // The group from here: following eighths and sixteenths, all notes, filling a quarter beat.
        const onBeat = (4 * onset.num) % onset.den === 0;
        let group = 0;
        let filled = duration(0, 1);
        while (onBeat && filled.num / filled.den < 1 / 4) {
          const member = notes[n + group];
          if (!member || member.pitch === null || (member.base !== 8 && member.base !== 16)) break;
          filled = add(filled, noteDuration(member));
          group++;
        }
        if (group < 2 || filled.num / filled.den !== 1 / 4) {
          const head = dotted({ ...placeHead(notation, midi, y, "crotchet", stemDirectionAt(y), stemPlace, xAt(n), b, n), flags: note.base === 8 ? 1 : 2 });
          line.heads.push(head);
          tie(note, y, head, head);
          onset = add(onset, value);
          continue;
        }
        const members = notes.slice(n, n + group);
        const ys = members.map((m) => gridSemitone(midiNumber(m.pitch!)) - midpoint);
        const direction = stemDirectionAt(ys.reduce((far, my) => (Math.abs(my) > Math.abs(far) ? my : far)));
        const placed = members.map((m, i) => {
          const head = placeHead(notation, midiNumber(m.pitch!), ys[i], "crotchet", direction, stemPlace, xAt(n + i), b, n + i);
          onset = add(onset, noteDuration(m));
          return dotOn(head, m.dots, ys[i]);
        });
        // The beam from the first stem's tip to the last's, moved out as far as a middle stem needs.
        const xs = placed.map((h) => h.x + h.stem!.x);
        const tips = placed.map((h) => h.stem!.y2);
        const line0 = (x: number) => {
          const t = (x - xs[0]) / (xs.at(-1)! - xs[0]);
          return tips[0] * (1 - t) + tips.at(-1)! * t;
        };
        const outward = direction === "up" ? 1 : -1;
        const shift = Math.max(0, ...tips.map((tip, i) => outward * (tip - line0(xs[i]))));
        const beamAt = (x: number, level: number) => line0(x) + outward * (shift - level * SECOND_BEAM_SPACES * INK_SPACE);
        const beam = (x1: number, x2: number, level: number): Beam => ({ x1, y1: beamAt(x1, level), x2, y2: beamAt(x2, level), direction });
        placed.forEach((h, i) => {
          const stemmed = { ...h, stem: { ...h.stem!, y2: beamAt(xs[i], 0) } };
          line.heads.push(stemmed);
          tie(members[i], ys[i], stemmed, stemmed);
        });
        line.beams.push(beam(xs[0], xs.at(-1)!, 0));
        // A second beam over each run of sixteenths, a stub on a sixteenth alone.
        for (let i = 0; i < group; i++) {
          if (members[i].base !== 16 || members[i - 1]?.base === 16) continue;
          let j = i;
          while (members[j + 1]?.base === 16) j++;
          if (j > i) line.beams.push(beam(xs[i], xs[j], 1));
          else line.beams.push(i === 0 ? beam(xs[i], xs[i] + unit, 1) : beam(xs[i] - unit, xs[i], 1));
        }
        n += group - 1;
        continue;
      }

      // A cluster's one stem stands on its last head when it goes up and its
      // first when it goes down (cnb:multinote-stem-on-head).
      const name = DURATION_NAMES[note.base];
      const direction = stemDirectionAt(y);
      const offsets = offsetsOf(midi, name);
      const stemmed = direction === "up" ? offsets.length - 1 : 0;
      const cluster = offsets.map((offset, i) => {
        const head = placeHead(notation, midi, y, name, direction, stemPlace, xAt(n) + offset, b, n);
        const drawn = i === stemmed ? head : { ...head, stem: null };
        return i === offsets.length - 1 ? dotted(drawn) : drawn;
      });
      line.heads.push(...cluster);
      // A cluster's heads share its stem's direction, or the one its pitch would take.
      tie(note, y, cluster[0], { ...cluster.at(-1)!, stem: cluster[stemmed].stem });
      onset = add(onset, value);
    }
    line.width = start + barWidth;
    line.barLines.push(line.width);
  });
  for (const line of lines) line.continuedRuns = continuedRuns(notation, line);
  return { lines };
}

/**
 * How the pack's continued lines are laid out (the Configurator's
 * lines-beyond-the-staff design §3): an isolated line's length in notehead
 * widths, and whether neighbouring notes' lines join. Like the staff lines,
 * 2 and joined; like ledgers, 1.5 and each note its own; custom, its own.
 */
export function continuedStyle(notation: Notation): { length: number; join: boolean } {
  const style = notation.ledgers.lineStyle;
  if (style === "staff") return { length: 2, join: true };
  if (style === "ledgers") return { length: 1.5, join: false };
  return { length: style.length, join: style.join };
}

/**
 * The room engine 1.11.0 leaves between two neighbours' unjoined lines, in
 * staff spaces: LilyPond's ledger gap, 0.1 of the unmagnified staff space,
 * at the packs' magnification of 7/4 (engine.defaultMagnify); and the least
 * a cut-back line keeps beyond its head, in its head's widths.
 */
const UNJOINED_GAP_SPACES = 0.1 / (7 / 4);
const UNJOINED_MIN_HEADS = 0.25;

/**
 * A line of music's continued lines as engine 1.11.0 draws them (design
 * §6.3, cnb:continued-line-runs). A note is one column, a repeat-mode
 * cluster's heads together, from its leftmost head's left edge to its
 * rightmost's right edge, and its width that extent (the engine takes a
 * column's widest notehead, and a repeat-mode note is one notehead whose
 * stencil holds its heads: the design's "the head's or the repeated
 * group's" width). Joined, at each height one line across each run of
 * neighbouring columns that all take it, overhanging the first's left edge
 * and the last's right edge by (length - 1)/2 of that column's width,
 * so a column alone has the isolated length: a run is broken by a rest
 * between two columns, by a column that does not take the line and by the
 * end of the line of music, never by a bar line, an accidental or a tie, at
 * any distance. (The engine also breaks at a clef or key change, a double or
 * final bar and between voices with no note sounding; a trainer phrase has
 * one voice and none of those inside a line.) Unjoined, each column has its
 * own line, and two neighbours' lines at a height closer than the gap are cut
 * back to leave it about the middle between their heads, though never to
 * less than a quarter head beyond a head. A key signature's heads take their
 * lines as ledgers, so none here. phraseScene gives each line its own; a
 * line whose heads are moved after (the app's centreBar) takes them anew.
 */
export function continuedRuns(notation: Notation, line: PhraseLine): ContinuedRun[] {
  const { length, join } = continuedStyle(notation);
  const over = (length - 1) / 2;
  const gap = UNJOINED_GAP_SPACES * notation.staff.semitonesPerStaffSpace;

  type Column = { left: number; right: number; width: number; heights: number[]; breakBefore: boolean };
  const columns: Column[] = [];
  let key = "";
  for (const head of [...line.heads].sort((a, b) => a.x - b.x)) {
    const width = headWidth(notation, head.shape);
    const at = `${head.bar}:${head.note}`;
    const last = columns.at(-1);
    if (last && at === key) {
      // A repeat-mode note is one notehead to the engine, its width its heads' together.
      last.right = Math.max(last.right, head.x + width / 2);
      last.width = last.right - last.left;
      continue;
    }
    const left = head.x - width / 2;
    const breakBefore = !!last && line.rests.some((r) => r.x > last.right && r.x < left);
    columns.push({ left, right: head.x + width / 2, width, heights: head.continuedLines, breakBefore });
    key = at;
  }

  const runs: ContinuedRun[] = [];
  const heights = [...new Set(columns.flatMap((c) => c.heights))].sort((a, b) => a - b);
  for (const y of heights) {
    // The runs of columns at this height, each as its first and last column.
    const spans: { first: Column; last: Column }[] = [];
    let open = false;
    for (const c of columns) {
      if (!c.heights.includes(y)) {
        open = false;
        continue;
      }
      if (open && join && !c.breakBefore) spans.at(-1)!.last = c;
      else spans.push({ first: c, last: c });
      open = true;
    }
    const lines = spans.map(({ first, last }) => ({ y, x1: first.left - over * first.width, x2: last.right + over * last.width }));
    if (!join) {
      for (let k = 1; k < lines.length; k++) {
        if (lines[k].x1 - lines[k - 1].x2 >= gap) continue;
        const [prev, next] = [spans[k - 1].last, spans[k].first];
        const middle = (prev.right + next.left) / 2;
        lines[k - 1].x2 = Math.max(middle - gap / 2, prev.right + UNJOINED_MIN_HEADS * prev.width);
        lines[k].x1 = Math.min(middle + gap / 2, next.left - UNJOINED_MIN_HEADS * next.width);
      }
    }
    runs.push(...lines);
  }
  return runs;
}

/** A head of `midi`, whose pitch is at y, its stem turned `direction` and at `stemPlace`. */
function placeHead(
  notation: Notation,
  midi: number,
  y: number,
  durationName: string,
  direction: "up" | "down",
  stemPlace: StemPlace | undefined,
  x: number,
  bar: number,
  note: number,
): PhraseHead {
  const resolved = resolveHead(notation, pitchClassOf(midi), durationName);
  const { midpoint } = notation.staff;
  const centre = headCentre(notation, resolved.shape, y);
  return {
    ...resolved,
    y: centre,
    x,
    ...linesFromMidpoint(notation, gridSemitone(midi)),
    stem: definitionOf(notation, durationName).hasStem ? stemFor(notation, resolved.shape, centre, direction, stemPlace) : null,
    flags: 0,
    bar,
    note,
  };
}
