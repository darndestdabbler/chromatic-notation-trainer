// Checks a notation pack as the trainer loads it: its manifest.json against
// the loader and the manifest's schema
// (packages/core/schemas/pack-manifest-1.schema.json), its config against the
// loader, and that the files it names are there.
//
//   npm run check-pack -- <folder or address> [--lenient]
//
// It prints each error with its file and field and exits 1; of the config, the
// first, which is where its loader stops. With none it prints what the pack
// holds. A property the schema does not name is an error, or with --lenient a
// warning: the trainer reads past it, and it is often a misspelling.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadManifest, loadNotation, NotationError, PackError } from "@cnt/core";
import { isAddress, readText, typedPath } from "./read-text.mjs";

const SCHEMA = JSON.parse(readFileSync(new URL("../packages/core/schemas/pack-manifest-1.schema.json", import.meta.url), "utf8"));
/** A manifest the loader takes, to try each property of another in. */
const GOOD = {
  packVersion: 1, id: "", name: "", description: "", author: "", licence: "", homepage: "",
  config: "config.json", configSchema: "1.0", lilypondInclude: "notation.ly", built: {},
};

/** The message of the PackError or NotationError `load` throws, or null. */
function refusal(load) {
  try {
    load();
    return null;
  } catch (error) {
    if (error instanceof PackError || error instanceof NotationError) return error.message;
    throw error;
  }
}

/**
 * The pack at a folder or an address: its `errors` and `warnings`, each
 * `{ file, message }`, and with no error what it `holds`.
 */
export async function checkPack(place, { lenient = false } = {}) {
  const errors = [];
  const warnings = [];
  const pathOf = (name) => (isAddress(place) ? place.replace(/\/*$/, "/") + name : join(typedPath(place), name));
  /** A file's text, or undefined once its error is noted. */
  const read = async (file) => {
    try {
      return await readText(pathOf(file));
    } catch (error) {
      errors.push({ file, message: `cannot be read: ${error.message}` });
    }
  };
  const readJson = async (file) => {
    const text = await read(file);
    if (text === undefined) return undefined;
    try {
      return JSON.parse(text);
    } catch (error) {
      errors.push({ file, message: `is not JSON: ${error.message}` });
    }
  };
  const result = (holds) => ({ errors, warnings, ...(errors.length ? {} : { holds }) });

  const manifest = await readJson("manifest.json");
  if (manifest === undefined) return result();
  if (typeof manifest !== "object" || manifest === null || Array.isArray(manifest)) {
    errors.push({ file: "manifest.json", message: refusal(() => loadManifest(manifest)) });
    return result();
  }
  const good = {};
  for (const name of Object.keys(SCHEMA.properties)) {
    const message = refusal(() => loadManifest({ ...GOOD, [name]: manifest[name] }));
    if (message) errors.push({ file: "manifest.json", message });
    else good[name] = manifest[name];
  }
  for (const name of Object.keys(manifest).filter((key) => !Object.hasOwn(SCHEMA.properties, key))) {
    (lenient ? warnings : errors).push({ file: "manifest.json", message: `manifest.${name}: is not a property of a manifest` });
  }

  if (good.lilypondInclude !== undefined) await read(good.lilypondInclude);
  const config = good.config === undefined ? undefined : await readJson(good.config);
  if (config === undefined) return result();
  const message = refusal(() => loadNotation(config));
  if (message) {
    errors.push({ file: good.config, message });
    return result();
  }
  const { staff, shapes, stems } = loadNotation(config);
  return result({ name: good.name, staffLines: staff.semitonePattern, heads: Object.keys(shapes), stems });
}

/** checkPack's result in words. */
export function inWords({ errors, warnings, holds }) {
  const lines = [
    ...errors.map(({ file, message }) => `${file}: ${message}`),
    ...warnings.map(({ file, message }) => `warning: ${file}: ${message}`),
  ];
  if (holds) {
    const { own, choosable } = holds.stems;
    lines.push(
      holds.name,
      `  Staff lines: ${holds.staffLines.join(", ")} semitones above each C`,
      `  Heads: ${holds.heads.join(", ")}`,
      `  Stems: ${own ? `at the ${own} of the head` : "where each head has them"}${choosable ? "; middle or side by choice" : ""}`,
    );
  }
  return lines.join("\n");
}

async function main(args) {
  const places = args.filter((arg) => arg !== "--lenient");
  if (places.length !== 1 || places[0].startsWith("-")) {
    console.error("Usage: npm run check-pack -- <folder or address> [--lenient]");
    return 1;
  }
  const result = await checkPack(places[0], { lenient: args.includes("--lenient") });
  (result.errors.length ? console.error : console.log)(inWords(result));
  return result.errors.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
