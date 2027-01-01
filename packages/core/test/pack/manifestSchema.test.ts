// The manifest's published schema (schemas/pack-manifest-1.schema.json) and
// loadManifest give one verdict. They part on one thing only: a property the
// schema does not name is refused by the schema, and read past by the loader.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { loadManifest, PackError } from "../../src/index.ts";
import { PACKS } from "../packs.ts";

const root = join(import.meta.dirname, "..", "..");
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(root, ...path), "utf8"));
const schema = readJson("schemas", "pack-manifest-1.schema.json");
const validate = new Ajv2020({ strict: true }).compile(schema);

function loads(manifest: unknown): boolean {
  try {
    loadManifest(manifest);
    return true;
  } catch (error) {
    assert.ok(error instanceof PackError, String(error));
    return false;
  }
}

const good = (): Record<string, unknown> => readJson("fixtures", "packs", "kite-4-369", "manifest.json");

test("the schema and loadManifest accept each of the nine packs", () => {
  for (const id of PACKS) {
    const manifest = readJson("fixtures", "packs", id, "manifest.json");
    assert.ok(loads(manifest), id);
    assert.ok(validate(manifest), `${id}: ${JSON.stringify(validate.errors)}`);
  }
});

test("the schema and loadManifest refuse a missing or wrong property", () => {
  const bad: [string, unknown][] = [
    ["an array", []],
    ["null", null],
    ["text", "manifest"],
    ["packVersion 2", { ...good(), packVersion: 2 }],
    ["packVersion as text", { ...good(), packVersion: "1" }],
    ["configSchema 2.0", { ...good(), configSchema: "2.0" }],
    ["built as text", { ...good(), built: "1.5.0" }],
    ["a built version as a number", { ...good(), built: { engine: 1 } }],
    ["printables as an array", { ...good(), printables: [] }],
    ["a song's printables as text", { ...good(), printables: { song: "song.pdf" } }],
    ["a printable outside the pack", { ...good(), printables: { song: { C: "../song-C.pdf" } } }],
  ];
  for (const name of Object.keys(good())) {
    const { [name]: _, ...without } = good();
    bad.push([`no ${name}`, without], [`${name} as null`, { ...good(), [name]: null }], [`${name} as a number`, { ...good(), [name]: 7 }]);
  }
  for (const [what, manifest] of bad) {
    assert.equal(loads(manifest), false, `loadManifest accepts ${what}`);
    assert.equal(validate(manifest), false, `the schema accepts ${what}`);
  }
});

test("the schema and loadManifest agree on which file names are inside the pack", () => {
  const inside = ["a.json", "a/b.json", ".hidden", "..a/b...json", "a b.json", "a/.b"];
  const outside = ["", ".", "..", "../a.json", "a/../b.json", "a/.", "a/..", "/a.json", "a//b.json", "a/", "a\\b.json", "C:a.json", "https://x.test/a", "a?b", "a#b", "%2e%2e/a.json"];
  for (const field of ["config", "lilypondInclude"]) {
    for (const [names, verdict] of [[inside, true], [outside, false]] as const) {
      for (const name of names) {
        assert.equal(loads({ ...good(), [field]: name }), verdict, `loadManifest: ${field} "${name}"`);
        assert.equal(validate({ ...good(), [field]: name }), verdict, `the schema: ${field} "${name}"`);
      }
    }
  }
});

test("the schema accepts printables and empty texts, as loadManifest does", () => {
  const manifest = { ...good(), author: "", licence: "", homepage: "", built: {}, printables: { song: { C: "print/song-C.pdf" } } };
  assert.ok(loads(manifest));
  assert.ok(validate(manifest), JSON.stringify(validate.errors));
});

test("the schema refuses a property it does not name, which loadManifest reads past", () => {
  const manifest = { ...good(), license: "CC0-1.0" };
  assert.ok(loads(manifest));
  assert.equal(validate(manifest), false);
  assert.equal(validate.errors?.[0].params.additionalProperty, "license");
});

test("the schema describes every property, and names the Configurator's schema for the config", () => {
  for (const [name, property] of Object.entries<{ description?: string }>(schema.properties)) assert.ok(property.description, name);
  assert.match(schema.properties.config.description, /https:\/\/configurator\.darndestdabbler\.org\/schemas\/1\.0\/config\.schema\.json/);
});

test("the site's schemas page links each schema, at the address its $id gives", () => {
  // .github/workflows/pages.yml serves site/schemas/ and the core's schemas/ together as /schemas/.
  const page = readFileSync(join(root, "..", "..", "site", "schemas", "index.html"), "utf8");
  const files = [...page.matchAll(/href="([^"/]+\.json)"/g)].map((m) => m[1]);
  assert.deepEqual(files, ["pack-manifest-1.schema.json", "program-format-1.json"]);
  for (const file of files) {
    assert.ok([join(root, "schemas", file), join(root, "..", "..", "site", "schemas", file)].some((path) => existsSync(path)), file);
  }
  assert.equal(schema.$id, `https://notationtrainer.darndestdabbler.org/schemas/${files[0]}`);
});
