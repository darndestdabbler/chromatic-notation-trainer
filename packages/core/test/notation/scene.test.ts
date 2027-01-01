import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  continuedRuns,
  linesBeyondStaff,
  loadNotation,
  majorKey,
  midiNumber,
  nominalHead,
  NotationError,
  parsePhrase,
  scaleOctave,
  phraseScene,
  quarterNoteScene,
  repeatedHeadOffsets,
  resolveHead,
  staffSpan,
  type Notation,
  type Phrase,
  type PhraseLine,
  type PhraseScene,
} from "../../src/index.ts";
import { continuedStyle } from "../../src/notation/scene.ts";
import { phrases } from "../music/phrases.ts";
import { PACKS, STEM_PAST_HEAD } from "../packs.ts";

const kite = () =>
  loadNotation(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
    ),
  );

/**
 * Kite's stem from its head's centre: the operator's rule 3 (session 119),
 * 0.52 of its staff space (3) and 1.92 times its head's size (√8, a kite 4
 * by 4 semitones) past the head, and half the head's 4.
 */
const KITE_STEM = 0.52 * 3 + 1.92 * Math.sqrt(8) + 2;

const SKYBLUE = "#50b4e9";
const ROSE = "#cc79a7";
const BLACK = "#000000";

/** The Kite table the fixture documents, by pitch class. */
function kiteTable(pc: number) {
  return {
    shape: pc % 4 === 0 || pc % 4 === 3 ? "kite-down" : "kite-up",
    hollow: pc % 2 === 1,
    color: [BLACK, SKYBLUE, ROSE][pc % 3],
  };
}

test("resolveHead follows the Kite table for all twelve pitch classes", () => {
  const notation = kite();
  for (let pc = 0; pc < 12; pc++) {
    assert.deepEqual(resolveHead(notation, pc, "crotchet"), kiteTable(pc), `pitch class ${pc}`);
  }
});

test("resolveHead lets a later rule override an earlier one, and skips rules for other durations", () => {
  const notation = kite();
  notation.noteheadRules.push(
    { name: "minims red", priority: 9, match: { pitchClasses: "all", durations: ["minim"] }, apply: { color: "#ff0000" } },
    { name: "C green", priority: 10, match: { pitchClasses: [0], durations: "all" }, apply: { color: "#00ff00" } },
  );
  assert.equal(resolveHead(notation, 0, "crotchet").color, "#00ff00");
  assert.equal(resolveHead(notation, 2, "crotchet").color, ROSE);
  assert.equal(resolveHead(notation, 2, "minim").color, "#ff0000");
});

// Kite's midpoint, grid semitone 12, is C5 (MIDI 72): the grid's 0 is middle
// C, as in the engine (session 13's oracle).
test("quarterNoteScene places each of the twelve pitch classes a semitone apart, C5 on the midpoint", () => {
  const notation = kite();
  for (let pc = 0; pc < 12; pc++) {
    const scene = quarterNoteScene(notation, 72 + pc);
    assert.equal(scene.head.y, pc, `MIDI ${72 + pc}`);
    assert.deepEqual(
      { shape: scene.head.shape, hollow: scene.head.hollow, color: scene.head.color },
      kiteTable(pc),
      `MIDI ${72 + pc}`,
    );
  }
  assert.equal(quarterNoteScene(notation, 60).head.y, -12);
  assert.equal(quarterNoteScene(notation, 84).head.y, 12);
});

test("quarterNoteScene draws the 3-6-9 staff around the midpoint", () => {
  assert.deepEqual(quarterNoteScene(kite(), 72).staffLines, [-9, -6, -3, 3, 6, 9]);
});

test("staffSpan gives each bundled pack's outer staff lines as written pitches, as quarterNoteScene draws them", () => {
  const spans: Record<string, { lowest: number; highest: number }> = {
    "kite-4-369": { lowest: 63, highest: 81 },
    "oval-4-369": { lowest: 63, highest: 81 },
    "oval-3-3579": { lowest: 63, highest: 81 },
    "oval-3-48": { lowest: 64, highest: 80 },
  };
  for (const [id, span] of Object.entries(spans)) {
    const notation = loadNotation(
      JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8")),
    );
    const lines = quarterNoteScene(notation, 72).staffLines.map((s) => s + notation.staff.midpoint + 60);
    assert.deepEqual(staffSpan(notation), { lowest: lines[0], highest: lines[lines.length - 1] }, id);
    assert.deepEqual(staffSpan(notation), span, id);
  }
});

test("quarterNoteScene puts the stem up below the midpoint and down from it, on the shape's anchor", () => {
  const notation = kite();
  const low = quarterNoteScene(notation, 69);
  assert.equal(low.stem?.direction, "up");
  assert.equal(low.stem?.x, 0);
  assert.equal(low.stem?.y1, -3 + 1.666683);
  assert.ok(Math.abs(low.stem!.y2 - (-3 + KITE_STEM)) < 1e-9);
  const middle = quarterNoteScene(notation, 72);
  assert.equal(middle.stem?.direction, "down");
  assert.equal(middle.stem?.y1, -notation.shapes["kite-down"].anchors.crotchetDown.y / 100);
  assert.ok(Math.abs(middle.stem!.y2 + KITE_STEM) < 1e-9);
});

/** Kite with a side set of anchors beside its middle one. */
const kiteWithBoth = (): Notation => {
  const config = JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "kite-4-369-config.json"), "utf8"),
  );
  for (const shape of Object.values<any>(config.shapes)) {
    shape.anchorsPlace = "middle";
    shape.otherAnchors = { crotchetUp: { x: 170, y: -20 }, crotchetDown: { x: -170, y: 20 } };
  }
  return loadNotation(config);
};

test("quarterNoteScene stands the stem at the place asked for, its far end the same, and at the pack's own with none asked", () => {
  const notation = kiteWithBoth();
  for (const [midi, x, y1] of [[69, 1.7, -3 + 0.2], [72, -1.7, -0.2]] as const) {
    const own = quarterNoteScene(notation, midi);
    assert.deepEqual(quarterNoteScene(notation, midi, "middle"), own);
    const side = quarterNoteScene(notation, midi, "side");
    assert.ok(Math.abs(side.stem!.x - x) < 1e-9 && Math.abs(side.stem!.y1 - y1) < 1e-9, `MIDI ${midi}`);
    assert.deepEqual({ ...side, stem: null }, { ...own, stem: null });
    assert.equal(side.stem!.y2, own.stem!.y2);
  }
});

test("phraseScene stands every stem at the place asked for, beamed, flagged and in a cluster, its beams on them", () => {
  const notation = kiteWithBoth();
  const phrase = parsePhrase("\\key c \\major \\time 4/4 a'8 b'8 c''2 r8 d''8 |");
  const own = phraseScene(notation, phrase, Infinity).lines[0];
  assert.deepEqual(phraseScene(notation, phrase, Infinity, 1, { stemPlace: "middle" }).lines[0], own);
  const side = phraseScene(notation, phrase, Infinity, 1, { stemPlace: "side" }).lines[0];
  const stems = side.heads.filter((h) => h.stem);
  assert.equal(stems.length, own.heads.filter((h) => h.stem).length);
  for (const { stem } of stems) assert.ok(Math.abs(stem!.x - (stem!.direction === "up" ? 1.7 : -1.7)) < 1e-9);
  assert.equal(side.beams.length, 1);
  assert.equal(side.beams[0].x1, stems[0].x + stems[0].stem!.x);
  assert.equal(side.beams[0].x2, stems[1].x + stems[1].stem!.x);
});

test("a stem's place the notation cannot offer falls back to the pack's own, in a note and in a phrase", () => {
  const notation = kiteWithBoth();
  delete notation.shapes["kite-up"].otherAnchors;
  notation.stems.choosable = false;
  const phrase = parsePhrase("\\key c \\major \\time 4/4 a'4 b'4 c''4 d''4 |");
  assert.deepEqual(quarterNoteScene(notation, 72, "side"), quarterNoteScene(notation, 72));
  assert.deepEqual(phraseScene(notation, phrase, Infinity, 1, { stemPlace: "side" }), phraseScene(notation, phrase, Infinity));
});

/** Kite with the ledger template at C it carried before Configurator session 89, for the tests of how a ledger is drawn. */
const kiteWithLedger = (): Notation => {
  const notation = kite();
  notation.ledgers.templates = [{ semiWithinOctave: 0, triggerPCs: [0, 1, 2], triggerMode: "override" }];
  return notation;
};

test("quarterNoteScene adds the ledgers a template calls for: Kite's former C ledger", () => {
  const notation = kiteWithLedger();
  const ledgersAt = (midi: number) => quarterNoteScene(notation, midi).ledgers;
  // C5 and the two semitones above it take the ledger between the staves.
  assert.deepEqual(ledgersAt(72), [0]);
  assert.deepEqual(ledgersAt(73), [0]);
  assert.deepEqual(ledgersAt(74), [0]);
  assert.deepEqual(ledgersAt(71), []);
  assert.deepEqual(ledgersAt(78), []);
  // Above the staff: C, C# and D take the C ledger a staff space past the top line.
  assert.deepEqual(ledgersAt(84), [12]);
  assert.deepEqual(ledgersAt(86), [12]);
  // Below the staff: middle C, C# and D take the low C ledger, B and A none.
  assert.deepEqual(ledgersAt(60), [-12]);
  assert.deepEqual(ledgersAt(61), [-12]);
  assert.deepEqual(ledgersAt(62), [-12]);
  assert.deepEqual(ledgersAt(63), []);
  assert.deepEqual(ledgersAt(59), []);
});

test("quarterNoteScene draws no ledger for Kite 4-369 across C4-C6, its staff lines as before", () => {
  const notation = kite();
  for (let midi = 60; midi <= 84; midi++) {
    const scene = quarterNoteScene(notation, midi);
    assert.deepEqual(scene.ledgers, [], `MIDI ${midi}`);
    assert.deepEqual(scene.staffLines, [-9, -6, -3, 3, 6, 9], `MIDI ${midi}`);
  }
});

