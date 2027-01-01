// A scene drawn as a self-contained SVG string, in semitone units (one SVG
// unit is one semitone; SVG's y grows downwards, so a scene's y is negated).
// The ink is LilyPond's default sizes in staff spaces at Kite 4-369's staff
// space (INK_SPACE, 3 semitones) in every pack, so every pack's ink is
// equally thick in semitones, as Kite draws it and as the operator approved
// (session 119's second form): staff lines 0.1 staff spaces (0.3 semitones)
// thick, ledgers 0.2 (0.6) thick and 1.5 head widths long, stems 0.13
// (0.39); for a phrase, bar lines 0.19 (0.57) and beams 0.48 (1.44), and the
// flags, dots, ties and rests at the same scale. The margins and the gap
// between a phrase's lines stay in the pack's own staff spaces. The trainer
// holds these sizes until a Configurator release carries them in the pack.
// A pack's retired line settings (`lineDefaults` and `lineOverrides` on its
// staff and ledgers, not read since the Configurator's 1.1.0) are not drawn.
// A note's continued lines, the staff's own lines beyond it
// (linesBeyondStaff), are drawn in the pack's `ledgers.lineStyle` (the
// Configurator's lines-beyond-the-staff design §3): like the staff lines
// (0.1 thick, square ends, 2 head widths long), like ledgers (0.2 thick,
// rounded ends, 1.5 head widths) or custom (its thickness in staff spaces,
// colour and length, square ends), centred on the head; a phrase
// draws its lines' continuedRuns (scene.ts), joined across neighbouring notes
// as engine 1.11.0 engraves them, in the same ink. Its gap ledgers are drawn
// as ledgers.
// Every line is drawn before the heads, so none crosses a head;
// a hollow head is drawn over a fill of its outline in the colour of the
// surface the score is on (white when none is given), so no line shows through
// the hollow. A stem is drawn before its note's heads and clipped to the
// outside of their outlines, in every pack, so none shows inside a head.
import type { Notation } from "../pack/notation";
import { continuedStyle, DOT_RADIUS_SPACES, INK_SPACE, type PhraseRest, type PhraseScene, type Scene, type SceneHead, type SceneStem } from "./scene";

const STAFF_LINE_SPACES = 0.1;
const LEDGER_SPACES = 0.2;
const LEDGER_LENGTH_HEADS = 1.5;
const STEM_SPACES = 0.13;
/** The staff drawn either side of the head, in head widths. */
const STAFF_HALF_WIDTH_HEADS = 2;
/** Room around the drawing, in staff spaces. */
const MARGIN_SPACES = 1;
/** The dozenal clef's face, LilyPond's own serif, and a digit's ink above and below its baseline per em (TeX Gyre Schola Bold: 708 and 14 of 1000). */
const CLEF_FONT = "TeX Gyre Schola, Century Schoolbook, serif";
const DIGIT_INK_EM = 0.722;
const DIGIT_DESCENT = 14 / 722;

const n = (value: number) => String(Math.round(value * 1000) / 1000);

/** A horizontal line from x1 to x2 at scene height y, thickness in INK_SPACE staff spaces, rounded ends if `round`. */
const hLine = (x1: number, x2: number, y: number, thickness: number, color = "#000000", round = false) =>
  `<line x1="${n(x1)}" y1="${n(-y)}" x2="${n(x2)}" y2="${n(-y)}" stroke="${color}" stroke-width="${n(thickness * INK_SPACE)}"` +
  `${round ? ` stroke-linecap="round"` : ""}/>`;

/**
 * How the pack's continued lines are drawn: thickness in INK_SPACE staff spaces,
 * colour, an isolated line's length in head widths (continuedStyle), rounded ends.
 */
function continuedInk(notation: Notation) {
  const style = notation.ledgers.lineStyle;
  const { length } = continuedStyle(notation);
  if (style === "staff") return { thickness: STAFF_LINE_SPACES, color: "#000000", length, round: false };
  if (style === "ledgers") return { thickness: LEDGER_SPACES, color: "#000000", length, round: true };
  return { thickness: style.thickness, color: style.color, length, round: false };
}

/** A head's continued lines centred on x, for a head `width` wide. */
function continuedLines(notation: Notation, ys: number[], x: number, width: number): string[] {
  const ink = continuedInk(notation);
  const half = (width * ink.length) / 2;
  return ys.map((y) => hLine(x - half, x + half, y, ink.thickness, ink.color, ink.round));
}

