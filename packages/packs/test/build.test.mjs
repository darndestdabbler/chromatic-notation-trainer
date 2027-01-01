import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadManifest, loadNotation } from "@cnt/core";

import { BUILT, NOTATIONS, SITE, buildPacks } from "../build.mjs";

const configurator = join(import.meta.dirname, "..", "..", "..", "..", "chromatic-notation-configurator");
const bundled = join(import.meta.dirname, "..", "..", "core", "fixtures", "packs");
const lf = (text) => text.replace(/\r\n/g, "\n");
const read = (dir, id, name) => lf(readFileSync(join(dir, id, name), "utf8"));

test("nine notations are built, in the operator's order", () => {
  assert.deepEqual(
    NOTATIONS.map((n) => n.name),
    ["Kite 4-369", "Oval-4-369", "Oval-3-369", "Oval-2-3579", "Oval-3-3579", "Oval-3-48", "Oval-4-48", "Heart-4-369", "Para-3-3579"],
  );
  assert.deepEqual(readdirSync(BUILT).sort(), NOTATIONS.map((n) => n.id).sort());
});

for (const { id } of NOTATIONS) {
  test(`the built ${id} pack loads, naming the files beside it`, () => {
    const manifest = loadManifest(JSON.parse(read(BUILT, id, "manifest.json")));
    assert.equal(manifest.id, id);
    assert.deepEqual(manifest.built, { configurator: "1.5.0" });
    assert.ok(existsSync(join(BUILT, id, manifest.lilypondInclude)), manifest.lilypondInclude);
    const notation = loadNotation(JSON.parse(read(BUILT, id, manifest.config)));
    assert.ok(notation.staff, "a staff");
    assert.deepEqual(notation.stems, { own: "middle", choosable: true });
  });

  test(`the built ${id} pack's homepage is its place on the trainer's site`, () => {
    assert.equal(SITE, "https://notationtrainer.darndestdabbler.org/packs/");
    const manifest = JSON.parse(read(BUILT, id, "manifest.json"));
    assert.equal(manifest.homepage, `${SITE}${id}/`);
  });

  test(`${id} is built as the bundled fixture is, its config and export byte for byte`, () => {
    const built = JSON.parse(read(BUILT, id, "manifest.json"));
    const fixture = JSON.parse(read(bundled, id, "manifest.json"));
    delete built.built;
    delete fixture.built;
    assert.deepEqual(built, fixture);
    for (const name of [built.config, built.lilypondInclude]) {
      assert.equal(read(BUILT, id, name), read(bundled, id, name), name);
    }
  });
}

test("a release missing a notation is refused, naming it and the release", () => {
  assert.throws(() => buildPacks(configurator, "v1.4.0"), /Configurator v1\.4\.0 has no oval-3-369 notation/);
});