// ---- phraseScene over the table of phrases ---------------------------------

const table = phrases.map(({ name, text }) => ({ name, phrase: parsePhrase(text) }));
const heads = (scene: PhraseScene) => scene.lines.flatMap((line) => line.heads);
const noteOf = (phrase: Phrase, head: { bar: number; note: number }) => phrase.bars[head.bar][head.note];
const shapeMode = (): Notation => {
  const notation = kite();
  notation.durations.representationMode = "shape";
  return notation;
};

test("phraseScene draws one head per quarter or eighth, two per half and four per whole in Kite's repeat mode", () => {
  const notation = kite();
  const perNote: Record<number, number> = { 1: 4, 2: 2, 4: 1, 8: 1 };
  for (const { name, phrase } of table) {
    const scene = phraseScene(notation, phrase, Infinity);
    phrase.bars.forEach((bar, b) => {
      const expected = bar.reduce((sum, note) => sum + perNote[note.base], 0);
      assert.equal(heads(scene).filter((h) => h.bar === b).length, expected, `${name}, bar ${b + 1}`);
    });
  }
});

test("phraseScene draws one head per note in shape mode", () => {
  const notation = shapeMode();
  for (const { name, phrase } of table) {
    const scene = phraseScene(notation, phrase, Infinity);
    assert.equal(heads(scene).length, phrase.bars.flat().length, name);
  }
});

// Kite's heads are 4 semitones wide (kite-up and kite-down alike) and its
// overlap is the export's 1/3, so each head starts 8/3 of a semitone after the
// one before; a staff space is 3 semitones.
const KITE_HEAD = 4;
const KITE_STEP = (2 / 3) * KITE_HEAD;
const nearAll = (actual: number[], expected: number[], message?: string) => {
  assert.equal(actual.length, expected.length, message);
  actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]) < 1e-9, `${message ?? ""} ${JSON.stringify(actual)}`));
};

test("repeatedHeadOffsets gives a Kite half, whole and breve two, four and eight heads at the export's overlap", () => {
  const notation = kite();
  for (const shape of ["kite-up", "kite-down"]) {
    nearAll(repeatedHeadOffsets(notation, shape, "crotchet"), [0], shape);
    nearAll(repeatedHeadOffsets(notation, shape, "minim"), [0, KITE_STEP], shape);
    nearAll(repeatedHeadOffsets(notation, shape, "semibreve"), [0, 1, 2, 3].map((i) => i * KITE_STEP), shape);
    // The breve's second group of four starts a staff space after the first one's right edge.
    const group = [0, 1, 2, 3].map((i) => i * KITE_STEP);
    const second = 3 * KITE_STEP + KITE_HEAD + 3;
    nearAll(repeatedHeadOffsets(notation, shape, "breve"), [...group, ...group.map((x) => x + second)], shape);
  }
  notation.durations.repeatOverlap = 0.5;
  nearAll(repeatedHeadOffsets(notation, "kite-up", "minim"), [0, KITE_HEAD / 2]);
  nearAll(repeatedHeadOffsets(shapeMode(), "kite-up", "semibreve"), [0]);
});

test("phraseScene draws a repeated note's heads as one cluster at its onset, none past the next note's", () => {
  const notation = kite();
  const scene = phraseScene(notation, parsePhrase("c'1 | d'2 e'2 | f'2 g'2"), Infinity);
  const xs = (bar: number, note: number) => heads(scene).filter((h) => h.bar === bar && h.note === note).map((h) => h.x);
  const whole = xs(0, 0);
  nearAll(whole.map((x) => x - whole[0]), [0, 1, 2, 3].map((i) => i * KITE_STEP), "whole");
  for (const bar of [1, 2]) {
    const [first, second] = [xs(bar, 0), xs(bar, 1)];
    nearAll(first.map((x) => x - first[0]), [0, KITE_STEP], `bar ${bar + 1}`);
    assert.ok(Math.max(...first) < Math.min(...second), `bar ${bar + 1}`);
    // Each half note's cluster starts where its quarter would.
    const quarters = phraseScene(notation, parsePhrase("c'1 | d'4 d'4 e'4 e'4 | f'4 f'4 g'4 g'4"), Infinity);
    const onsets = heads(quarters).filter((h) => h.bar === bar && (h.note === 0 || h.note === 2)).map((h) => h.x);
    assert.deepEqual([first[0], second[0]], onsets, `bar ${bar + 1}`);
  }
});

test("phraseScene gives a Kite half note one stem, on its last head going up and its first going down", () => {
  const notation = kite();
  const scene = phraseScene(notation, parsePhrase("\\time 2/4 c'2 | c'''2"), Infinity);
  const [low, high] = [0, 1].map((bar) => heads(scene).filter((h) => h.bar === bar));
  assert.deepEqual(low.map((h) => h.stem?.direction ?? null), [null, "up"]);
  assert.deepEqual(high.map((h) => h.stem?.direction ?? null), ["down", null]);
});

test("phraseScene makes no bar narrower than its clusters", () => {
  const notation = kite();
  notation.durations.repeatOverlap = 0;
  // Unwidened, a 1/8 bar is 1.75 head widths; a cluster of four touching heads needs five.
  const phrase = { ...parsePhrase("\\time 4/4 c'1"), time: { beats: 1, beatUnit: 8 } };
  const [line] = phraseScene(notation, phrase, Infinity).lines;
  assert.ok(Math.max(...line.heads.map((h) => h.x)) + KITE_HEAD <= line.width, JSON.stringify(line.barLines));
});

test("phraseScene's heads take the Kite table's shape, colour and hollowness, a semitone apart", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    for (const head of heads(phraseScene(notation, phrase, Infinity))) {
      const midi = midiNumber(noteOf(phrase, head).pitch!);
      assert.equal(head.y, midi - 72, name);
      assert.deepEqual({ shape: head.shape, hollow: head.hollow, color: head.color }, kiteTable(midi % 12), name);
      assert.deepEqual(head.ledgers, quarterNoteScene(notation, midi).ledgers, name);
    }
  }
});

test("phraseScene stems each unbeamed note up below the midpoint and down from it, a half note once, and no whole note", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    const drawn = heads(phraseScene(notation, phrase, Infinity));
    for (const head of drawn) {
      const note = noteOf(phrase, head);
      if (note.base === 1) assert.equal(head.stem, null, name);
      else if (note.base === 4) assert.equal(head.stem?.direction, head.y < 0 ? "up" : "down", name);
    }
    phrase.bars.forEach((bar, b) =>
      bar.forEach((note, n) => {
        if (note.base !== 2) return;
        const stems = drawn.filter((h) => h.bar === b && h.note === n && h.stem).map((h) => h.stem!.direction);
        assert.deepEqual(stems, [drawn.find((h) => h.bar === b && h.note === n)!.y < 0 ? "up" : "down"], name);
      }),
    );
  }
});

test("phraseScene beams every eighth pair, both stems turned the way of the note farther from the midpoint", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    const scene = phraseScene(notation, phrase, Infinity);
    const eighths = phrase.bars.flat().filter((note) => note.base === 8).length;
    const flagged = heads(scene).filter((h) => h.flags > 0).length;
    assert.equal(scene.lines.flatMap((l) => l.beams).length, (eighths - flagged) / 2, name);
    for (const line of scene.lines) {
      const beamed = line.heads.filter((h) => noteOf(phrase, h).base === 8 && h.flags === 0);
      line.beams.forEach((beam, i) => {
        const [a, b] = beamed.slice(2 * i, 2 * i + 2);
        const far = Math.abs(b.y) > Math.abs(a.y) ? b.y : a.y;
        const direction = far < 0 ? "up" : "down";
        assert.equal(a.stem?.direction, direction, name);
        assert.equal(b.stem?.direction, direction, name);
        assert.equal(beam.direction, direction, name);
        assert.deepEqual([beam.x1, beam.y1, beam.x2, beam.y2], [a.x + a.stem!.x, a.stem!.y2, b.x + b.stem!.x, b.stem!.y2], name);
      });
    }
  }
  const pair = phraseScene(notation, parsePhrase("a'8 f''8 c''4 c''2 | c''1"), Infinity).lines[0].heads;
  assert.deepEqual([pair[0].stem?.direction, pair[1].stem?.direction], ["down", "down"]);
});

test("phraseScene flags an eighth that is off the beat or not followed by an eighth, stemmed by its own place", () => {
  const notation = kite();
  const scene = phraseScene(notation, parsePhrase("\\time 4/4 c'8 d'4 e'8 f'2 | g8 a4 b8 c'8 d'4 e'8 | a1 | f'4 e'8 d'8 c'2"), Infinity);
  const flags = (bar: number) => scene.lines[0].heads.filter((h) => h.bar === bar).map((h) => h.flags);
  // A half note's two heads are unflagged.
  assert.deepEqual(flags(0), [1, 0, 1, 0, 0]);
  assert.deepEqual(flags(1), [1, 0, 1, 1, 0, 1]);
  assert.deepEqual(flags(3), [0, 0, 0, 0, 0]);
  assert.equal(scene.lines[0].beams.length, 1);
  for (const head of heads(scene).filter((h) => h.flags > 0)) {
    assert.equal(head.stem?.direction, head.y < 0 ? "up" : "down");
  }
  // In a table phrase with no eighths, nothing is flagged.
  assert.ok(heads(phraseScene(notation, table[2].phrase, Infinity)).every((h) => h.flags === 0));
});

test("phraseScene closes every bar with a bar line, its heads between that line and the one before", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    const scene = phraseScene(notation, phrase, Infinity);
    assert.equal(scene.lines.length, 1, name);
    const [line] = scene.lines;
    assert.equal(line.barLines.length, phrase.bars.length, name);
    assert.equal(line.width, line.barLines.at(-1), name);
    for (const head of line.heads) {
      const left = head.bar === 0 ? 0 : line.barLines[head.bar - 1];
      assert.ok(head.x > left && head.x < line.barLines[head.bar], `${name}: bar ${head.bar + 1} at ${head.x}`);
    }
  }
});

