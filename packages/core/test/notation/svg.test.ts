import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, parsePhrase, phraseScene, phraseSceneToSvg, quarterNoteScene, sceneToSvg } from "../../src/index.ts";
import { phrases } from "../music/phrases.ts";
import type { SceneHead } from "../../src/notation/scene.ts";
import { PACKS, STEM_PAST_HEAD } from "../packs.ts";

const notation = loadNotation(
  JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
  ),
);

/** Kite with the ledger template at C it carried before Configurator session 89 and no staff extensions, for the tests of how a ledger is drawn. */
const withLedger = loadNotation(
  JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
  ),
);
withLedger.ledgers.templates = [{ semiWithinOctave: 0, triggerPCs: [0, 1, 2], triggerMode: "override" }];
withLedger.ledgers.beyondStaff = "ledgers";

/** An SVG without its clips' definitions, whose outlines are not drawn. */
const drawn = (svg: string) => svg.replace(/<defs>.*?<\/defs>/g, "");
const count = (svg: string, tag: string) => drawn(svg).split(`<${tag} `).length - 1;

function viewBox(svg: string) {
  const [x, y, width, height] = svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);
  return { x, y, width, height };
}

/** Whether a head is drawn hollow: hollow, in a shape that has a hollow. */
const isHollow = (head: SceneHead) => head.hollow && notation.shapes[head.shape].svgHollowPath !== undefined;

/** The paths of an SVG in order: their d, fill and transform. */
const paths = (svg: string) =>
  [...drawn(svg).matchAll(/<path d="([^"]+)" fill="([^"]+)"[^>]*transform="([^"]+)"/g)].map((m) => ({
    d: m[1],
    fill: m[2],
    transform: m[3],
  }));

/** The heads' paths, each hollow one's white outline right before it at its transform, and no other. */
function assertHeadPaths(svg: string, heads: SceneHead[], at: string) {
  const drawn = paths(svg);
  let i = 0;
  for (const head of heads) {
    const shape = notation.shapes[head.shape];
    if (isHollow(head)) {
      const fill = drawn[i++];
      assert.deepEqual([fill.d, fill.fill], [shape.svgPath, "#ffffff"], `${at}: the white outline under a hollow head`);
      assert.equal(fill.transform, drawn[i].transform, `${at}: the white outline where its head is`);
    }
    const drawnHead = drawn[i++];
    assert.equal(drawnHead.fill, head.color, `${at}: the head's colour`);
    const cut = shape.svgHollowPath !== undefined && drawnHead.d.includes(shape.svgHollowPath);
    assert.equal(cut, isHollow(head), `${at}: the hollow cut out`);
  }
  assert.equal(i, drawn.length, `${at}: a path that is no head's`);
}

test("sceneToSvg draws one head path in the resolved colour", () => {
  for (let midi = 60; midi < 72; midi++) {
    const scene = quarterNoteScene(notation, midi);
    const svg = sceneToSvg(scene, notation);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.equal(count(svg, "path"), isHollow(scene.head) ? 2 : 1, `MIDI ${midi}`);
    assert.match(svg, new RegExp(`<path [^>]*fill="${scene.head.color}"`));
  }
});

test("sceneToSvg cuts the hollow path out of a hollow head only", () => {
  const hollow = notation.shapes["kite-up"].svgHollowPath!;
  assert.ok(sceneToSvg(quarterNoteScene(notation, 61), notation).includes(hollow));
  assert.ok(!sceneToSvg(quarterNoteScene(notation, 62), notation).includes(hollow));
});

test("sceneToSvg draws a hollow head over a white outline, and a filled head over none", () => {
  const hollow = quarterNoteScene(notation, 61);
  const filled = quarterNoteScene(notation, 62);
  assert.ok(isHollow(hollow.head) && !isHollow(filled.head));
  for (const [midi, scene] of [[61, hollow], [62, filled]] as const) {
    const svg = sceneToSvg(scene, notation);
    assertHeadPaths(svg, [scene.head], `MIDI ${midi}`);
    assert.equal(svg.includes('fill="#ffffff"'), isHollow(scene.head));
  }
});

test("sceneToSvg draws the ledgers before the head", () => {
  for (const midi of [36, 48, 84]) {
    const svg = sceneToSvg(quarterNoteScene(withLedger, midi), withLedger);
    assert.ok(count(svg, "line") > 6, `MIDI ${midi} has ledgers`);
    assert.ok(svg.lastIndexOf("<line ") < svg.indexOf("<path "), `MIDI ${midi}`);
  }
});

test("sceneToSvg draws one line per staff line, continued line and ledger, and a stem", () => {
  for (const midi of [36, 48, 60, 66, 74]) {
    const scene = quarterNoteScene(notation, midi);
    const svg = sceneToSvg(scene, notation);
    const lines = scene.staffLines.length + scene.continuedLines.length + scene.ledgers.length;
    assert.equal(count(svg, "line"), lines, `MIDI ${midi}`);
    assert.equal(count(svg, "rect"), 1, `MIDI ${midi}`);
  }
});

