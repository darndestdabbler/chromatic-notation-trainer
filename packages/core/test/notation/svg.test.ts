import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, parsePhrase, phraseScene, phraseSceneToSvg, quarterNoteScene, sceneToSvg } from "../../src/index.ts";
import { phrases } from "../music/phrases.ts";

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

// ---- phraseSceneToSvg over the table of phrases ----------------------------

/** Each line's group and the vertical offset it is moved down by. */
function groups(svg: string) {
  return [...svg.matchAll(/<g transform="translate\(0 ([^)]+)\)">(.*?)<\/g>/g)].map((m) => ({
    offset: Number(m[1]),
    svg: m[2],
  }));
}

test("phraseSceneToSvg draws a head path per head, a stem rect per stem, a polygon per beam, and the lines", () => {
  for (const { name, text } of phrases) {
    for (const width of [Infinity, 150]) {
      const scene = phraseScene(notation, parsePhrase(text), width);
      const svg = phraseSceneToSvg(scene, notation);
      const parts = groups(svg);
      assert.equal(parts.length, scene.lines.length, name);
      scene.lines.forEach((line, i) => {
        const g = parts[i].svg;
        assert.equal(count(g, "path"), line.heads.length, name);
        assert.equal(count(g, "rect"), line.heads.filter((h) => h.stem).length, name);
        assert.equal(count(g, "polygon"), line.beams.length + line.heads.filter((h) => h.flagged).length, name);
        const ledgers = line.heads.reduce((sum, h) => sum + h.ledgers.length, 0);
        assert.equal(count(g, "line"), line.staffLines.length + ledgers + line.barLines.length, name);
        line.heads.forEach((h) => assert.match(g, new RegExp(`<path [^>]*fill="${h.color}"`), name));
      });
    }
  }
});

test("phraseSceneToSvg stacks the lines without overlap inside a viewBox that holds them all", () => {
  for (const { name, text } of phrases) {
    const scene = phraseScene(notation, parsePhrase(text), 150);
    assert.ok(scene.lines.length > 1, name);
    const svg = phraseSceneToSvg(scene, notation);
    const box = viewBox(svg);
    let below = -Infinity;
    groups(svg).forEach(({ offset }, i) => {
      const line = scene.lines[i];
      const ys = [
        ...line.staffLines,
        ...line.heads.flatMap((h) => [h.y + 2, h.y - 2, ...h.ledgers, ...(h.stem ? [h.stem.y2] : [])]),
      ].map((y) => offset - y);
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      assert.ok(top > below, `${name}: line ${i + 1} overlaps the one above`);
      assert.ok(top >= box.y && bottom <= box.y + box.height, `${name}: line ${i + 1} outside ${JSON.stringify(box)}`);
      assert.ok(box.x < 0 && box.x + box.width > line.width, name);
      below = bottom;
    });
  }
});
