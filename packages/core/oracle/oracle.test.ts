// The core's scene against the LilyPond engine (tools/oracle.mjs): the
// chromatic sequence in quarters (V3's series 1 quarter round), a phrase in
// every rhythm the renderer draws (a whole note, halves, quarters and beamed
// eighths), a phrase of the later series' rhythms (rests, dotted notes, ties
// across the beat and the bar line, and sixteenths beamed and flagged), and
// Frère Jacques' melody and both its parts in each of piano's keys, and Mary
// Had a Little Lamb's, Yankee Doodle's and Ode to Joy's melody and their root,
// root-and-fifth and roots parts in each of piano's keys, and the four songs
// as they are written, read from their ABC (fixtures/abc, music/abc.ts), and
// each series of the example programs for teachers (site/programs, read by
// curriculum/program.ts) on the piano, as its groups give it, each
// engraved on LilyPond 2.24.2 (the lilypond on PATH) and on 2.26.0
// (CNB_LILYPOND_2_26), each head's pitch, staff position, colour and
// hollowness compared with the scene's. Only noteheads are harvested, so
// beams, flags, ties and rests are engraved but not compared: a rest has no
// notehead, so a bar's noteheads are matched to its pitched notes in order.
// A repeat-mode note the scene draws as several heads is one engraved
// notehead, so each of its heads is compared with that one. It runs for Kite
// 4-369, for Oval-3-3579, whose heads the engine places by their pitch point,
// not their centre, and for Oval-4-369, which also takes the key lesson's
// phrases (its scale in C and its tune in C and G); the five packs added in
// session 133 take the first three phrases, which hold every pitch class,
// every rhythm and the lines beyond the staff. A Kite half and whole note's
// heads are compared across, as offsets from the first head in head widths.
//
// Each note's stem is compared across too, from its heads' left edge in their
// width, at the pack's own place, the middle, and in Oval-3-369 at its other
// place, the side, which the engine is told with cnb:stem-place.
//
// The continued lines beyond the staff too, on every phrase, and on a passage
// beyond the staff (beamed eighths rising through the next line group above
// the staff and falling through it below, with a rest and a bar line inside
// the runs) compared for every pack, for this passage only in
// Oval-3-48: the engine's lines (engine 1.11.0's "continued-line" elements)
// against the scene's continuedRuns, as many at each height, each at the
// run's height within TOLERANCE, and each end's reach past its run's first or
// last note's heads, in head widths, within END_TOLERANCE. The engine and the
// scene space notes differently, so the ends are measured from their heads,
// not absolutely.
//
// The preamble too, against the scene drawn with `signature: true`: where
// the pack enables the clef (every pack's dozenal clef, on every phrase),
// its digits' left edges, baselines and sizes; and where it enables the key
// signature (every pack's, on every phrase, each in its own key), each
// head's colour, hollowness, centre on the staff and place across in head
// widths, and the separator's colour, ends and place across. Needs
// LilyPond, the engine checkout and Python (see tools/oracle.mjs); suite
// core-oracle, apart from the run of record.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import {
  generateExercise,
  keyLesson,
  loadNotation,
  midiNumber,
  parseAbc,
  parsePhrase,
  parseProgram,
  phraseScene,
  piano,
  printPhrase,
  programGroups,
  songIn,
  songs,
  type Notation,
  type Phrase,
  type StemPlace,
} from "../src/index.ts";
import { engraving, oracle } from "../../../tools/oracle.mjs";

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
  left: number;
  right: number;
  stem: number | null;
}

/** A continued line the engine engraves: its centre on the staff and its ends across, in staff spaces. */
interface EngravedLine {
  vertical: number;
  left: number;
  right: number;
}

interface EngravedClef {
  digits: { digit: string; left: number; baseline: number; size: number }[];
}

interface EngravedKeySignature {
  heads: { vertical: number; across: number; color: string; hollow: boolean }[];
  separator: { across: number; bottom: number; top: number; color: string } | null;
}

