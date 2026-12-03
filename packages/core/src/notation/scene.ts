// One written pitch at a quarter, laid out on the notation's staff. Every
// vertical position is in semitones above the staff midpoint (up is
// positive); horizontal positions are in semitones from the head's centre.
//
// Sizes the engine fixes rather than the config (stem length, and the line
// thicknesses svg.ts draws) are LilyPond's defaults in staff spaces, as the
// Configurator's own preview draws them: its display.stemExtension and
// lineDefaults change none of them.
import { NotationError, type Notation, type LedgerTemplate } from "../pack/notation";
import { add, duration, type Duration } from "../music/duration";
import { barLength, midiNumber, noteDuration, type Note, type Phrase } from "../music/phrase";

/**
 * MIDI number of middle C, which sits at semitone 0 of the config's grid, as
 * in the engine and the Configurator's .ly export (middle C = 0): Kite's
 * midpoint, 12, is C5, as the engine engraves it (session 13's oracle).
 */
const MIDDLE_C_MIDI = 60;
const MIDDLE_C_SEMI = 0;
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
    const { pitchClasses, durations } = rule.match;
    if (pitchClasses !== "all" && !pitchClasses.includes(pitchClass)) continue;
    if (durations !== "all" && !durations.includes(duration)) continue;
    Object.assign(head, rule.apply);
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

