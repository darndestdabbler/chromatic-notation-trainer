import { test } from "node:test";
import assert from "node:assert/strict";
import {
  add,
  barLength,
  barTime,
  duration,
  generateExercise,
  majorKey,
  midiNumber,
  noteDuration,
  paramsInWords,
  scalePitches,
  type ExerciseParams,
  type Phrase,
  type Rhythm,
  type SequenceType,
} from "../../src/index.ts";

const RANGE = { lowest: 48, highest: 72 };
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

const BASES: Record<Rhythm, number> = { whole: 1, half: 2, quarter: 4, eighth: 8 };
const RHYTHMS = Object.keys(BASES) as Rhythm[];

const params = (
  notesPerMeasure: number,
  sequenceType: ExerciseParams["sequenceType"],
  rhythm: Rhythm = "quarter",
): ExerciseParams => ({
  notesPerMeasure,
  rhythm,
  pitchDomain: "chromatic",
  sequenceType,
  rhythmType: "uniform",
});

const COMBINATIONS = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) =>
  RHYTHMS.flatMap((rhythm) => [params(n, "one-pitch", rhythm), params(n, "chromatic", rhythm)]),
);

test("generateExercise gives the same phrase for the same seed", () => {
  for (const p of COMBINATIONS) {
    assert.deepEqual(generateExercise(p, 42, RANGE), generateExercise(p, 42, RANGE));
  }
});

test("generateExercise varies with the seed", () => {
  for (const p of COMBINATIONS) {
    const firstPitches = new Set(SEEDS.map((seed) => midiNumber(generateExercise(p, seed, RANGE).bars[0][0].pitch!)));
    assert.ok(firstPitches.size > 1, `one start pitch for every seed: ${JSON.stringify(p)}`);
  }
});

test("generateExercise names the parameter it does not support", () => {
  const bad: [Partial<ExerciseParams>, RegExp][] = [
    [{ notesPerMeasure: 0 }, /notesPerMeasure/],
    [{ notesPerMeasure: 9 }, /notesPerMeasure/],
    [{ rhythm: "sixteenth" as Rhythm }, /rhythm/],
    [{ pitchDomain: "major" as "chromatic" }, /pitchDomain/],
    [{ sequenceType: "zigzag" as "chromatic" }, /sequenceType/],
    [{ sequenceType: "random" }, /sequenceType for the chromatic pitchDomain: random/],
    [{ key: "H" }, /unknown key: "H"/],
    [{ rhythmType: "mixed" as "uniform" }, /rhythmType/],
  ];
  for (const [change, name] of bad) {
    assert.throws(() => generateExercise({ ...params(4, "chromatic"), ...change }, 1, RANGE), (e: unknown) => {
      assert.ok(e instanceof RangeError);
      assert.match(e.message, name);
      return true;
    });
  }
});

test("generateExercise names a range too narrow for the chromatic sequence", () => {
  assert.throws(() => generateExercise(params(1, "chromatic"), 1, { lowest: 60, highest: 70 }), /range/);
});

test("every exercise over many seeds keeps its parameters' rules", () => {
  for (const p of COMBINATIONS) {
    for (const seed of SEEDS.slice(0, 40)) {
      const phrase = generateExercise(p, seed, RANGE);
      const where = `${JSON.stringify(p)} seed ${seed}`;
      assert.deepEqual(phrase.time, barTime(p.notesPerMeasure, BASES[p.rhythm]), where);
      assert.equal(phrase.bars.length, p.sequenceType === "one-pitch" ? 4 : 12, where);
      const barPitches = phrase.bars.map((bar) => {
        const total = bar.map(noteDuration).reduce(add, duration(0, 1));
        assert.deepEqual(total, barLength(phrase.time), where);
        assert.equal(bar.length, p.notesPerMeasure, where);
        const midis = bar.map((note) => {
          assert.ok(note.pitch, where);
          assert.equal(note.base, BASES[p.rhythm], where);
          assert.equal(note.dots, 0, where);
          assert.equal(note.tie, false, where);
          assert.ok(note.pitch.alter === 0 || note.pitch.alter === 1, `spelled with sharps: ${where}`);
          return midiNumber(note.pitch);
        });
        assert.equal(new Set(midis).size, 1, `one pitch a bar: ${where}`);
        assert.ok(midis[0] >= RANGE.lowest && midis[0] <= RANGE.highest, `in range: ${where}`);
        return midis[0];
      });
      barPitches.forEach((midi, i) => {
        const expected = p.sequenceType === "one-pitch" ? barPitches[0] : barPitches[0] + i;
        assert.equal(midi, expected, `sequence rule, bar ${i}: ${where}`);
      });
    }
  }
});