const PACKS = ["kite-4-369", "oval-3-3579", "oval-4-369"];
/** The packs compared on the first three phrases alone (NEW_PACK_PHRASES). */
const NEW_PACKS = ["oval-3-369", "oval-2-3579", "oval-4-48", "heart-4-369", "para-3-3579"];
/** The new pack compared with its stems at its other place too. */
const OTHER_PLACE_PACK = "oval-3-369";
const SEED = 13;
const RANGE = { lowest: 48, highest: 72 };
/** How far, in semitones, an engraved head may sit from the scene's. */
const TOLERANCE = 0.1;
/**
 * How far, in semitones, a clef digit's left edge and baseline may sit from
 * the scene's: TOLERANCE, the engine placing them by the same staff-space
 * offsets the scene takes from it (0.75 spaces in, 1.5 below the middle line,
 * the right digit half a space up), so only rounding in the SVG is between them.
 */
const CLEF_TOLERANCE = TOLERANCE;
/** How far the right clef digit's size, as a share of the left's, may be from the scene's (2/3): the SVG's four places. */
const CLEF_SIZE_TOLERANCE = 0.001;
/**
 * How far, in head widths, a continued line's end may reach past its note
 * other than the scene's: the engine overhangs its note column's heads by
 * (length - 1)/2 of its widest notehead (a repeat-mode note's whole
 * cluster), as the scene does, so only the SVG's three places and the
 * head's drawn outline against its glyph's box lie between them.
 */
const END_TOLERANCE = 0.02;
/** How far, in its note's heads' widths, a stem's centre line may be from the scene's: the SVG's places and the outline's, as END_TOLERANCE. */
const STEM_TOLERANCE = 0.02;

const VERSIONS = [
  { version: "2.24.2", lilypond: "lilypond", from: "the lilypond on PATH" },
  { version: "2.26.0", lilypond: process.env.CNB_LILYPOND_2_26, from: "CNB_LILYPOND_2_26" },
];

const reportedVersions = new Map<string, { line?: string; error?: unknown }>();

/** The first line of a LilyPond's `--version`, asked once in a run: a failure to ask is kept too, and thrown to every caller. */
function reportedVersion(lilypond: string): string {
  let reported = reportedVersions.get(lilypond);
  if (!reported) {
    try {
      reported = { line: execFileSync(lilypond, ["--version"], { encoding: "utf8", timeout: 60_000 }).split("\n")[0] };
    } catch (error) {
      reported = { error };
    }
    reportedVersions.set(lilypond, reported);
  }
  if (reported.line === undefined) throw reported.error;
  return reported.line;
}

/** How many engravings run at a time: half the machine's processors, so that the computer stays usable. */
const POOL = Math.min(8, Math.max(1, Math.floor(availableParallelism() / 2)));
/** Every engraving the tests take, in the tests' order, each begun once. */
const engravings: (() => Promise<unknown>)[] = [];
let running = 0;
const waiting: (() => void)[] = [];

/**
 * `engrave` as one of the pool's engravings. Taking it begins it and the
 * next few, in order, as the pool has room: the tests run one after another,
 * so a test's own engraving has begun by the time the test awaits it, and a
 * run of a few tests by name engraves little more than they need.
 */
function pooled<T>(engrave: () => Promise<T>): () => Promise<T> {
  let begun: Promise<T> | undefined;
  const begin = () =>
    (begun ??= (async () => {
      if (running < POOL) running++;
      else await new Promise<void>((resolve) => waiting.push(resolve));
      try {
        return await engrave();
      } finally {
        // Its place goes to the next in line, if any.
        const next = waiting.shift();
        if (next) next();
        else running--;
      }
    })());
  const at = engravings.push(begin) - 1;
  return () => {
    // A failure is the awaiting test's to report, not the process's.
    for (const next of engravings.slice(at, at + 2 * POOL)) next().catch(() => {});
    return begin();
  };
}

/**
 * A passage beyond the staff, as the Configurator's step 4 strip: beamed
 * eighths rising through the next line group above the staff and falling
 * through it below, a bar line inside each run and a rest breaking each, and
 * C3 last, below the group under the staff.
 */
const BEYOND = {
  name: "a passage beyond the staff",
  phrase: parsePhrase("\\time 2/4 a''8 c'''8 d'''8 e'''8 | fis'''8 r8 a'''8 g'''8 | dis'8 c'8 r8 bes8 | gis8 fis8 f8 c8"),
};