test("phraseScene breaks lines only at bar lines, each fitting the width or holding one bar", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    const barWidth = phraseScene(notation, phrase, Infinity).lines[0].barLines[0];
    for (const width of [1, barWidth, barWidth * 2.5, barWidth * 4, Infinity]) {
      const scene = phraseScene(notation, phrase, width);
      const expected = Math.max(1, Math.min(4, Math.floor(width / barWidth)));
      let firstBar = 0;
      for (const line of scene.lines) {
        assert.ok(line.width <= width || line.barLines.length === 1, `${name} at ${width}`);
        assert.equal(line.barLines.length, Math.min(expected, phrase.bars.length - firstBar), `${name} at ${width}`);
        const bars = [...new Set(line.heads.map((h) => h.bar))];
        assert.deepEqual(bars, line.barLines.map((_, i) => firstBar + i), `${name} at ${width}`);
        for (const head of line.heads) assert.ok(head.x < line.width, `${name} at ${width}`);
        firstBar += line.barLines.length;
      }
      assert.equal(firstBar, phrase.bars.length, `${name} at ${width}`);
    }
  }
});

// Oval-4-369's durations name default shapes the pack does not define; a rule
// gives every note one of its two ovals, so the shape a head ends up with is drawn.
const oval4 = () =>
  loadNotation(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "..", "fixtures", "packs", "oval-4-369", "oval-4-369-config.json"),
        "utf8",
      ),
    ),
  );

test("phraseScene draws every Oval-4-369 head as the oval its rules name, whole, half and quarter", () => {
  const scene = phraseScene(oval4(), parsePhrase("c'1 | d'2 ees'2 | e'4 f'4 fis'4 g'4"), Infinity);
  const drawn = heads(scene);
  assert.equal(drawn.length, 4 + 4 + 4);
  const ovals = [...Array(8).fill("backslash"), "split", "backslash", "backslash", "split"];
  assert.deepEqual(drawn.map((h) => h.shape), ovals.map((name) => `oval-4-narrow-${name}`));
});

test("quarterNoteScene and phraseScene keep Oval-4-369's heads, which have no reference point, on their pitch", () => {
  const notation = oval4();
  for (let pc = 0; pc < 12; pc++) assert.equal(quarterNoteScene(notation, 72 + pc).head.y, pc, `MIDI ${72 + pc}`);
  const phrase = parsePhrase("c''4 cis''4 d''4 b'4");
  assert.deepEqual(heads(phraseScene(notation, phrase, Infinity)).map((h) => h.y), [0, 1, 2, -1]);
});

// ---- Oval-3-3579, Oval-3-48 and Para-3-3579: heads with a pitch point -------
//
// Their shapes' reference point is half a semitone above the centre, so the
// pitch sits about 2/3 of the way up the head and the centre half a semitone
// below the pitch.

const packNotation = (id: string) =>
  loadNotation(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", id, `${id}-config.json`), "utf8"),
    ),
  );
const near = (actual: number, expected: number, message: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-3, `${message}: ${actual}, not ${expected}`);

test("every bundled pack offers its stem's place: the middle its own, the side its other anchors', in a note and a phrase", () => {
  const phrase = parsePhrase("c'4 g'8 a'8 d''2");
  for (const id of PACKS) {
    const notation = packNotation(id);
    assert.deepEqual(notation.stems, { own: "middle", choosable: true }, id);
    for (const midi of [62, 81]) {
      const own = quarterNoteScene(notation, midi);
      const side = quarterNoteScene(notation, midi, "side");
      const shape = notation.shapes[own.head.shape];
      const point = own.stem!.direction === "up" ? "crotchetUp" : "crotchetDown";
      const scale = shape.semitoneHeight / shape.naturalHeight;
      near(own.stem!.x, shape.anchors[point].x * scale, `${id}, MIDI ${midi}`);
      near(side.stem!.x, shape.otherAnchors![point].x * scale, `${id}, MIDI ${midi} at the side`);
      assert.ok(Math.abs(side.stem!.x) > 1 && Math.abs(own.stem!.x) < 0.1, id);
    }
    const stems = (stemPlace?: "middle" | "side") =>
      heads(phraseScene(notation, phrase, Infinity, 1, { stemPlace })).flatMap((h) => (h.stem ? [h.stem.x] : []));
    assert.equal(stems("side").length, 4, id);
    assert.ok(stems("side").every((x) => Math.abs(x) > 1), id);
    assert.deepEqual(stems("middle"), stems(), id);
  }
});

test("quarterNoteScene stems each pack's notes up and down past the head by the approved rule", () => {
  for (const [id, past] of Object.entries(STEM_PAST_HEAD)) {
    const notation = packNotation(id);
    for (const midi of [62, 64, 79, 81]) {
      const scene = quarterNoteScene(notation, midi);
      const half = notation.shapes[scene.head.shape].semitoneHeight / 2;
      const outward = scene.stem!.direction === "up" ? 1 : -1;
      near(outward * (scene.stem!.y2 - scene.head.y) - half, past, `${id}, MIDI ${midi}`);
    }
    const directions = [62, 81].map((midi) => quarterNoteScene(notation, midi).stem!.direction);
    assert.deepEqual(directions, ["up", "down"], id);
  }
});

test("phraseScene ends each pack's beams on their stems' tips, the stems at least the approved length", () => {
  const yankee = parsePhrase("c'8 c'8 d'8 e'8 c'8 e'8 d'4 | c''8 c''8 d''8 e''8 c''8 e''8 d''4");
  for (const [id, past] of Object.entries(STEM_PAST_HEAD)) {
    const notation = packNotation(id);
    const [line] = phraseScene(notation, yankee, Infinity).lines;
    assert.equal(line.beams.length, 6, id);
    for (const beam of line.beams) {
      const tips = line.heads.filter((h) => h.stem && [beam.x1, beam.x2].includes(h.x + h.stem.x));
      assert.equal(tips.length, 2, id);
      assert.deepEqual([tips[0].stem!.y2, tips[1].stem!.y2], [beam.y1, beam.y2], id);
    }
    for (const h of line.heads) {
      const outward = h.stem!.direction === "up" ? 1 : -1;
      const half = notation.shapes[h.shape].semitoneHeight / 2;
      assert.ok(outward * (h.stem!.y2 - h.y) - half >= past - 1e-3, `${id}: a stem shorter than the rule`);
    }
    // The unbeamed quarter's stem is the rule's length exactly.
    const quarter = line.heads.find((h) => h.bar === 0 && h.note === 6)!;
    near((quarter.stem!.direction === "up" ? 1 : -1) * (quarter.stem!.y2 - quarter.y) - notation.shapes[quarter.shape].semitoneHeight / 2, past, id);
  }
});

test("quarterNoteScene takes a head whose outline is not lines and cubics as the ellipse in its box", () => {
  const notation = packNotation("kite-4-369");
  for (const shape of Object.values(notation.shapes)) shape.svgPath = "M 0 -200 A 200 200 0 1 1 0 200 A 200 200 0 1 1 0 -200 Z";
  const scene = quarterNoteScene(notation, 81);
  // The circle in a 4 by 4 box: area 4π, so a size of 2√π.
  near(-(scene.stem!.y2 - scene.head.y) - 2, 0.52 * 3 + 1.92 * 2 * Math.sqrt(Math.PI), "an arc's head");
});

test("quarterNoteScene puts an Oval-3-3579 head's centre half a semitone below its pitch, its stem turned by the pitch", () => {
  const notation = packNotation("oval-3-3579");
  for (let pc = 0; pc < 12; pc++) near(quarterNoteScene(notation, 72 + pc).head.y, pc - 0.5, `MIDI ${72 + pc}`);
  // C5 is on the midpoint: its centre is below it, and its stem still goes down, from the anchor.
  const c5 = quarterNoteScene(notation, 72);
  assert.equal(c5.stem?.direction, "down");
  const shape = notation.shapes[c5.head.shape];
  near(c5.stem!.y1, c5.head.y - shape.anchors.crotchetDown.y * (shape.semitoneHeight / shape.naturalHeight), "stem y1");
});

test("phraseScene puts each Oval-3-3579 head's centre half a semitone below its pitch", () => {
  const notation = packNotation("oval-3-3579");
  const phrase = parsePhrase("c''4 cis''4 d''4 b'4 | e'2 g''2");
  for (const head of heads(phraseScene(notation, phrase, Infinity))) {
    near(head.y, midiNumber(noteOf(phrase, head).pitch!) - 72 - 0.5, `bar ${head.bar + 1}, note ${head.note + 1}`);
  }
});

test("quarterNoteScene draws Oval-3-3579's ledgers: C at B's line, C# on its own, B and D none", () => {
  const notation = packNotation("oval-3-3579");
  const ledgersAt = (midi: number) => quarterNoteScene(notation, midi).ledgers;
  assert.deepEqual(ledgersAt(72), [-1]);
  assert.deepEqual(ledgersAt(73), [1]);
  assert.deepEqual(ledgersAt(71), []);
  assert.deepEqual(ledgersAt(74), []);
});

test("quarterNoteScene draws the 3-5-7-9 staff of Oval-3-3579 and the 4-8 staff of Oval-3-48", () => {
  assert.deepEqual(quarterNoteScene(packNotation("oval-3-3579"), 72).staffLines, [-9, -7, -5, -3, 3, 5, 7, 9]);
  assert.deepEqual(quarterNoteScene(packNotation("oval-3-48"), 72).staffLines, [-8, -4, 4, 8]);
});

test("resolveHead throws a NotationError naming the duration and the shape a head ends up with when the pack lacks it", () => {
  const notation = kite();
  notation.durations.definitions.find((d) => d.name === "minim")!.defaultShape = "missing";
  for (const rule of notation.noteheadRules) {
    if (rule.apply.shape !== undefined) rule.match.durations = ["crotchet"];
  }
  assert.throws(
    () => phraseScene(notation, parsePhrase("c'2 c'2"), Infinity),
    (e: unknown) =>
      e instanceof NotationError && e.field === "durations.minim.defaultShape" && /"missing"/.test(e.message),
  );
  assert.equal(heads(phraseScene(notation, parsePhrase("c'4 c'4 c'4 c'4"), Infinity)).length, 4);
});