test("each count 1 to 8 with each rhythm gives bars that add up to the time signature derived", () => {
  for (const p of COMBINATIONS) {
    const phrase = generateExercise(p, 11, RANGE);
    assert.deepEqual(phrase.time, barTime(p.notesPerMeasure, BASES[p.rhythm]), JSON.stringify(p));
    for (const bar of phrase.bars) {
      assert.deepEqual(bar.map(noteDuration).reduce(add, duration(0, 1)), barLength(phrase.time), JSON.stringify(p));
    }
  }
  assert.deepEqual(generateExercise(params(4, "chromatic", "eighth"), 1, RANGE).time, { beats: 2, beatUnit: 4 });
  assert.deepEqual(generateExercise(params(3, "chromatic", "quarter"), 1, RANGE).time, { beats: 3, beatUnit: 4 });
});

test("paramsInWords names the sequence, then the count and the rhythm", () => {
  assert.equal(paramsInWords(params(4, "chromatic", "eighth")), "chromatic sequence · 4 beamed eighths");
  assert.equal(paramsInWords(params(1, "chromatic", "eighth")), "chromatic sequence · 1 eighth note");
  assert.equal(paramsInWords(params(1, "one-pitch", "whole")), "one pitch · 1 whole note");
  assert.equal(paramsInWords(params(3, "one-pitch", "half")), "one pitch · 3 half notes");
  assert.equal(paramsInWords(params(4, "chromatic", "quarter")), "chromatic sequence · 4 quarter notes");
  assert.equal(paramsInWords(params(2, "chromatic", "whole")), "chromatic sequence · 2 whole notes");
  assert.equal(paramsInWords(params(1, "one-pitch", "quarter")), "one pitch · 1 quarter note");
  assert.equal(paramsInWords(params(1, "one-pitch", "half")), "one pitch · 1 half note");
});

const scaleParams = (
  notesPerMeasure: number,
  sequenceType: SequenceType,
  key: string,
  rhythm: Rhythm = "quarter",
): ExerciseParams => ({ notesPerMeasure, rhythm, pitchDomain: "scale", sequenceType, rhythmType: "uniform", key });

const SCALE_TYPES: SequenceType[] = ["two-fixed", "two-varying", "scale", "random"];
const KEYS = ["C", "G", "F", "D", "A", "Bb"];
/** A wide range and the mandolin's starting range, D4 to E5. */
const SCALE_RANGES = [RANGE, { lowest: 62, highest: 76 }];

const midis = (phrase: Phrase) => phrase.bars.flat().map((note) => midiNumber(note.pitch!));

