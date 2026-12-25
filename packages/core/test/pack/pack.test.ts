import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadManifest, NotationError, packLoader, PackError, type Fetch } from "../../src/index.ts";
import { PACKS } from "../packs.ts";

const packDir = join(import.meta.dirname, "..", "..", "fixtures", "packs", "kite-4-369");
const PACK_URL = "https://example.test/packs/kite-4-369/";
const read = (name: string) => readFileSync(join(packDir, name), "utf8");
const manifest = (): Record<string, any> => JSON.parse(read("manifest.json"));

/** A fake fetch serving `files` under PACK_URL, counting its calls; anything else is a 404. */
function fakeFetch(files: Record<string, string>) {
  const calls: string[] = [];
  const fetch: Fetch = async (url) => {
    calls.push(url);
    const body = url.startsWith(PACK_URL) ? files[url.slice(PACK_URL.length)] : undefined;
    return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => body ?? "" };
  };
  return { fetch, calls };
}

const kitePack = (overrides: Record<string, string> = {}) =>
  fakeFetch({
    "manifest.json": read("manifest.json"),
    "kite-4-369-config.json": read("kite-4-369-config.json"),
    ...overrides,
  });

async function packErrorField(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof PackError, `threw ${error}`);
    return error.field;
  }
  assert.fail("the pack loaded");
}

function manifestErrorField(json: unknown): string {
  try {
    loadManifest(json);
  } catch (error) {
    assert.ok(error instanceof PackError, `threw ${error}`);
    return error.field;
  }
  assert.fail("loadManifest accepted the manifest");
}

test("loadManifest reads the Kite fixture's manifest", () => {
  const m = loadManifest(manifest());
  assert.equal(m.id, "kite-4-369");
  assert.equal(m.name, "Kite 4-369");
  assert.equal(m.config, "kite-4-369-config.json");
  assert.equal(m.lilypondInclude, "kite-4-369-from-configurator.ly");
  assert.equal(m.built.configurator, "1.5.0");
  assert.equal(m.printables, undefined);
});

test("loadManifest names each missing or wrong field", () => {
  for (const field of ["id", "name", "description", "author", "licence", "homepage", "config", "lilypondInclude", "built"]) {
    const m = manifest();
    delete m[field];
    assert.equal(manifestErrorField(m), `manifest.${field}`);
  }
  assert.equal(manifestErrorField({ ...manifest(), packVersion: 2 }), "manifest.packVersion");
  assert.equal(manifestErrorField({ ...manifest(), configSchema: "2.0" }), "manifest.configSchema");
  assert.equal(manifestErrorField({ ...manifest(), built: { engine: 1 } }), "manifest.built.engine");
  assert.equal(manifestErrorField([]), "manifest");
});

test("loadManifest refuses a file name outside the pack", () => {
  const names = ["../other/config.json", "/config.json", "a//b.json", "https://elsewhere.test/c.json", "a\\b.json"];
  // An escape could spell `..` or `/` where the check does not see it.
  for (const name of [...names, "%2e%2e/other/config.json", "a/%2E%2E/b.json", "%2fconfig.json"]) {
    assert.equal(manifestErrorField({ ...manifest(), config: name }), "manifest.config");
  }
  const printables = { song: { C: "../song-C.pdf" } };
  assert.equal(manifestErrorField({ ...manifest(), printables }), "manifest.printables.song.C");
});

test("loadManifest reads printables", () => {
  const printables = { "hot-cross-buns": { C: "printables/hot-cross-buns-C.pdf" } };
  assert.deepEqual(loadManifest({ ...manifest(), printables }).printables, printables);
});

test("packLoader loads the Kite pack from its PACK_URL", async () => {
  const { fetch, calls } = kitePack();
  const pack = await packLoader(fetch)(PACK_URL);
  assert.equal(pack.url, PACK_URL);
  assert.equal(pack.manifest.id, "kite-4-369");
  assert.deepEqual(pack.config, JSON.parse(read("kite-4-369-config.json")));
  assert.deepEqual(pack.notation.staff.semitonePattern, [3, 6, 9]);
  assert.deepEqual(calls, [`${PACK_URL}manifest.json`, `${PACK_URL}kite-4-369-config.json`]);
});

