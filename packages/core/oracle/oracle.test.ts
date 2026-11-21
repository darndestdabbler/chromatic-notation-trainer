// The core's scene against the LilyPond engine (tools/oracle.mjs): series 1's
// quarter round, engraved on LilyPond 2.24.2 (the lilypond on PATH) and on
// 2.26.0 (CNB_LILYPOND_2_26), each head's staff position, colour and
// hollowness compared with the scene's. A repeat-mode note the scene draws
// as several heads is one engraved notehead, so each of its heads is
// compared with that one. Needs LilyPond, the engine checkout and Python
// (see tools/oracle.mjs); suite core-oracle, apart from the run of record.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, midiNumber, phraseScene, printPhrase, roundExercise } from "../src/index.ts";
import { oracle } from "../../../tools/oracle.mjs";

interface EngravedHead {
  measure: number;
  beat: number;
  midi: number;
  duration: number;
  vertical: number;
  color: string;
  hollow: boolean;
}

const PACK = join(import.meta.dirname, "..", "fixtures", "packs", "kite-4-369");
const SEED = 13;
const RANGE = { lowest: 48, highest: 72 };
/** How far, in semitones, an engraved head may sit from the scene's. */
const TOLERANCE = 0.1;
/**
 * The disagreement this oracle found first (session 13), held here exactly
 * until the operator decides which side moves: the scene puts the Kite
 * staff's midpoint on middle C (grid semitone 12 as C4), the pack's .ly
 * export on the engine's semitone 12, C5, so every engraved head sits an
 * octave (12 semitones) below the scene's. Any other position fails; when
 * the two are brought together this becomes 0.
 */
const KNOWN_OCTAVE_OFFSET = -12;

const VERSIONS = [
  { version: "2.24.2", lilypond: "lilypond", from: "the lilypond on PATH" },
  { version: "2.26.0", lilypond: process.env.CNB_LILYPOND_2_26, from: "CNB_LILYPOND_2_26" },
];

const manifest = JSON.parse(readFileSync(join(PACK, "manifest.json"), "utf8"));
const notation = loadNotation(JSON.parse(readFileSync(join(PACK, manifest.config), "utf8")));
const phrase = roundExercise(1, "quarter", SEED, RANGE);
const [line, ...more] = phraseScene(notation, phrase, Number.MAX_SAFE_INTEGER).lines;
const lowest = Math.min(...line.staffLines);
const highest = Math.max(...line.staffLines);

// The quarter round's notes are all crotchets, which every duration mode
// draws as one head each: so exactly one scene head per note.
test("the scene draws the phrase on one line, one head for every note and none other", () => {
  assert.equal(more.length, 0);
  const notes = phrase.bars.flatMap((bar, b) => bar.map((_, n) => `${b}:${n}`));
  assert.ok(notes.length > 0, "the phrase has no notes");
  assert.deepEqual(line.heads.map((h) => `${h.bar}:${h.note}`).sort(), [...notes].sort());
});

/** The phrase engraved with this lilypond, each bar's notes in order. */
function engrave(lilypond: string | undefined, version: string, from: string): EngravedHead[][] {
  assert.ok(lilypond, `${from} is not set: it names LilyPond ${version}'s lilypond executable`);
  const reported = execFileSync(lilypond, ["--version"], { encoding: "utf8", timeout: 60_000 }).split("\n")[0];
  assert.ok(reported.includes(`GNU LilyPond ${version}`), `${from} is ${reported.trim()}, not ${version}`);
  const engraved: EngravedHead[] = oracle(printPhrase(phrase), { pack: PACK, lilypond });
  assert.equal(engraved.length, phrase.bars.flat().length, "engraved notes");
  return phrase.bars.map((notes, b) => {
    const heads = engraved.filter((h) => h.measure === b + 1).sort((x, y) => x.beat - y.beat);
    assert.equal(heads.length, notes.length, `bar ${b + 1}: engraved notes`);
    return heads;
  });
}

for (const { version, lilypond, from } of VERSIONS) {
  describe(`the engine on LilyPond ${version}`, () => {
    let bars: EngravedHead[][] | undefined;
    const engraved = () => (bars ??= engrave(lilypond, version, from));
    const each = (check: (scene: (typeof line.heads)[number], engine: EngravedHead, at: string) => void) => {
      const engravedBars = engraved();
      assert.ok(line.heads.length > 0, "the scene has no heads to compare");
      for (const head of line.heads) {
        check(head, engravedBars[head.bar][head.note], `bar ${head.bar + 1}, note ${head.note + 1}`);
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

    test("puts each head where the scene does, but for the known octave", () => {
      each((head, engine, at) => {
        const y = lowest + engine.vertical * (highest - lowest);
        const expected = head.y + KNOWN_OCTAVE_OFFSET;
        assert.ok(Math.abs(y - expected) <= TOLERANCE, `${at}: engine y ${y.toFixed(3)}, scene y ${head.y}`);
      });
    });
  });
}