/** The scale-domain rules every exercise keeps, and its sequence type's own. */
function assertScaleRules(phrase: Phrase, p: ExerciseParams, range: { lowest: number; highest: number }, where: string) {
  const scale = scalePitches(p.key!, range);
  assert.deepEqual(phrase.key, majorKey(p.key!), where);
  assert.deepEqual(phrase.time, barTime(p.notesPerMeasure, BASES[p.rhythm]), where);
  assert.equal(phrase.bars.length, p.sequenceType === "scale" ? 8 : 4, where);
  for (const bar of phrase.bars) {
    assert.equal(bar.length, p.notesPerMeasure, where);
    for (const note of bar) {
      assert.equal(note.base, BASES[p.rhythm], where);
      assert.deepEqual([note.dots, note.tie], [0, false], where);
      assert.ok(scale.some((s) => JSON.stringify(s) === JSON.stringify(note.pitch)), `in the key's scale and range, spelled in the key: ${where}`);
    }
  }
  const heard = new Set(midis(phrase));
  const tonicClass = midiNumber({ ...majorKey(p.key!).tonic, octave: 0 }) % 12;
  if (p.sequenceType === "two-fixed") {
    assert.equal(heard.size, 2, `two pitches: ${where}`);
    const [low, high] = [...heard].sort((a, b) => a - b);
    const tonic = low % 12 === tonicClass ? low : high;
    assert.equal(tonic % 12, tonicClass, `the tonic: ${where}`);
    assert.ok(high - low === 7 || high - low === 5, `a fifth above or below: ${where}`);
    assert.equal(tonic === low ? high - low : low - high, tonic === low ? 7 : -5, `the fifth: ${where}`);
  } else if (p.sequenceType === "two-varying") {
    assert.equal(heard.size, 2, `two pitches: ${where}`);
  } else if (p.sequenceType === "scale") {
    const bars = phrase.bars.map((bar) => new Set(bar.map((note) => midiNumber(note.pitch!))));
    assert.ok(bars.every((b) => b.size === 1), `one pitch a bar: ${where}`);
    const pitches = bars.map((b) => [...b][0]);
    assert.equal(pitches[0] % 12, tonicClass, `from the tonic: ${where}`);
    assert.equal(pitches[7], pitches[0] + 12, `to the tonic an octave up: ${where}`);
    const start = scale.findIndex((s) => midiNumber(s) === pitches[0]);
    assert.deepEqual(pitches, scale.slice(start, start + 8).map(midiNumber), `a scale step a bar: ${where}`);
    const lowest = scale.findIndex((s, i) => midiNumber(s) % 12 === tonicClass && i + 7 < scale.length);
    assert.equal(start, lowest, `from the lowest tonic whose octave is in range: ${where}`);
  }
}

test("every scale-domain exercise over many seeds keeps its sequence type's rules inside the key's scale and the range", () => {
  for (const type of SCALE_TYPES) {
    for (const key of KEYS) {
      for (const range of SCALE_RANGES) {
        if (type === "scale" && range !== RANGE) continue;
        for (const n of [1, 2, 4, 8]) {
          const rhythm = RHYTHMS[[1, 2, 4, 8].indexOf(n)];
          const p = scaleParams(n, type, key, rhythm);
          for (const seed of SEEDS.slice(0, 40)) {
            assertScaleRules(generateExercise(p, seed, range), p, range, `${JSON.stringify(p)} ${JSON.stringify(range)} seed ${seed}`);
          }
        }
      }
    }
  }
});

test("the same seed and key give the same scale-domain exercise, and another key another", () => {
  for (const type of SCALE_TYPES) {
    const g = scaleParams(4, type, "G");
    assert.deepEqual(generateExercise(g, 42, RANGE), generateExercise(g, 42, RANGE), type);
    assert.notDeepEqual(generateExercise(g, 42, RANGE), generateExercise(scaleParams(4, type, "F"), 42, RANGE), type);
  }
});

test("tonic and fifth are the same two pitches for every seed: the tonic nearest the range's centre, the fifth above, else below", () => {
  const pair = (key: string, range: { lowest: number; highest: number }) => {
    const sets = SEEDS.slice(0, 40).map((seed) => [...new Set(midis(generateExercise(scaleParams(4, "two-fixed", key), seed, range)))].sort((a, b) => a - b));
    sets.forEach((s) => assert.deepEqual(s, sets[0], key));
    return sets[0];
  };
  const C4_G4 = { lowest: 60, highest: 67 };
  assert.deepEqual(pair("C", C4_G4), [60, 67]);
  assert.deepEqual(pair("G", C4_G4), [62, 67]);
  assert.deepEqual(pair("F", C4_G4), [60, 65]);
});

test("two varying pitches and the random notes vary with the seed; the scale is the same for every seed", () => {
  for (const type of ["two-varying", "random"] as SequenceType[]) {
    const drawn = new Set(SEEDS.map((seed) => JSON.stringify(midis(generateExercise(scaleParams(4, type, "C"), seed, RANGE)))));
    assert.ok(drawn.size > 1, type);
  }
  const scales = new Set(SEEDS.map((seed) => JSON.stringify(midis(generateExercise(scaleParams(4, "scale", "C"), seed, RANGE)))));
  assert.equal(scales.size, 1);
});