// ---- Spacing: closer notes that never touch ---------------------------------

const BUNDLED = PACKS;
/** A ledger's length in head widths, as svg.ts draws it. */
const LEDGER_HEADS = 1.5;

/** One octave of the domain's scale from `lowest` (C4 or C5), one bar of quarters, eighths or sixteenths. */
function octavePhrase(domain: "chromatic" | "scale", base: 4 | 8 | 16, lowest: number): Phrase {
  const pitches = scaleOctave(domain, "C", { lowest, highest: lowest + 12 });
  return {
    time: { beats: pitches.length, beatUnit: base },
    key: majorKey("C"),
    bars: [pitches.map((pitch) => ({ pitch, base, dots: 0, tie: false }))],
  };
}

/** Each note's horizontal extent on its line: its heads' boxes, its stem and its ledgers. */
function noteExtents(notation: Notation, scene: PhraseScene) {
  const extents = new Map<string, { left: number; right: number }>();
  for (const head of heads(scene)) {
    const shape = notation.shapes[head.shape];
    const half = (shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight)) / 2;
    const reach = head.ledgers.length > 0 ? half * LEDGER_HEADS : half;
    const xs = [head.x - reach, head.x + reach, ...(head.stem ? [head.x + head.stem.x] : [])];
    const key = `${head.bar}:${head.note}`;
    const e = extents.get(key) ?? { left: Infinity, right: -Infinity };
    extents.set(key, { left: Math.min(e.left, ...xs), right: Math.max(e.right, ...xs) });
  }
  return [...extents.values()];
}

test("phraseScene keeps a gap between each note's heads, stem and ledgers and the next note's, in every bundled notation", () => {
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    for (const domain of ["chromatic", "scale"] as const) {
      for (const base of [4, 8, 16] as const) {
        for (const lowest of [60, 72]) {
          const name = `${id}, ${domain} 1/${base} notes from MIDI ${lowest}`;
          const extents = noteExtents(notation, phraseScene(notation, octavePhrase(domain, base, lowest), Infinity));
          for (let i = 1; i < extents.length; i++) {
            assert.ok(extents[i].left - extents[i - 1].right > 0, `${name}: note ${i} touches note ${i + 1}`);
          }
        }
      }
    }
  }
});

test("phraseScene sets an eighth under two head widths after the one before", () => {
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    const shape = notation.shapes[resolveHead(notation, 0, "crotchet").shape];
    const unit = shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
    const xs = heads(phraseScene(notation, octavePhrase("chromatic", 8, 60), Infinity)).map((h) => h.x);
    for (let i = 1; i < xs.length; i++) {
      const step = (xs[i] - xs[i - 1]) / unit;
      assert.ok(step > LEDGER_HEADS && step < 2, `${id}: an eighth ${step} head widths after the one before`);
    }
  }
});

test("phraseScene at a smaller spacing sets the onsets closer by that fraction, the bar narrower", () => {
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    const phrase = octavePhrase("chromatic", 4, 60);
    const onsets = (scene: PhraseScene) => phrase.bars[0].map((_, n) => heads(scene).find((h) => h.note === n)!.x);
    const [wide] = phraseScene(notation, phrase, Infinity).lines;
    const [close] = phraseScene(notation, phrase, Infinity, 0.6).lines;
    const [a, b] = [onsets({ lines: [wide] }), onsets({ lines: [close] })];
    for (let i = 1; i < a.length; i++) {
      assert.ok(Math.abs((b[i] - b[i - 1]) - 0.6 * (a[i] - a[i - 1])) < 1e-9, `${id}: note ${i + 1}`);
    }
    assert.ok(close.width < wide.width, id);
  }
});

test("phraseScene keeps the gap between notes at any spacing, holding a spacing too small to the closest allowed", () => {
  const notation = kite();
  const phrase = parsePhrase("c'4 d'4 e'4 f'4 | g'2 a'2 | b'1 | c''8 d''8 e''8 f''8 g''8 a''8 b''8 c'''8");
  for (const spacing of [0.6, 0.3, 0.1]) {
    const extents = noteExtents(notation, phraseScene(notation, phrase, Infinity, spacing));
    for (let i = 1; i < extents.length; i++) {
      assert.ok(extents[i].left - extents[i - 1].right > 0, `spacing ${spacing}: note ${i} touches note ${i + 1}`);
    }
  }
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    for (const base of [4, 8] as const) {
      const extents = noteExtents(notation, phraseScene(notation, octavePhrase("chromatic", base, 60), Infinity, 0.1));
      for (let i = 1; i < extents.length; i++) {
        assert.ok(extents[i].left - extents[i - 1].right > 0, `${id}, base ${base}: note ${i} touches note ${i + 1}`);
      }
    }
  }
});

test("phraseScene at spacing 1, or with none given, draws the scene as before", () => {
  const notation = kite();
  for (const { name, phrase } of table) {
    assert.deepEqual(phraseScene(notation, phrase, Infinity, 1), phraseScene(notation, phrase, Infinity), name);
  }
  // Eighths are already as close as they may be: a smaller spacing leaves them where they were.
  const eighths = octavePhrase("chromatic", 8, 60);
  assert.deepEqual(phraseScene(notation, eighths, Infinity, 0.5), phraseScene(notation, eighths, Infinity));
});

// ---- Rests ------------------------------------------------------------------

test("phraseScene sets each rest at its onset, a quarter and an eighth on the midpoint, a half on the line below, a whole from the line above", () => {
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    const [line] = phraseScene(notation, parsePhrase("c'4 r4 c'8 r8 c'4 | c'2 r2 | c'2 r4 r8 r8"), Infinity).lines;
    const staff = line.staffLines;
    const above = Math.min(...staff.filter((y) => y > 0));
    const below = Math.max(...staff.filter((y) => y <= 0));
    const head = (bar: number, note: number) => line.heads.find((h) => h.bar === bar && h.note === note)!;
    // A whole note's time, from the onsets of two heads: c'4 at 0 and c'8 at 1/2.
    const whole = 2 * (head(0, 2).x - head(0, 0).x);
    const rest = (bar: number, note: number) => line.rests.find((r) => r.bar === bar && r.note === note)!;
    const expected = [
      { kind: "quarter", x: head(0, 0).x + whole / 4, y: 0, bar: 0, note: 1 },
      { kind: "eighth", x: head(0, 0).x + (5 * whole) / 8, y: 0, bar: 0, note: 3 },
      { kind: "half", x: head(1, 0).x + whole / 2, y: below, bar: 1, note: 1 },
      { kind: "quarter", x: head(2, 0).x + whole / 2, y: 0, bar: 2, note: 1 },
      { kind: "eighth", x: head(2, 0).x + (3 * whole) / 4, y: 0, bar: 2, note: 2 },
      { kind: "eighth", x: head(2, 0).x + (7 * whole) / 8, y: 0, bar: 2, note: 3 },
    ];
    assert.equal(line.rests.length, expected.length, id);
    for (const e of expected) {
      const r = rest(e.bar, e.note);
      assert.deepEqual([r.kind, r.y], [e.kind, e.y], `${id}: bar ${e.bar + 1}, note ${e.note + 1}`);
      near(r.x, e.x, `${id}: bar ${e.bar + 1}, note ${e.note + 1}`);
    }
    const [lone] = phraseScene(notation, parsePhrase("r1 | c'1"), Infinity).lines[0].rests;
    assert.deepEqual([lone.kind, lone.y], ["whole", above], id);
  }
});

test("phraseScene draws a rest alone in its bar as a whole rest centred in the bar, whatever the time", () => {
  const notation = kite();
  for (const text of ["\\time 4/4 c'1 | r1 | c'1", "\\time 2/4 c'2 | r2 | c'2", "\\time 1/8 c'8 | r8 | c'8"]) {
    const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
    const lone = line.rests.filter((r) => r.bar === 1);
    assert.equal(lone.length, 1, text);
    assert.equal(lone[0].kind, "whole", text);
    near(lone[0].x, (line.barLines[0] + line.barLines[1]) / 2, text);
  }
});

test("phraseScene draws no rest as a head: the heads are the notes, the rests the rests", () => {
  const notation = kite();
  const phrase = parsePhrase("r4 c'4 r8 d'8 e'4 | r1 | f'2 r2");
  const [line] = phraseScene(notation, phrase, Infinity).lines;
  const places = (xs: { bar: number; note: number }[]) => [...new Set(xs.map(({ bar, note }) => `${bar}:${note}`))];
  const of = (rest: boolean) =>
    phrase.bars.flatMap((notes, bar) => notes.flatMap((n, note) => ((n.pitch === null) === rest ? [`${bar}:${note}`] : [])));
  assert.deepEqual(places(line.heads), of(false));
  assert.deepEqual(places(line.rests), of(true));
  for (const rest of line.rests) {
    const left = rest.bar === 0 ? 0 : line.barLines[rest.bar - 1];
    assert.ok(rest.x > left && rest.x < line.barLines[rest.bar], `bar ${rest.bar + 1}`);
  }
});

test("phraseScene flags an eighth before an eighth rest, carrying no beam across the rest", () => {
  const notation = kite();
  const [line] = phraseScene(notation, parsePhrase("c'8 r8 d'8 e'8 r8 f'8 g'4"), Infinity).lines;
  assert.deepEqual(line.heads.map((h) => h.flags), [1, 0, 0, 1, 0]);
  assert.equal(line.beams.length, 1);
  const [d, e] = line.heads.slice(1, 3);
  assert.deepEqual([line.beams[0].x1, line.beams[0].x2], [d.x + d.stem!.x, e.x + e.stem!.x]);
});

// ---- Dots -------------------------------------------------------------------

