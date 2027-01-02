import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { checkPack, inWords } from "./check-pack.mjs";

const root = join(import.meta.dirname, "..");
const built = join(root, "packages", "packs", "built");
const kite = join(built, "kite-4-369");
const CONFIG = "kite-4-369-config.json";
const temporary = mkdtempSync(join(tmpdir(), "check-pack-"));
after(() => rmSync(temporary, { recursive: true }));

/** A copy of the Kite pack, `change` made to its manifest and its config, and the files in `remove` gone. */
function pack(change = () => {}, remove = []) {
  const folder = mkdtempSync(join(temporary, "pack-"));
  cpSync(kite, folder, { recursive: true });
  const [manifest, config] = ["manifest.json", CONFIG].map((name) => JSON.parse(readFileSync(join(folder, name), "utf8")));
  change(manifest, config);
  writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest));
  writeFileSync(join(folder, CONFIG), JSON.stringify(config));
  for (const name of remove) rmSync(join(folder, name));
  return folder;
}
const errorsOf = async (folder) => (await checkPack(folder)).errors.map(({ file, message }) => `${file}: ${message}`);

test("the nine built packs pass", async () => {
  const ids = readdirSync(built);
  assert.equal(ids.length, 9);
  for (const id of ids) {
    const { errors, warnings, holds } = await checkPack(join(built, id));
    assert.deepEqual([errors, warnings], [[], []], id);
    assert.ok(holds.name && holds.staffLines.length && holds.heads.length && holds.stems.own, id);
  }
});

test("the guide's example pack passes, and holds the example's own config and export", async () => {
  const example = join(root, "site", "examples", "ai");
  const folder = join(example, "lens-3-369-pack");
  const { errors, warnings, holds } = await checkPack(folder);
  assert.deepEqual([errors, warnings], [[], []]);
  assert.equal(holds.name, "Lens-3-369");
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
  const read = (...path) => readFileSync(join(example, ...path), "utf8");
  assert.equal(read("lens-3-369-pack", manifest.config), read("lens-3-369.json"));
  assert.equal(read("lens-3-369-pack", manifest.lilypondInclude), read("lens-3-369.ly"));
});

test("a good pack's name, staff lines, heads and stem places are given", async () => {
  const result = await checkPack(kite);
  assert.equal(
    inWords(result),
    [
      "Kite 4-369",
      "  Staff lines: 3, 6, 9 semitones above each C",
      "  Heads: kite-up, kite-down",
      "  Stems: at the middle of the head; middle or side by choice",
    ].join("\n"),
  );
});

test("a pack whose heads do not say where their stems are is described so", async () => {
  const folder = pack((m, c) => {
    for (const shape of Object.values(c.shapes)) {
      delete shape.anchorsPlace;
      delete shape.otherAnchors;
    }
  });
  assert.match(inWords(await checkPack(folder)), /\n {2}Stems: where each head has them$/);
});

test("each bad property of the manifest is an error naming the file and the field", async () => {
  const folder = pack((m) => {
    m.packVersion = 2;
    delete m.id;
    m.name = 7;
    m.configSchema = "2.0";
    m.built = { engine: 1 };
    m.printables = { song: { C: "../c.pdf" } };
  });
  assert.deepEqual(await errorsOf(folder), [
    "manifest.json: manifest.packVersion: is not supported: 2",
    "manifest.json: manifest.id: is missing",
    "manifest.json: manifest.name: must be a string",
    'manifest.json: manifest.configSchema: is not supported: "2.0"',
    "manifest.json: manifest.built.engine: must be a string",
    'manifest.json: manifest.printables.song.C: must name a file inside the pack: "../c.pdf"',
  ]);
});

test("a manifest that is not an object, not JSON or not there is an error", async () => {
  const folder = pack();
  const write = (text) => writeFileSync(join(folder, "manifest.json"), text);
  write("[]");
  assert.deepEqual(await errorsOf(folder), ["manifest.json: manifest: must be an object"]);
  write("<html>");
  assert.match((await errorsOf(folder)).join("\n"), /^manifest\.json: is not JSON: [^\n]+$/);
  assert.match((await errorsOf(pack(undefined, ["manifest.json"]))).join("\n"), /^manifest\.json: cannot be read: /);
});

test("a property the schema does not name is an error, and a warning with lenient", async () => {
  const folder = pack((m) => (m.license = "CC0-1.0"));
  const note = { file: "manifest.json", message: "manifest.license: is not a property of a manifest" };
  assert.deepEqual(await checkPack(folder), { errors: [note], warnings: [] });
  const lenient = await checkPack(folder, { lenient: true });
  assert.deepEqual([lenient.errors, lenient.warnings], [[], [note]]);
  assert.match(inWords(lenient), /^warning: manifest\.json: manifest\.license: .*\nKite 4-369\n/);
});

test("a config the loader refuses is an error naming its file and the field, beside the manifest's own", async () => {
  const folder = pack((m, c) => {
    delete m.author;
    delete c.staff;
  });
  assert.deepEqual(await errorsOf(folder), ["manifest.json: manifest.author: is missing", `${CONFIG}: staff: is missing`]);
});

test("a file the manifest names and the pack has not is an error, and one outside the pack is not read", async () => {
  const ly = JSON.parse(readFileSync(join(kite, "manifest.json"), "utf8")).lilypondInclude;
  const missing = await errorsOf(pack(undefined, [CONFIG, ly]));
  assert.equal(missing.length, 2);
  assert.ok(missing[0].startsWith(`${ly}: cannot be read: `), missing[0]);
  assert.ok(missing[1].startsWith(`${CONFIG}: cannot be read: `), missing[1]);
  assert.deepEqual(await errorsOf(pack((m) => (m.config = "../config.json"))), [
    'manifest.json: manifest.config: must name a file inside the pack: "../config.json"',
  ]);
});

test("a pack at an address is checked as a folder is, with or without the last slash", async () => {
  const server = createServer((request, response) => {
    try {
      response.end(readFileSync(join(built, ...request.url.split("/").filter(Boolean))));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    const site = `http://127.0.0.1:${server.address().port}`;
    for (const address of [`${site}/kite-4-369`, `${site}/kite-4-369/`]) assert.deepEqual(await checkPack(address), await checkPack(kite));
    assert.match((await errorsOf(`${site}/none/`)).join("\n"), /^manifest\.json: cannot be read: .*status 404$/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("the command exits 0 on a good pack and 1 on a bad one, unless lenient lets it pass", () => {
  const run = (...args) =>
    spawnSync(process.execPath, ["--import", "tsx", join("tools", "check-pack.mjs"), ...args], { cwd: root, encoding: "utf8", timeout: 60000 });
  const good = run(kite);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /^Kite 4-369\n/);
  const folder = pack((m) => (m.license = "CC0-1.0"));
  const bad = run(folder);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^manifest\.json: manifest\.license/);
  assert.equal(run(folder, "--lenient").status, 0);
  assert.equal(run().status, 1);
});