test("a scale-domain exercise needs the scale domain, and a range wide enough names it", () => {
  assert.throws(
    () => generateExercise({ ...scaleParams(4, "two-fixed", "C"), pitchDomain: "chromatic" }, 1, RANGE),
    /sequenceType for the chromatic pitchDomain: two-fixed/,
  );
  assert.throws(
    () => generateExercise({ ...params(4, "chromatic"), pitchDomain: "scale" }, 1, RANGE),
    /sequenceType for the scale pitchDomain: chromatic/,
  );
  assert.throws(() => generateExercise(scaleParams(4, "scale", "C"), 1, { lowest: 60, highest: 71 }), /range too narrow for the C major scale/);
  assert.throws(() => generateExercise(scaleParams(4, "two-fixed", "C"), 1, { lowest: 60, highest: 64 }), /range too narrow for two-fixed/);
  assert.throws(() => generateExercise(scaleParams(4, "two-varying", "C"), 1, { lowest: 60, highest: 61 }), /range too narrow for two-varying/);
  assert.throws(() => generateExercise(scaleParams(4, "random", "C"), 1, { lowest: 61, highest: 61 }), /range too narrow for random/);
});

test("the chromatic domain's exercises are in C unless a key is given, and carry the key given", () => {
  assert.deepEqual(generateExercise(params(4, "chromatic"), 1, RANGE).key, majorKey("C"));
  const inG = generateExercise({ ...params(4, "chromatic"), key: "G" }, 1, RANGE);
  assert.deepEqual(inG.key, majorKey("G"));
  assert.deepEqual(inG.bars, generateExercise(params(4, "chromatic"), 1, RANGE).bars);
});

test("every bar of eighths in the two-pitch sequences carries both pitches, over many seeds, keys and ranges", () => {
  for (const type of ["two-fixed", "two-varying"] as SequenceType[]) {
    for (const key of KEYS) {
      for (const range of SCALE_RANGES) {
        for (const n of [2, 5, 8]) {
          for (const seed of SEEDS) {
            const phrase = generateExercise(scaleParams(n, type, key, "eighth"), seed, range);
            phrase.bars.forEach((bar, b) => {
              const heard = new Set(bar.map((note) => midiNumber(note.pitch!)));
              assert.equal(heard.size, 2, `${type} ${key} ${n} eighths seed ${seed} bar ${b}`);
            });
          }
        }
      }
    }
  }
});

/**
 * Series 2's and 3's exercises in C over the piano's start (C4 to G4) as the
 * generator gave them before every eighth bar carried both pitches
 * (session 27), each bar's MIDI pitches.
 */
const BEFORE: Record<string, string[]> = {
  "two-fixed half 1": ["67 60", "67 67", "67 60", "67 67"],
  "two-fixed quarter 2026": ["60 60 67 67", "60 60 67 67", "60 60 60 67", "60 60 60 60"],
  "two-fixed eighth 1": ["67 60 67 67 67 60 67 67", "60 67 60 60 60 60 60 60", "60 60 60 67 60 60 60 60", "67 67 60 60 67 67 67 60"],
  "two-varying half 7": ["62 62", "62 60", "60 60", "62 62"],
  "two-varying quarter 1": ["60 60 60 65", "60 60 65 60", "65 65 65 65", "65 65 65 65"],
  "two-varying eighth 1": ["60 60 60 65 60 60 65 60", "65 65 65 65 65 65 65 65", "65 60 65 65 65 65 60 60", "65 65 60 60 60 65 60 65"],
};

test("the same seed gives the two-pitch sequences the bars they gave before, but a one-pitch eighth bar's last note", () => {
  const range = { lowest: 60, highest: 67 };
  for (const [name, before] of Object.entries(BEFORE)) {
    const [type, rhythm, seed] = name.split(" ");
    const n = BASES[rhythm as Rhythm];
    const phrase = generateExercise(scaleParams(n, type as SequenceType, "C", rhythm as Rhythm), Number(seed), range);
    const bars = phrase.bars.map((bar) => bar.map((note) => midiNumber(note.pitch!)));
    before.forEach((was, b) => {
      const pitches = was.split(" ").map(Number);
      if (rhythm === "eighth" && new Set(pitches).size === 1) {
        assert.deepEqual(bars[b].slice(0, -1), pitches.slice(0, -1), `${name} bar ${b}`);
        assert.notEqual(bars[b][n - 1], pitches[n - 1], `${name} bar ${b} takes the other pitch last`);
      } else {
        assert.deepEqual(bars[b], pitches, `${name} bar ${b}`);
      }
    });
  }
  // Series 3's eighths, seed 1: the second bar drew one pitch and now ends on the other.
  const eighths = generateExercise(scaleParams(8, "two-varying", "C", "eighth"), 1, range);
  assert.deepEqual(
    eighths.bars[1].map((note) => midiNumber(note.pitch!)),
    [65, 65, 65, 65, 65, 65, 65, 60],
  );
});

