// The Configurator config (schema "1.0") read into a typed Notation. This is
// the only code that reads raw config: everything downstream takes the
// Notation, so a schema change is a change here and in its tests.
//
// A config's `staff.lineDefaults`, `staff.lineOverrides`, `ledgers.lineDefaults`
// and `ledgers.lineOverrides` are not read: the Configurator retired them in
// 1.1.0 (its session 34), and its preview and export, like the engine, draw
// every pack's lines at LilyPond's defaults, as svg.ts does. A pack saved
// before then may still carry them. Nor is `engine.stemsBehindHeads`, which a
// config saved by 1.4.0 may carry: svg.ts draws every stem behind its head.

/** A point in a shape's own SVG units (y grows downwards). */
export interface Point {
  x: number;
  y: number;
}

/** Where a head's stem stands: at its middle or at its side. */
export type StemPlace = "middle" | "side";

/** The points a crotchet's stem leaves the head at. */
export interface Anchors {
  crotchetUp: Point;
  crotchetDown: Point;
}

export interface Shape {
  /** The outline, in the shape's own SVG units. */
  svgPath: string;
  /** The cut-out drawn when the head is hollow, if the shape has one. */
  svgHollowPath?: string;
  naturalWidth: number;
  naturalHeight: number;
  /** How many semitones `naturalHeight` spans. */
  semitoneHeight: number;
  /** The anchors in use, at `anchorsPlace` where the config says. */
  anchors: Anchors;
  anchorsPlace?: StemPlace;
  /** The same points at the other place, where the shape has both. */
  otherAnchors?: Anchors;
  /**
   * The head's pitch point, where it aligns to its semitone, in the shape's
   * own SVG units (LY spec §4.1e). With none, the head is centred on its
   * pitch.
   */
  reference?: Point;
}

/**
 * The staff's geometry. Its retired `lineDefaults` and `lineOverrides` are
 * not read: staff lines are drawn at the engine's defaults (svg.ts).
 */
export interface Staff {
  /** Staff-line semitones within the octave. */
  semitonePattern: number[];
  /** The semitone in the middle of the staff (0 is middle C, so 12 is C5). */
  midpoint: number;
  semitonesPerStaffSpace: number;
}

export interface LedgerTemplate {
  semiWithinOctave: number;
  triggerPCs: number[];
  triggerMode: "override" | "proximity";
}

/**
 * How the staff extensions are drawn (the Configurator's design §3): like
 * the staff lines, like ledgers, or a custom line, its thickness in staff
 * spaces, colour, isolated length in notehead widths and whether
 * neighbouring notes' lines join.
 */
export type LineStyle = "staff" | "ledgers" | { thickness: number; color: string; length: number; join: boolean };

/**
 * Which ledgers a head gets, and the lines beyond the staff (the
 * Configurator's lines-beyond-the-staff design §2). The retired
 * `lineDefaults` and `lineOverrides` are not read: ledgers are drawn at the
 * engine's defaults (svg.ts).
 */
export interface Ledgers {
  templates: LedgerTemplate[];
  proximityRule: boolean;
  /** "ledgers" (the default): ordinary ledgers; "octave-pattern": the staff's own lines continued. */
  beyondStaff: "ledgers" | "octave-pattern";
  /** A whole line group at a time ("group", the default) or one line ("line"). */
  reveal: "group" | "line";
  /** A note in a gap touching no line brings in the next group ("next-group", the default) or "wait"s. */
  floating: "next-group" | "wait";
  /** A gap ledger the head touches holds the note (true, the default). */
  gapLedgersHold: boolean;
  lineStyle: LineStyle;
}

export interface NoteheadRule {
  name: string;
  priority: number;
  match: {
    pitchClasses: "all" | number[];
    durations: "all" | string[];
  };
  apply: { shape?: string; hollow?: boolean; color?: string };
}

export interface DurationDefinition {
  name: string;
  /**
   * The shape a head of this duration has before the notehead rules. It may
   * name no shape in the pack when a rule always overrides it: the scene
   * judges the shape a head ends up with.
   */
  defaultShape: string;
  defaultHollow: boolean;
  hasStem: boolean;
}

