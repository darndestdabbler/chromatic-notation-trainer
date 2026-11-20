// A scene drawn as a self-contained SVG string, in semitone units (one SVG
// unit is one semitone; SVG's y grows downwards, so a scene's y is negated).
// Line sizes are LilyPond's defaults in staff spaces, as the engine and the
// Configurator's preview draw them: staff lines 0.1 thick, ledgers 0.2 thick
// and 1.5 head widths long, stems 0.13 thick.
import type { Notation } from "../pack/notation";
import type { Scene } from "./scene";

const STAFF_LINE_SPACES = 0.1;
const LEDGER_SPACES = 0.2;
const LEDGER_LENGTH_HEADS = 1.5;
const STEM_SPACES = 0.13;
/** The staff drawn either side of the head, in head widths. */
const STAFF_HALF_WIDTH_HEADS = 2;
/** Room around the drawing, in staff spaces. */
const MARGIN_SPACES = 1;

const n = (value: number) => String(Math.round(value * 1000) / 1000);

export function sceneToSvg(scene: Scene, notation: Notation): string {
  const space = notation.staff.semitonesPerStaffSpace;
  const shape = notation.shapes[scene.head.shape];
  const scale = shape.semitoneHeight / shape.naturalHeight;
  const headWidth = shape.naturalWidth * scale;
  const headY = -scene.head.y;

  const staffHalf = headWidth * STAFF_HALF_WIDTH_HEADS;
  const ledgerHalf = (headWidth * LEDGER_LENGTH_HEADS) / 2;
  const line = (y: number, half: number, thickness: number) =>
    `<line x1="${n(-half)}" y1="${n(-y)}" x2="${n(half)}" y2="${n(-y)}" stroke="#000000" stroke-width="${n(thickness * space)}"/>`;

  const parts = [
    ...scene.staffLines.map((y) => line(y, staffHalf, STAFF_LINE_SPACES)),
    ...scene.ledgers.map((y) => line(y, ledgerHalf, LEDGER_SPACES)),
  ];

  const d =
    scene.head.hollow && shape.svgHollowPath ? `${shape.svgPath} ${shape.svgHollowPath}` : shape.svgPath;
  parts.push(
    `<path d="${d}" fill="${scene.head.color}" fill-rule="evenodd" transform="translate(0 ${n(headY)}) scale(${n(scale)})"/>`,
  );

  const ys = [
    ...scene.staffLines.map((y) => -y),
    ...scene.ledgers.map((y) => -y),
    headY - shape.semitoneHeight / 2,
    headY + shape.semitoneHeight / 2,
  ];
  if (scene.stem) {
    const width = STEM_SPACES * space;
    const top = Math.min(-scene.stem.y1, -scene.stem.y2);
    const height = Math.abs(scene.stem.y2 - scene.stem.y1);
    parts.push(
      `<rect x="${n(scene.stem.x - width / 2)}" y="${n(top)}" width="${n(width)}" height="${n(height)}" fill="#000000"/>`,
    );
    ys.push(top, top + height);
  }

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