test("packLoader loads the nine bundled packs, each with its staff and head height", async () => {
  const packs = join(import.meta.dirname, "..", "..", "fixtures", "packs");
  // Serves the fixture pack directories under https://example.test/packs/.
  const fetch: Fetch = async (url) => {
    const name = url.replace("https://example.test/packs/", "");
    let body: string;
    try {
      body = readFileSync(join(packs, ...name.split("/")), "utf8");
    } catch {
      return { ok: false, status: 404, text: async () => "" };
    }
    return { ok: true, status: 200, text: async () => body };
  };
  const load = packLoader(fetch);
  const expected = [
    { id: "kite-4-369", staff: [3, 6, 9], height: 4 },
    { id: "oval-4-369", staff: [3, 6, 9], height: 4.2533 },
    { id: "oval-3-369", staff: [3, 6, 9], height: 3.19 },
    { id: "oval-2-3579", staff: [3, 5, 7, 9], height: 2.1267 },
    { id: "oval-3-3579", staff: [3, 5, 7, 9], height: 3.19 },
    { id: "oval-3-48", staff: [4, 8], height: 3.19 },
    { id: "oval-4-48", staff: [4, 8], height: 4.2533 },
    { id: "heart-4-369", staff: [3, 6, 9], height: 4 },
    { id: "para-3-3579", staff: [3, 5, 7, 9], height: 3 },
  ];
  assert.deepEqual(expected.map((e) => e.id), PACKS);
  for (const { id, staff, height } of expected) {
    const pack = await load(`https://example.test/packs/${id}/`);
    assert.equal(pack.manifest.id, id);
    assert.deepEqual(pack.notation.staff.semitonePattern, staff, id);
    const shapes = Object.values(pack.notation.shapes);
    assert.ok(shapes.length > 0, id);
    assert.ok(shapes.every((s) => s.semitoneHeight === height), id);
    assert.deepEqual(pack.notation.stems, { own: "middle", choosable: true }, id);
  }
});

test("packLoader keeps a loaded pack and does not fetch it again", async () => {
  const { fetch, calls } = kitePack();
  const load = packLoader(fetch);
  const first = await load(PACK_URL);
  const second = await load(PACK_URL.slice(0, -1));
  assert.equal(second, first);
  assert.equal(calls.length, 2);
});

test("packLoader throws a PackError for a missing manifest or config", async () => {
  assert.equal(await packErrorField(packLoader(fakeFetch({}).fetch)(PACK_URL)), `${PACK_URL}manifest.json`);
  const noConfig = fakeFetch({ "manifest.json": read("manifest.json") });
  assert.equal(await packErrorField(packLoader(noConfig.fetch)(PACK_URL)), `${PACK_URL}kite-4-369-config.json`);
});

test("packLoader throws a PackError for a rejected fetch", async () => {
  const fetch: Fetch = async () => {
    throw new TypeError("Network request failed");
  };
  await assert.rejects(packLoader(fetch)(PACK_URL), (error) => {
    assert.ok(error instanceof PackError);
    assert.equal(error.field, `${PACK_URL}manifest.json`);
    assert.match(error.message, /Network request failed/);
    return true;
  });
});

test("packLoader throws a PackError for a response that is not JSON or a bad manifest", async () => {
  const notJson = kitePack({ "manifest.json": "<html>" });
  assert.equal(await packErrorField(packLoader(notJson.fetch)(PACK_URL)), `${PACK_URL}manifest.json`);
  const bad = kitePack({ "manifest.json": JSON.stringify({ ...manifest(), id: 7 }) });
  assert.equal(await packErrorField(packLoader(bad.fetch)(PACK_URL)), "manifest.id");
});

test("packLoader throws a NotationError for a bad config and keeps nothing", async () => {
  const config = JSON.parse(read("kite-4-369-config.json"));
  delete config.staff;
  const { fetch, calls } = kitePack({ "kite-4-369-config.json": JSON.stringify(config) });
  const load = packLoader(fetch);
  await assert.rejects(load(PACK_URL), NotationError);
  await assert.rejects(load(PACK_URL), NotationError);
  assert.equal(calls.length, 4);
});
