// The core's scene against the LilyPond engine (tools/oracle.mjs): the
// chromatic sequence in quarters (V3's series 1 quarter round), a phrase in
// every rhythm the renderer draws (a whole note, halves, quarters and beamed
// eighths), a phrase of the later series' rhythms (rests, dotted notes, ties
// across the beat and the bar line, and sixteenths beamed and flagged), and
// Frère Jacques' melody and both its parts in each of piano's keys, each
// engraved on LilyPond 2.24.2 (the lilypond on PATH) and on 2.26.0
// (CNB_LILYPOND_2_26), each head's pitch, staff position, colour and
// hollowness compared with the scene's. Only noteheads are harvested, so
// beams, flags, ties and rests are engraved but not compared: a rest has no
// notehead, so a bar's noteheads are matched to its pitched notes in order.
// A repeat-mode note the scene draws as several heads is one engraved
// notehead, so each of its heads is compared with that one. It runs for Kite 4-369 and for Oval-3-3579, whose
// heads the engine places by their pitch point, not their centre. A Kite half
// and whole note's heads are compared across, as offsets from the first head
// in head widths. Needs
// LilyPond, the engine checkout and Python (see tools/oracle.mjs); suite
// core-oracle, apart from the run of record.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  generateExercise,
  loadNotation,
  midiNumber,
  parsePhrase,
  phraseScene,
  piano,
  printPhrase,
  songIn,
  type Notation,
  type Phrase,
} from "../src/index.ts";
import { oracle } from "../../../tools/oracle.mjs";

interface EngravedHead {
  measure: number;
  beat: number;
  midi: number;
  duration: number;
  vertical: number;
  color: string;
  hollow: boolean;
  copies: number[];
  width: number;
}

const PACKS = ["kite-4-369", "oval-3-3579"];
const SEED = 13;
const RANGE = { lowest: 48, highest: 72 };
/** How far, in semitones, an engraved head may sit from the scene's. */
const TOLERANCE = 0.1;

const VERSIONS = [
  { version: "2.24.2", lilypond: "lilypond", from: "the lilypond on PATH" },
  { version: "2.26.0", lilypond: process.env.CNB_LILYPOND_2_26, from: "CNB_LILYPOND_2_26" },
];

/** The phrases compared, each by name. */
const PHRASES: { name: string; phrase: Phrase }[] = [
  {
    name: "the chromatic sequence in quarters",
    phrase: generateExercise(
      { notesPerMeasure: 4, rhythm: "quarter", pitchDomain: "chromatic", sequenceType: "chromatic", rhythmType: "uniform" },
      SEED,
      RANGE,
    ),
  },
  {
    // Every rhythm the renderer draws, the eighths beamed, over the staff.
    name: "a whole, two halves, four quarters and eight eighths",
    phrase: parsePhrase("\\time 4/4 c'1 | g2 e''2 | b4 d''4 f'4 a'4 | c'8 d'8 e'8 f'8 g'8 a'8 b'8 c''8"),
  },
  {
    // A quarter rest, a dotted quarter with a flagged eighth; a tie across beat 2 and one across the bar line; a
    // beamed beat of four sixteenths, a dotted eighth beamed with a sixteenth, an eighth rest, a flagged sixteenth
    // and a sixteenth rest.
    name: "rests, dotted notes, ties and sixteenths",
    phrase: parsePhrase(
      "\\time 4/4 c'4 r4 e'4. f'8 | g'8 a'8~ a'8 b'8 c''2~ | c''4 d''16 e''16 f''16 g''16 a'8. b'16 r8 d'16 r16",
    ),
  },
  ...piano.keys.flatMap((key) => {
    const root = songIn("frere-jacques", key, "root", piano);
    return [
      { name: `Frère Jacques' melody in ${key}`, phrase: root.melody },
      { name: `Frère Jacques' root part in ${key}`, phrase: root.part },
      { name: `Frère Jacques' root-and-fifth part in ${key}`, phrase: songIn("frere-jacques", key, "root-and-fifth", piano).part },
    ];
  }),
];

for (const id of PACKS) {
  const pack = join(import.meta.dirname, "..", "fixtures", "packs", id);
  const manifest = JSON.parse(readFileSync(join(pack, "manifest.json"), "utf8"));
  const notation = loadNotation(JSON.parse(readFileSync(join(pack, manifest.config), "utf8")));
  for (const { name, phrase } of PHRASES) comparePhrase(pack, manifest.name, notation, name, phrase);
}