/** The phrases compared, each by name. */
const PHRASES: { name: string; phrase: Phrase }[] = [
  BEYOND,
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
  // Each song, its melody alone, in each of the piano's keys.
  ...songs.flatMap(({ id, title }) =>
    piano.keys.map((key) => ({ name: `${title}'s melody in ${key}`, phrase: songIn(id, key, piano) })),
  ),
  // Each song as it is written, read from its ABC.
  ...songs.map(({ id, title }) => ({
    name: `${title}'s melody read from ABC`,
    phrase: parseAbc(readFileSync(join(import.meta.dirname, "..", "fixtures", "abc", `${id}.abc`), "utf8")),
  })),
];

/** The passage beyond the staff, the chromatic sequence and every rhythm. */
const NEW_PACK_PHRASES = PHRASES.slice(0, 3);

// Each series of the example programs (site/programs, curriculum/program.ts) on the piano, its groups joined
// again, but for one drawn above already: the songs' series are their melodies as written.
const PROGRAMS = join(import.meta.dirname, "..", "..", "..", "site", "programs");
const drawn = new Set(PHRASES.map(({ phrase }) => printPhrase(phrase)));
for (const file of readdirSync(PROGRAMS).filter((name) => name.endsWith(".abc")).sort()) {
  for (const series of parseProgram(readFileSync(join(PROGRAMS, file), "utf8")).series) {
    const groups = programGroups(series, piano);
    const phrase = { ...groups[0].phrase, bars: groups.flatMap((group) => group.phrase.bars) };
    if (drawn.has(printPhrase(phrase))) continue;
    drawn.add(printPhrase(phrase));
    PHRASES.push({ name: `${file}'s series ${series.number}, ${series.name}`, phrase });
  }
}

/**
 * The key lesson's phrases in C on piano, its scale in C and its tune in C
 * and G, compared in the pack whose key signature they teach, Oval-4-369,
 * beside every phrase.
 */
const KEY_SIGNATURE_PACK = "oval-4-369";
const KEY_SIGNATURE_PHRASES: { name: string; phrase: Phrase }[] = (() => {
  const lesson = keyLesson("C", piano);
  return [
    { name: "the key lesson's scale in C", phrase: lesson.scale },
    ...lesson.tunes.map(({ key, melody }) => ({ name: `the key lesson's tune in ${key}`, phrase: melody })),
  ];
})();

for (const id of PACKS) comparePack(id, id === KEY_SIGNATURE_PACK ? [...PHRASES, ...KEY_SIGNATURE_PHRASES] : PHRASES);
for (const id of NEW_PACKS) comparePack(id, NEW_PACK_PHRASES);
comparePack(OTHER_PLACE_PACK, NEW_PACK_PHRASES, "side");

// Oval-3-48 on the passage beyond the staff alone: its lines beyond the staff, beside its gap ledgers.
comparePack("oval-3-48", [BEYOND]);

/** Each phrase's scene for this pack against the engine, its stems at the pack's own place or at `stemPlace`. */
function comparePack(id: string, phrases: { name: string; phrase: Phrase }[], stemPlace?: StemPlace): void {
  const pack = join(import.meta.dirname, "..", "fixtures", "packs", id);
  const manifest = JSON.parse(readFileSync(join(pack, "manifest.json"), "utf8"));
  const notation = loadNotation(JSON.parse(readFileSync(join(pack, manifest.config), "utf8")));
  const packName = stemPlace ? `${manifest.name}, stems at the ${stemPlace}` : manifest.name;
  for (const { name, phrase } of phrases) comparePhrase(pack, packName, notation, name, phrase, stemPlace);
}

/** A head's width in semitones, as the scene sizes it. */
function headWidth(notation: Notation, shapeId: string): number {
  const shape = notation.shapes[shapeId];
  return shape.naturalWidth * (shape.semitoneHeight / shape.naturalHeight);
}

