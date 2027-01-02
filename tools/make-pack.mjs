// Makes a notation pack of the Configurator's two files: its saved config and
// its LilyPond export.
//
//   npm run make-pack -- <config.json> <export.ly> --out <folder>
//     [--id my-notation] [--name "My notation"] [--description "..."]
//     [--author "..."] [--license CC0-1.0] [--homepage https://...]
//
// --licence, as the manifest's field is spelled, is taken as --license is.
// The name is the config's own (meta.notationLabel) and the id is made from
// the name, unless they are given. It copies the two files into the folder,
// writes the manifest.json beside them, over an earlier run's, and checks the
// pack as check-pack.mjs does.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { manifestText, packManifest } from "../packages/packs/manifest.mjs";
import { checkPack, inWords } from "./check-pack.mjs";
import { readText, typedPath } from "./read-text.mjs";

const USAGE =
  "Usage: npm run make-pack -- <config.json> <export.ly> --out <folder>\n" +
  "  [--id <id>] [--name <name>] [--description <text>] [--author <name>] [--license <license>] [--homepage <address>]";

/** An id made from a name: "Été in 3 (draft)" is ete-in-3-draft. */
const idFrom = (name) => name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Makes the pack in the folder `out` and gives checkPack's result for it.
 * Throws, with nothing written, where a file cannot be read or the pack has
 * no name or no usable id.
 */
export async function makePack(configFile, exportFile, out, { id, name, ...about } = {}) {
  let config;
  try {
    config = JSON.parse(await readText(configFile));
  } catch (error) {
    throw new Error(`${configFile} is not a config the Configurator saved: ${error.message}`);
  }
  name ??= config?.meta?.notationLabel;
  if (typeof name !== "string" || !name.trim()) throw new Error("The config gives no name (meta.notationLabel): give one with --name");
  id ??= idFrom(name);
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(id)) {
    throw new Error(`"${id}" cannot be the pack's id: give one of letters, digits and hyphens with --id, such as my-notation`);
  }
  const manifest = packManifest({ id, name, ...about });
  const files = [
    [manifest.config, await readFile(typedPath(configFile))],
    [manifest.lilypondInclude, await readFile(typedPath(exportFile))],
    ["manifest.json", manifestText(manifest)],
  ];
  const folder = typedPath(out);
  await mkdir(folder, { recursive: true });
  for (const [file, content] of files) await writeFile(join(folder, file), content);
  return checkPack(folder);
}

async function main(args) {
  const text = { type: "string" };
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { out: text, id: text, name: text, description: text, author: text, license: text, licence: text, homepage: text },
  });
  const { out, license, ...about } = values;
  if (license !== undefined) about.licence = license;
  if (positionals.length !== 2 || !out) throw new Error(USAGE);
  const result = await makePack(...positionals, out, about);
  if (result.errors.length) {
    console.error(`The pack is in ${typedPath(out)}, and the trainer would not load it:\n${inWords(result)}`);
    return 1;
  }
  console.log(`${inWords(result)}

The pack is in ${typedPath(out)}.
To use it, in the trainer go to Settings, General, Notation pack, tap Open a
file, and choose the folder's manifest.json and its config together.
To give it to others by an address, put the folder on a website that lets other
pages read its files, as GitHub Pages does, and load the folder's address under
Pack URL.`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
