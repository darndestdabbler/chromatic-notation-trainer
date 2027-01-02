import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { checkPack } from "./check-pack.mjs";
import { makePack } from "./make-pack.mjs";

const root = join(import.meta.dirname, "..");
const kite = join(root, "packages", "packs", "built", "kite-4-369");
const CONFIG = join(kite, "kite-4-369-config.json");
const EXPORT = join(kite, "kite-4-369-from-configurator.ly");
const temporary = mkdtempSync(join(tmpdir(), "make-pack-"));
after(() => rmSync(temporary, { recursive: true }));
const read = (...path) => readFileSync(join(...path), "utf8");

/** The Kite config with `change` made to it, as a file. */
function configWith(change) {
  const config = JSON.parse(read(CONFIG));
  change(config);
  const file = join(mkdtempSync(join(temporary, "config-")), "saved.json");
  writeFileSync(file, JSON.stringify(config));
  return file;
}

test("makePack makes a pack that loads, named as the config is, its two files copied unchanged", async () => {
  const out = join(temporary, "new", "pack");
  const result = await makePack(CONFIG, EXPORT, out);
  assert.deepEqual(result.errors, []);
  assert.equal(result.holds.name, "Kite 4-369 (Procedure)");
  const manifest = JSON.parse(read(out, "manifest.json"));
  assert.deepEqual(manifest, {
    packVersion: 1,
    id: "kite-4-369-procedure",
    name: "Kite 4-369 (Procedure)",
    description: "",
    author: "",
    licence: "",
    homepage: "",
    config: "kite-4-369-procedure-config.json",
    configSchema: "1.0",
    lilypondInclude: "kite-4-369-procedure-from-configurator.ly",
    built: {},
  });
  assert.deepEqual(readdirSync(out).sort(), [manifest.config, manifest.lilypondInclude, "manifest.json"].sort());
  assert.deepEqual(readFileSync(join(out, manifest.config)), readFileSync(CONFIG));
  assert.deepEqual(readFileSync(join(out, manifest.lilypondInclude)), readFileSync(EXPORT));
});

test("makePack takes the id, the name and the rest as they are given, as the nine packs are made", async () => {
  const out = join(temporary, "kite");
  const { built, packVersion, config, configSchema, lilypondInclude, ...about } = JSON.parse(read(kite, "manifest.json"));
  await makePack(CONFIG, EXPORT, out, about);
  assert.deepEqual(JSON.parse(read(out, "manifest.json")), { ...JSON.parse(read(kite, "manifest.json")), built: {} });
  assert.deepEqual(await checkPack(out), await checkPack(kite));
});

test("makePack makes a plain id of any name", async () => {
  const out = join(temporary, "accents");
  await makePack(CONFIG, EXPORT, out, { name: "Été in 3 (draft)" });
  assert.equal(JSON.parse(read(out, "manifest.json")).id, "ete-in-3-draft");
});

test("makePack refuses what it cannot make a pack of, and writes nothing", async () => {
  const out = join(temporary, "refused");
  const nameless = configWith((config) => delete config.meta);
  await assert.rejects(makePack(nameless, EXPORT, out), /give one with --name/);
  await assert.rejects(makePack(CONFIG, EXPORT, out, { name: "音符" }), /give one of letters, digits and hyphens with --id/);
  await assert.rejects(makePack(CONFIG, EXPORT, out, { id: "../elsewhere" }), /cannot be the pack's id/);
  await assert.rejects(makePack(EXPORT, CONFIG, out), /is not a config the Configurator saved/);
  await assert.rejects(makePack(CONFIG, join(temporary, "missing.ly"), out), /missing\.ly/);
  assert.equal(existsSync(out), false);
});

test("makePack gives the check's errors for a config the trainer cannot draw", async () => {
  const { errors } = await makePack(configWith((config) => delete config.staff), EXPORT, join(temporary, "bad"), { id: "bad" });
  assert.deepEqual(errors, [{ file: "bad-config.json", message: "staff: is missing" }]);
});

test("the command makes the pack and says how to load it, takes --license and --licence alike, and exits 1 on a bad one", () => {
  const run = (...args) =>
    spawnSync(process.execPath, ["--import", "tsx", join("tools", "make-pack.mjs"), ...args], { cwd: root, encoding: "utf8", timeout: 60000 });
  const out = join(temporary, "command");
  const good = run(CONFIG, EXPORT, "--out", out, "--name", "Mine", "--author", "A. Person");
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /^Mine\n[^]*put the folder on a website/);
  assert.equal(JSON.parse(read(out, "manifest.json")).author, "A. Person");
  const manifests = ["--license", "--licence"].map((option) => {
    const folder = join(temporary, `command${option}`);
    const made = run(CONFIG, EXPORT, "--out", folder, option, "CC0-1.0");
    assert.equal(made.status, 0, made.stderr);
    return read(folder, "manifest.json");
  });
  assert.equal(JSON.parse(manifests[0]).licence, "CC0-1.0");
  assert.equal(manifests[0], manifests[1]);
  const bad = run(configWith((config) => delete config.staff), EXPORT, "--out", join(temporary, "command-bad"));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /would not load it:\n.*staff: is missing/);
  assert.match(run(CONFIG, EXPORT).stderr, /^Usage: /);
});
