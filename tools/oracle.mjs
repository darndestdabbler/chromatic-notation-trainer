// The test oracle: a phrase engraved by the LilyPond engine, read back as
// one record per notehead. The music is wrapped in a score that includes the
// pack's .ly export and the engine's cnb/test-ids.ly, engraved to SVG, and
// harvested with the engine's tools/harvest_svg.py. The score is engraved
// on one system (ly:one-line-breaking), as the scene draws a phrase on one
// line, so no line break ends a continued line or moves a note's place
// across onto another system.
//
//   node tools/oracle.mjs <music.ly> [--pack <dir>] [--lilypond <exe>]
//
// prints the records as JSON. <music.ly> holds the music only, as the core's
// printPhrase writes it (`\time 4/4 \key c \major c'4 c'4 | ...`).
//
// The engine checkout is CNB_ENGINE, else ../lilypond-chromatic-notation-base
// beside this repository, and must be engine 1.14.0 or later: the packs'
// exports (Configurator 1.7.2) set cnb:collision-semitones, which an earlier engine
// leaves unbound, and LilyPond stops. Python is CNB_PYTHON, else `python`
// on Windows and `python3` elsewhere. The harvest records a head's colour but not whether
// it is hollow, so that is read from the SVG: the engine draws a hollow
// head's cut-out inside the head's element, as a path in white (the
// config's falseHollow) or as a second subpath of the head's own path.
//
// `engraving` gives, from the same one engraving, the noteheads, the
// preamble the engine draws before the first bar (the clef and the key
// signature, read from their elements' SVG) and the continued lines beyond
// the staff engine 1.11.0 draws, which the harvest reports as elements of
// type "continued-line" (see its comment).
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const KITE = join(ROOT, "packages", "core", "fixtures", "packs", "kite-4-369");
const TIMEOUT_MS = 300_000;

/**
 * The noteheads LilyPond engraves for `music` with the pack's include, in
 * the order of the harvest: { measure, beat, midi, duration, vertical,
 * color, hollow, copies, width, left, right, stem }. `vertical` is the head's centre on the
 * staff, 0 at the bottom line and 1 at the top; `color` is "#rrggbb";
 * `duration` is LilyPond's log (0 whole, 1 half, 2 quarter, 3 eighth).
 * `copies` is the horizontal place of each head the notehead draws, left to
 * right (a repeat-mode note is one notehead whose stencil holds its heads),
 * and `width` one head's width, both in the SVG's units inside the
 * notehead's element. `left` and `right` are its heads' ink across, every
 * copy's, in staff spaces from the staff's start, and `stem` is its stem's
 * centre line across, as they are, or null where it has none. With
 * `options.stemPlace`, "middle" or "side", every stem is engraved there in
 * place of the pack's own place.
 */
export async function oracle(music, options = {}) {
  return (await engraving(music, options)).heads;
}

/**
 * The noteheads as `oracle` gives them and the preamble the engine draws on
 * the first system, from one engraving, and the continued lines: { heads,
 * clef, keySignature, continuedLines }.
 *
 * `continuedLines` is every continued line engraved beyond the staff (a
 * joined run, or a note's own), { vertical, left, right }: its centre on the
 * staff as a head's `vertical` is given, and its ends in staff spaces from
 * the staff's start, as a head's `left` and `right`.
 *
 * `clef` is null where none is engraved, else { digits }, left to right,
 * each { digit, left, baseline, size }: its left edge in staff spaces from
 * the staff's start, its baseline on the staff as `vertical` is given (0 the
 * bottom line, 1 the top), and its font size as scaled upright, in staff
 * spaces. The engine draws the dozenal clef as text, each digit scaled,
 * which the harvest's bbox does not measure, so each digit is read from its
 * element's translation and scale. The SVG names the face (`serif`) but not
 * its ink, so a digit's top is not read.
 *
 * `keySignature` is null where none is engraved, else { heads, separator }:
 * each head { vertical, across, color, hollow }, its centre on the staff, its
 * place across in staff spaces from the first head's centre, its colour as
 * "#rrggbb" and whether it is hollow; `separator` null where none is drawn,
 * else { across, bottom, top, color }, its line's place across as a head's,
 * and its ends on the staff.
 */