/** The phrase's scene for this pack against the engine on each LilyPond version. */
function comparePhrase(pack: string, packName: string, notation: Notation, name: string, phrase: Phrase): void {
  const [line, ...more] = phraseScene(notation, phrase, Number.MAX_SAFE_INTEGER).lines;
  const lowest = Math.min(...line.staffLines);
  const highest = Math.max(...line.staffLines);

  // A note may be drawn as several heads (a repeat-mode half or whole note),
  // but every pitched note has at least one, and no head is of anything else (a rest has none).
  test(`${packName}, ${name}: the scene draws the phrase on one line, heads for every note and none other`, () => {
    assert.equal(more.length, 0);
    const notes = phrase.bars.flatMap((bar, b) => bar.flatMap((note, n) => (note.pitch ? [`${b}:${n}`] : [])));
    assert.ok(notes.length > 0, "the phrase has no notes");
    assert.deepEqual([...new Set(line.heads.map((h) => `${h.bar}:${h.note}`))].sort(), [...notes].sort());
  });

  /**
   * The phrase engraved with this lilypond, each bar's noteheads by its notes' places in the bar: a bar's
   * noteheads, in beat order, are its pitched notes' in order, and a rest has none.
   */
  function engrave(lilypond: string | undefined, version: string, from: string): (EngravedHead | undefined)[][] {
    assert.ok(lilypond, `${from} is not set: it names LilyPond ${version}'s lilypond executable`);
    const reported = execFileSync(lilypond, ["--version"], { encoding: "utf8", timeout: 60_000 }).split("\n")[0];
    assert.ok(reported.includes(`GNU LilyPond ${version}`), `${from} is ${reported.trim()}, not ${version}`);
    const engraved: EngravedHead[] = oracle(printPhrase(phrase), { pack, lilypond });
    assert.equal(engraved.length, phrase.bars.flat().filter((n) => n.pitch).length, "engraved notes");
    return phrase.bars.map((notes, b) => {
      const heads = engraved.filter((h) => h.measure === b + 1).sort((x, y) => x.beat - y.beat);
      assert.equal(heads.length, notes.filter((n) => n.pitch).length, `bar ${b + 1}: engraved notes`);
      let next = 0;
      return notes.map((n) => (n.pitch ? heads[next++] : undefined));
    });
  }

  for (const { version, lilypond, from } of VERSIONS) {
    describe(`${packName}, ${name}, on the engine on LilyPond ${version}`, () => {
      let bars: (EngravedHead | undefined)[][] | undefined;
      const engraved = () => (bars ??= engrave(lilypond, version, from));
      const each = (check: (scene: (typeof line.heads)[number], engine: EngravedHead, at: string) => void) => {
        const engravedBars = engraved();
        assert.ok(line.heads.length > 0, "the scene has no heads to compare");
        for (const head of line.heads) {
          const at = `bar ${head.bar + 1}, note ${head.note + 1}`;
          const engine = engravedBars[head.bar][head.note];
          assert.ok(engine, `${at}: the scene draws a head where the engine engraves none`);
          check(head, engine, at);
        }
      };

      test("engraves each note of the phrase at its pitch", () => {
        each((head, engine, at) =>
          assert.equal(engine.midi, midiNumber(phrase.bars[head.bar][head.note].pitch!), `${at}: pitch`),
        );
      });

      test("colours each head as the scene does", () => {
        each((head, engine, at) => assert.equal(engine.color, head.color.toLowerCase(), `${at}: colour`));
      });

      test("hollows the heads the scene hollows", () => {
        each((head, engine, at) => assert.equal(engine.hollow, head.hollow, `${at}: hollow`));
      });

      test("puts each head where the scene does", () => {
        each((head, engine, at) => {
          const y = lowest + engine.vertical * (highest - lowest);
          assert.ok(Math.abs(y - head.y) <= TOLERANCE, `${at}: engine y ${y.toFixed(3)}, scene y ${head.y}`);
        });
      });
    });
  }
}

// A repeat-mode note's heads overlap as the engine engraves them: each Kite
// half and whole note's heads, as offsets from its first head in head widths,
// are the scene's, the export's overlap being 0.3333 where the scene's is 1/3.
const CLUSTER_TOLERANCE = 0.01;
const CLUSTER_PHRASE = parsePhrase("\\time 4/4 a2 c''2 | e'1 | c'1");
const kitePack = join(import.meta.dirname, "..", "fixtures", "packs", "kite-4-369");
const kiteManifest = JSON.parse(readFileSync(join(kitePack, "manifest.json"), "utf8"));
const kite = loadNotation(JSON.parse(readFileSync(join(kitePack, kiteManifest.config), "utf8")));

for (const { version, lilypond, from } of VERSIONS) {
  test(`${kiteManifest.name} on LilyPond ${version}: a half and a whole note's heads overlap as the scene's`, () => {
    assert.ok(lilypond, `${from} is not set: it names LilyPond ${version}'s lilypond executable`);
    const engraved: EngravedHead[] = oracle(printPhrase(CLUSTER_PHRASE), { pack: kitePack, lilypond });
    const [line] = phraseScene(kite, CLUSTER_PHRASE, Number.MAX_SAFE_INTEGER).lines;
    CLUSTER_PHRASE.bars.forEach((notes, b) => {
      const bar = engraved.filter((h) => h.measure === b + 1).sort((x, y) => x.beat - y.beat);
      assert.equal(bar.length, notes.length, `bar ${b + 1}: engraved notes`);
      notes.forEach((_, n) => {
        const at = `bar ${b + 1}, note ${n + 1}`;
        const engine = bar[n].copies.map((x) => (x - bar[n].copies[0]) / bar[n].width);
        const heads = line.heads.filter((h) => h.bar === b && h.note === n);
        const shape = kite.shapes[heads[0].shape];
        const width = shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
        const scene = heads.map((h) => (h.x - heads[0].x) / width);
        assert.equal(engine.length, scene.length, `${at}: heads ${JSON.stringify(engine)}`);
        engine.forEach((x, i) =>
          assert.ok(Math.abs(x - scene[i]) <= CLUSTER_TOLERANCE, `${at}: engine ${JSON.stringify(engine)}, scene ${JSON.stringify(scene)}`),
        );
      });
    });
  });
}