/** A stem from the shape's anchor of a head centred at y, one stem length long. */
function stemFor(notation: Notation, shapeName: string, y: number, direction: "up" | "down"): SceneStem {
  const shape = notation.shapes[shapeName];
  const scale = shape.semitoneHeight / shape.naturalHeight;
  const anchor = direction === "up" ? shape.anchors.crotchetUp : shape.anchors.crotchetDown;
  const length = STEM_LENGTH_SPACES * notation.staff.semitonesPerStaffSpace;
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

/** One written pitch (a MIDI number) as a quarter note on the notation's staff. */
export function quarterNoteScene(notation: Notation, writtenMidi: number): Scene {
  const { midpoint } = notation.staff;
  const semi = gridSemitone(writtenMidi);
  const resolved = resolveHead(notation, pitchClassOf(writtenMidi), "crotchet");
  const pitch = semi - midpoint;
  const y = headCentre(notation, resolved.shape, pitch);
  const hasStem = definitionOf(notation, "crotchet").hasStem;
  return {
    staffLines: staffSemitones(notation).map((s) => s - midpoint),
    ledgers: ledgerSemitones(notation, semi).map((s) => s - midpoint),
    head: { ...resolved, y },
    stem: hasStem ? stemFor(notation, resolved.shape, y, stemDirectionAt(pitch)) : null,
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
  /** x is from the head's centre, as in a Scene. */
  stem: SceneStem | null;
  /** An eighth with no pair to beam to: its stem carries a flag. */
  flagged: boolean;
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
  kind: "whole" | "half" | "quarter" | "eighth";
  /** Its centre, in semitones from the line's start. */
  x: number;
  y: number;
  /** The phrase's bar (from 0) and the bar's note (from 0) the rest draws. */
  bar: number;
  note: number;
  /** A dotted rest's dot; a rest alone in its bar has none. */
  dot?: Dot;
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
}

export interface PhraseScene {
  lines: PhraseLine[];
}

const DURATION_NAMES: Record<number, string> = { 1: "semibreve", 2: "minim", 4: "crotchet", 8: "crotchet" };
const REST_KINDS: Record<number, PhraseRest["kind"]> = { 1: "whole", 2: "half", 4: "quarter", 8: "eighth" };

/**
 * A rest's y on the staff: a whole rest hangs from the first line above the
 * midpoint, a half rest sits on the highest line at or below it, a quarter and
 * an eighth are centred on it.
 */
function restY(staffLines: number[], kind: PhraseRest["kind"]): number {
  if (kind === "whole") return Math.min(...staffLines.filter((y) => y > 0));
  if (kind === "half") return Math.max(...staffLines.filter((y) => y <= 0));
  return 0;
}

/** A dot's centre, in staff spaces beyond the right edge of its head or rest. */
const DOT_GAP_SPACES = 0.5;
/** The room a dot takes past that edge: its gap and its radius, 0.25 staff spaces as svg.ts draws it. */
const DOT_ROOM_SPACES = DOT_GAP_SPACES + 0.25;

/**
 * A dot at x for something at y: at y, or, when y is on one of `lines`, in
 * the middle of the space above (half a staff space up when no line is above).
 */
function dotAt(x: number, y: number, lines: number[], space: number): Dot {
  if (!lines.includes(y)) return { x, y };
  const above = lines.filter((line) => line > y);
  return { x, y: above.length > 0 ? (y + Math.min(...above)) / 2 : y + space / 2 };
}

/**
 * A phrase laid out in lines no wider than `width` semitones, breaking only
 * at bar lines (a bar wider than `width` takes a line of its own). An eighth
 * on a quarter beat followed by another undotted eighth note is beamed to it;
 * any other eighth, a dotted one too, is flagged. A rest takes its time as a
 * note of its value does, one head wide; a rest alone in its bar is a whole
 * rest centred in the bar. A dotted note or rest is set apart by its dotted
 * length, its dot right of its last head (or the rest) and clear of the next.
 * Throws a RangeError naming the bar and note of anything it does not draw
 * yet: a tie or a sixteenth.
 *
 * `spacing` sets the notes closer (under 1) or further apart: the fraction of
 * the distance their time sets them apart by at 1. It is held no smaller than
 * the phrase allows, so a note's last head stands at least the distance an
 * eighth is set from an eighth at 1 before the next note, and no head, stem
 * or ledger of one note touches the next's.
 */
export function phraseScene(notation: Notation, phrase: Phrase, width: number, spacing = 1): PhraseScene {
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
    (note.dots > 0 ? DOT_ROOM_SPACES * space : 0);

  // Every note is one the scene draws, and the spacing no closer than any two
  // following notes of a bar allow (and than 1, today's spacing, asks).
  let floor = 0;
  phrase.bars.forEach((notes, b) => {
    notes.forEach((note, n) => {
      const what =
        note.tie ? "a tie"
        : !(note.base in DURATION_NAMES) ? `a 1/${note.base} note`
        : null;
      if (what) throw new RangeError(`bar ${b + 1}, note ${n + 1}: ${what} is not drawn yet`);
      if (n === notes.length - 1) return;
      const last = lastOffset(note);
      const value = noteDuration(note);
      floor = Math.max(floor, (last + EIGHTH_HEADS * unit) / ((value.num / value.den) * 8 * EIGHTH_HEADS * unit));
    });
  });
  const wholeWidth = Math.max(spacing, Math.min(floor, 1)) * 8 * EIGHTH_HEADS * unit;

  // Every bar is wide enough for its clusters: a head width from the last head
  // of each to the bar line, as the first head stands a head width from the
  // bar's start.
  let barWidth = (bar.num / bar.den) * wholeWidth;
  phrase.bars.forEach((notes) => {
    let onset = duration(0, 1);
    notes.forEach((note) => {
      const last = lastOffset(note);
      barWidth = Math.max(barWidth, unit + (onset.num / onset.den) * wholeWidth + last + unit);
      onset = add(onset, noteDuration(note));
    });
  });

  const barsPerLine = Math.max(1, Math.floor(width / barWidth));
  const staffLines = staffSemitones(notation).map((s) => s - midpoint);
  const lines: PhraseLine[] = [];

  phrase.bars.forEach((notes, b) => {
    if (b % barsPerLine === 0) lines.push({ staffLines, width: 0, barLines: [], heads: [], beams: [], rests: [] });
    const line = lines[lines.length - 1];
    const start = line.width;
    let onset = duration(0, 1);

    for (let n = 0; n < notes.length; n++) {
      const note = notes[n];
      const value = noteDuration(note);
      const xAt = (t: Duration) => start + unit + (t.num / t.den) * wholeWidth;

      if (note.pitch === null) {
        const lone = notes.length === 1;
        const kind = lone ? "whole" : REST_KINDS[note.base];
        const x = lone ? start + barWidth / 2 : xAt(onset);
        const rest: PhraseRest = { kind, x, y: restY(staffLines, kind), bar: b, note: n };
        if (note.dots > 0 && !lone) rest.dot = dotAt(x + unit / 2 + DOT_GAP_SPACES * space, rest.y, staffLines, space);
        line.rests.push(rest);
        onset = add(onset, value);
        continue;
      }
      const midi = midiNumber(note.pitch);
      const y = gridSemitone(midi) - midpoint;
      // A dotted note's dot, right of the head given (its cluster's last), off the lines.
      const dotted = (head: PhraseHead): PhraseHead =>
        note.dots === 0
          ? head
          : {
              ...head,
              dot: dotAt(head.x + headWidth(notation, head.shape) / 2 + DOT_GAP_SPACES * space, y, [...staffLines, ...head.ledgers], space),
            };

      if (note.base === 8) {
        const next = notes[n + 1];
        const onBeat = (4 * onset.num) % onset.den === 0;
        if (note.dots > 0 || !onBeat || next?.base !== 8 || next.pitch === null || next.dots > 0) {
          const head = placeHead(notation, midi, y, "crotchet", stemDirectionAt(y), xAt(onset), b, n);
          line.heads.push(dotted({ ...head, flagged: true }));
          onset = add(onset, value);
          continue;
        }
        const nextY = gridSemitone(midiNumber(next.pitch!)) - midpoint;
        const direction = stemDirectionAt(Math.abs(nextY) > Math.abs(y) ? nextY : y);
        const pair = [
          placeHead(notation, midi, y, "crotchet", direction, xAt(onset), b, n),
          placeHead(notation, midiNumber(next.pitch!), nextY, "crotchet", direction, xAt(add(onset, value)), b, n + 1),
        ];
        line.heads.push(...pair);
        const [s1, s2] = pair.map((h) => ({ x: h.x + h.stem!.x, y: h.stem!.y2 }));
        line.beams.push({ x1: s1.x, y1: s1.y, x2: s2.x, y2: s2.y, direction });
        onset = add(onset, add(value, value));
        n++;
        continue;
      }

      // A cluster's one stem stands on its last head when it goes up and its
      // first when it goes down (cnb:multinote-stem-on-head).
      const name = DURATION_NAMES[note.base];
      const direction = stemDirectionAt(y);
      const offsets = offsetsOf(midi, name);
      const stemmed = direction === "up" ? offsets.length - 1 : 0;
      offsets.forEach((offset, i) => {
        const head = placeHead(notation, midi, y, name, direction, xAt(onset) + offset, b, n);
        const drawn = i === stemmed ? head : { ...head, stem: null };
        line.heads.push(i === offsets.length - 1 ? dotted(drawn) : drawn);
      });
      onset = add(onset, value);
    }
    line.width = start + barWidth;
    line.barLines.push(line.width);
  });
  return { lines };
}

/** A head of `midi`, whose pitch is at y, its stem turned `direction`. */
function placeHead(
  notation: Notation,
  midi: number,
  y: number,
  durationName: string,
  direction: "up" | "down",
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
    ledgers: ledgerSemitones(notation, gridSemitone(midi)).map((s) => s - midpoint),
    stem: definitionOf(notation, durationName).hasStem ? stemFor(notation, resolved.shape, centre, direction) : null,
    flagged: false,
    bar,
    note,
  };
}