export interface Durations {
  definitions: DurationDefinition[];
  representationMode: "shape" | "repeat";
  /**
   * Heads per note by duration in `repeat` mode: the engine's fixed counts
   * (minim 2, semibreve 4, breve 8 as two tied semibreve groups), as the
   * Configurator draws them. A config's own `durations.repeatCounts`,
   * retired in the Configurator's session 34, is not read. Empty in `shape`
   * mode.
   */
  repeatCounts: Record<string, number>;
  /**
   * How much each repeated head overlaps the one before, as a share of its
   * own width: `durations.repeatOverlap`, else 1/3, which the Configurator's
   * export writes as `cnb:multinote-overlap` and the engine reads in place
   * of the retired `engine.multinotePadding` (not read here).
   */
  repeatOverlap: number;
}

/** The engine's heads per note in `repeat` mode (the Configurator's CNBCard.repeatCount). */
const ENGINE_REPEAT_COUNTS: Readonly<Record<string, number>> = { minim: 2, semibreve: 4, breve: 8 };
/** The Configurator's overlap when a config sets none. */
const DEFAULT_REPEAT_OVERLAP = 1 / 3;

/**
 * The pack's clef (`clef`): the engine's dozenal numeral is the one kind this
 * core draws. Read whether enabled or not; a pack with no clef has one that
 * is not enabled.
 */
export interface Clef {
  enabled: boolean;
  /** The active glyph's kind, or null when no glyph is active. */
  kind: "dozenal" | null;
  /** The numeral's height in semitones, or null for the automatic height. */
  semitoneHeight: number | null;
  /** The gutter after the clef, in the Configurator's px (16 to a semitone). */
  paddingH: number;
}

/**
 * The pack's key signature (`keys.keySignature`), the engine's notehead
 * chords: the key's scale from its tonic, then a separator bar. Enabled only
 * when keys and the signature both are; a pack with none has one that is not.
 */
export interface KeySignature {
  enabled: boolean;
  style: "notehead-chords";
  rule: "scale-from-tonic";
  /** The tonic's octave (0 starts at middle C), or null to take it from the staff. */
  tonicOctave: number | null;
  separator: { enabled: boolean; color: string; thicknessPct: number; extentSemis: number };
  /** The gutter after the signature, in the Configurator's px (16 to a semitone). */
  paddingH: number;
}

/**
 * The stem's place over every shape a head can resolve to: `own` is where
 * their anchors in use are, null when one does not say or they differ, and
 * `choosable` is true when every one has both sets of anchors.
 */
export interface Stems {
  own: StemPlace | null;
  choosable: boolean;
}

export interface Notation {
  shapes: Record<string, Shape>;
  stems: Stems;
  staff: Staff;
  ledgers: Ledgers;
  /** Sorted by ascending priority: a later rule overrides an earlier one. */
  noteheadRules: NoteheadRule[];
  durations: Durations;
  clef: Clef;
  keySignature: KeySignature;
}

/** The Configurator's gutter after a clef or key signature when a config sets none, in px. */
const DEFAULT_GUTTER = 12;

/** A config that is not a Notation this core can draw; `field` names why. */
export class NotationError extends Error {
  readonly field: string;
  constructor(field: string, message: string) {
    super(`${field}: ${message}`);
    this.name = "NotationError";
    this.field = field;
  }
}

type Json = Record<string, unknown>;

function object(value: unknown, field: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new NotationError(field, value === undefined ? "is missing" : "must be an object");
  }
  return value as Json;
}

function number(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new NotationError(field, value === undefined ? "is missing" : "must be a number");
  }
  return value;
}

function string(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new NotationError(field, value === undefined ? "is missing" : "must be a string");
  }
  return value;
}

function boolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new NotationError(field, value === undefined ? "is missing" : "must be true or false");
  }
  return value;
}

function array<T>(value: unknown, field: string, item: (v: unknown, f: string) => T): T[] {
  if (!Array.isArray(value)) {
    throw new NotationError(field, value === undefined ? "is missing" : "must be an array");
  }
  return value.map((v, i) => item(v, `${field}[${i}]`));
}

function allOr<T>(value: unknown, field: string, item: (v: unknown, f: string) => T): "all" | T[] {
  return value === "all" ? "all" : array(value, field, item);
}

function point(value: unknown, field: string): Point {
  const p = object(value, field);
  return { x: number(p.x, `${field}.x`), y: number(p.y, `${field}.y`) };
}

function anchors(value: unknown, field: string): Anchors {
  const a = object(value, field);
  return {
    crotchetUp: point(a.crotchetUp, `${field}.crotchetUp`),
    crotchetDown: point(a.crotchetDown, `${field}.crotchetDown`),
  };
}