export async function engraving(music, options = {}) {
  const { harvested, svg } = await engrave(music, options);
  const frame = staffFrame(harvested, svg);
  return {
    heads: harvested.elements
      .filter((e) => e.type === "notehead")
      .map((e) => ({
        measure: Number(e.data.measure),
        beat: Number(e.data.beat),
        midi: Number(e.data.midi),
        duration: Number(e.data.duration),
        vertical: centreOnStaff(e, harvested.systems, elementSvg(svg, e.id)),
        color: hex(e.visual.color),
        hollow: isHollow(elementSvg(svg, e.id)),
        ...headPlaces(elementSvg(svg, e.id)),
        ...headExtent(elementSvg(svg, e.id), frame),
        stem: stemAcross(e, harvested, frame),
      })),
    ...preamble(harvested, svg, frame),
    continuedLines: continuedLines(harvested, frame),
  };
}

/**
 * The staff's frame across: the SVG's units per staff space, the scale
 * LilyPond draws the first notehead's glyph at, and where the staff starts,
 * where its first line starts (its translation and x1, inside the line's
 * round cap).
 */
function staffFrame(harvested, svg) {
  const firstHead = harvested.elements.find((e) => e.type === "notehead");
  const space = firstHead ? Number(/scale\(([-\d.]+),/.exec(elementSvg(svg, firstHead.id))?.[1]) : NaN;
  if (!(space > 0)) throw new Error("no notehead's scale in the SVG to give the staff space");
  const staff = /translate\(([-\d.]+),[^)]*\)">\s*<line[^>]*\sx1="([-\d.]+)"/.exec(elementSvg(svg, "staff-symbol"));
  if (!staff) throw new Error("the staff symbol has no translated line");
  return { space, start: Number(staff[1]) + Number(staff[2]) };
}

/**
 * A notehead's ink across, its heads' drawn outlines (a repeat-mode note's
 * every copy), in staff spaces from the staff's start: { left, right }, as
 * engine 1.11.0 takes a note column's heads' extent for its continued lines.
 */
function headExtent(element, frame) {
  const drawn = heads(element);
  if (drawn.length === 0) throw new Error("a notehead's element holds no translated head");
  return {
    left: (Math.min(...drawn.map((h) => h.x - h.width / 2)) - frame.start) / frame.space,
    right: (Math.max(...drawn.map((h) => h.x + h.width / 2)) - frame.start) / frame.space,
  };
}

/** The centre line of a notehead's stem, the one at its measure and beat, in staff spaces from the staff's start; null without one. */
function stemAcross(head, harvested, frame) {
  const stem = harvested.elements.find(
    (e) => e.type === "stem" && e.data.measure === head.data.measure && e.data.beat === head.data.beat,
  );
  if (!stem) return null;
  const { x, w } = stem.visual.bbox;
  return (x + w / 2 - frame.start) / frame.space;
}

/**
 * The continued lines engine 1.11.0 engraves beyond the staff, each one
 * line as drawn (a run, or a note's own), from the harvest's elements of
 * type "continued-line" (cnb/test-ids.ly tags them): { vertical, left,
 * right }, its centre on its system's staff as a head's `vertical` (0 the
 * bottom line, 1 the top), and its square ends across, from its box, in
 * staff spaces from the staff's start.
 */
function continuedLines(harvested, frame) {
  return harvested.elements
    .filter((e) => e.type === "continued-line")
    .map((e) => {
      const system = harvested.systems.find((s) => s.system === Number(e.data.system));
      if (!system) throw new Error(`no system ${e.data.system} in the harvest for ${e.id}`);
      const { x, y, w, h } = e.visual.bbox;
      return {
        vertical: (system.bottom_line_y - (y + h / 2)) / system.staff_height,
        left: (x - frame.start) / frame.space,
        right: (x + w - frame.start) / frame.space,
      };
    });
}