/** The phrase's scene for this pack against the engine on each LilyPond version. */
function comparePhrase(pack: string, packName: string, notation: Notation, name: string, phrase: Phrase, stemPlace?: StemPlace): void {
  const [line, ...more] = phraseScene(notation, phrase, Number.MAX_SAFE_INTEGER, 1, { stemPlace }).lines;
  const [signed] = phraseScene(notation, phrase, Number.MAX_SAFE_INTEGER, 1, { signature: true }).lines;
  const lowest = Math.min(...line.staffLines);
  const highest = Math.max(...line.staffLines);
  /** A place on the staff as the engine gives it (0 the bottom line, 1 the top), in the scene's semitones. */
  const semitones = (vertical: number) => lowest + vertical * (highest - lowest);
  const space = notation.staff.semitonesPerStaffSpace;

  // A note may be drawn as several heads (a repeat-mode half or whole note),
  // but every pitched note has at least one, and no head is of anything else (a rest has none).
  test(`${packName}, ${name}: the scene draws the phrase on one line, heads for every note and none other`, () => {
    assert.equal(more.length, 0);
    const notes = phrase.bars.flatMap((bar, b) => bar.flatMap((note, n) => (note.pitch ? [`${b}:${n}`] : [])));
    assert.ok(notes.length > 0, "the phrase has no notes");
    assert.deepEqual([...new Set(line.heads.map((h) => `${h.bar}:${h.note}`))].sort(), [...notes].sort());
  });

  /**
   * The phrase engraved with this lilypond: each bar's noteheads by its notes' places in the bar (a bar's
   * noteheads, in beat order, are its pitched notes' in order, and a rest has none), and the preamble.
   */
  async function engrave(
    lilypond: string | undefined,
    version: string,
    from: string,
  ): Promise<{
    bars: (EngravedHead | undefined)[][];
    clef: EngravedClef | null;
    keySignature: EngravedKeySignature | null;
    continuedLines: EngravedLine[];
  }> {
    assert.ok(lilypond, `${from} is not set: it names LilyPond ${version}'s lilypond executable`);
    const reported = reportedVersion(lilypond);
    assert.ok(reported.includes(`GNU LilyPond ${version}`), `${from} is ${reported.trim()}, not ${version}`);
    const { heads: engraved, clef, keySignature, continuedLines } = (await engraving(printPhrase(phrase), { pack, lilypond, stemPlace })) as {
      heads: EngravedHead[];
      clef: EngravedClef | null;
      keySignature: EngravedKeySignature | null;
      continuedLines: EngravedLine[];
    };
    assert.equal(engraved.length, phrase.bars.flat().filter((n) => n.pitch).length, "engraved notes");
    const bars = phrase.bars.map((notes, b) => {
      const heads = engraved.filter((h) => h.measure === b + 1).sort((x, y) => x.beat - y.beat);
      assert.equal(heads.length, notes.filter((n) => n.pitch).length, `bar ${b + 1}: engraved notes`);
      let next = 0;
      return notes.map((n) => (n.pitch ? heads[next++] : undefined));
    });
    return { bars, clef, keySignature, continuedLines };
  }

  // The scene's notes as the engine's columns: a repeat-mode cluster's heads together, one notehead to the engine,
  // its extent across and its width that extent's, in the scene's semitones.
  const columns = new Map<string, { bar: number; note: number; left: number; right: number; width: number }>();
  for (const head of line.heads) {
    const width = headWidth(notation, head.shape);
    const key = `${head.bar}:${head.note}`;
    const column = columns.get(key) ?? { bar: head.bar, note: head.note, left: Infinity, right: -Infinity, width: 0 };
    const [left, right] = [Math.min(column.left, head.x - width / 2), Math.max(column.right, head.x + width / 2)];
    columns.set(key, { ...column, left, right, width: right - left });
  }
  // Each scene run with the first and last columns it lies across.
  const runs = line.continuedRuns.map((run) => {
    const under = [...columns.values()].filter((c) => c.left >= run.x1 - 1e-9 && c.right <= run.x2 + 1e-9);
    assert.ok(under.length > 0, `the scene's run at ${run.y} from ${run.x1} to ${run.x2} lies across no note`);
    const first = under.reduce((a, b) => (b.left < a.left ? b : a));
    const last = under.reduce((a, b) => (b.right > a.right ? b : a));
    return { ...run, first, last };
  });

  for (const { version, lilypond, from } of VERSIONS) {
    // One engraving per version, shared by the heads' tests and the preamble's.
    const engraved = pooled(() => engrave(lilypond, version, from));

    describe(`${packName}, ${name}, on the engine on LilyPond ${version}`, () => {
      const each = async (check: (scene: (typeof line.heads)[number], engine: EngravedHead, at: string) => void) => {
        const engravedBars = (await engraved()).bars;
        assert.ok(line.heads.length > 0, "the scene has no heads to compare");
        for (const head of line.heads) {
          const at = `bar ${head.bar + 1}, note ${head.note + 1}`;
          const engine = engravedBars[head.bar][head.note];
          assert.ok(engine, `${at}: the scene draws a head where the engine engraves none`);
          check(head, engine, at);
        }
      };

      test("engraves each note of the phrase at its pitch", async () => {
        await each((head, engine, at) =>
          assert.equal(engine.midi, midiNumber(phrase.bars[head.bar][head.note].pitch!), `${at}: pitch`),
        );
      });

      test("colours each head as the scene does", async () => {
        await each((head, engine, at) => assert.equal(engine.color, head.color.toLowerCase(), `${at}: colour`));
      });

      test("hollows the heads the scene hollows", async () => {
        await each((head, engine, at) => assert.equal(engine.hollow, head.hollow, `${at}: hollow`));
      });

      test("puts each head where the scene does", async () => {
        await each((head, engine, at) => {
          const y = semitones(engine.vertical);
          assert.ok(Math.abs(y - head.y) <= TOLERANCE, `${at}: engine y ${y.toFixed(3)}, scene y ${head.y}`);
        });
      });

      test("stands each note's stem where the scene does, and none where it draws none", async () => {
        await each((head, engine, at) => {
          const heads = line.heads.filter((h) => h.bar === head.bar && h.note === head.note);
          const stemmed = heads.find((h) => h.stem);
          assert.equal(engine.stem !== null, stemmed !== undefined, `${at}: a stem in one and not the other`);
          if (engine.stem === null || !stemmed) return;
          const column = columns.get(`${head.bar}:${head.note}`)!;
          const x = (engine.stem - engine.left) / (engine.right - engine.left);
          const scene = (stemmed.x + stemmed.stem!.x - column.left) / column.width;
          assert.ok(Math.abs(x - scene) <= STEM_TOLERANCE, `${at}: engine ${x.toFixed(4)} of its heads' width across, scene ${scene.toFixed(4)}`);
        });
      });

      // The engine and the scene set notes apart differently, so a line's ends are measured from the notes it
      // overhangs: how far it reaches past its first note's left edge and its last note's right edge, in head widths.
      test("draws the continued lines the scene draws, at its heights and joined across its notes", async () => {
        const { bars, continuedLines } = await engraved();
        const drawn = continuedLines.map((l) => ({ ...l, y: semitones(l.vertical) }));
        for (const l of drawn) {
          assert.ok(
            runs.some((r) => Math.abs(l.y - r.y) <= TOLERANCE),
            `the engine draws a continued line at ${l.y.toFixed(3)}, where the scene draws none`,
          );
        }
        for (const y of new Set(runs.map((r) => r.y))) {
          const engine = drawn.filter((l) => Math.abs(l.y - y) <= TOLERANCE).length;
          assert.equal(engine, runs.filter((r) => r.y === y).length, `the lines at ${y}`);
        }
        for (const run of runs) {
          const at = `the run at ${run.y} from bar ${run.first.bar + 1} note ${run.first.note + 1} to bar ${run.last.bar + 1} note ${run.last.note + 1}`;
          const [first, last] = [bars[run.first.bar][run.first.note]!, bars[run.last.bar][run.last.note]!];
          const engine = drawn.find((l) => Math.abs(l.y - run.y) <= TOLERANCE && l.left <= first.left && l.right >= last.right);
          assert.ok(engine, `${at}: the engine draws no line at its height across those notes`);
          const ends = [
            ["left", ((first.left - engine.left) * space) / run.first.width, (run.first.left - run.x1) / run.first.width],
            ["right", ((engine.right - last.right) * space) / run.last.width, (run.x2 - run.last.right) / run.last.width],
          ] as const;
          for (const [end, engineReach, sceneReach] of ends) {
            assert.ok(
              Math.abs(engineReach - sceneReach) <= END_TOLERANCE,
              `${at}: its ${end} end reaches ${engineReach.toFixed(4)} head widths past the note in the engine, ${sceneReach.toFixed(4)} in the scene`,
            );
          }
        }
      });
    });

    if (signed.clef) {
      const { digits } = signed.clef;
      test(`${packName}, ${name}: the dozenal clef as the engine engraves it on LilyPond ${version}`, async () => {
        const { clef } = await engraved();
        assert.ok(clef, "the scene draws a clef where the engine engraves none");
        assert.deepEqual(
          clef.digits.map((d) => d.digit),
          digits.map((d) => d.digit),
          "the clef's digits",
        );
        clef.digits.forEach((engine, i) => {
          const scene = digits[i];
          const x = engine.left * space;
          const y = semitones(engine.baseline);
          if (i === 0) {
            // The right digit's place across follows the left's advance in the face, which the SVG does not give.
            assert.ok(Math.abs(x - scene.x) <= CLEF_TOLERANCE, `digit ${scene.digit}: engine x ${x.toFixed(3)}, scene x ${scene.x}`);
          }
          assert.ok(Math.abs(y - scene.y) <= CLEF_TOLERANCE, `digit ${scene.digit}: engine baseline ${y.toFixed(3)}, scene ${scene.y}`);
        });
        const engineShare = clef.digits[1].size / clef.digits[0].size;
        const sceneShare = digits[1].height / digits[0].height;
        assert.ok(
          Math.abs(engineShare - sceneShare) <= CLEF_SIZE_TOLERANCE,
          `the right digit's size as a share of the left's: engine ${engineShare.toFixed(4)}, scene ${sceneShare.toFixed(4)}`,
        );
      });
    }

    if (signed.keySignature) {
      const { heads, separator } = signed.keySignature;
      const width = headWidth(notation, heads[0].shape);
      /** A place across in the scene's semitones from the first head's centre, in the first head's widths. */
      const across = (x: number) => (x - heads[0].x) / width;
      test(`${packName}, ${name}: the key signature as the engine engraves it on LilyPond ${version}`, async () => {
        const { keySignature } = await engraved();
        assert.ok(keySignature, "the scene draws a key signature where the engine engraves none");
        assert.equal(keySignature.heads.length, heads.length, "the key signature's heads");
        keySignature.heads.forEach((engine, i) => {
          const scene = heads[i];
          const at = `head ${i + 1}`;
          assert.equal(engine.color, scene.color.toLowerCase(), `${at}: colour`);
          assert.equal(engine.hollow, scene.hollow, `${at}: hollow`);
          const y = semitones(engine.vertical);
          assert.ok(Math.abs(y - scene.y) <= TOLERANCE, `${at}: engine y ${y.toFixed(3)}, scene y ${scene.y}`);
          const x = (engine.across * space) / width;
          assert.ok(
            Math.abs(x - across(scene.x)) <= CLUSTER_TOLERANCE,
            `${at}: engine ${x.toFixed(4)} head widths across, scene ${across(scene.x).toFixed(4)}`,
          );
        });
        assert.equal(keySignature.separator === null, separator === null, "a separator in one and not the other");
        if (keySignature.separator && separator) {
          const engine = keySignature.separator;
          assert.equal(engine.color, separator.color.toLowerCase(), "the separator's colour");
          for (const [end, y, scene] of [
            ["bottom", semitones(engine.bottom), separator.y1],
            ["top", semitones(engine.top), separator.y2],
          ] as const) {
            assert.ok(Math.abs(y - scene) <= TOLERANCE, `the separator's ${end}: engine ${y.toFixed(3)}, scene ${scene}`);
          }
          const x = (engine.across * space) / width;
          assert.ok(
            Math.abs(x - across(separator.x)) <= CLUSTER_TOLERANCE,
            `the separator: engine ${x.toFixed(4)} head widths across, scene ${across(separator.x).toFixed(4)}`,
          );
        }
      });
    }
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
  const clusters = pooled(async () => {
    assert.ok(lilypond, `${from} is not set: it names LilyPond ${version}'s lilypond executable`);
    return (await oracle(printPhrase(CLUSTER_PHRASE), { pack: kitePack, lilypond })) as EngravedHead[];
  });
  test(`${kiteManifest.name} on LilyPond ${version}: a half and a whole note's heads overlap as the scene's`, async () => {
    const engraved = await clusters();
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