test("phraseScene puts one dot half a staff space right of a dotted whole's, half's and quarter's cluster, at its pitch", () => {
  const notation = kite();
  const space = notation.staff.semitonesPerStaffSpace;
  // f' is at -7 in Kite, in a space, with no ledger.
  const [line] = phraseScene(notation, parsePhrase("\\time 6/4 f'1. | f'2. f'4. f'8 f'4"), Infinity).lines;
  const dotted = [`0:0`, `1:0`, `1:1`];
  for (const key of [`0:0`, `1:0`, `1:1`, `1:2`, `1:3`]) {
    const cluster = line.heads.filter((h) => `${h.bar}:${h.note}` === key);
    const withDot = cluster.filter((h) => h.dot);
    if (!dotted.includes(key)) {
      assert.equal(withDot.length, 0, key);
      continue;
    }
    assert.equal(withDot.length, 1, key);
    const [head] = withDot;
    assert.equal(head.x, Math.max(...cluster.map((h) => h.x)), `${key}: the dot on the cluster's last head`);
    const shape = notation.shapes[head.shape];
    const half = (shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight)) / 2;
    near(head.dot!.x, head.x + half + space / 2, key);
    assert.equal(head.dot!.y, -7, key);
  }
});

test("phraseScene moves a dot on a staff line or a ledger up into the middle of the space above", () => {
  const dots = (notation: Notation) =>
    phraseScene(notation, parsePhrase("\\time 3/8 ees'4. | c'4. | c''4."), Infinity)
      .lines[0].heads.filter((h) => h.dot)
      .map((h) => h.dot!.y);
  // In Kite: ees' on the line at -9 (next line -6); c' at -12 and c'' at 0 are on no line nor ledger.
  assert.deepEqual(dots(kite()), [-7.5, -12, 0]);
  // With Kite's former C ledger, c' is on its ledger at -12 (next line -9), c'' on its ledger at 0 (next line 3).
  assert.deepEqual(dots(kiteWithLedger()), [-7.5, -10.5, 1.5]);
});

test("phraseScene sets a dotted note apart by its dotted length, its dot clear of the next note, at any spacing", () => {
  for (const id of BUNDLED) {
    const notation = packNotation(id);
    // A dot's radius is 0.75 semitones in every pack (0.25 of Kite's staff space of 3), half a staff space past its head.
    const radius = 0.75;
    const phrase = parsePhrase("c'4 c'4 c'4. c'8 | c'8. c'8. c'8 c'4. c'8 | c''4. r8 c''2 | c''2. c''4");
    for (const spacing of [1, 0.1]) {
      const scene = phraseScene(notation, phrase, Infinity, spacing);
      const [line] = scene.lines;
      const first = (bar: number, note: number) => line.heads.find((h) => h.bar === bar && h.note === note)!.x;
      if (spacing === 1) {
        const quarter = first(0, 1) - first(0, 0);
        near(first(0, 3) - first(0, 2), 1.5 * quarter, `${id}: a dotted quarter's length`);
        // A dotted eighth's length where that holds its dot and an eighth's gap (a quarter is two eighths' 1.75
        // head widths); where its dot needs more (Oval-3-48's wide spaces), that room exactly.
        const unit = resolveHalf(notation) * 2;
        const need = 0.5 * notation.staff.semitonesPerStaffSpace + radius + 1.75 * unit;
        near(first(1, 1) - first(1, 0), Math.max(0.75 * quarter, need), `${id}: a dotted eighth's length`);
        if (id !== "oval-3-48") near(first(1, 1) - first(1, 0), 0.75 * quarter, `${id}: a dotted eighth's own length`);
      }
      // Each dot clears the next note's heads, stem and ledgers, or the next rest's centre by a head.
      const extents = noteExtents(notation, scene);
      const notes = [...new Set(line.heads.map((h) => `${h.bar}:${h.note}`))];
      line.heads.forEach((head) => {
        if (!head.dot) return;
        const next = notes.indexOf(`${head.bar}:${head.note}`) + 1;
        if (next >= notes.length) return;
        const rest = line.rests.find((r) => r.x > head.x);
        const left = Math.min(extents[next].left, rest ? rest.x - resolveHalf(notation) : Infinity);
        assert.ok(head.dot.x + radius < left, `${id} at ${spacing}: bar ${head.bar + 1}, note ${head.note + 1}'s dot`);
      });
    }
  }
});

test("phraseScene beams a dotted quarter's eighth only as the beat allows, and flags a dotted eighth", () => {
  const notation = kite();
  const [figure] = phraseScene(notation, parsePhrase("c'4. d'8 e'8 f'8 g'4"), Infinity).lines;
  assert.deepEqual(figure.heads.map((h) => h.flags), [0, 1, 0, 0, 0]);
  assert.equal(figure.beams.length, 1);
  const [e, f] = figure.heads.slice(2, 4);
  assert.deepEqual([figure.beams[0].x1, figure.beams[0].x2], [e.x + e.stem!.x, f.x + f.stem!.x]);
  const [dotted] = phraseScene(notation, parsePhrase("c'8. c'8. c'8 c'4. c'8"), Infinity).lines;
  assert.deepEqual(dotted.heads.map((h) => h.flags), [1, 1, 1, 0, 1]);
  assert.equal(dotted.beams.length, 0);
});

test("phraseScene gives a dotted rest a dot, and a dotted rest alone in its bar none", () => {
  const notation = kite();
  const space = notation.staff.semitonesPerStaffSpace;
  const [line] = phraseScene(notation, parsePhrase("\\time 3/4 r4. c'8 d'4 | r2."), Infinity).lines;
  const [dotted, lone] = line.rests;
  assert.equal(dotted.kind, "quarter");
  near(dotted.dot!.x, dotted.x + resolveHalf(notation) + space / 2, "the dotted quarter rest's dot");
  assert.equal(dotted.dot!.y, 0);
  assert.equal(lone.kind, "whole");
  assert.equal(lone.dot, undefined);
});

/** Half the width of the crotchet head a rest is as wide as. */
function resolveHalf(notation: Notation) {
  const shape = notation.shapes[resolveHead(notation, 0, "crotchet").shape];
  return (shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight)) / 2;
}

// ---- Ties -------------------------------------------------------------------

/** A head's width, in semitones. */
function widthOf(notation: Notation, shape: string) {
  const s = notation.shapes[shape];
  return s.naturalWidth * (s.semitoneHeight / s.naturalHeight);
}

test("phraseScene ties a note to the next on the side away from the stems, beyond the heads", () => {
  const notation = kite();
  const space = notation.staff.semitonesPerStaffSpace;
  // c' is below the midpoint, its stems up; c'' is on it, its stems down.
  for (const [text, direction] of [["c'4~ c'4 d'2", "down"], ["c''4~ c''4 d''2", "up"]] as const) {
    const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
    const [from, to] = line.heads;
    assert.equal(from.stem!.direction, direction === "down" ? "up" : "down", text);
    assert.equal(line.ties.length, 1, text);
    const [tie] = line.ties;
    assert.equal(tie.direction, direction, text);
    near(tie.x1, from.x + widthOf(notation, from.shape) / 3, text);
    near(tie.x2, to.x - widthOf(notation, to.shape) / 3, text);
    const reach = notation.shapes[from.shape].semitoneHeight / 2 + space / 4;
    near(tie.y, direction === "down" ? from.y - reach : from.y + reach, text);
  }
  // A tie only to a note: none into a rest, none from an untied note.
  assert.equal(phraseScene(notation, parsePhrase("c'4~ r4 c'2"), Infinity).lines[0].ties.length, 0);
  assert.equal(phraseScene(notation, parsePhrase("c'4 c'4 c'2"), Infinity).lines[0].ties.length, 0);
});

test("phraseScene ties a Kite half note from its cluster's last head to the next cluster's first", () => {
  const notation = kite();
  const [line] = phraseScene(notation, parsePhrase("c'2~ c'2"), Infinity).lines;
  assert.equal(line.heads.length, 4);
  const [tie] = line.ties;
  near(tie.x1, line.heads[1].x + widthOf(notation, line.heads[1].shape) / 3, "from the first cluster's last head");
  near(tie.x2, line.heads[2].x - widthOf(notation, line.heads[2].shape) / 3, "to the second cluster's first head");
  assert.equal(tie.direction, "down");
});

test("phraseScene ties a whole note across the bar line, and a stemless one away from where its stem would go", () => {
  const notation = kite();
  for (const [text, direction] of [["c'1~ | c'1", "down"], ["e''1~ | e''1", "up"]] as const) {
    const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
    assert.ok(line.heads.every((h) => h.stem === null), text);
    assert.equal(line.ties.length, 1, text);
    const [tie] = line.ties;
    assert.ok(tie.x1 < line.barLines[0] && tie.x2 > line.barLines[0], `${text}: across the bar line`);
    near(tie.x1, line.heads[3].x + widthOf(notation, line.heads[3].shape) / 3, text);
    near(tie.x2, line.heads[4].x - widthOf(notation, line.heads[4].shape) / 3, text);
    assert.equal(tie.direction, direction, text);
  }
});

test("phraseScene draws a tie across a line break in two pieces, to the line's end and from the next line's start", () => {
  const notation = kite();
  const scene = phraseScene(notation, parsePhrase("c'2 c'2~ | c'4 d'4 e'2"), 1);
  assert.equal(scene.lines.length, 2);
  const [first, second] = scene.lines;
  assert.equal(first.ties.length, 1);
  assert.equal(second.ties.length, 1);
  const last = first.heads.at(-1)!;
  near(first.ties[0].x1, last.x + widthOf(notation, last.shape) / 3, "from the tied head");
  assert.equal(first.ties[0].x2, first.barLines.at(-1));
  const to = second.heads[0];
  assert.equal(second.ties[0].x1, 0);
  near(second.ties[0].x2, to.x - widthOf(notation, to.shape) / 3, "into the note");
  assert.deepEqual([second.ties[0].y, second.ties[0].direction], [first.ties[0].y, first.ties[0].direction]);
});

// ---- Sixteenths -------------------------------------------------------------