/** `music` engraved with the pack's include: the harvest and the SVG it was read from. */
async function engrave(music, options) {
  // Every path is made absolute here, because the commands run in a
  // temporary directory; a bare command name is left to PATH.
  const pack = resolve(options.pack ?? KITE);
  const lilypond = command(options.lilypond ?? "lilypond");
  const engine = resolve(options.engine ?? process.env.CNB_ENGINE ?? join(ROOT, "..", "lilypond-chromatic-notation-base"));
  const python = command(options.python ?? process.env.CNB_PYTHON ?? (process.platform === "win32" ? "python" : "python3"));
  const harvester = join(engine, "tools", "harvest_svg.py");
  if (!existsSync(harvester)) {
    throw new Error(`no engine checkout at ${engine} (set CNB_ENGINE): ${harvester} is missing`);
  }
  const { lilypondInclude } = JSON.parse(readFileSync(join(pack, "manifest.json"), "utf8"));

  const dir = mkdtempSync(join(tmpdir(), "cnt-oracle-"));
  try {
    const score = join(dir, "score.ly");
    writeFileSync(
      score,
      [
        '\\version "2.24.2"',
        `\\include "${lilypondInclude}"`,
        // After the export, which sets the pack's own place.
        ...(options.stemPlace ? [`#(set! cnb:stem-place '${options.stemPlace})`] : []),
        '\\include "cnb/test-ids.ly"',
        // One system, as the scene draws a phrase on one line: a line break would end the continued lines there.
        "\\paper { page-breaking = #ly:one-line-breaking }",
        `{ ${music} }`,
        "",
      ].join("\n"),
    );
    // The pack first: the engine checkout keeps an older Kite export of the
    // same name at its root, which would otherwise be included in its place.
    await run(lilypond, ["-dbackend=svg", "-dno-point-and-click", "-I", pack, "-I", engine, "-o", join(dir, "score"), score], dir);
    const svgPath = join(dir, "score.svg");
    if (!existsSync(svgPath)) throw new Error(`LilyPond wrote no ${svgPath} (a score of more than one page?)`);
    return { harvested: JSON.parse(await run(python, [harvester, svgPath], dir)), svg: readFileSync(svgPath, "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The first system's clef and key signature (see `engraving`). Places
 * across are in staff spaces from the staff's start (staffFrame).
 */
function preamble(harvested, svg, frame) {
  const [system] = harvested.systems;
  const onStaff = (y) => (system.bottom_line_y - y) / system.staff_height;
  const { space, start: staffStart } = frame;
  const first = (type) => harvested.elements.find((e) => e.type === type && e.data.measure === "1");

  let clef = null;
  const clefElement = first("clef");
  if (clefElement) {
    const digits = [
      ...elementSvg(svg, clefElement.id).matchAll(
        /<g transform="scale\(([-\d.]+),\s*([-\d.]+)\)">\s*<g transform="translate\(([-\d.]+),\s*([-\d.]+)\)">\s*<text[^>]*font-size="([\d.]+)"[^>]*>\s*<tspan>([^<]*)<\/tspan>/g,
      ),
    ]
      .map(([, sx, sy, tx, ty, size, digit]) => ({
        digit,
        left: (sx * tx - staffStart) / space,
        baseline: onStaff(sy * ty),
        size: (size * sy) / space,
      }))
      .sort((a, b) => a.left - b.left);
    if (digits.length === 0) throw new Error("the clef's element holds no scaled text");
    clef = { digits };
  }

  let keySignature = null;
  const keyElement = first("key-signature");
  if (keyElement) {
    // The engine draws the signature's stencil twice over, the same heads and
    // separator at the same places: each is kept once.
    const element = elementSvg(svg, keyElement.id);
    const seen = new Set();
    const drawn = heads(element).filter((h) => {
      const place = `${h.x} ${h.y} ${h.color}`;
      return !seen.has(place) && Boolean(seen.add(place));
    });
    if (drawn.length === 0) throw new Error("the key signature's element holds no translated head");
    const [{ x: x0 }] = drawn;
    const line = glyphs(element).find((g) => g.tag === "line");
    const attribute = (name) => Number(new RegExp(`\\s${name}="([-\\d.]+)"`).exec(line.attributes)[1]);
    keySignature = {
      heads: drawn.map(({ x, y, color, hollow }) => ({ vertical: onStaff(y), across: (x - x0) / space, color, hollow })),
      separator: line
        ? {
            across: (line.sx * (line.tx + attribute("x1")) - x0) / space,
            bottom: onStaff(line.sy * (line.ty + Math.max(attribute("y1"), attribute("y2")))),
            top: onStaff(line.sy * (line.ty + Math.min(attribute("y1"), attribute("y2")))),
            color: hex(line.color),
          }
        : null,
    };
  }
  return { clef, keySignature };
}

/**
 * A head's centre on its staff, 0 at the bottom line and 1 at the top: the
 * centre of its first head's drawn outline, its curves' extremes included,
 * on the system that holds its measure. The harvest's own
 * staff_relative.vertical is the head's origin, which the engine puts at the
 * shape's pitch point rather than its centre, on whichever system's staff is
 * nearest, which for a head far below its staff can be the next system's;
 * and the harvest's bbox spans a curve's control points, which for a
 * lopsided outline (Oval-4-369's ellipse) are not centred on the curve.
 */
function centreOnStaff(e, systems, element) {
  const system = systems.find((s) => e.data.measure in s.measures);
  if (!system) throw new Error(`no system in the harvest holds measure ${e.data.measure}`);
  const [head] = heads(element);
  if (!head) throw new Error(`notehead ${e.id} holds no translated head`);
  return (system.bottom_line_y - head.y) / system.staff_height;
}

/**
 * An element's glyphs: each a coloured group, in a scaled one or not,
 * holding a translated path or line, as LilyPond draws a head, a key
 * signature's head or its separator: { sx, sy, color, tx, ty, tag, attributes }.
 * The scale is every scaled group's that encloses the glyph, so a
 * repeat-mode note's copies, which share one scaled group, are each scaled.
 */
function glyphs(element) {
  return [
    ...element.matchAll(
      /<g color="([^"]*)">\s*<g transform="translate\(([-\d.]+),\s*([-\d.]+)\)">\s*<(path|line)\b([^>]*)>/g,
    ),
  ].map((match) => {
    const [, color, tx, ty, tag, attributes] = match;
    return { ...scaleAt(element, match.index), color, tx: Number(tx), ty: Number(ty), tag, attributes };
  });
}

/** The scale at `index` in an element's SVG: the product of the scaled groups open there, { sx, sy }. */
function scaleAt(element, index) {
  const open = [];
  for (const [, close, attributes, self] of element.slice(0, index).matchAll(/<(\/?)g\b([^>]*?)(\/?)>/g)) {
    if (self) continue;
    if (close) open.pop();
    else open.push(/transform="scale\(([-\d.]+),\s*([-\d.]+)\)"/.exec(attributes));
  }
  return open.filter(Boolean).reduce((s, m) => ({ sx: s.sx * Number(m[1]), sy: s.sy * Number(m[2]) }), { sx: 1, sy: 1 });
}

/**
 * The heads an element draws, left to right as drawn: each a glyph's path
 * that is not white, { x, y, width, color, hollow, glyph }, its centre and
 * width in the SVG's units, its colour as "#rrggbb". A false-hollow head's
 * white cut-out repeats its head's translation; a true hollow is a second
 * subpath of the head's own path.
 */
function heads(element) {
  const all = glyphs(element);
  const white = all.filter((g) => WHITE.test(`color="${g.color}"`));
  return all
    .filter((g) => g.tag === "path" && !white.includes(g))
    .map((g) => {
      const d = /\sd="([^"]*)"/.exec(g.attributes)[1];
      const b = pathBounds(d);
      return {
        x: g.sx * (g.tx + (b.left + b.right) / 2),
        y: g.sy * (g.ty + (b.top + b.bottom) / 2),
        width: g.sx * (b.right - b.left),
        color: hex(g.color),
        hollow: (d.match(/[Mm]/g) ?? []).length > 1 || white.some((w) => w.tx === g.tx && w.ty === g.ty),
        glyph: g,
      };
    });
}

