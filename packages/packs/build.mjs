// Builds the reference notation packs from a Configurator release: for each
// notation, its config and LilyPond export read from the release tag, and a
// manifest.json recording the release it was built from, written to
// packages/packs/built/<id>/. The trainer's site serves these directories as
// packs/<id>/, published by .github/workflows/pages.yml (see README.md).
//
//   node build.mjs [--configurator <path>] [--ref <tag>] [--check]
//
// The files are read from the tag with `git show`, so the state of the
// Configurator's working tree does not matter. A release missing one of the
// notations is refused, before anything is written. --check writes nothing
// and exits 1 naming each file that is not current; line endings are
// compared normalised, because a checkout may turn LF into CRLF.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REF = "v1.2.0";
export const SITE = "https://notationtrainer.darndestdabbler.org/packs/";
export const NOTATIONS = [
  {
    id: "kite-4-369",
    name: "Kite 4-369",
    description:
      "Kite noteheads pointing up or down, a three-colour cycle, alternating solid and hollow heads, staff lines at ±3, 6 and 9 semitones.",
  },
  {
    id: "oval-4-369",
    name: "Oval-4-369",
    description:
      "4-semitone ovals turned 45° (formerly 45deg-369), a three-colour cycle, alternating solid and hollow heads, staff lines at ±3, 6 and 9 semitones.",
  },
  {
    id: "oval-3-3579",
    name: "Oval-3-3579",
    description:
      "3-semitone ovals turned 45°, black, alternating solid and hollow heads, each aligned to its pitch 2/3 of the way up, staff lines at 3, 5, 7 and 9 semitones.",
  },
  {
    id: "oval-3-48",
    name: "Oval-3-48",
    description:
      "3-semitone ovals turned 45°, black, alternating solid and hollow heads, each aligned to its pitch 2/3 of the way up, on Clairnote's staff with lines at 4 and 8 semitones.",
  },
];

const here = dirname(fileURLToPath(import.meta.url));
export const BUILT = join(here, "built");

/**
 * The packs' files at `ref` of the Configurator checkout, keyed by their
 * path under built/. Throws naming the notation and the ref when the
 * release lacks one of its files.
 */
export function buildPacks(configurator, ref = REF) {
  const show = (path) => {
    try {
      return execFileSync("git", ["-C", configurator, "show", `${ref}:${path}`], {
        encoding: "utf8",
        maxBuffer: 1 << 24,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      return undefined;
    }
  };
  const release = ref.replace(/^v/, "");
  const files = new Map();
  for (const { id, name, description } of NOTATIONS) {
    const sources = [`cnb/fixtures/${id}-config.json`, `cnb/fixtures/${id}-export-baseline.ly`];
    const [config, ly] = sources.map(show);
    if (config === undefined || ly === undefined) {
      const missing = sources[config === undefined ? 0 : 1];
      throw new Error(`Configurator ${ref} has no ${id} notation: ${missing} is not in it`);
    }
    const manifest = {
      packVersion: 1,
      id,
      name,
      description,
      author: "",
      licence: "CC0-1.0",
      homepage: `${SITE}${id}/`,
      config: `${id}-config.json`,
      configSchema: "1.0",
      lilypondInclude: `${id}-from-configurator.ly`,
      built: { configurator: release },
    };
    files.set(`${id}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");
    files.set(`${id}/${manifest.config}`, config);
    files.set(`${id}/${manifest.lilypondInclude}`, ly);
  }
  return files;
}

function main(args) {
  const option = (name, fallback) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : fallback;
  };
  const configurator = resolve(here, option("--configurator", join("..", "..", "..", "chromatic-notation-configurator")));
  const files = buildPacks(configurator, option("--ref", REF));
  const lf = (text) => text.replace(/\r\n/g, "\n");

  if (args.includes("--check")) {
    const stale = [...files].filter(([name, text]) => {
      const path = join(BUILT, name);
      return !existsSync(path) || lf(readFileSync(path, "utf8")) !== lf(text);
    });
    for (const [name] of stale) console.error(`not current: packages/packs/built/${name}`);
    return stale.length ? 1 : 0;
  }
  for (const [name, text] of files) {
    mkdirSync(dirname(join(BUILT, name)), { recursive: true });
    writeFileSync(join(BUILT, name), text);
    console.log(`wrote packages/packs/built/${name}`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