/** A beam's y at x, along it. */
const beamY = (beam: { x1: number; y1: number; x2: number; y2: number }, x: number) =>
  beam.y1 + ((beam.y2 - beam.y1) * (x - beam.x1)) / (beam.x2 - beam.x1);
const stemX = (h: { x: number; stem: { x: number } | null }) => h.x + h.stem!.x;

test("phraseScene gives a lone sixteenth two flags and a lone eighth one", () => {
  const notation = kite();
  // c'8 c'16 d'8 overfill the first beat, so c'8 is lone; the rest start off the beat.
  const [lone] = phraseScene(notation, parsePhrase("c'8 c'16 d'8 e'16 f'8 g'2"), Infinity).lines;
  assert.deepEqual(lone.heads.slice(0, 5).map((h) => h.flags), [1, 2, 1, 2, 1]);
  assert.equal(lone.beams.length, 0);
  // Filling a beat from it, the same notes are beamed and flagless.
  const [line] = phraseScene(notation, parsePhrase("c'16 d'8 e'16 f'8 g'8 a'2"), Infinity).lines;
  assert.deepEqual(line.heads.slice(0, 5).map((h) => h.flags), [0, 0, 0, 0, 0]);
});

test("phraseScene beams a beat's four sixteenths under two beams, every stem meeting the first", () => {
  const notation = kite();
  for (const text of ["c'16 d'16 e'16 f'16 g'2.", "c''16 a'16 e''16 c''16 g'2."]) {
    const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
    const group = line.heads.slice(0, 4);
    assert.ok(group.every((h) => h.flags === 0 && h.stem!.direction === group[0].stem!.direction), text);
    assert.equal(line.beams.length, 2, text);
    const [primary, secondary] = line.beams;
    assert.deepEqual([primary.x1, primary.x2], [stemX(group[0]), stemX(group[3])], text);
    assert.deepEqual([secondary.x1, secondary.x2], [stemX(group[0]), stemX(group[3])], text);
    for (const h of group) near(h.stem!.y2, beamY(primary, stemX(h)), `${text}: a stem meets the beam`);
    const inward = primary.direction === "up" ? -1 : 1;
    near(secondary.y1, primary.y1 + inward * 2.25, `${text}: the second beam towards the heads`);
    near(secondary.y2, primary.y2 + inward * 2.25, `${text}: the second beam towards the heads`);
    // No stem is shorter than its full length from its head.
    const outward = primary.direction === "up" ? 1 : -1;
    for (const h of group) assert.ok(outward * (h.stem!.y2 - h.y) >= KITE_STEM - 1e-9, `${text}: a stem cut short`);
  }
});

test("phraseScene keeps a second beam clear of the first in Oval-3-3579, the narrowest staff space", () => {
  // A beam is 1.44 semitones thick in every pack (svg.ts); the second lies 2.25 semitones (0.75 of Kite's staff space) inside it.
  const notation = packNotation("oval-3-3579");
  for (const text of ["c'16 d'16 e'16 f'16 g'2.", "c''16 a'16 e''16 c''16 g'2."]) {
    const [primary, secondary] = phraseScene(notation, parsePhrase(text), Infinity).lines[0].beams;
    assert.ok(Math.abs(secondary.y1 - primary.y1) - 1.44 > 0.5, `${text}: a gap between the beams at the left`);
    assert.ok(Math.abs(secondary.y2 - primary.y2) - 1.44 > 0.5, `${text}: a gap between the beams at the right`);
  }
});

test("phraseScene puts the second beam over the sixteenths only, beside an eighth", () => {
  const notation = kite();
  for (const [text, from, to] of [["c'8 d'16 e'16 f'2.", 1, 2], ["c'16 d'16 e'8 f'2.", 0, 1]] as const) {
    const [line] = phraseScene(notation, parsePhrase(text), Infinity).lines;
    const group = line.heads.slice(0, 3);
    assert.equal(line.beams.length, 2, text);
    assert.deepEqual([line.beams[0].x1, line.beams[0].x2], [stemX(group[0]), stemX(group[2])], text);
    assert.deepEqual([line.beams[1].x1, line.beams[1].x2], [stemX(group[from]), stemX(group[to])], text);
  }
});

test("phraseScene gives a sixteenth alone in its group a stub one head width long, towards its neighbour", () => {
  const notation = kite();
  const unit = resolveHalf(notation) * 2;
  const [after] = phraseScene(notation, parsePhrase("c'8. d'16 e'2."), Infinity).lines;
  assert.equal(after.beams.length, 2);
  const left = after.beams[1];
  near(left.x2, stemX(after.heads[1]), "the stub ends at the sixteenth's stem");
  near(left.x1, stemX(after.heads[1]) - unit, "the stub reaches a head width left");
  assert.ok(after.heads[0].dot, "the dotted eighth keeps its dot");
  const [before] = phraseScene(notation, parsePhrase("c'16 d'8. e'2."), Infinity).lines;
  const right = before.beams[1];
  near(right.x1, stemX(before.heads[0]), "the stub starts at the sixteenth's stem");
  near(right.x2, stemX(before.heads[0]) + unit, "the stub reaches a head width right");
  // Between them an eighth: a stub right on the first, left on the last.
  const [both] = phraseScene(notation, parsePhrase("c'16 d'8 e'16 f'2."), Infinity).lines;
  assert.equal(both.beams.length, 3);
  near(both.beams[1].x2, stemX(both.heads[0]) + unit, "the first sixteenth's stub right");
  near(both.beams[2].x1, stemX(both.heads[2]) - unit, "the last sixteenth's stub left");
});

test("phraseScene sets a sixteenth rest at its onset on the midpoint, breaking the group it is in", () => {
  const notation = kite();
  const [line] = phraseScene(notation, parsePhrase("c'16 r16 d'8 e'4 f'2"), Infinity).lines;
  assert.equal(line.rests.length, 1);
  const [rest] = line.rests;
  assert.deepEqual([rest.kind, rest.y, rest.bar, rest.note], ["sixteenth", 0, 0, 1]);
  const [c, d] = line.heads;
  // A sixteenth's time after c'16, and an eighth's after the rest: a third of the way to d'8.
  near(rest.x, c.x + (d.x - c.x) / 2, "the rest at its onset");
  assert.deepEqual([c.flags, d.flags], [2, 1]);
  assert.equal(line.beams.length, 0);
});

test("phraseScene sets sixteenths as far apart as eighths at spacing 1, and draws a phrase with none as before", () => {
  const notation = kite();
  const xs = (text: string) => phraseScene(notation, parsePhrase(text), Infinity).lines[0].heads.map((h) => h.x);
  const sixteenths = xs("c'16 d'16 e'16 f'16 g'4 a'2");
  const eighths = xs("c'8 d'8 e'8 f'8 g'2");
  near(sixteenths[1] - sixteenths[0], eighths[1] - eighths[0], "a sixteenth's step");
});

test("phraseScene sets a bar of sixteenths and quarters no wider than a bar of quarters, its sixteenths an eighth apart, no notes touching", () => {
  for (const id of ["kite-4-369", "oval-4-369"]) {
    const notation = packNotation(id);
    const unit = resolveHalf(notation) * 2;
    const [quarters] = phraseScene(notation, parsePhrase("c'4 c'4 c'4 c'4"), Infinity).lines;
    const scene = phraseScene(notation, parsePhrase("c'16 c'16 c'16 c'16 c'4 c'4 c'4"), Infinity);
    const [line] = scene.lines;
    // The operator's call (session 58): the bar keeps a bar of quarters' width, its quarters giving the sixteenths room.
    assert.ok(line.width <= quarters.width + 1e-9, `${id}: ${line.width} wide, a bar of quarters ${quarters.width}`);
    const xs = line.heads.map((h) => h.x);
    assert.deepEqual(line.heads.map((h) => h.note), [0, 1, 2, 3, 4, 5, 6], id);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 1.75 * unit - 1e-9, `${id}: note ${i + 1} too close`);
    const extents = noteExtents(notation, scene);
    for (let i = 1; i < extents.length; i++) {
      assert.ok(extents[i].left - extents[i - 1].right > 0, `${id}: note ${i} touches note ${i + 1}`);
    }
    assert.ok(xs.at(-1)! + unit <= line.width, `${id}: the last head a head width from the bar line`);
  }
});

test("phraseScene widens a bar its short notes' room cannot be given back in, and only then", () => {
  const notation = kite();
  const unit = resolveHalf(notation) * 2;
  // Sixteenths alone: nothing to give back, so the bar is as wide as its notes an eighth apart.
  const [sixteenths] = phraseScene(notation, parsePhrase("\\time 2/4 c'16 d'16 e'16 f'16 g'16 a'16 b'16 c''16"), Infinity).lines;
  near(sixteenths.width, 2 * unit + 7 * 1.75 * unit, "a bar of sixteenths");
  // Quarters and eighths only: set apart by their time, as before.
  const [plain] = phraseScene(notation, parsePhrase("c'4 d'8 e'8 f'2"), Infinity).lines;
  near(plain.heads[1].x - plain.heads[0].x, 3.5 * unit, "a quarter's time");
});

test("phraseScene gives each line's notes' and rests' onsets in beats from the phrase's start, at their heads' or rests' x", () => {
  const notation = kite();
  const [line] = phraseScene(notation, parsePhrase("c'16 d'16 e'16 f'16 g'4 a'4 b'4"), Infinity).lines;
  assert.deepEqual(line.onsets.map((o) => o.beat), [0, 0.25, 0.5, 0.75, 1, 2, 3]);
  assert.deepEqual(line.onsets.map((o) => o.x), line.heads.map((h) => h.x));
  assert.ok(line.onsets.every((o) => o.bar === 0));
  // A rest's onset at the rest; a second bar's from the phrase's start; a lone rest's at the rest, centred in its bar.
  const [rests] = phraseScene(notation, parsePhrase("c'4 r4 d'2 | e'8 r8 f'4 g'2 | r1"), Infinity).lines;
  assert.deepEqual(rests.onsets.map((o) => o.beat), [0, 1, 2, 4, 4.5, 5, 6, 8]);
  assert.deepEqual(rests.onsets.map((o) => o.bar), [0, 0, 0, 1, 1, 1, 1, 2]);
  near(rests.onsets[1].x, rests.rests[0].x, "the quarter rest's onset");
  near(rests.onsets[4].x, rests.rests[1].x, "the eighth rest's onset");
  near(rests.onsets[7].x, rests.rests[2].x, "the lone rest's onset");
  near(rests.onsets[7].x, (rests.barLines[1] + rests.barLines[2]) / 2, "the lone rest's onset mid-bar");
});

