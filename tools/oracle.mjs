// The test oracle: a phrase engraved by the LilyPond engine, read back as
// one record per notehead. The music is wrapped in a score that includes the
// pack's .ly export and the engine's cnb/test-ids.ly, engraved to SVG, and
// harvested with the engine's tools/harvest_svg.py.
//
//   node tools/oracle.mjs <music.ly> [--pack <dir>] [--lilypond <exe>]
//
// prints the records as JSON. <music.ly> holds the music only, as the core's
// printPhrase writes it (`\time 4/4 \key c \major c'4 c'4 | ...`).
//
// The engine checkout is CNB_ENGINE, else ../lilypond-chromatic-notation-base
// beside this repository; Python is CNB_PYTHON, else `python` on Windows and
// `python3` elsewhere. The harvest records a head's colour but not whether
// it is hollow, so that is read from the SVG: the engine draws a hollow
// head's cut-out inside the head's element, as a path in white (the
// config's falseHollow) or as a second subpath of the head's own path.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const KITE = join(ROOT, "packages", "core", "fixtures", "packs", "kite-4-369");
const TIMEOUT_MS = 300_000;

/**
 * The noteheads LilyPond engraves for `music` with the pack's include, in
 * the order of the harvest: { measure, beat, midi, duration, vertical,
 * color, hollow, copies, width }. `vertical` is the head's centre on the
 * staff, 0 at the bottom line and 1 at the top; `color` is "#rrggbb";
 * `duration` is LilyPond's log (0 whole, 1 half, 2 quarter, 3 eighth).
 * `copies` is the horizontal place of each head the notehead draws, left to
 * right (a repeat-mode note is one notehead whose stencil holds its heads),
 * and `width` one head's width, both in the SVG's units inside the
 * notehead's element.
 */
export function oracle(music, options = {}) {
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
        '\\include "cnb/test-ids.ly"',
        `{ ${music} }`,
        "",
      ].join("\n"),
    );
    // The pack first: the engine checkout keeps an older Kite export of the
    // same name at its root, which would otherwise be included in its place.
    run(lilypond, ["-dbackend=svg", "-dno-point-and-click", "-I", pack, "-I", engine, "-o", join(dir, "score"), score], dir);
    const svgPath = join(dir, "score.svg");
    if (!existsSync(svgPath)) throw new Error(`LilyPond wrote no ${svgPath} (a score of more than one page?)`);
    const harvested = JSON.parse(run(python, [harvester, svgPath], dir));
    const svg = readFileSync(svgPath, "utf8");
    return harvested.elements
      .filter((e) => e.type === "notehead")
      .map((e) => ({
        measure: Number(e.data.measure),
        beat: Number(e.data.beat),
        midi: Number(e.data.midi),
        duration: Number(e.data.duration),
        vertical: centreOnStaff(e, harvested.systems),
        color: hex(e.visual.color),
        hollow: isHollow(elementSvg(svg, e.id)),
        ...headPlaces(elementSvg(svg, e.id)),
      }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * A head's centre on its staff, 0 at the bottom line and 1 at the top: the
 * centre of its drawn outline (the harvest's bbox), on the system that holds
 * its measure. The harvest's own staff_relative.vertical is the head's
 * origin, which the engine puts at the shape's pitch point rather than its
 * centre, on whichever system's staff is nearest, which for a head far
 * below its staff can be the next system's.
 */
function centreOnStaff(e, systems) {
  const system = systems.find((s) => e.data.measure in s.measures);
  if (!system) throw new Error(`no system in the harvest holds measure ${e.data.measure}`);
  const { y, h } = e.visual.bbox;
  return (system.bottom_line_y - (y + h / 2)) / system.staff_height;
}

/** A command as given if it is a bare name, looked up on PATH; else its absolute path. */
function command(name) {
  return basename(name) === name ? name : resolve(name);
}

function run(command, args, cwd) {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 1 << 26,
      timeout: TIMEOUT_MS,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const output = [error.stdout, error.stderr].filter(Boolean).join("\n").trim();
    throw new Error(`${command} ${args.join(" ")} failed: ${error.message}${output ? `\n${output}` : ""}`);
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
  const heads = oracle(readFileSync(args[0], "utf8"), {
    pack: pack && resolve(pack),
    lilypond,
  });
  console.log(JSON.stringify(heads, null, 2));
}
