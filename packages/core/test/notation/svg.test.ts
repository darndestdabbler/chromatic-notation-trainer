import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, quarterNoteScene, sceneToSvg } from "../../src/index.ts";

const notation = loadNotation(
  JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
  ),
);

const count = (svg: string, tag: string) => svg.split(`<${tag} `).length - 1;

function viewBox(svg: string) {
  const [x, y, width, height] = svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);
  return { x, y, width, height };
}

test("sceneToSvg draws one head path in the resolved colour", () => {
  for (let midi = 60; midi < 72; midi++) {
    const scene = quarterNoteScene(notation, midi);
    const svg = sceneToSvg(scene, notation);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.equal(count(svg, "path"), 1, `MIDI ${midi}`);
    assert.match(svg, new RegExp(`<path [^>]*fill="${scene.head.color}"`));
  }
});

test("sceneToSvg cuts the hollow path out of a hollow head only", () => {
  const hollow = notation.shapes["kite-up"].svgHollowPath!;
  assert.ok(sceneToSvg(quarterNoteScene(notation, 61), notation).includes(hollow));
  assert.ok(!sceneToSvg(quarterNoteScene(notation, 62), notation).includes(hollow));
});

test("sceneToSvg draws one line per staff line and ledger, and a stem", () => {
  for (const midi of [36, 48, 60, 66, 74]) {
    const scene = quarterNoteScene(notation, midi);
    const svg = sceneToSvg(scene, notation);
    assert.equal(count(svg, "line"), scene.staffLines.length + scene.ledgers.length, `MIDI ${midi}`);
    assert.equal(count(svg, "rect"), 1, `MIDI ${midi}`);
  }
});

test("sceneToSvg's viewBox contains the staff, the ledgers, the head and the stem", () => {
  for (const midi of [36, 60, 84]) {
    const scene = quarterNoteScene(notation, midi);
    const box = viewBox(sceneToSvg(scene, notation));
    const ys = [
      ...scene.staffLines,
      ...scene.ledgers,
      scene.head.y + 2,
      scene.head.y - 2,
      scene.stem!.y1,
      scene.stem!.y2,
    ].map((y) => -y);
    for (const y of ys) {
      assert.ok(y > box.y && y < box.y + box.height, `MIDI ${midi}: ${y} outside ${JSON.stringify(box)}`);
    }
    assert.ok(box.x < -2 && box.x + box.width > 2);
  }
});