/** The surface a score is drawn on when none is given. */
const WHITE = "#ffffff";

/** Moves a shape's own units to a head centred at x, scene height y. */
function headTransform(head: SceneHead, x: number, notation: Notation): string {
  const shape = notation.shapes[head.shape];
  return `transform="translate(${n(x)} ${n(-head.y)}) scale(${n(shape.semitoneHeight / shape.naturalHeight)})"`;
}

/** A head centred at x, scene height y; a hollow head over a fill of its outline in the surface's colour. */
function headPath(head: SceneHead, x: number, notation: Notation, surface: string): string {
  const shape = notation.shapes[head.shape];
  const transform = headTransform(head, x, notation);
  if (!(head.hollow && shape.svgHollowPath)) {
    return `<path d="${shape.svgPath}" fill="${head.color}" fill-rule="evenodd" ${transform}/>`;
  }
  return (
    `<path d="${shape.svgPath}" fill="${surface}" ${transform}/>` +
    `<path d="${shape.svgPath} ${shape.svgHollowPath}" fill="${head.color}" fill-rule="evenodd" ${transform}/>`
  );
}

/** A stem of a head centred at headX; returns the rect and the SVG ys it spans. */
function stemRect(stem: SceneStem, headX: number): { svg: string; ys: number[] } {
  const width = STEM_SPACES * INK_SPACE;
  const top = Math.min(-stem.y1, -stem.y2);
  const height = Math.abs(stem.y2 - stem.y1);
  return {
    svg: `<rect x="${n(headX + stem.x - width / 2)}" y="${n(top)}" width="${n(width)}" height="${n(height)}" fill="#000000"/>`,
    ys: [top, top + height],
  };
}

/** How far a clip reaches from its head, in semitones: past any stem. */
const CLIP_REACH = 200;

/** A short hash (FNV-1a) of a text, for an id that is the same only for the same content. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * A stem clipped to the outside of its note's heads, each centred at its x: one clip a head,
 * the head's outline cut out of a square about it. A clip's id comes from its content, as a web
 * page may hold several of these drawings and an id is the whole page's. The clip rule stands on
 * the group too, where react-native-svg reads it on the phone.
 */
function behindHeads(stem: string, heads: { head: SceneHead; x: number }[], notation: Notation): string {
  return heads.reduce((inner, { head, x }) => {
    const shape = notation.shapes[head.shape];
    const r = n((CLIP_REACH * shape.naturalHeight) / shape.semitoneHeight);
    const outside =
      `<path clip-rule="evenodd" d="${shape.svgPath} M -${r} -${r} L ${r} -${r} L ${r} ${r} L -${r} ${r} Z" ` +
      `${headTransform(head, x, notation)}/>`;
    const id = `outside-${hash(outside)}`;
    return (
      `<defs><clipPath id="${id}">${outside}</clipPath></defs>` +
      `<g clip-path="url(#${id})" clip-rule="evenodd">${inner}</g>`
    );
  }, stem);
}

/** A scene as one SVG, on a surface of the colour `surface`. */
export function sceneToSvg(scene: Scene, notation: Notation, surface = WHITE): string {
  const space = notation.staff.semitonesPerStaffSpace;
  const shape = notation.shapes[scene.head.shape];
  const scale = shape.semitoneHeight / shape.naturalHeight;
  const headWidth = shape.naturalWidth * scale;
  const headY = -scene.head.y;

  const staffHalf = Math.max(headWidth * STAFF_HALF_WIDTH_HEADS, (headWidth * continuedInk(notation).length) / 2);
  const ledgerHalf = (headWidth * LEDGER_LENGTH_HEADS) / 2;

  const parts = [
    ...scene.staffLines.map((y) => hLine(-staffHalf, staffHalf, y, STAFF_LINE_SPACES)),
    ...continuedLines(notation, scene.continuedLines, 0, headWidth),
    ...scene.ledgers.map((y) => hLine(-ledgerHalf, ledgerHalf, y, LEDGER_SPACES)),
  ];

  const ys = [
    ...scene.staffLines.map((y) => -y),
    ...scene.continuedLines.map((y) => -y),
    ...scene.ledgers.map((y) => -y),
    headY - shape.semitoneHeight / 2,
    headY + shape.semitoneHeight / 2,
  ];
  if (scene.stem) {
    const stem = stemRect(scene.stem, 0);
    parts.push(behindHeads(stem.svg, [{ head: scene.head, x: 0 }], notation));
    ys.push(...stem.ys);
  }
  parts.push(headPath(scene.head, 0, notation, surface));

  const margin = MARGIN_SPACES * space;
  const minY = Math.min(...ys) - margin;
  const height = Math.max(...ys) + margin - minY;
  const minX = -staffHalf - margin;
  const width = 2 * (staffHalf + margin);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(minX)} ${n(minY)} ${n(width)} ${n(height)}">` +
    parts.join("") +
    `</svg>`
  );
}