test("paramsInWords names the scale domain's sequences, the scale's own and its random notes by their key", () => {
  assert.equal(paramsInWords(scaleParams(2, "two-fixed", "C", "half")), "tonic and fifth · 2 half notes");
  assert.equal(paramsInWords(scaleParams(8, "two-varying", "G", "eighth")), "two pitches · 8 beamed eighths");
  assert.equal(paramsInWords(scaleParams(4, "scale", "G")), "G major scale · 4 quarter notes");
  assert.equal(paramsInWords(scaleParams(4, "random", "Bb")), "Bb major random · 4 quarter notes");
  assert.equal(paramsInWords({ ...scaleParams(4, "random", "C"), key: undefined }), "C major random · 4 quarter notes");
});

/**
 * The first bar's MIDI pitch of the chromatic sequence over C4 to C6 for these
 * seeds, as the generator gave it before its pitches came from chromaticPitches
 * (session 31).
 */
const CHROMATIC_BEFORE: [number, number][] = [
  [1, 68],
  [7, 60],
  [42, 68],
  [2026, 66],
  [123456, 65],
];

test("the chromatic sequence gives the same bars as before for the same seed", () => {
  for (const [seed, start] of CHROMATIC_BEFORE) {
    for (const rhythm of RHYTHMS) {
      const phrase = generateExercise(params(BASES[rhythm], "chromatic", rhythm), seed, { lowest: 60, highest: 84 });
      assert.deepEqual(
        phrase.bars.map((bar) => midiNumber(bar[0].pitch!)),
        Array.from({ length: 12 }, (_, i) => start + i),
        `${rhythm} seed ${seed}`,
      );
    }
  }
});

/** A parameter set of the progression: in C major (the scale domain) or the chromatic scale. */
const octaveParams = (
  pitchDomain: ExerciseParams["pitchDomain"],
  sequenceType: SequenceType,
  notesPerMeasure: number,
  rhythm: Rhythm,
  rhythmType: ExerciseParams["rhythmType"] = "uniform",
): ExerciseParams => ({ notesPerMeasure, rhythm, pitchDomain, sequenceType, rhythmType, key: "C" });

const DOMAIN_NAMES = ["scale", "chromatic"] as const;
const C4_C6 = { lowest: 60, highest: 84 };
const G3_E5 = { lowest: 55, highest: 76 };
/** Each domain's octave from C4 as MIDI numbers: C major's eight, the chromatic thirteen. */
const OCTAVES: Record<(typeof DOMAIN_NAMES)[number], number[]> = {
  scale: [60, 62, 64, 65, 67, 69, 71, 72],
  chromatic: Array.from({ length: 13 }, (_, i) => 60 + i),
};
const FOUR_FOUR = { beats: 4, beatUnit: 4 };

/** The progression's parameters: each sequence, its notes a bar, rhythm and rhythm type. */
const PROGRESSION: [SequenceType, number, Rhythm, ExerciseParams["rhythmType"]][] = [
  ["scale", 1, "whole", "uniform"],
  ["scale", 2, "half", "uniform"],
  ["scale", 4, "quarter", "uniform"],
  ["distinct", 2, "half", "uniform"],
  ["distinct", 3, "quarter", "quarter-quarter-half"],
  ["distinct", 4, "quarter", "uniform"],
  ["whole-scale", 4, "quarter", "uniform"],
];

const barMidis = (phrase: Phrase) => phrase.bars.map((bar) => bar.map((note) => midiNumber(note.pitch!)));
const barValues = (phrase: Phrase) => phrase.bars.map((bar) => bar.map((note) => note.base));