function shape(value: unknown, field: string): Shape {
  const s = object(value, field);
  const place = s.anchorsPlace;
  if (place !== undefined && place !== "middle" && place !== "side") {
    throw new NotationError(`${field}.anchorsPlace`, `is not supported: ${JSON.stringify(place)}`);
  }
  if (s.otherAnchors !== undefined && place === undefined) {
    throw new NotationError(`${field}.anchorsPlace`, "is missing, and otherAnchors needs it");
  }
  return {
    svgPath: string(s.svgPath, `${field}.svgPath`),
    ...(s.svgHollowPath === undefined
      ? {}
      : { svgHollowPath: string(s.svgHollowPath, `${field}.svgHollowPath`) }),
    naturalWidth: number(s.naturalWidth, `${field}.naturalWidth`),
    naturalHeight: number(s.naturalHeight, `${field}.naturalHeight`),
    semitoneHeight: number(s.semitoneHeight, `${field}.semitoneHeight`),
    anchors: anchors(s.anchors, `${field}.anchors`),
    ...(place === undefined ? {} : { anchorsPlace: place }),
    ...(s.otherAnchors === undefined ? {} : { otherAnchors: anchors(s.otherAnchors, `${field}.otherAnchors`) }),
    ...(s.reference === undefined || s.reference === null
      ? {}
      : { reference: point(s.reference, `${field}.reference`) }),
  };
}

function shapeName(value: unknown, field: string, shapes: Record<string, Shape>): string {
  const name = string(value, field);
  if (!(name in shapes)) throw new NotationError(field, `names no shape: "${name}"`);
  return name;
}

function ledgerTemplate(value: unknown, field: string): LedgerTemplate {
  const t = object(value, field);
  const mode = string(t.triggerMode, `${field}.triggerMode`);
  if (mode !== "override" && mode !== "proximity") {
    throw new NotationError(`${field}.triggerMode`, `is not supported: "${mode}"`);
  }
  return {
    semiWithinOctave: number(t.semiWithinOctave, `${field}.semiWithinOctave`),
    triggerPCs: array(t.triggerPCs, `${field}.triggerPCs`, number),
    triggerMode: mode,
  };
}

function rule(value: unknown, field: string, shapes: Record<string, Shape>): NoteheadRule {
  const r = object(value, field);
  const match = object(r.match, `${field}.match`);
  const apply = object(r.apply, `${field}.apply`);
  const out: NoteheadRule["apply"] = {};
  if (apply.shape !== undefined && apply.shape !== null) {
    out.shape = shapeName(apply.shape, `${field}.apply.shape`, shapes);
  }
  if (apply.hollow !== undefined && apply.hollow !== null) {
    out.hollow = boolean(apply.hollow, `${field}.apply.hollow`);
  }
  if (apply.color !== undefined && apply.color !== null) {
    out.color = string(apply.color, `${field}.apply.color`);
  }
  return {
    name: string(r.name, `${field}.name`),
    priority: number(r.priority, `${field}.priority`),
    match: {
      pitchClasses: allOr(match.pitchClasses, `${field}.match.pitchClasses`, number),
      durations: allOr(match.durations, `${field}.match.durations`, string),
    },
    apply: out,
  };
}

/** True when the rule applies to a head of this pitch class and duration. */
export function ruleMatches({ match }: NoteheadRule, pitchClass: number, duration: string): boolean {
  return (
    (match.pitchClasses === "all" || match.pitchClasses.includes(pitchClass)) &&
    (match.durations === "all" || match.durations.includes(duration))
  );
}

function stems(shapes: Record<string, Shape>, rules: NoteheadRule[], definitions: DurationDefinition[]): Stems {
  const reached = new Set<Shape>();
  for (const { name, defaultShape } of definitions) {
    for (let pc = 0; pc < 12; pc++) {
      const rule = rules.filter((r) => r.apply.shape !== undefined && ruleMatches(r, pc, name)).at(-1);
      const head = shapes[rule?.apply.shape ?? defaultShape];
      if (head) reached.add(head);
    }
  }
  const all = [...reached];
  const place = all[0]?.anchorsPlace;
  return {
    own: place !== undefined && all.every((s) => s.anchorsPlace === place) ? place : null,
    choosable: all.length > 0 && all.every((s) => s.otherAnchors !== undefined),
  };
}