// ---- The clef and key signature, with `signature: true` ----------------------

const TUNE = "c'4 d'4 e'4 f'4 | g'2 g'2 | r4 a'4 b'4 c''4";

/** A pack with its clef or its key signature turned off, or both. */
const without = (id: string, ...off: ("clef" | "keySignature")[]) => {
  const notation = packNotation(id);
  for (const part of off) notation[part].enabled = false;
  return notation;
};

/** The opening of a phrase's first line with `signature: true`, and the line without it. */
function opened(notation: Notation, text: string) {
  const phrase = parsePhrase(text);
  return {
    plain: phraseScene(notation, phrase, Infinity).lines[0],
    signed: phraseScene(notation, phrase, Infinity, 1, { signature: true }).lines[0],
  };
}

test("phraseScene with signature draws Oval-3-3579's dozenal clef, 50, before the first bar", () => {
  const { plain, signed } = opened(without("oval-3-3579", "keySignature"), TUNE);
  // Six semitones tall (three of its symbol spaces of 2), its baseline 1.5 staff spaces below the middle line.
  const [five, zero] = signed.clef!.digits;
  assert.equal(five.digit, "5");
  assert.equal(zero.digit, "0");
  near(five.x, 0.75 * 2, "the clef's left edge");
  near(five.y, -3, "the 5's baseline");
  near(five.height, 6, "the 5's height");
  near(five.width, (574 / 722) * 3, "half the digit's advance");
  near(zero.x, five.x + five.width, "the 0 right of the 5");
  near(zero.y, -2, "the 0 half a staff space higher");
  near(zero.height, 4, "the 0 two thirds the height");
  assert.equal(signed.keySignature, undefined);
  // The first bar after the clef and its gutter of 12 px, 0.75 semitones.
  const lead = zero.x + zero.width + 0.75;
  near(signed.heads[0].x - lead, plain.heads[0].x, "the first head");
});

test("phraseScene with signature sizes Oval-3-48's clef to three of its symbol spaces of 3, its offsets scaled with it", () => {
  const { signed } = opened(packNotation("oval-3-48"), TUNE);
  const [five, zero] = signed.clef!.digits;
  near(five.height, 9, "the 5's height");
  // The engine scales the numeral's offsets by its size over 3 staff spaces of 4 (cnb:dozenal-clef-offset-scale):
  // 1.5 of them below the middle line is half its height, and the 0's half a space higher a sixth of it.
  near(five.y, -4.5, "the 5's baseline");
  near(zero.y, -3, "the 0's baseline");
});

test("phraseScene with signature draws Oval-4-369's key signature of C: C4 to C5 in two columns, the separator between them", () => {
  const notation = without("oval-4-369", "clef");
  const { signed } = opened(notation, `\\key c \\major ${TUNE}`);
  assert.equal(signed.clef, undefined);
  const signature = signed.keySignature!;
  // Middle C is 12 below the midpoint; the scale's heads at its semitones.
  assert.deepEqual(signature.heads.map((h) => h.y), [0, 2, 4, 5, 7, 9, 11, 12].map((s) => s - 12));
  const ovals = ["backslash", "backslash", "split", "backslash", "split", "backslash", "backslash", "backslash"];
  assert.deepEqual(signature.heads.map((h) => h.shape), ovals.map((name) => `oval-4-narrow-${name}`));
  assert.deepEqual(signature.heads.map((h) => h.hollow), [false, true, true, true, true, false, true, false]);
  // The left column a staff space (3) in, the right a head's width (4.25) on; the bar half a head left of it.
  const width = 425.331 * (4.2533 / 425.33);
  assert.deepEqual(signature.heads.map((h) => h.x), [3, 3 + width, 3, 3 + width, 3, 3 + width, 3, 3 + width]);
  assert.deepEqual(signature.separator, { x: 3 + width / 2, y1: -12, y2: 12, thickness: 1.6, color: "#ffd42a" });
  // C4, below the staff, takes the lines its pitch calls for, its continued lines as ledgers (design §6.1).
  const note = quarterNoteScene(notation, 60);
  assert.deepEqual(signature.heads[0].ledgers, [...note.ledgers, ...note.continuedLines].sort((a, b) => a - b));
  assert.deepEqual(signature.heads[0].ledgers, [-21, -18, -15]);
});

test("phraseScene with signature draws Oval-4-369's key signature of G: G4 to G5 with F sharp", () => {
  const { signed } = opened(oval4(), `\\key g \\major ${TUNE}`);
  assert.deepEqual(signed.keySignature!.heads.map((h) => h.y), [7, 9, 11, 12, 14, 16, 18, 19].map((s) => s - 12));
});

test("phraseScene with signature moves the notes after the key signature on by its width", () => {
  const notation = without("oval-4-369", "clef");
  const { plain, signed } = opened(notation, `\\key c \\major ${TUNE}`);
  // The right column's right edge, then the gutter of 12 px.
  const lead = 3 + 1.5 * (425.331 * (4.2533 / 425.33)) + 0.75;
  const moved = (xs: number[], by: number) => xs.map((x) => x + by);
  for (const [i, x] of moved(plain.heads.map((h) => h.x), lead).entries()) near(signed.heads[i].x, x, `head ${i}`);
  for (const [i, x] of moved(plain.barLines, lead).entries()) near(signed.barLines[i], x, `bar line ${i}`);
  for (const [i, x] of moved(plain.onsets.map((o) => o.x), lead).entries()) near(signed.onsets[i].x, x, `onset ${i}`);
  near(signed.rests[0].x, plain.rests[0].x + lead, "the rest");
  near(signed.width, plain.width + lead, "the line's width");
});

test("phraseScene with signature breaks lines with the signature's width taken", () => {
  const notation = oval4();
  const phrase = parsePhrase(`\\key c \\major ${TUNE}`);
  const plain = phraseScene(notation, phrase, Infinity).lines[0];
  // Room for all three bars without the signature, but not with it.
  const lines = phraseScene(notation, phrase, plain.width, 1, { signature: true }).lines;
  assert.equal(lines.length, 2);
  assert.ok(lines.every((line) => line.keySignature), "every line opens with the key signature");
});

test("phraseScene with signature draws a pack's clef and then its key signature, a staff space past the clef's gutter", () => {
  for (const id of BUNDLED) {
    const { signed } = opened(packNotation(id), TUNE);
    const clefOnly = opened(without(id, "keySignature"), TUNE);
    const lead = clefOnly.signed.heads[0].x - clefOnly.plain.heads[0].x;
    assert.deepEqual(signed.clef, clefOnly.signed.clef, id);
    near(signed.keySignature!.heads[0].x, lead + packNotation(id).staff.semitonesPerStaffSpace, `${id}: the signature's left column`);
    assert.ok(Math.max(...signed.keySignature!.heads.map((h) => h.x)) < signed.heads[0].x, id);
  }
});

test("phraseScene with signature draws neither for a pack with both off and moves nothing", () => {
  const notation = without("kite-4-369", "clef", "keySignature");
  const phrase = parsePhrase(`\\key g \\major ${TUNE}`);
  assert.deepEqual(phraseScene(notation, phrase, 60, 1, { signature: true }), phraseScene(notation, phrase, 60));
});

test("phraseScene without signature draws neither clef nor key signature", () => {
  for (const id of BUNDLED) {
    const line = phraseScene(packNotation(id), parsePhrase(TUNE), Infinity).lines[0];
    assert.equal(line.clef, undefined, id);
    assert.equal(line.keySignature, undefined, id);
  }
});

// The Configurator's lines beyond the staff (v1.5.0, lines-beyond-the-staff.json):
// each reference notation's nominal head, and each semitone's continued lines
// and gap ledgers under each combination of reveal, floating and gapLedgersHold.
const fixturesDir = join(import.meta.dirname, "..", "..", "fixtures");
const linesFixture = JSON.parse(readFileSync(join(fixturesDir, "lines-beyond-the-staff.json"), "utf8"));
const packConfig = (id: string) =>
  JSON.parse(readFileSync(join(fixturesDir, "packs", id, `${id}-config.json`), "utf8"));