test("scale climbs one pitch a bar up the octave from C4 in both domains, C major in eight bars and the chromatic thirteen in thirteen", () => {
  for (const domain of DOMAIN_NAMES) {
    for (const range of [C4_C6, G3_E5]) {
      for (const [n, rhythm] of [[1, "whole"], [2, "half"], [4, "quarter"]] as [number, Rhythm][]) {
        const where = `${domain} ${n} ${rhythm} ${JSON.stringify(range)}`;
        const phrase = generateExercise(octaveParams(domain, "scale", n, rhythm), 5, range);
        assert.deepEqual(phrase.time, FOUR_FOUR, where);
        assert.deepEqual(barMidis(phrase), OCTAVES[domain].map((midi) => Array(n).fill(midi)), where);
        assert.ok(phrase.bars.flat().every((note) => note.base === BASES[rhythm] && note.pitch!.alter >= 0), where);
      }
    }
  }
  // From the lowest tonic whose octave is in range: C3 where the range reaches down to it.
  const low = generateExercise(octaveParams("chromatic", "scale", 1, "whole"), 5, { lowest: 48, highest: 72 });
  assert.deepEqual(barMidis(low).map((bar) => bar[0]), OCTAVES.chromatic.map((midi) => midi - 12));
});

test("whole-scale is the octave in bars of four quarters: C major's eight in two bars, the chromatic thirteen in four, the upper C a whole note", () => {
  for (const range of [C4_C6, G3_E5]) {
    const major = generateExercise(octaveParams("scale", "whole-scale", 4, "quarter"), 5, range);
    assert.deepEqual(barMidis(major), [
      [60, 62, 64, 65],
      [67, 69, 71, 72],
    ]);
    assert.deepEqual(barValues(major), [
      [4, 4, 4, 4],
      [4, 4, 4, 4],
    ]);
    const chromatic = generateExercise(octaveParams("chromatic", "whole-scale", 4, "quarter"), 5, range);
    assert.deepEqual(barMidis(chromatic), [[60, 61, 62, 63], [64, 65, 66, 67], [68, 69, 70, 71], [72]]);
    assert.deepEqual(barValues(chromatic), [[4, 4, 4, 4], [4, 4, 4, 4], [4, 4, 4, 4], [1]]);
    assert.deepEqual(chromatic.time, FOUR_FOUR);
  }
});

test("distinct gives four bars, each of different pitches of the octave, over many seeds, with two, three and four notes", () => {
  const counts: [number, Rhythm, ExerciseParams["rhythmType"]][] = [
    [2, "half", "uniform"],
    [3, "quarter", "quarter-quarter-half"],
    [4, "quarter", "uniform"],
  ];
  for (const domain of DOMAIN_NAMES) {
    for (const range of [C4_C6, G3_E5]) {
      for (const [n, rhythm, rhythmType] of counts) {
        const drawn = new Set<string>();
        for (const seed of SEEDS) {
          const where = `${domain} ${n} ${JSON.stringify(range)} seed ${seed}`;
          const phrase = generateExercise(octaveParams(domain, "distinct", n, rhythm, rhythmType), seed, range);
          assert.equal(phrase.bars.length, 4, where);
          for (const bar of barMidis(phrase)) {
            assert.equal(bar.length, n, where);
            assert.equal(new Set(bar).size, n, `no pitch repeated in a bar: ${where}`);
            assert.ok(bar.every((midi) => OCTAVES[domain].includes(midi)), `of the octave: ${where}`);
          }
          drawn.add(JSON.stringify(barMidis(phrase)));
        }
        assert.ok(drawn.size > 1, `varies with the seed: ${domain} ${n}`);
      }
    }
  }
});

test("quarter-quarter-half makes every bar 4/4 of a quarter, a quarter and a half", () => {
  for (const domain of DOMAIN_NAMES) {
    for (const type of ["scale", "distinct"] as SequenceType[]) {
      const phrase = generateExercise(octaveParams(domain, type, 3, "quarter", "quarter-quarter-half"), 9, C4_C6);
      assert.deepEqual(phrase.time, FOUR_FOUR, `${domain} ${type}`);
      for (const bar of phrase.bars) assert.deepEqual(bar.map((note) => note.base), [4, 4, 2], `${domain} ${type}`);
    }
  }
});