/** The lines of a phrase stacked top to bottom, this far apart at their closest. */
const LINE_GAP_SPACES = 2;
const BAR_LINE_SPACES = 0.19;
const BEAM_SPACES = 0.48;
/** A lone eighth's flag, in staff spaces from the stem's tip: its reach right, its length back, its root. */
const FLAG_SPACES = [1, 2, 1];
/** A sixteenth's second flag, this many staff spaces back along the stem from the first. */
const SECOND_FLAG_SPACES = 0.75;

/**
 * Each rest's outline, in staff spaces from its x and y (SVG's y, down), after
 * LilyPond's glyphs: a whole rest a block 1.2 by 0.5 hanging below its line, a
 * half rest the same block sitting on its line, a quarter a zigzag 3 tall with
 * a hook at its foot, an eighth a slanted stroke 2 tall with a dot-flag at its
 * top, a sixteenth the same stroke 3 tall with two. Every subpath runs
 * clockwise, so none cuts a hole in another.
 */
const REST_PATHS: Record<PhraseRest["kind"], string> = {
  whole: "M -0.6 0 L 0.6 0 L 0.6 0.5 L -0.6 0.5 Z",
  half: "M -0.6 -0.5 L 0.6 -0.5 L 0.6 0 L -0.6 0 Z",
  quarter:
    "M 0.02 -1.5 L 0.52 -0.75 L 0.02 -0.1 L 0.47 0.55 Q -0.7 0.4 -0.05 1.5 Q -0.15 0.85 0.13 0.55 " +
    "L -0.32 -0.1 L 0.18 -0.75 L -0.32 -1.5 Z",
  eighth:
    "M 0.32 -0.85 L 0.44 -0.85 L -0.02 1 L -0.14 1 Z " +
    "M -0.3 -0.6 Q 0.1 -0.5 0.44 -0.85 L 0.4 -0.7 Q 0.1 -0.3 -0.3 -0.4 Z " +
    "M -0.5 -0.55 A 0.2 0.2 0 0 1 -0.1 -0.55 A 0.2 0.2 0 0 1 -0.5 -0.55 Z",
  sixteenth:
    "M 0.44 -1.35 L 0.56 -1.35 L -0.14 1.5 L -0.26 1.5 Z " +
    "M -0.18 -1.1 Q 0.22 -1 0.56 -1.35 L 0.52 -1.2 Q 0.22 -0.8 -0.18 -0.9 Z " +
    "M -0.38 -1.05 A 0.2 0.2 0 0 1 0.02 -1.05 A 0.2 0.2 0 0 1 -0.38 -1.05 Z " +
    "M -0.426 -0.1 Q -0.026 0 0.314 -0.35 L 0.274 -0.2 Q -0.026 0.2 -0.426 0.1 Z " +
    "M -0.626 -0.05 A 0.2 0.2 0 0 1 -0.226 -0.05 A 0.2 0.2 0 0 1 -0.626 -0.05 Z",
};
/** A tie's bow, in INK_SPACE staff spaces: at least, at most, and per staff space of its length; its thickness at the middle. */
const TIE_BOW_SPACES = [0.5, 1, 1 / 8];
const TIE_SPACES = 0.2;

/** Each rest's reach above and below its y, in staff spaces (SVG's y, down). */
const REST_REACH: Record<PhraseRest["kind"], [number, number]> = {
  whole: [0, 0.5],
  half: [-0.5, 0],
  quarter: [-1.5, 1.5],
  eighth: [-1, 1],
  sixteenth: [-1.5, 1.5],
};

