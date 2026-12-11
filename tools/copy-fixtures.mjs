// Copies the core's test fixtures from the pinned Configurator commit and
// records where they came from in packages/core/fixtures/SOURCES.json: the
// Kite config, and the config and .ly export of each bundled pack directory
// (packs/kite-4-369/, packs/oval-4-369/, packs/oval-3-3579/ and
// packs/oval-3-48/, whose manifest.json files are written by hand). The ref
// is Configurator session 89's commit on main, which takes Kite 4-369's
// ledger away (no template, no ledger for any pitch in its export); no
// release carries it yet, so the packs builder stays on v1.2.0.
//
//   node tools/copy-fixtures.mjs [--configurator <path>] [--check]
//
// The fixtures are read from the pinned ref with `git show`, so the state
// of the Configurator's working tree does not matter. --check writes
// nothing and exits 1 naming each file that is not current. Line endings
// are compared normalised, because a checkout may turn LF into CRLF.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REF = "148d81ca81d42480a48ac3ff4a04bad45639e3be";
const PACKS = ["kite-4-369", "oval-4-369", "oval-3-3579", "oval-3-48"];
const FILES = {
  "kite-4-369-config.json": "cnb/fixtures/kite-4-369-config.json",
  ...Object.fromEntries(
    PACKS.flatMap((id) => [
      [`packs/${id}/${id}-config.json`, `cnb/fixtures/${id}-config.json`],
      [`packs/${id}/${id}-from-configurator.ly`, `cnb/fixtures/${id}-export-baseline.ly`],
    ]),
  ),
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "packages", "core", "fixtures");

const args = process.argv.slice(2);
const check = args.includes("--check");
const at = args.indexOf("--configurator");
const configurator = resolve(
  root,
  at >= 0 ? args[at + 1] : join("..", "chromatic-notation-configurator"),
);

const git = (...argv) =>
  execFileSync("git", ["-C", configurator, ...argv], { encoding: "utf8", maxBuffer: 1 << 24 });

const commit = git("rev-parse", `${REF}^{commit}`).trim();
const wanted = new Map();
for (const [name, source] of Object.entries(FILES)) {
  wanted.set(name, git("show", `${commit}:${source}`));
}
const sources = {
  configurator: {
    repository: "chromatic-notation-configurator",
    ref: REF,
    commit,
    files: FILES,
  },
};
wanted.set("SOURCES.json", JSON.stringify(sources, null, 2) + "\n");

const lf = (text) => text.replace(/\r\n/g, "\n");

if (check) {
  const stale = [...wanted].filter(([name, text]) => {
    const path = join(outDir, name);
    return !existsSync(path) || lf(readFileSync(path, "utf8")) !== lf(text);
  });
  for (const [name] of stale) console.error(`not current: packages/core/fixtures/${name}`);
  process.exit(stale.length ? 1 : 0);
}

for (const [name, text] of wanted) {
  mkdirSync(dirname(join(outDir, name)), { recursive: true });
  writeFileSync(join(outDir, name), text);
  console.log(`wrote packages/core/fixtures/${name}`);
}