test("every bar of the progression's parameters adds up to 4/4, and the same seed gives the same phrase", () => {
  for (const domain of DOMAIN_NAMES) {
    for (const [type, n, rhythm, rhythmType] of PROGRESSION) {
      for (const seed of SEEDS.slice(0, 40)) {
        const where = `${domain} ${type} ${n} ${rhythm} seed ${seed}`;
        const p = octaveParams(domain, type, n, rhythm, rhythmType);
        const phrase = generateExercise(p, seed, C4_C6);
        assert.deepEqual(phrase.time, FOUR_FOUR, where);
        for (const bar of phrase.bars) {
          assert.deepEqual(bar.map(noteDuration).reduce(add, duration(0, 1)), barLength(phrase.time), where);
        }
        assert.deepEqual(generateExercise(p, seed, C4_C6), phrase, where);
      }
    }
  }
});

test("the progression's parameters name what they do not take, and a range with no octave", () => {
  const refused: [ExerciseParams, RegExp][] = [
    [octaveParams("scale", "distinct", 4, "quarter", "quarter-quarter-half"), /quarter-quarter-half for 4 quarter notes/],
    [octaveParams("chromatic", "scale", 3, "half", "quarter-quarter-half"), /quarter-quarter-half for 3 half notes/],
    [octaveParams("chromatic", "whole-scale", 2, "half"), /whole-scale/],
    [octaveParams("scale", "whole-scale", 4, "eighth"), /whole-scale/],
    [octaveParams("scale", "whole-scale", 3, "quarter", "quarter-quarter-half"), /whole-scale/],
  ];
  for (const [p, name] of refused) {
    assert.throws(() => generateExercise(p, 1, C4_C6), (e: unknown) => e instanceof RangeError && name.test(e.message), name.source);
  }
  for (const type of ["scale", "distinct", "whole-scale"] as SequenceType[]) {
    assert.throws(
      () => generateExercise(octaveParams("scale", type, 4, "quarter"), 1, { lowest: 60, highest: 71 }),
      /range too narrow for the C major scale's octave: 60 to 71/,
    );
    assert.throws(
      () => generateExercise(octaveParams("chromatic", type, 4, "quarter"), 1, { lowest: 61, highest: 72 }),
      /range too narrow for the chromatic scale's octave: 61 to 72/,
    );
  }
});

test("paramsInWords names the octave's sequences by their scale, and the three-note rhythm as quarter, quarter, half", () => {
  assert.equal(paramsInWords(octaveParams("scale", "scale", 1, "whole")), "C major scale · 1 whole note");
  assert.equal(paramsInWords(octaveParams("chromatic", "scale", 2, "half")), "chromatic scale · 2 half notes");
  assert.equal(paramsInWords(octaveParams("scale", "distinct", 4, "quarter")), "different pitches of the C major scale · 4 quarter notes");
  assert.equal(
    paramsInWords(octaveParams("chromatic", "distinct", 3, "quarter", "quarter-quarter-half")),
    "different pitches of the chromatic scale · quarter, quarter, half",
  );
  assert.equal(paramsInWords(octaveParams("scale", "whole-scale", 4, "quarter")), "the whole C major scale · 4 quarter notes");
  assert.equal(paramsInWords(octaveParams("chromatic", "whole-scale", 4, "quarter")), "the whole chromatic scale · 4 quarter notes");
});
/** Each patterned rhythm type's bars, in LilyPond: exactly those a run of seeds meets. */
const PATTERNS: Record<string, string[]> = {
  eighths: ["c8 c8 c8 c8 c8 c8 c8 c8", "c4 c8 c8 c4 c8 c8", "c8 c8 c4 c8 c8 c4"],
  rests: ["c4 c4 c4 c8 r8", "r8 c8 c4 c4 c4", "c8 c8 r4 c4 c4"],
  dotted: ["c4. c8 c4 c4", "c4 c4 c4. c8", "c4. c8 c4. c8", "c4 c4. c8 c4"],
  sixteenths: ["c16 c16 c16 c16 c4 c4 c4", "c8. c16 c4 c8. c16 c4", "c4 c8 c16 c16 c4 c4"],
  syncopated: ["c4 c8 c8~ c8 c8 c4", "c8 c8~ c8 c8 c4 c4", "c4 c4 c8 c8~ c8 c8"],
};
const PATTERNED = Object.keys(PATTERNS) as ExerciseParams["rhythmType"][];
/** A bar's rhythm in LilyPond, every pitch written c. */
const barRhythm = (bar: Phrase["bars"][number]) =>
  bar.map((n) => `${n.pitch ? "c" : "r"}${n.base}${".".repeat(n.dots)}${n.tie ? "~" : ""}`).join(" ");

