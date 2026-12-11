import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadManifest, loadNotation } from "@cnt/core";

import { BUILT, NOTATIONS, SITE, buildPacks } from "../build.mjs";

const configurator = join(import.meta.dirname, "..", "..", "..", "..", "chromatic-notation-configurator");
const bundled = join(import.meta.dirname, "..", "..", "core", "fixtures", "packs");
const lf = (text) => text.replace(/\r\n/g, "\n");
const read = (dir, id, name) => lf(readFileSync(join(dir, id, name), "utf8"));

for (const { id } of NOTATIONS) {
  test(`the built ${id} pack loads, naming the files beside it`, () => {
    const manifest = loadManifest(JSON.parse(read(BUILT, id, "manifest.json")));
    assert.equal(manifest.id, id);
    assert.deepEqual(manifest.built, { configurator: "1.2.0" });
    assert.ok(existsSync(join(BUILT, id, manifest.lilypondInclude)), manifest.lilypondInclude);
    const notation = loadNotation(JSON.parse(read(BUILT, id, manifest.config)));
    assert.ok(notation.staff, "a staff");
  });

  test(`the built ${id} pack's homepage is its place on the trainer's site`, () => {
    assert.equal(SITE, "https://notationtrainer.darndestdabbler.org/packs/");
    const manifest = JSON.parse(read(BUILT, id, "manifest.json"));
    assert.equal(manifest.homepage, `${SITE}${id}/`);
  });
}

for (const id of ["kite-4-369", "oval-4-369"]) {
  test(`${id} is built as the bundled fixture is`, () => {
    const built = JSON.parse(read(BUILT, id, "manifest.json"));
    const fixture = JSON.parse(read(bundled, id, "manifest.json"));
    delete built.built;
    delete fixture.built;
    assert.deepEqual(built, fixture);
    if (id === "kite-4-369") return;
    for (const name of [built.config, built.lilypondInclude]) {
      assert.equal(read(BUILT, id, name), read(bundled, id, name), name);
    }
  });
}

// The bundled Kite 4-369 comes from Configurator session 89, which took its
// ledger at C away; no release carries that yet, so the pack built from
// v1.2.0 keeps the ledger and is otherwise the bundled one. Its export
// differs in its ledger table too, so only the config is compared.
test("kite-4-369 is built as the bundled fixture is but for v1.2.0's ledger at C", () => {
  const config = (dir) => JSON.parse(read(dir, "kite-4-369", "kite-4-369-config.json"));
  const built = config(BUILT);
  const fixture = config(bundled);
  assert.deepEqual(built.ledgers.templates, [{ semiWithinOctave: 0, triggerPCs: [0, 1, 2], triggerMode: "override" }]);
  assert.deepEqual(fixture.ledgers.templates, []);
  built.ledgers.templates = [];
  assert.deepEqual(built, fixture);
});

test("a release missing a notation is refused, naming it and the release", () => {
  assert.throws(() => buildPacks(configurator, "v1.1.0"), /Configurator v1\.1\.0 has no oval-4-369 notation/);
});