/** A member that may be absent or null: `read` of it, else `fallback`. */
function optional<T>(value: unknown, field: string, read: (v: unknown, f: string) => T, fallback: T): T {
  return value === undefined || value === null ? fallback : read(value, field);
}

/** An optional member that must be one of `values`, the first its default. */
function oneOf<T extends string>(value: unknown, field: string, values: readonly T[]): T {
  if (value === undefined || value === null) return values[0];
  if (!values.includes(value as T)) {
    throw new NotationError(field, `is not supported: ${JSON.stringify(value)}`);
  }
  return value as T;
}

function lineStyle(value: unknown): LineStyle {
  const field = "ledgers.lineStyle";
  if (value === undefined || value === null) return "staff";
  if (value === "staff" || value === "ledgers") return value;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new NotationError(field, `is not supported: ${JSON.stringify(value)}`);
  }
  const s = value as Json;
  const check = <T>(name: string, ok: (v: unknown) => boolean, why: string): T => {
    const v = s[name];
    if (v === undefined) throw new NotationError(`${field}.${name}`, "is missing");
    if (!ok(v)) throw new NotationError(`${field}.${name}`, `${why}: ${JSON.stringify(v)}`);
    return v as T;
  };
  const above0 = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
  return {
    thickness: check("thickness", above0, "must be a number above 0"),
    color: check("color", (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v), "must be a #RRGGBB colour"),
    length: check("length", above0, "must be a number above 0"),
    join: check("join", (v) => typeof v === "boolean", "must be true or false"),
  };
}

function gapLedgersHold(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value !== "boolean") {
    throw new NotationError("ledgers.gapLedgersHold", `must be true or false: ${JSON.stringify(value)}`);
  }
  return value;
}

function clef(value: unknown): Clef {
  const off: Clef = { enabled: false, kind: null, semitoneHeight: null, paddingH: DEFAULT_GUTTER };
  if (value === undefined) return off;
  const c = object(value, "clef");
  const gutter = optional(c.gutter, "clef.gutter", object, {});
  const paddingH = optional(gutter.paddingH, "clef.gutter.paddingH", number, DEFAULT_GUTTER);
  const enabled = optional(c.enabled, "clef.enabled", boolean, false);
  if (c.active === undefined || c.active === null) {
    if (enabled) throw new NotationError("clef.active", "is missing");
    return { ...off, paddingH };
  }
  const active = string(c.active, "clef.active");
  const glyphs = object(c.glyphs, "clef.glyphs");
  const field = `clef.glyphs.${active}`;
  if (!(active in glyphs)) throw new NotationError("clef.active", `names no glyph: "${active}"`);
  const glyph = object(glyphs[active], field);
  const kind = string(glyph.kind, `${field}.kind`);
  if (kind !== "dozenal") throw new NotationError(`${field}.kind`, `is not supported: "${kind}"`);
  return {
    enabled,
    kind,
    semitoneHeight: optional(glyph.semitoneHeight, `${field}.semitoneHeight`, number, null),
    paddingH,
  };
}

function keySignature(value: unknown): KeySignature {
  const keys = value === undefined ? {} : object(value, "keys");
  const ks = keys.keySignature === undefined ? {} : object(keys.keySignature, "keys.keySignature");
  const field = "keys.keySignature";
  const style = optional(ks.style, `${field}.style`, string, "notehead-chords");
  if (style !== "notehead-chords") throw new NotationError(`${field}.style`, `is not supported: "${style}"`);
  const placement = optional(ks.placement, `${field}.placement`, object, {});
  const rule = optional(placement.rule, `${field}.placement.rule`, string, "scale-from-tonic");
  if (rule !== "scale-from-tonic") {
    throw new NotationError(`${field}.placement.rule`, `is not supported: "${rule}"`);
  }
  const sep = optional(ks.separator, `${field}.separator`, object, {});
  const gutter = optional(ks.gutter, `${field}.gutter`, object, {});
  return {
    enabled:
      optional(keys.enabled, "keys.enabled", boolean, false) && optional(ks.enabled, `${field}.enabled`, boolean, false),
    style,
    rule,
    tonicOctave: optional(placement.tonicOctave, `${field}.placement.tonicOctave`, number, null),
    separator: {
      enabled: optional(sep.enabled, `${field}.separator.enabled`, boolean, true),
      color: optional(sep.color, `${field}.separator.color`, string, "#ffd42a"),
      thicknessPct: optional(sep.thicknessPct, `${field}.separator.thicknessPct`, number, 160),
      extentSemis: optional(sep.extentSemis, `${field}.separator.extentSemis`, number, 12),
    },
    paddingH: optional(gutter.paddingH, `${field}.gutter.paddingH`, number, DEFAULT_GUTTER),
  };
}