test("each patterned rhythm type's bars are 4/4, exactly its patterns over many seeds, the same for the same seed", () => {
  for (const domain of DOMAIN_NAMES) {
    for (const rhythmType of PATTERNED) {
      const met = new Set<string>();
      for (const seed of SEEDS) {
        const where = `${domain} ${rhythmType} seed ${seed}`;
        const p = octaveParams(domain, "distinct", 4, "quarter", rhythmType);
        const phrase = generateExercise(p, seed, C4_C6);
        assert.deepEqual(phrase.time, FOUR_FOUR, where);
        assert.equal(phrase.bars.length, 4, where);
        for (const bar of phrase.bars) {
          assert.deepEqual(bar.map(noteDuration).reduce(add, duration(0, 1)), barLength(phrase.time), where);
          met.add(barRhythm(bar));
        }
        assert.deepEqual(generateExercise(p, seed, C4_C6), phrase, where);
      }
      assert.deepEqual([...met].sort(), [...PATTERNS[rhythmType]].sort(), `${domain} ${rhythmType}`);
    }
  }
});

test("a patterned bar's notes take four different pitches of the octave in turn, a tied note and the next one pitch", () => {
  for (const domain of DOMAIN_NAMES) {
    for (const range of [C4_C6, G3_E5]) {
      for (const rhythmType of PATTERNED) {
        for (const seed of SEEDS.slice(0, 60)) {
          const where = `${domain} ${rhythmType} ${JSON.stringify(range)} seed ${seed}`;
          const phrase = generateExercise(octaveParams(domain, "distinct", 4, "quarter", rhythmType), seed, range);
          for (const bar of phrase.bars) {
            bar.forEach((n, i) => {
              if (n.tie) assert.equal(midiNumber(bar[i + 1].pitch!), midiNumber(n.pitch!), `tied: ${where}`);
            });
            // The attacks: each pitched note but the one a tie carries on.
            const attacks = bar.filter((n, i) => n.pitch && !bar[i - 1]?.tie).map((n) => midiNumber(n.pitch!));
            assert.ok(attacks.every((midi) => OCTAVES[domain].includes(midi)), `of the octave: ${where}`);
            assert.ok(attacks.every((midi) => midi >= range.lowest && midi <= range.highest), `in range: ${where}`);
            assert.equal(new Set(attacks).size, 4, `four different pitches: ${where}`);
            assert.equal(new Set(attacks.slice(0, 4)).size, 4, `the first four different: ${where}`);
            attacks.slice(4).forEach((midi, i) => assert.equal(midi, attacks[i], `in turn: ${where}`));
          }
        }
      }
    }
  }
});

test("a patterned rhythm type takes four quarter notes, and not the whole scale", () => {
  for (const rhythmType of PATTERNED) {
    const refused: [ExerciseParams, RegExp][] = [
      [octaveParams("scale", "distinct", 3, "quarter", rhythmType), new RegExp(`${rhythmType} for 3 quarter notes: it takes 4`)],
      [octaveParams("scale", "distinct", 4, "half", rhythmType), new RegExp(`${rhythmType} for 4 half notes: it takes 4`)],
      [octaveParams("chromatic", "whole-scale", 4, "quarter", rhythmType), /whole-scale/],
    ];
    for (const [p, name] of refused) {
      assert.throws(() => generateExercise(p, 1, C4_C6), (e: unknown) => e instanceof RangeError && name.test(e.message), name.source);
    }
  }
});

test("paramsInWords names each patterned rhythm type", () => {
  const words = (rhythmType: ExerciseParams["rhythmType"]) => paramsInWords(octaveParams("scale", "distinct", 4, "quarter", rhythmType));
  assert.equal(words("eighths"), "different pitches of the C major scale · eighths");
  assert.equal(words("rests"), "different pitches of the C major scale · with rests");
  assert.equal(words("dotted"), "different pitches of the C major scale · dotted rhythms");
  assert.equal(words("sixteenths"), "different pitches of the C major scale · sixteenths");
  assert.equal(paramsInWords(octaveParams("chromatic", "distinct", 4, "quarter", "syncopated")), "different pitches of the chromatic scale · syncopation");
});