const linesId = (entry: { config: string }) => entry.config.replace(/^.*\//, "").replace(/-config\.json$/, "");

test("the lines beyond the staff fixture has every bundled pack", () => {
  assert.deepEqual(linesFixture.notations.map(linesId).sort(), [...PACKS].sort());
});

for (const entry of linesFixture.notations) {
  const id = linesId(entry);

  test(`nominalHead of ${entry.name} is the Configurator's`, () => {
    assert.deepEqual(nominalHead(loadNotation(packConfig(id))), entry.nominalHead);
  });

  test(`linesBeyondStaff gives ${entry.name} the Configurator's lines for every semitone and setting`, () => {
    assert.equal(entry.settings.length, 8);
    for (const { reveal, floating, gapLedgersHold, pitches } of entry.settings) {
      const config = packConfig(id);
      Object.assign(config.ledgers, { reveal, floating, gapLedgersHold });
      const notation = loadNotation(config);
      assert.equal(pitches.length, linesFixture.semitones.to - linesFixture.semitones.from + 1);
      for (const { semi, continued, gapLedgers } of pitches) {
        assert.deepEqual(linesBeyondStaff(notation, semi), { continued, gapLedgers }, `${reveal} ${floating} ${gapLedgersHold} ${semi}`);
      }
    }
  });
}

test("linesBeyondStaff gives no continued lines under beyondStaff \"ledgers\", the gap ledgers alone", () => {
  const config = packConfig("oval-3-48");
  config.ledgers.beyondStaff = "ledgers";
  const notation = loadNotation(config);
  assert.deepEqual(linesBeyondStaff(notation, -12), { continued: [], gapLedgers: [-12] });
  assert.deepEqual(linesBeyondStaff(notation, -6), { continued: [], gapLedgers: [] });
});

test("quarterNoteScene gives Kite 4-369's C below the staff the group below it, and B below that the next group too, as continued lines", () => {
  const notation = packNotation("kite-4-369");
  // C at 0 (MIDI 60) takes -9 -6 -3: from the midpoint (12), -21 -18 -15.
  const c = quarterNoteScene(notation, 60);
  assert.deepEqual(c.continuedLines, [-21, -18, -15]);
  assert.deepEqual(c.ledgers, []);
  // B at -13 (MIDI 47) takes -21 -18 -15 beside them: from the midpoint -33 -30 -27.
  const b = quarterNoteScene(notation, 47);
  assert.deepEqual(b.continuedLines, [-33, -30, -27, -21, -18, -15]);
  assert.deepEqual(b.ledgers, []);
  // Inside the staff, none.
  assert.deepEqual(quarterNoteScene(notation, 72).continuedLines, []);
});

test("quarterNoteScene keeps Oval-3-48's C ledger inside its staff as a gap ledger", () => {
  const scene = quarterNoteScene(packNotation("oval-3-48"), 72);
  assert.deepEqual(scene.ledgers, [0]);
  assert.deepEqual(scene.continuedLines, []);
});

/** Kite 4-369 with its ledgers.lineStyle set. */
const kiteStyled = (lineStyle: unknown) => {
  const config = JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "fixtures", "packs", "kite-4-369", "kite-4-369-config.json"), "utf8"),
  );
  config.ledgers.lineStyle = lineStyle;
  return loadNotation(config);
};

/** A line's runs at height y, each [x1, x2], left to right. */
const runsAt = (line: PhraseLine, y: number) =>
  line.continuedRuns.filter((r) => r.y === y).map((r) => [r.x1, r.x2]).sort((a, b) => a[0] - b[0]);

test("continuedStyle gives like the staff lines 2 widths joined, like ledgers 1.5 unjoined, custom its own", () => {
  assert.deepEqual(continuedStyle(packNotation("kite-4-369")), { length: 2, join: true });
  assert.deepEqual(continuedStyle(kiteStyled("ledgers")), { length: 1.5, join: false });
  assert.deepEqual(continuedStyle(kiteStyled({ thickness: 0.15, color: "#1a1a1a", length: 2.5, join: false })), {
    length: 2.5,
    join: false,
  });
});

test("phraseScene joins the Configurator's step 4 strip on Kite 4-369: one line at each height across the eighths", () => {
  // stripNotes: rising from the top line (21) through the next group, 21 23 24 26 28 30 31 33, and falling from the
  // bottom line (3), 3 1 0 -2 -4 -6 -7 -9, eighths in pairs.
  const notation = packNotation("kite-4-369");
  const phrase = parsePhrase("\\time 4/4 a''8 b''8 c'''8 d'''8 e'''8 fis'''8 g'''8 a'''8 | dis'8 cis'8 c'8 bes8 gis8 fis8 f8 dis8");
  const [line, ...more] = phraseScene(notation, phrase, 1000).lines;
  assert.equal(more.length, 0);
  assert.equal(line.beams.length, 8, "eighths beamed in pairs");
  const width = 4;
  const [up, down] = [line.heads.slice(2, 8), line.heads.slice(10, 16)];
  // From the midpoint (12): the group 27 30 33 above, -9 -6 -3 below, each taken from C at 24 and C at 0 on.
  for (const y of [15, 18, 21]) {
    assert.deepEqual(runsAt(line, y), [[up[0].x - width, up.at(-1)!.x + width]], `above, ${y}`);
  }
  for (const y of [-21, -18, -15]) {
    assert.deepEqual(runsAt(line, y), [[down[0].x - width, down.at(-1)!.x + width]], `below, ${y}`);
  }
  assert.equal(line.continuedRuns.length, 6);
});

test("phraseScene breaks a run at a rest, not at a bar line", () => {
  const notation = packNotation("kite-4-369");
  const [rested] = phraseScene(notation, parsePhrase("\\time 4/4 c'4 c'4 r4 c'4"), 1000).lines;
  const h = rested.heads;
  for (const y of [-21, -18, -15]) {
    assert.deepEqual(runsAt(rested, y), [[h[0].x - 4, h[1].x + 4], [h[2].x - 4, h[2].x + 4]], `rest, ${y}`);
  }
  const [barred] = phraseScene(notation, parsePhrase("\\time 2/4 c'4 c'4 | c'4 c'4"), 1000).lines;
  assert.equal(barred.barLines.length, 2);
  for (const y of [-21, -18, -15]) {
    assert.deepEqual(runsAt(barred, y), [[barred.heads[0].x - 4, barred.heads[3].x + 4]], `bar line, ${y}`);
  }
});

test("phraseScene ends a group's run at a note that leaves it, the nearer group's going on", () => {
  // C3 (-12) takes both groups below the staff, D3 (-10), in the gap between them, the nearer group alone.
  const notation = packNotation("kite-4-369");
  const [line] = phraseScene(notation, parsePhrase("\\time 4/4 c4 d4 c4 d4"), 1000).lines;
  const h = line.heads;
  for (const y of [-33, -30, -27]) {
    assert.deepEqual(runsAt(line, y), [[h[0].x - 4, h[0].x + 4], [h[2].x - 4, h[2].x + 4]], `far group, ${y}`);
  }
  for (const y of [-21, -18, -15]) {
    assert.deepEqual(runsAt(line, y), [[h[0].x - 4, h[3].x + 4]], `near group, ${y}`);
  }
});

test("phraseScene ends every run at the end of a line of music", () => {
  const notation = packNotation("kite-4-369");
  const one = phraseScene(notation, parsePhrase("\\time 2/4 c'4 c'4"), 1000).lines[0];
  const lines = phraseScene(notation, parsePhrase("\\time 2/4 c'4 c'4 | c'4 c'4"), one.width + 1).lines;
  assert.equal(lines.length, 2);
  for (const line of lines) {
    for (const y of [-21, -18, -15]) {
      assert.deepEqual(runsAt(line, y), [[line.heads[0].x - 4, line.heads[1].x + 4]], `${y}`);
    }
  }
});

test("phraseScene gives each head its own line unjoined: custom join off cut back between close neighbours, like ledgers", () => {
  const phrase = parsePhrase("\\time 4/4 c'8 c'8 c'8 c'8 c'2");
  // A custom 2 widths unjoined: eighths 1.75 widths apart, so neighbours' lines meet and are cut back to the gap.
  const custom = phraseScene(kiteStyled({ thickness: 0.1, color: "#000000", length: 2, join: false }), phrase, 1000).lines[0];
  const gap = (0.1 / (7 / 4)) * 3;
  const xs = [...new Set(custom.heads.filter((h) => h.note < 4).map((h) => h.x))];
  const runs = runsAt(custom, -18);
  assert.equal(runs.length, 5, "one line per note, the half note's cluster one");
  for (let k = 0; k < 3; k++) {
    near(runs[k + 1][0] - runs[k][1], gap, `the gap between note ${k + 1}'s line and the next`);
    near((runs[k][1] + runs[k + 1][0]) / 2, (xs[k] + xs[k + 1]) / 2, `cut back about the middle, note ${k + 1}`);
  }
  near(runs[0][0], xs[0] - 4, "the first line's left end, its full overhang");
  // Like ledgers, 1.5 widths each: eighths apart they do not meet, so each is its own, centred on its head.
  const ledgers = phraseScene(kiteStyled("ledgers"), phrase, 1000).lines[0];
  assert.deepEqual(runsAt(ledgers, -18).slice(0, 4), xs.map((x) => [x - 3, x + 3]));
});

test("phraseScene overhangs a repeat-mode note by its whole cluster's width, as the engine's one notehead", () => {
  // Kite 4-369's whole C3: four heads 4 wide, each 2/3 of a head past the last, so the cluster is 12 wide and a
  // line 2 widths long overhangs it by half its width, 6, at each end.
  const notation = packNotation("kite-4-369");
  const [line] = phraseScene(notation, parsePhrase("\\time 4/4 c1"), 1000).lines;
  const xs = line.heads.map((h) => h.x);
  const [left, right] = [Math.min(...xs) - 2, Math.max(...xs) + 2];
  near(right - left, 12, "the cluster's width");
  for (const y of [-33, -21]) {
    const [[x1, x2]] = runsAt(line, y);
    near(x1, left - 6, `${y}: the left end`);
    near(x2, right + 6, `${y}: the right end`);
  }
});

test("continuedRuns takes a line's runs anew from its heads where they are", () => {
  const notation = packNotation("kite-4-369");
  const [line] = phraseScene(notation, parsePhrase("\\time 2/4 c'4 c'4 | c'4 c'4"), 1000).lines;
  assert.deepEqual(continuedRuns(notation, line), line.continuedRuns);
  const moved = { ...line, heads: line.heads.map((h) => ({ ...h, x: h.x + (h.bar === 1 ? 2 : 0) })) };
  assert.deepEqual(runsAt({ ...moved, continuedRuns: continuedRuns(notation, moved) }, -18), [
    [line.heads[0].x - 4, line.heads[3].x + 2 + 4],
  ]);
});

test("phraseScene gives each head the lines its single note takes", () => {
  const notation = packNotation("kite-4-369");
  const scene = phraseScene(notation, parsePhrase("\\time 4/4 \\key c \\major b4 c'4 e''4 c'''4"), 1000);
  for (const head of scene.lines.flatMap((l) => l.heads)) {
    const midi = [59, 60, 76, 84][head.note];
    const single = quarterNoteScene(notation, midi);
    assert.deepEqual(head.continuedLines, single.continuedLines, `note ${head.note}`);
    assert.deepEqual(head.ledgers, single.ledgers, `note ${head.note}`);
  }
});