/**
 * Validates a parsed Configurator config and returns the Notation it
 * describes. Throws a NotationError naming the first field that is missing,
 * of the wrong type, or not supported by this core.
 */
export function loadNotation(config: unknown): Notation {
  const c = object(config, "config");

  const version = string(c.version, "version");
  if (version !== "1.0") throw new NotationError("version", `is not supported: "${version}"`);
  if (c.palette !== undefined) {
    throw new NotationError("palette", "is not supported: notehead colours belong on noteheadRules");
  }
  if (c.pitchAxis !== undefined) {
    const enabled = object(c.pitchAxis, "pitchAxis").enabled;
    if (enabled !== undefined && boolean(enabled, "pitchAxis.enabled")) {
      throw new NotationError("pitchAxis.enabled", "is not supported: only a linear pitch axis is drawn");
    }
  }

  const rawShapes = object(c.shapes, "shapes");
  const shapes: Record<string, Shape> = {};
  for (const [name, value] of Object.entries(rawShapes)) {
    shapes[name] = shape(value, `shapes.${name}`);
  }

  const s = object(c.staff, "staff");
  const staff: Staff = {
    semitonePattern: array(s.semitonePattern, "staff.semitonePattern", number),
    midpoint: number(s.midpoint, "staff.midpoint"),
    semitonesPerStaffSpace: number(s.semitonesPerStaffSpace, "staff.semitonesPerStaffSpace"),
  };
  if (staff.semitonePattern.length === 0) {
    throw new NotationError("staff.semitonePattern", "must name at least one line");
  }

  const l = object(c.ledgers, "ledgers");
  const ledgers: Ledgers = {
    templates: array(l.templates, "ledgers.templates", ledgerTemplate),
    proximityRule: boolean(l.proximityRule, "ledgers.proximityRule"),
    beyondStaff: oneOf(l.beyondStaff, "ledgers.beyondStaff", ["ledgers", "octave-pattern"] as const),
    reveal: oneOf(l.reveal, "ledgers.reveal", ["group", "line"] as const),
    floating: oneOf(l.floating, "ledgers.floating", ["next-group", "wait"] as const),
    gapLedgersHold: gapLedgersHold(l.gapLedgersHold),
    lineStyle: lineStyle(l.lineStyle),
  };

  const noteheadRules = array(c.noteheadRules, "noteheadRules", (v, f) => rule(v, f, shapes)).sort(
    (a, b) => a.priority - b.priority,
  );

  const d = object(c.durations, "durations");
  const mode = string(d.representationMode, "durations.representationMode");
  if (mode !== "shape" && mode !== "repeat") {
    throw new NotationError("durations.representationMode", `is not supported: "${mode}"`);
  }
  const definitions = array(d.definitions, "durations.definitions", (v, f) => {
    const def = object(v, f);
    return {
      name: string(def.name, `${f}.name`),
      defaultShape: string(def.defaultShape, `${f}.defaultShape`),
      defaultHollow: boolean(def.defaultHollow, `${f}.defaultHollow`),
      hasStem: boolean(def.hasStem, `${f}.hasStem`),
    };
  });
  if (!definitions.some((def) => def.name === "crotchet")) {
    throw new NotationError("durations.definitions", "has no crotchet");
  }
  const repeatCounts = mode === "repeat" ? { ...ENGINE_REPEAT_COUNTS } : {};
  const repeatOverlap =
    d.repeatOverlap === undefined || d.repeatOverlap === null
      ? DEFAULT_REPEAT_OVERLAP
      : number(d.repeatOverlap, "durations.repeatOverlap");
  if (repeatOverlap < 0 || repeatOverlap >= 1) {
    throw new NotationError("durations.repeatOverlap", "must be from 0 up to 1");
  }

  return {
    shapes,
    stems: stems(shapes, noteheadRules, definitions),
    staff,
    ledgers,
    noteheadRules,
    durations: { definitions, representationMode: mode, repeatCounts, repeatOverlap },
    clef: clef(c.clef),
    keySignature: keySignature(c.keys),
  };
}