/**
 * A phrase scene as one SVG: its lines stacked, each in a `<g>` moved down
 * by the lines above it, so a line's own coordinates are as the scene gives
 * them. Bar lines span the staff, 0.19 INK_SPACE staff spaces thick (LilyPond's hair thickness);
 * beams are 0.48 thick, lying from the stem tips towards the heads; a lone
 * eighth's flag is a polygon from its stem's tip, and a lone sixteenth has two; a rest is one black path,
 * a dot a black circle, and a tie a black crescent, thin at its ends. A
 * line's clef is its digits as bold text, and its key signature its heads as
 * the notes' are drawn, over the separator, a round-ended line in its colour.
 * `surface` is the colour of what the score is drawn on.
 */
export function phraseSceneToSvg(scene: PhraseScene, notation: Notation, surface = WHITE): string {
  const space = notation.staff.semitonesPerStaffSpace;
  const groups: string[] = [];
  let cursor = 0;
  let maxWidth = 0;

  for (const line of scene.lines) {
    const parts = line.staffLines.map((y) => hLine(0, line.width, y, STAFF_LINE_SPACES));
    const ys = line.staffLines.map((y) => -y);
    const top = -Math.max(...line.staffLines);
    const bottom = -Math.min(...line.staffLines);
    for (const x of line.barLines) {
      parts.push(
        `<line x1="${n(x)}" y1="${n(top)}" x2="${n(x)}" y2="${n(bottom)}" stroke="#000000" stroke-width="${n(BAR_LINE_SPACES * INK_SPACE)}"/>`,
      );
    }
    // The clef's digits: bold serif text, its ink scaled to the digit's height and drawn half as wide.
    for (const digit of line.clef?.digits ?? []) {
      const transform = `transform="translate(${n(digit.x)} ${n(-digit.y)}) scale(0.5 1)"`;
      parts.push(
        `<text class="clef" x="0" y="0" font-family="${CLEF_FONT}" font-weight="bold" ` +
          `font-size="${n(digit.height / DIGIT_INK_EM)}" fill="#000000" ${transform}>${digit.digit}</text>`,
      );
      ys.push(-digit.y - digit.height, -digit.y + digit.height * DIGIT_DESCENT);
    }
    // The key signature's separator, under its heads as the engine draws it.
    const separator = line.keySignature?.separator;
    if (separator) {
      parts.push(
        `<line class="separator" x1="${n(separator.x)}" y1="${n(-separator.y1)}" x2="${n(separator.x)}" y2="${n(-separator.y2)}" ` +
          `stroke="${separator.color}" stroke-width="${n(separator.thickness)}" stroke-linecap="round"/>`,
      );
      ys.push(-separator.y2 - separator.thickness / 2, -separator.y1 + separator.thickness / 2);
    }
    const signatureHeads = line.keySignature?.heads ?? [];
    // Every continued line and ledger before any head, so none crosses the head before it.
    // A signature's heads take their continued lines as ledgers (scene.ts), so no run is theirs.
    const ink = continuedInk(notation);
    for (const run of line.continuedRuns) {
      parts.push(hLine(run.x1, run.x2, run.y, ink.thickness, ink.color, ink.round));
      ys.push(-run.y);
    }
    for (const head of [...signatureHeads, ...line.heads]) {
      const shape = notation.shapes[head.shape];
      const ledgerHalf = (shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight) * LEDGER_LENGTH_HEADS) / 2;
      parts.push(...head.ledgers.map((y) => hLine(head.x - ledgerHalf, head.x + ledgerHalf, y, LEDGER_SPACES)));
    }
    for (const head of signatureHeads) {
      const shape = notation.shapes[head.shape];
      parts.push(headPath(head, head.x, notation, surface));
      ys.push(...head.ledgers.map((y) => -y), -head.y - shape.semitoneHeight / 2, -head.y + shape.semitoneHeight / 2);
    }
    let note = "";
    for (const head of line.heads) {
      const shape = notation.shapes[head.shape];
      // At a note's first head, its stem, behind every head of its cluster.
      if (note !== `${head.bar}:${head.note}`) {
        note = `${head.bar}:${head.note}`;
        const cluster = line.heads.filter((h) => h.bar === head.bar && h.note === head.note);
        const stemmed = cluster.find((h) => h.stem);
        if (stemmed) {
          const stem = stemRect(stemmed.stem!, stemmed.x);
          parts.push(behindHeads(stem.svg, cluster.map((h) => ({ head: h, x: h.x })), notation));
          ys.push(...stem.ys);
        }
      }
      parts.push(headPath(head, head.x, notation, surface));
      ys.push(...head.ledgers.map((y) => -y), -head.y - shape.semitoneHeight / 2, -head.y + shape.semitoneHeight / 2);
      if (head.stem) {
        // Each flag from the stem's tip (a second further back), to its right and back towards the head.
        const x = head.x + head.stem.x;
        const back = head.stem.direction === "up" ? INK_SPACE : -INK_SPACE;
        for (let f = 0; f < head.flags; f++) {
          const tip = -head.stem.y2 + f * SECOND_FLAG_SPACES * back;
          const points = [
            [x, tip],
            [x + FLAG_SPACES[0] * INK_SPACE, tip + FLAG_SPACES[1] * back],
            [x, tip + FLAG_SPACES[2] * back],
          ];
          parts.push(`<polygon points="${points.map(([px, py]) => `${n(px)},${n(py)}`).join(" ")}" fill="#000000"/>`);
        }
      }
    }
    for (const rest of line.rests) {
      const transform = `transform="translate(${n(rest.x)} ${n(-rest.y)}) scale(${n(INK_SPACE)})"`;
      parts.push(`<path class="rest" d="${REST_PATHS[rest.kind]}" fill="#000000" ${transform}/>`);
      ys.push(...REST_REACH[rest.kind].map((reach) => -rest.y + reach * INK_SPACE));
    }
    const radius = DOT_RADIUS_SPACES * INK_SPACE;
    for (const { dot } of [...line.heads, ...line.rests]) {
      if (!dot) continue;
      parts.push(`<circle class="dot" cx="${n(dot.x)}" cy="${n(-dot.y)}" r="${n(radius)}" fill="#000000"/>`);
      ys.push(-dot.y - radius, -dot.y + radius);
    }
    for (const tie of line.ties) {
      // Two arcs from end to end, the outer bowing the full height and the inner a tie's thickness less.
      const [least, most, perSpace] = TIE_BOW_SPACES;
      const bow = Math.min(most, Math.max(least, ((tie.x2 - tie.x1) / INK_SPACE) * perSpace)) * INK_SPACE;
      const sign = tie.direction === "up" ? -1 : 1;
      const [y, mid] = [-tie.y, (tie.x1 + tie.x2) / 2];
      const outer = y + sign * 2 * bow;
      const inner = y + sign * 2 * (bow - TIE_SPACES * INK_SPACE);
      parts.push(
        `<path class="tie" d="M ${n(tie.x1)} ${n(y)} Q ${n(mid)} ${n(outer)} ${n(tie.x2)} ${n(y)} ` +
          `Q ${n(mid)} ${n(inner)} ${n(tie.x1)} ${n(y)} Z" fill="#000000"/>`,
      );
      ys.push(y, y + sign * bow);
    }
    const stemHalf = (STEM_SPACES * INK_SPACE) / 2;
    const thickness = BEAM_SPACES * INK_SPACE;
    for (const beam of line.beams) {
      // SVG y of the beam's outer edge, and its inner edge towards the heads.
      const inward = beam.direction === "up" ? thickness : -thickness;
      const [x1, x2] = [beam.x1 - stemHalf, beam.x2 + stemHalf];
      const [y1, y2] = [-beam.y1, -beam.y2];
      const points = [
        [x1, y1],
        [x2, y2],
        [x2, y2 + inward],
        [x1, y1 + inward],
      ];
      parts.push(`<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="#000000"/>`);
    }

    const minY = Math.min(...ys);
    const offset = cursor - minY;
    groups.push(`<g transform="translate(0 ${n(offset)})">${parts.join("")}</g>`);
    cursor = offset + Math.max(...ys) + LINE_GAP_SPACES * space;
    maxWidth = Math.max(maxWidth, line.width);
  }

  const margin = MARGIN_SPACES * space;
  const height = Math.max(0, cursor - LINE_GAP_SPACES * space) + 2 * margin;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-margin)} ${n(-margin)} ${n(maxWidth + 2 * margin)} ${n(height)}">` +
    groups.join("") +
    `</svg>`
  );
}