test("sceneToSvg draws each pack's stem from where it meets the head to the approved length past the head", () => {
  for (const [id, length] of Object.entries(STEM_PAST_HEAD)) {
    const pack = loadNotation(
      JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
    );
    for (const midi of [64, 79]) {
      const scene = quarterNoteScene(pack, midi);
      const rect = sceneToSvg(scene, pack).match(/<rect [^>]*y="([-\d.]+)"[^>]*height="([-\d.]+)"/)!;
      const shape = pack.shapes[scene.head.shape];
      const anchor = Math.abs(scene.stem!.y1 - scene.head.y);
      const expected = length + shape.semitoneHeight / 2 - anchor;
      assert.ok(Math.abs(Number(rect[2]) - expected) < 2e-3, `${id}, MIDI ${midi}: ${rect[2]}, not ${expected}`);
    }
  }
});

/** Each stem's clips: the outlines it is kept outside of, and the transforms they are cut out at. */
function stemClips(svg: string) {
  return [...svg.matchAll(/((?:<defs>.*?<\/defs><g [^>]*>)+)<rect /g)].map((m) => {
    const clips = [...m[1].matchAll(/<clipPath id="([^"]+)"><path clip-rule="evenodd" d="([^"]+)" transform="([^"]+)"\/><\/clipPath><\/defs><g clip-path="url\(#([^)]+)\)" clip-rule="evenodd">/g)];
    for (const [, id, , , used] of clips) assert.equal(used, id);
    return clips.map(([, , d, transform]) => ({ d, transform }));
  });
}

/** A Kite config as Configurator 1.4.0 might have saved it: stemsBehindHeads true, false or absent. */
const savedWith = (behind: boolean | undefined) => {
  const config = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"));
  if (behind === undefined) delete config.engine.stemsBehindHeads;
  else config.engine.stemsBehindHeads = behind;
  return loadNotation(config);
};

test("sceneToSvg draws the stem before its head and clipped to the outside of its outline, whatever stemsBehindHeads says", () => {
  for (const behind of [true, false, undefined]) {
    const saved = savedWith(behind);
    for (const midi of [61, 62, 74]) {
      const scene = quarterNoteScene(saved, midi);
      const svg = sceneToSvg(scene, saved);
      const [clips] = stemClips(svg);
      const [head] = paths(svg);
      assert.equal(clips.length, 1);
      assert.ok(clips[0].d.startsWith(`${saved.shapes[scene.head.shape].svgPath} M `), `MIDI ${midi}`);
      assert.equal(clips[0].transform, head.transform);
      assert.ok(drawn(svg).indexOf("<rect ") < drawn(svg).indexOf("<path "), `MIDI ${midi}, ${behind}`);
    }
  }
});

test("phraseSceneToSvg draws each stem before every head of its note, clipped to the outside of them all, whatever stemsBehindHeads says", () => {
  // A quarter, a half drawn as two heads with its stem up on the last, one with it down on the first, and beamed eighths.
  const phrase = parsePhrase("\\time 4/4 \\key c \\major c'4 cis'2 d'4 | d''2 c''8 d''8 e'8 f'8");
  for (const behind of [true, false, undefined]) {
    const saved = savedWith(behind);
    const scene = phraseScene(saved, phrase, Infinity);
    const [{ svg }] = groups(phraseSceneToSvg(scene, saved));
    const clips = stemClips(svg);
    const { heads } = scene.lines[0];
    const notes = [...new Set(heads.map((h) => `${h.bar}:${h.note}`))].map((key) => heads.filter((h) => `${h.bar}:${h.note}` === key));
    assert.deepEqual(clips.map((c) => c.length), notes.map((cluster) => cluster.length));
    assert.deepEqual(clips.map((c) => c.length), [1, 2, 1, 2, 1, 1, 1, 1]);
    // What stands between one stem and the next: the note's heads, each hollow one two paths.
    const between = drawn(svg).split("<rect ").slice(1).map((part) => part.split("<path ").length - 1);
    assert.equal(drawn(svg).split("<rect ")[0].includes("<path "), false);
    assert.deepEqual(between, notes.map((cluster) => cluster.length + cluster.filter(isHollow).length));
    // Each clip is cut out where one of its heads is drawn.
    const drawnAt = new Set(paths(svg).map((p) => p.transform));
    for (const clip of clips.flat()) assert.ok(drawnAt.has(clip.transform));
    assert.equal(new Set(clips.flat().map((c) => c.transform)).size, heads.length);
  }
});

test("sceneToSvg and phraseSceneToSvg fill a hollow with the surface's colour, white when none is given", () => {
  const scene = quarterNoteScene(notation, 61);
  const phrase = phraseScene(notation, parsePhrase("\\time 4/4 \\key c \\major cis'4 d'4 cis'2"), Infinity);
  for (const [svg, hollows] of [
    [(surface?: string) => sceneToSvg(scene, notation, surface), 1],
    [(surface?: string) => phraseSceneToSvg(phrase, notation, surface), 3],
  ] as const) {
    const fills = (text: string, colour: string) => paths(text).filter((p) => p.fill === colour).length;
    assert.equal(fills(svg(), "#ffffff"), hollows);
    assert.equal(fills(svg("#f2f2f2"), "#f2f2f2"), hollows);
    assert.equal(svg("#f2f2f2"), svg().replaceAll("#ffffff", "#f2f2f2"));
  }
});

/** Every horizontal line's length, colour and thickness, staff lines and ledgers alike. */
const horizontalLines = (svg: string) =>
  [...svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)" stroke="([^"]+)" stroke-width="([-\d.]+)"\/>/g)]
    .filter((m) => m[2] === m[4])
    .map((m) => ({ length: Number(m[3]) - Number(m[1]), stroke: m[5], thickness: Number(m[6]) }));

test("a saved config's leftover line settings are not drawn: Kite 4-369's lines and ledgers are the engine's, in a scene and a phrase", () => {
  const config = JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
  );
  config.staff.lineDefaults = { thicknessPct: 20, style: "solid", color: "#000000" };
  config.ledgers.lineDefaults = { thicknessPct: 40, widthMultiplier: 2, style: "solid", color: "#000000", roundedEnds: true };
  assert.deepEqual(loadNotation(config), notation);
  const space = notation.staff.semitonesPerStaffSpace;
  const headWidth = (name: string) => {
    const shape = notation.shapes[name];
    return shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
  };
  const near = (actual: number, expected: number, message: string) =>
    assert.ok(Math.abs(actual - expected) < 0.002, `${message}: ${actual}, not ${expected}`);

  // Kite 4-369 itself draws its staff lines, its continued lines and no ledger; its ledger settings are read with its former C ledger.
  for (const midi of [36, 60, 72, 84]) {
    const own = quarterNoteScene(notation, midi);
    assert.equal(horizontalLines(sceneToSvg(own, notation)).length, 6 + own.continuedLines.length, `MIDI ${midi}`);
  }

  // A scene: staff lines 0.1 staff spaces thick and four head widths long, ledgers 0.2 thick and 1.5 head widths.
  const scene = quarterNoteScene(withLedger, 36);
  const svg = sceneToSvg(scene, withLedger);
  assert.ok(scene.ledgers.length > 0);
  assert.ok(!svg.includes("stroke-linecap") && !svg.includes("stroke-dasharray"));
  const lines = horizontalLines(svg);
  assert.equal(lines.length, scene.staffLines.length + scene.ledgers.length);
  lines.forEach((line, i) => {
    const ledger = i >= scene.staffLines.length;
    assert.equal(line.stroke, "#000000");
    near(line.thickness, (ledger ? 0.2 : 0.1) * space, `line ${i}'s thickness`);
    near(line.length, headWidth(scene.head.shape) * (ledger ? 1.5 : 4), `line ${i}'s length`);
  });

  // A phrase: every ledger 0.2 thick and 1.5 of its head's widths long, every staff line 0.1 thick.
  const phrase = phraseScene(withLedger, parsePhrase("\\time 4/4 \\key c \\major c4 d4 cis'''2 | c1"), Infinity);
  const [line] = phrase.lines;
  const phraseSvg = phraseSceneToSvg(phrase, withLedger);
  assert.ok(!phraseSvg.includes("stroke-linecap") && !phraseSvg.includes("stroke-dasharray"));
  const drawn = horizontalLines(phraseSvg);
  const ledgers = line.heads.flatMap((h) => h.ledgers.map(() => headWidth(h.shape) * 1.5));
  assert.ok(ledgers.length > 0);
  assert.equal(drawn.length, line.staffLines.length + ledgers.length);
  drawn.forEach((l, i) => {
    const ledger = i >= line.staffLines.length;
    assert.equal(l.stroke, "#000000");
    near(l.thickness, (ledger ? 0.2 : 0.1) * space, `phrase line ${i}'s thickness`);
    near(l.length, ledger ? ledgers[i - line.staffLines.length] : line.width, `phrase line ${i}'s length`);
  });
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
  return svg.split('<g transform="translate(0 ').slice(1).map((part) => {
    const at = part.indexOf(')">');
    return { offset: Number(part.slice(0, at)), svg: part.slice(at + 3) };
  });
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
        assert.equal(count(g, "path"), line.heads.length + line.heads.filter(isHollow).length, name);
        assert.equal(count(g, "rect"), line.heads.filter((h) => h.stem).length, name);
        assert.equal(count(g, "polygon"), line.beams.length + line.heads.reduce((sum, h) => sum + h.flags, 0), name);
        const ledgers = line.heads.reduce((sum, h) => sum + h.ledgers.length, line.continuedRuns.length);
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

test("phraseSceneToSvg draws all of a line's ledgers before any of its heads", () => {
  for (const { name, text } of phrases) {
    for (const width of [Infinity, 150]) {
      const scene = phraseScene(notation, parsePhrase(text), width);
      groups(phraseSceneToSvg(scene, notation)).forEach(({ svg }, i) => {
        if (scene.lines[i].heads.length === 0) return;
        assert.ok(svg.lastIndexOf("<line ") < svg.indexOf("<path "), `${name}: line ${i + 1}`);
      });
    }
  }
});

test("phraseSceneToSvg draws a whole note's cluster with every ledger before every head", () => {
  // Kite draws a whole note as four overlapping heads, each with the ledgers
  // of its pitch (here its former C ledger): a filled cluster below the staff
  // and a hollow one above.
  const scene = phraseScene(withLedger, parsePhrase("\\time 4/4 \\key c \\major c1 | cis'''1"), Infinity);
  const [line] = scene.lines;
  assert.equal(line.heads.length, 8);
  assert.ok(line.heads.every((h) => h.ledgers.length > 0));
  assert.deepEqual(line.heads.map(isHollow), [false, false, false, false, true, true, true, true]);
  const svg = groups(phraseSceneToSvg(scene, withLedger))[0].svg;
  const ledgers = line.heads.reduce((sum, h) => sum + h.ledgers.length, 0);
  const lines = [...svg.matchAll(/<line /g)].map((m) => m.index!);
  const heads = [...svg.matchAll(/<path /g)].map((m) => m.index!);
  assert.equal(lines.length, line.staffLines.length + line.barLines.length + ledgers);
  assert.ok(Math.max(...lines) < Math.min(...heads));
});

test("phraseSceneToSvg draws each hollow head over a white outline, and no filled head over one", () => {
  let hollow = 0;
  let filled = 0;
  for (const { name, text } of phrases) {
    const scene = phraseScene(notation, parsePhrase(text), 150);
    groups(phraseSceneToSvg(scene, notation)).forEach(({ svg }, i) => {
      const { heads } = scene.lines[i];
      assertHeadPaths(svg, heads, `${name}: line ${i + 1}`);
      hollow += heads.filter(isHollow).length;
      filled += heads.length - heads.filter(isHollow).length;
    });
  }
  assert.ok(hollow > 0 && filled > 0);
});

test("phraseSceneToSvg draws one black path per rest, inside the viewBox", () => {
  const space = notation.staff.semitonesPerStaffSpace;
  const scene = phraseScene(notation, parsePhrase("c'4 r4 d'8 r8 r8 e'8 | r1 | r2 f'2"), 150);
  const svg = phraseSceneToSvg(scene, notation);
  const box = viewBox(svg);
  groups(svg).forEach(({ offset, svg: g }, i) => {
    const { rests } = scene.lines[i];
    const drawn = [...g.matchAll(/<path class="rest" d="[^"]+" fill="([^"]+)" transform="translate\(([^ ]+) ([^)]+)\)/g)];
    assert.deepEqual(
      drawn.map((m) => [m[1], Number(m[2]), Number(m[3])]),
      rests.map((r) => ["#000000", Math.round(r.x * 1000) / 1000, Math.round(-r.y * 1000) / 1000 + 0]),
      `line ${i + 1}`,
    );
    // A quarter, the tallest, reaches 1.5 staff spaces either side of its centre.
    for (const r of rests) {
      for (const y of [offset - r.y - 1.5 * space, offset - r.y + 1.5 * space]) {
        assert.ok(y >= box.y && y <= box.y + box.height, `line ${i + 1}: a ${r.kind} rest outside the viewBox`);
      }
    }
  });
  assert.equal(scene.lines.flatMap((l) => l.rests).length, 5);
});

test("phraseSceneToSvg draws one black circle per dot, at the dot, inside the viewBox", () => {
  const space = notation.staff.semitonesPerStaffSpace;
  const scene = phraseScene(notation, parsePhrase("c'4. d'8 e'8 f'8 g'4 | ees'2. r4 | r4. a'8 dis'2"), 150);
  const svg = phraseSceneToSvg(scene, notation);
  const box = viewBox(svg);
  let total = 0;
  groups(svg).forEach(({ offset, svg: g }, i) => {
    const line = scene.lines[i];
    const dots = [...line.heads, ...line.rests].flatMap(({ dot }) => (dot ? [dot] : []));
    const drawn = [...g.matchAll(/<circle class="dot" cx="([^"]+)" cy="([^"]+)" r="([^"]+)" fill="([^"]+)"/g)];
    assert.deepEqual(
      drawn.map((m) => [Number(m[1]), Number(m[2]), Number(m[3]), m[4]]),
      dots.map((d) => [Math.round(d.x * 1000) / 1000, Math.round(-d.y * 1000) / 1000 + 0, 0.25 * space, "#000000"]),
      `line ${i + 1}`,
    );
    for (const d of dots) {
      for (const y of [offset - d.y - 0.25 * space, offset - d.y + 0.25 * space]) {
        assert.ok(y >= box.y && y <= box.y + box.height, `line ${i + 1}: a dot outside the viewBox`);
      }
    }
    total += dots.length;
  });
  assert.equal(total, 3);
});

test("phraseSceneToSvg draws one black crescent path per tie, from its x1 to its x2, inside the viewBox", () => {
  const space = notation.staff.semitonesPerStaffSpace;
  const scene = phraseScene(notation, parsePhrase("c'2 c''2~ | c''4 d'4~ d'2 | e'1~ | e'1"), 1);
  const svg = phraseSceneToSvg(scene, notation);
  const box = viewBox(svg);
  let total = 0;
  groups(svg).forEach(({ offset, svg: g }, i) => {
    const { ties } = scene.lines[i];
    const drawn = [...g.matchAll(/<path class="tie" d="M ([^ ]+) ([^ ]+) Q [^ ]+ [^ ]+ ([^ ]+) [^ ]+ Q [^"]+ Z" fill="([^"]+)"/g)];
    assert.deepEqual(
      drawn.map((m) => [Number(m[1]), Number(m[2]), Number(m[3]), m[4]]),
      ties.map((t) => [Math.round(t.x1 * 1000) / 1000, Math.round(-t.y * 1000) / 1000 + 0, Math.round(t.x2 * 1000) / 1000, "#000000"]),
      `line ${i + 1}`,
    );
    // A tie bows at most a staff space beyond its ends.
    for (const t of ties) {
      for (const y of [offset - t.y - space, offset - t.y + space]) {
        assert.ok(y >= box.y && y <= box.y + box.height, `line ${i + 1}: a tie outside the viewBox`);
      }
    }
    total += ties.length;
  });
  // A line a bar: the two ties across a break in two pieces each, and the one inside bar 2.
  assert.equal(scene.lines.length, 4);
  assert.equal(total, 5);
});

test("phraseSceneToSvg bows a tie away from the heads, about 0.2 staff spaces thick at its middle and thin at its ends", () => {
  const space = notation.staff.semitonesPerStaffSpace;
  // c' stems up, so its tie is below the heads: it bows down, which is SVG's +y.
  for (const [text, sign] of [["c'4~ c'4 d'2", 1], ["c''4~ c''4 d''2", -1]] as const) {
    const scene = phraseScene(notation, parsePhrase(text), Infinity);
    const [tie] = scene.lines[0].ties;
    const [{ svg: g }] = groups(phraseSceneToSvg(scene, notation));
    const m = g.match(/<path class="tie" d="M ([^ ]+) ([^ ]+) Q ([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+) Q ([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+) Z"/)!;
    const [x1, y, , outer, x2, y2, , inner, x3, y3] = m.slice(1).map(Number);
    // Both curves run between the tie's two ends, which meet: thin there.
    assert.deepEqual([x2, y2, x3, y3], [Math.round(tie.x2 * 1000) / 1000, y, x1, y], text);
    // A quadratic curve's middle lies halfway to its control point.
    const [outerMid, innerMid] = [(outer - y) / 2, (inner - y) / 2];
    assert.ok(sign * outerMid >= 0.5 * space - 1e-3 && sign * outerMid <= space + 1e-3, `${text}: the bow away from the heads`);
    assert.ok(sign * innerMid > 0, `${text}: the inner curve bows the same way`);
    assert.ok(Math.abs(sign * (outerMid - innerMid) - 0.2 * space) < 0.01, `${text}: 0.2 staff spaces thick`);
  }
});

test("phraseSceneToSvg draws a lone sixteenth's two flags, a group of four sixteenths' two beams, and a sixteenth rest, inside the viewBox", () => {
  const space = notation.staff.semitonesPerStaffSpace;
  for (const [text, polygons, rests] of [
    ["c'4 c''16 r16 r8 c'2", 2, 2],
    ["c'16 d'16 e'16 f'16 g'2.", 2, 0],
    ["c''16 r16 r8 a'16 b'16 c''16 d''16 c''2", 4, 2],
  ] as const) {
    const scene = phraseScene(notation, parsePhrase(text), Infinity);
    const svg = phraseSceneToSvg(scene, notation);
    const box = viewBox(svg);
    const [{ offset, svg: g }] = groups(svg);
    const [line] = scene.lines;
    assert.equal(count(g, "polygon"), polygons, text);
    const drawn = [...g.matchAll(/<path class="rest" d="([^"]+)"/g)];
    assert.equal(drawn.length, rests, text);
    const ys = [
      ...line.heads.flatMap((h) => (h.stem ? [h.stem.y2] : [])),
      ...line.beams.flatMap((b) => [b.y1, b.y2]),
      ...line.rests.flatMap((r) => [r.y - 1.5 * space, r.y + 1.5 * space]),
    ].map((y) => offset - y);
    for (const y of ys) assert.ok(y >= box.y && y <= box.y + box.height, `${text}: ${y} outside the viewBox`);
  }
});

// ---- The clef and key signature, with `signature: true` ----------------------

const pack = (id: string) =>
  loadNotation(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8"),
    ),
  );
const TUNE = "c'4 d'4 e'4 f'4 | g'2 g'2";
/** A phrase drawn in a pack with its clef, its key signature or both turned off. */
const signed = (id: string, text: string, ...off: ("clef" | "keySignature")[]) => {
  const packNotation = pack(id);
  for (const part of off) packNotation[part].enabled = false;
  const scene = phraseScene(packNotation, parsePhrase(text), Infinity, 1, { signature: true });
  return { scene, svg: phraseSceneToSvg(scene, packNotation), packNotation };
};
/** The x of every path's translate, in order. */
const pathXs = (svg: string) => paths(svg).map((p) => Number(p.transform.match(/translate\(([-\d.]+)/)![1]));

test("phraseSceneToSvg draws Oval-3-3579's clef, a bold 5 and 0, before the first bar's heads", () => {
  const { scene, svg } = signed("oval-3-3579", TUNE, "keySignature");
  const texts = [...svg.matchAll(/<text class="clef"[^>]*font-weight="bold"[^>]*transform="translate\(([-\d.]+) [^"]*"[^>]*>(\d)<\/text>/g)];
  assert.deepEqual(texts.map((m) => m[2]), ["5", "0"]);
  const firstHead = scene.lines[0].heads[0].x;
  for (const [, x] of texts) assert.ok(Number(x) < firstHead, `the digit at ${x}, before the first head at ${firstHead}`);
  assert.equal(count(svg, "line class=\"separator\""), 0);
});

test("phraseSceneToSvg draws Oval-4-369's key signature of C and of G, its heads before the notes and over the gold separator", () => {
  for (const key of ["c", "g"]) {
    const { scene, svg } = signed("oval-4-369", `\\key ${key} \\major ${TUNE}`, "clef");
    const [line] = scene.lines;
    const signature = line.keySignature!;
    assert.equal(count(svg, "text"), 0, key);
    // One path per filled head, two per hollow one: the signature's first, at its heads' x, then the notes'.
    const xs = pathXs(svg);
    const all = [...signature.heads, ...line.heads];
    const expected = all.flatMap((h) => (h.hollow ? [h.x, h.x] : [h.x]));
    assert.deepEqual(xs, expected.map((x) => Math.round(x * 1000) / 1000), key);
    const separator = svg.match(/<line class="separator" x1="([-\d.]+)"[^>]*stroke="([^"]+)" stroke-width="([-\d.]+)"/)!;
    assert.equal(Number(separator[1]), Math.round(signature.separator!.x * 1000) / 1000, key);
    assert.equal(separator[2], "#ffd42a", key);
    assert.equal(Number(separator[3]), 1.6, key);
    assert.ok(svg.indexOf('class="separator"') < svg.indexOf("<path "), `${key}: the separator under the heads`);
  }
});

test("phraseSceneToSvg draws a pack with both off with neither clef nor key signature, the same as without the option", () => {
  const { svg, packNotation: kite } = signed("kite-4-369", `\\key g \\major ${TUNE}`, "clef", "keySignature");
  assert.equal(svg, phraseSceneToSvg(phraseScene(kite, parsePhrase(`\\key g \\major ${TUNE}`), Infinity), kite));
  assert.equal(count(svg, "text"), 0);
});

/** A pack's notation from the bundled fixtures. */
const packNotation = (id: string) =>
  loadNotation(JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")));

/** Every horizontal line: its scene height, length, colour, thickness and whether its ends are rounded. */
const drawnLines = (svg: string) =>
  [...svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)" stroke="([^"]+)" stroke-width="([-\d.]+)"( stroke-linecap="round")?\/>/g)]
    .filter((m) => m[2] === m[4])
    .map((m) => ({
      y: 0 - Number(m[2]) || 0,
      x1: Number(m[1]),
      length: Number(m[3]) - Number(m[1]),
      stroke: m[5],
      thickness: Number(m[6]),
      round: m[7] !== undefined,
    }));

const widthOf = (n: typeof notation, name: string) => {
  const shape = n.shapes[name];
  return shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
};
const close = (actual: number, expected: number, message: string) =>
  assert.ok(Math.abs(actual - expected) < 0.002, `${message}: ${actual}, not ${expected}`);

test("sceneToSvg draws Kite 4-369's C below the staff with the group below in the staff lines' ink, inside the viewBox", () => {
  const kite = packNotation("kite-4-369");
  const scene = quarterNoteScene(kite, 60);
  const svg = sceneToSvg(scene, kite);
  const space = kite.staff.semitonesPerStaffSpace;
  const width = widthOf(kite, scene.head.shape);
  const continued = drawnLines(svg).filter((l) => !scene.staffLines.includes(l.y));
  assert.deepEqual(continued.map((l) => l.y), [-21, -18, -15]);
  for (const l of continued) {
    assert.equal(l.stroke, "#000000");
    assert.equal(l.round, false);
    close(l.thickness, 0.1 * space, "a staff line's thickness");
    close(l.length, 2 * width, "two head widths");
    close(l.x1, -width, "centred on the head");
  }
  const box = viewBox(svg);
  assert.ok(box.y <= 15 && box.y + box.height >= 21, "the viewBox holds the lowest continued line");
});

test("sceneToSvg keeps Oval-3-48's C ledger inside its staff, drawn as a ledger", () => {
  const oval = packNotation("oval-3-48");
  const scene = quarterNoteScene(oval, 72);
  const lines = drawnLines(sceneToSvg(scene, oval)).filter((l) => !scene.staffLines.includes(l.y));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].y, 0);
  close(lines[0].thickness, 0.6, "a ledger's thickness, in semitones as in every pack");
  close(lines[0].length, 1.5 * widthOf(oval, scene.head.shape), "a ledger's length");
});

test("every pack's staff lines, ledgers, stems, beams and bar lines are equally thick in semitones, as Kite 4-369 draws them", () => {
  // Approved in session 119's second form: staff lines 0.3, ledgers 0.6, stems 0.39, beams 1.44, bar lines 0.57.
  for (const id of PACKS) {
    const pack = packNotation(id);
    // The 4-369 packs have no ledger of their own: Kite's former C ledger gives them one.
    if (pack.ledgers.templates.length === 0) {
      pack.ledgers.templates = [{ semiWithinOctave: 0, triggerPCs: [0, 1, 2], triggerMode: "override" }];
      pack.ledgers.beyondStaff = "ledgers";
    }
    let ledgers = 0;
    for (let midi = 36; midi <= 96; midi++) {
      const scene = quarterNoteScene(pack, midi);
      const svg = sceneToSvg(scene, pack);
      for (const l of drawnLines(svg)) {
        if (scene.staffLines.includes(l.y)) close(l.thickness, 0.3, `${id}, MIDI ${midi}: a staff line`);
        else if (scene.ledgers.includes(l.y)) close(l.thickness, 0.6, `${id}, MIDI ${midi}: a ledger`);
      }
      ledgers += scene.ledgers.length;
      close(Number(svg.match(/<rect [^>]*width="([-\d.]+)"/)![1]), 0.39, `${id}, MIDI ${midi}: a stem`);
    }
    assert.ok(ledgers > 0, `${id}: no ledger drawn`);

    const svg = phraseSceneToSvg(phraseScene(pack, parsePhrase("\\time 2/4 c'8 d'8 e'8 f'8 | g'2"), Infinity), pack);
    const bars = [...svg.matchAll(/<line x1="([-\d.]+)" y1="[-\d.]+" x2="\1" y2="[-\d.]+" stroke="#000000" stroke-width="([-\d.]+)"/g)];
    assert.equal(bars.length, 2, `${id}: a bar line per bar`);
    for (const bar of bars) close(Number(bar[2]), 0.57, `${id}: a bar line`);
    const beams = [...svg.matchAll(/<polygon points="([^"]+)"/g)].map((m) => m[1].split(" ").map((p) => p.split(",").map(Number)));
    assert.equal(beams.length, 2, `${id}: a beam per pair of eighths`);
    for (const points of beams) {
      assert.equal(points.length, 4, `${id}: a beam's corners`);
      close(Math.abs(points[2][1] - points[1][1]), 1.44, `${id}: a beam`);
    }
  }
});

test("sceneToSvg draws the continued lines like ledgers, and in a custom style, as the pack sets", () => {
  const kite = packNotation("kite-4-369");
  const space = kite.staff.semitonesPerStaffSpace;
  const scene = quarterNoteScene(kite, 60);
  const width = widthOf(kite, scene.head.shape);
  const continuedOf = (svg: string) => drawnLines(svg).filter((l) => !scene.staffLines.includes(l.y));

  kite.ledgers.lineStyle = "ledgers";
  const asLedgers = continuedOf(sceneToSvg(scene, kite));
  assert.equal(asLedgers.length, 3);
  for (const l of asLedgers) {
    assert.equal(l.round, true);
    assert.equal(l.stroke, "#000000");
    close(l.thickness, 0.2 * space, "a ledger's thickness");
    close(l.length, 1.5 * width, "a ledger's length");
  }

  kite.ledgers.lineStyle = { thickness: 0.15, color: "#1a1a1a", length: 3, join: false };
  const custom = continuedOf(sceneToSvg(scene, kite));
  assert.equal(custom.length, 3);
  for (const l of custom) {
    assert.equal(l.round, false);
    assert.equal(l.stroke, "#1a1a1a");
    close(l.thickness, 0.15 * space, "its thickness");
    close(l.length, 3 * width, "its length");
  }
});

/** A phrase line's continued lines as drawn: every horizontal line but its staff lines, by height, then left to right. */
const continuedDrawn = (svg: string, staffLines: number[]) =>
  drawnLines(svg)
    .filter((l) => !staffLines.includes(l.y))
    .sort((a, b) => a.y - b.y || a.x1 - b.x1);

test("phraseSceneToSvg draws a line's continued runs: B and C below joined, C above its own", () => {
  const kite = packNotation("kite-4-369");
  const scene = phraseScene(kite, parsePhrase("\\time 4/4 \\key c \\major b4 c'4 c'''4 r4"), Infinity);
  const [line] = scene.lines;
  const svg = groups(phraseSceneToSvg(scene, kite))[0].svg;
  const continued = continuedDrawn(svg, line.staffLines);
  // B at -1 and C at 0 take the group below, one run; C at 24 the group above, alone.
  assert.equal(line.continuedRuns.length, 3 + 3);
  const expected = [...line.continuedRuns].sort((a, b) => a.y - b.y || a.x1 - b.x1);
  assert.equal(continued.length, expected.length);
  continued.forEach((l, i) => {
    assert.equal(l.y, expected[i].y, `line ${i}`);
    close(l.x1, expected[i].x1, `line ${i}'s start`);
    close(l.length, expected[i].x2 - expected[i].x1, `line ${i}'s length`);
  });
});

test("phraseSceneToSvg draws the Kite 4-369 strip joined across its eighths, square-ended in the staff lines' ink, inside the picture", () => {
  const kite = packNotation("kite-4-369");
  const space = kite.staff.semitonesPerStaffSpace;
  const phrase = parsePhrase("\\time 4/4 a''8 b''8 c'''8 d'''8 e'''8 fis'''8 g'''8 a'''8 | dis'8 cis'8 c'8 bes8 gis8 fis8 f8 dis8");
  const scene = phraseScene(kite, phrase, Infinity);
  const [line] = scene.lines;
  const svg = phraseSceneToSvg(scene, kite);
  const [{ svg: g, offset }] = groups(svg);
  const continued = continuedDrawn(g, line.staffLines);
  // One line at each of -21 -18 -15 below and 15 18 21 above, each across six eighths.
  assert.deepEqual(continued.map((l) => l.y), [-21, -18, -15, 15, 18, 21]);
  const width = widthOf(kite, line.heads[0].shape);
  for (const l of continued) {
    assert.equal(l.stroke, "#000000");
    assert.equal(l.round, false);
    close(l.thickness, 0.1 * space, "a staff line's thickness");
    close(l.length, 5 * 1.75 * width + 2 * width, "across six eighths, half a head beyond the outer heads");
  }
  const box = viewBox(svg);
  assert.ok(box.y <= offset - 21 && box.y + box.height >= offset + 21, `the picture holds -21 and 21: ${JSON.stringify(box)}`);
});

test("phraseSceneToSvg draws like ledgers each head's own short rounded line, and a custom style unjoined in its ink", () => {
  const phrase = parsePhrase("\\time 4/4 c'4 c'4 c'4 c'4");
  const kite = packNotation("kite-4-369");
  const space = kite.staff.semitonesPerStaffSpace;
  const width = widthOf(kite, phraseScene(kite, phrase, Infinity).lines[0].heads[0].shape);

  kite.ledgers.lineStyle = "ledgers";
  let [line] = phraseScene(kite, phrase, Infinity).lines;
  const asLedgers = continuedDrawn(groups(phraseSceneToSvg({ lines: [line] }, kite))[0].svg, line.staffLines);
  assert.equal(asLedgers.length, 3 * 4, "each of the four heads its own line at each height");
  for (const l of asLedgers) {
    assert.equal(l.round, true);
    close(l.thickness, 0.2 * space, "a ledger's thickness");
    close(l.length, 1.5 * width, "a ledger's length");
  }

  kite.ledgers.lineStyle = { thickness: 0.15, color: "#1a1a1a", length: 1.25, join: false };
  [line] = phraseScene(kite, phrase, Infinity).lines;
  const custom = continuedDrawn(groups(phraseSceneToSvg({ lines: [line] }, kite))[0].svg, line.staffLines);
  assert.equal(custom.length, 3 * 4);
  for (const l of custom) {
    assert.equal(l.round, false);
    assert.equal(l.stroke, "#1a1a1a");
    close(l.thickness, 0.15 * space, "its thickness");
    close(l.length, 1.25 * width, "its length");
  }
});