/**
 * The extent of a path as LilyPond writes it (absolute M, L and C, and Z),
 * each cubic curve's extremes included, not its control points:
 * { left, right, top, bottom }, top the least y.
 */
function pathBounds(d) {
  const xs = [];
  const ys = [];
  let at = [0, 0];
  for (const [, op, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args.match(/-?[\d.]+(?:e-?\d+)?/gi) ?? []).map(Number);
    if (op === "M" || op === "L") {
      for (let i = 0; i + 1 < n.length; i += 2) {
        at = [n[i], n[i + 1]];
        xs.push(at[0]);
        ys.push(at[1]);
      }
    } else if (op === "C") {
      for (let i = 0; i + 5 < n.length; i += 6) {
        const points = [at, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]];
        for (const [axis, out] of [[0, xs], [1, ys]]) {
          const [p0, p1, p2, p3] = points.map((p) => p[axis]);
          // Where the curve's derivative along the axis is zero, inside the segment, and its end.
          const a = 3 * (-p0 + 3 * p1 - 3 * p2 + p3);
          const b = 6 * (p0 - 2 * p1 + p2);
          const c = 3 * (p1 - p0);
          const roots =
            Math.abs(a) < 1e-12
              ? Math.abs(b) < 1e-12 ? [] : [-c / b]
              : b * b - 4 * a * c < 0
                ? []
                : [1, -1].map((s) => (-b + s * Math.sqrt(b * b - 4 * a * c)) / (2 * a));
          for (const t of [...roots.filter((t) => t > 0 && t < 1), 1]) {
            const u = 1 - t;
            out.push(u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3);
          }
        }
        at = points[3];
      }
    } else if (op !== "Z" && op !== "z") {
      throw new Error(`a path command the oracle does not read: ${op}`);
    }
  }
  if (xs.length === 0) throw new Error("a path with no points");
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** A command as given if it is a bare name, looked up on PATH; else its absolute path. */
function command(name) {
  return basename(name) === name ? name : resolve(name);
}

