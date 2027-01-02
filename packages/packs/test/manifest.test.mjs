import { test } from "node:test";
import assert from "node:assert/strict";
import { loadManifest } from "@cnt/core";

import { manifestText, packManifest } from "../manifest.mjs";

test("packManifest names the pack's files after its id and leaves empty what it is not given", () => {
  const manifest = packManifest({ id: "mine", name: "Mine" });
  assert.deepEqual(loadManifest(manifest), manifest);
  assert.equal(manifest.config, "mine-config.json");
  assert.equal(manifest.lilypondInclude, "mine-from-configurator.ly");
  assert.deepEqual([manifest.description, manifest.author, manifest.licence, manifest.homepage, manifest.built], ["", "", "", "", {}]);
});

test("manifestText gives the manifest as an indented file ending in a newline", () => {
  const text = manifestText(packManifest({ id: "mine", name: "Mine" }));
  assert.ok(text.startsWith('{\n  "packVersion": 1,\n  "id": "mine",\n'));
  assert.ok(text.endsWith("}\n"));
});