/** A program's output, the caller free to run others meanwhile; its time limit starts as it does. */
async function run(command, args, cwd) {
  try {
    const running = promisify(execFile)(command, args, { cwd, encoding: "utf8", maxBuffer: 1 << 26, timeout: TIMEOUT_MS });
    running.child.stdin?.end();
    return (await running).stdout;
  } catch (error) {
    const output = [error.stdout, error.stderr].filter(Boolean).join("\n").trim();
    // The message says neither that the time limit stopped a program nor the code it exited with.
    const message = error.killed && !error.code ? `stopped after ${TIMEOUT_MS / 1000} s` : `${error.message} (exit code ${error.code})`;
    throw new Error(`${command} ${args.join(" ")} failed: ${message}${output ? `\n${output}` : ""}`);
  }
}

/** "rgb(80.0000%, 47.4510%, 65.4902%)" as "#cc79a7". */
function hex(color) {
  const match = /^rgba?\(\s*([\d.]+)%\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/.exec(color ?? "");
  if (!match) throw new Error(`unexpected colour in the harvest: ${color}`);
  return "#" + match.slice(1, 4).map((p) => Math.round(Number(p) * 2.55).toString(16).padStart(2, "0")).join("");
}

/** A tagged element's SVG: its <g id="..."> and everything up to the </g> closing it. */
function elementSvg(svg, id) {
  const start = svg.indexOf(`<g id="${id}"`);
  if (start < 0) throw new Error(`no <g id="${id}"> in the SVG`);
  const tags = /<(\/?)g\b[^>]*?(\/?)>/g;
  tags.lastIndex = start;
  let depth = 0;
  for (let tag; (tag = tags.exec(svg)); ) {
    if (tag[2]) continue; // <g/> opens and closes
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return svg.slice(start, tags.lastIndex);
  }
  throw new Error(`<g id="${id}"> is not closed in the SVG`);
}

const WHITE = /color="rgba?\(\s*100(?:\.0+)?%\s*,\s*100(?:\.0+)?%\s*,\s*100(?:\.0+)?%/;

function isHollow(element) {
  if (WHITE.test(element)) return true;
  return [...element.matchAll(/\sd="([^"]*)"/g)].some((m) => (m[1].match(/[Mm]/g) ?? []).length > 1);
}

/**
 * The heads a notehead's element draws: each head is a coloured group holding
 * a translated path, so its place is the translation's x; a false-hollow
 * head's white cut-out repeats its head's translation and is skipped. The
 * width is the x extent of the first head's path, whose commands LilyPond
 * writes with absolute coordinates.
 */
function headPlaces(element) {
  const heads = [
    ...element.matchAll(/<g color="([^"]*)">\s*<g transform="translate\(([-\d.]+),\s*[-\d.]+\)">\s*<path[^>]*\sd="([^"]*)"/g),
  ].filter((m) => !WHITE.test(`color="${m[1]}"`));
  if (heads.length === 0) throw new Error("a notehead's element holds no translated head");
  const xs = [...heads[0][3].matchAll(/[A-Za-z]([^A-Za-z]*)/g)].flatMap((c) =>
    (c[1].trim().match(/-?[\d.]+/g) ?? []).map(Number).filter((_, i) => i % 2 === 0),
  );
  return {
    copies: heads.map((m) => Number(m[2])).sort((a, b) => a - b),
    width: Math.max(...xs) - Math.min(...xs),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (name) => {
    const at = args.indexOf(name);
    if (at < 0) return undefined;
    const [, value] = args.splice(at, 2);
    return value;
  };
  const pack = option("--pack");
  const lilypond = option("--lilypond");
  if (args.length !== 1) {
    console.error("usage: node tools/oracle.mjs <music.ly> [--pack <dir>] [--lilypond <exe>]");
    process.exit(2);
  }
  const heads = await oracle(readFileSync(args[0], "utf8"), {
    pack: pack && resolve(pack),
    lilypond,
  });
  console.log(JSON.stringify(heads, null, 2));
}
