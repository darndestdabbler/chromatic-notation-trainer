import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadNotation, NotationError } from "../../src/index.ts";
import { ruleMatches } from "../../src/pack/notation.ts";
import { PACKS } from "../packs.ts";

const fixtures = join(import.meta.dirname, "..", "..", "fixtures");
const kite = (): Record<string, any> =>
  JSON.parse(readFileSync(join(fixtures, "kite-4-369-config.json"), "utf8"));

/** Kite with the ledger template at C it carried before Configurator session 89, for the tests of a template's fields. */
const kiteWithLedger = (): Record<string, any> => {
  const config = kite();
  config.ledgers.templates = [{ semiWithinOctave: 0, triggerPCs: [0, 1, 2], triggerMode: "override" }];
  return config;
};

/** Sets (or, with `undefined`, deletes) the value at a dotted path. */
function setAt(config: Record<string, any>, path: string, value: unknown): Record<string, any> {
  const keys = path.split(".");
  let node = config;
  for (const key of keys.slice(0, -1)) node = node[key];
  const last = keys[keys.length - 1];
  if (value === undefined) delete node[last];
  else node[last] = value;
  return config;
}

function fieldOf(config: unknown): string {
  try {
    loadNotation(config);
  } catch (error) {
    assert.ok(error instanceof NotationError, `threw ${error}`);
    return error.field;
  }
  assert.fail("loadNotation accepted the config");
}

test("loadNotation reads the Kite fixture", () => {
  const notation = loadNotation(kite());
  assert.deepEqual(notation.staff, {
    semitonePattern: [3, 6, 9],
    midpoint: 12,
    semitonesPerStaffSpace: 3,
  });
  assert.deepEqual(Object.keys(notation.shapes).sort(), ["kite-down", "kite-up"]);
  assert.equal(notation.shapes["kite-up"].semitoneHeight, 4);
  assert.deepEqual(notation.shapes["kite-up"].anchors.crotchetUp, { x: 0, y: -166.6683 });
  assert.ok(notation.shapes["kite-down"].svgHollowPath);
  assert.equal(notation.durations.representationMode, "repeat");
  assert.equal(notation.durations.repeatCounts.minim, 2);
  assert.deepEqual(
    notation.noteheadRules.map((r) => r.priority),
    [0, 1, 2, 3, 4],
  );
  assert.deepEqual(notation.ledgers.templates, []);
});

test("loadNotation reads the Oval-4-369 fixture, keeping default shapes the pack does not define", () => {
  const notation = loadNotation(
    JSON.parse(readFileSync(join(fixtures, "packs", "oval-4-369", "oval-4-369-config.json"), "utf8")),
  );
  assert.deepEqual(Object.keys(notation.shapes), ["oval-4-narrow-split", "oval-4-narrow-backslash"]);
  assert.equal(notation.shapes["oval-4-narrow-split"].semitoneHeight, 4.2533);
  assert.deepEqual(notation.staff.semitonePattern, [3, 6, 9]);
  assert.deepEqual(
    notation.durations.definitions.map((d) => [d.name, d.defaultShape]),
    [
      ["crotchet", "crotchet-minim"],
      ["minim", "crotchet-minim"],
      ["semibreve", "semibreve"],
      ["breve", "breve"],
    ],
  );
});

test("loadNotation gives repeat mode the engine's fixed counts, reading no config's repeatCounts", () => {
  const oval3 = loadNotation(
    JSON.parse(readFileSync(join(fixtures, "packs", "oval-3-3579", "oval-3-3579-config.json"), "utf8")),
  );
  assert.equal(oval3.durations.representationMode, "repeat");
  assert.deepEqual(oval3.durations.repeatCounts, { minim: 2, semibreve: 4, breve: 8 });
  const own = loadNotation(setAt(kite(), "durations.repeatCounts", { minim: 3, semibreve: 8 }));
  assert.deepEqual(own.durations.repeatCounts, { minim: 2, semibreve: 4, breve: 8 });
  const shape = loadNotation(setAt(kite(), "durations.representationMode", "shape"));
  assert.deepEqual(shape.durations.repeatCounts, {});
});

test("loadNotation reads durations.repeatOverlap, 1/3 when unset, and not the retired multinotePadding", () => {
  const oval3 = loadNotation(
    JSON.parse(readFileSync(join(fixtures, "packs", "oval-3-3579", "oval-3-3579-config.json"), "utf8")),
  );
  assert.equal(oval3.durations.repeatOverlap, 1 / 3);
  assert.equal(loadNotation(kite()).durations.repeatOverlap, 1 / 3);
  assert.equal(loadNotation(setAt(kite(), "engine.multinotePadding", 3)).durations.repeatOverlap, 1 / 3);
  assert.equal(loadNotation(setAt(kite(), "durations.repeatOverlap", 0.25)).durations.repeatOverlap, 0.25);
  assert.equal(loadNotation(setAt(kite(), "durations.repeatOverlap", 0)).durations.repeatOverlap, 0);
  for (const bad of [-0.1, 1, "0.5"]) {
    assert.equal(fieldOf(setAt(kite(), "durations.repeatOverlap", bad)), "durations.repeatOverlap", String(bad));
  }
});

test("loadNotation reads none of the retired line settings, malformed or not", () => {
  const expected = loadNotation(kite());
  const saved: [string, unknown][] = [
    ["staff.lineDefaults", { thicknessPct: 20, style: "solid", color: "#000000" }],
    ["ledgers.lineDefaults", { thicknessPct: 40, widthMultiplier: 2, style: "solid", color: "#000000", roundedEnds: true }],
    ["staff.lineDefaults", "thick"],
    ["staff.lineOverrides", "bad"],
    ["ledgers.lineDefaults", null],
    ["ledgers.lineOverrides", { "0": { thicknessPct: "x" } }],
  ];
  for (const [path, value] of saved) {
    assert.deepEqual(loadNotation(setAt(kite(), path, value)), expected, path);
  }
});

test("loadNotation reads a shape's reference point, and leaves it out when the shape has none", () => {
  const oval3 = loadNotation(
    JSON.parse(readFileSync(join(fixtures, "packs", "oval-3-3579", "oval-3-3579-config.json"), "utf8")),
  );
  assert.deepEqual(oval3.shapes["oval-3-narrow-split"].reference, { x: 0, y: -50 });
  const notation = loadNotation(kite());
  assert.ok(!("reference" in notation.shapes["kite-up"]));
  assert.ok(!("reference" in notation.shapes["kite-down"]));
  assert.equal(fieldOf(setAt(kite(), "shapes.kite-up.reference", { x: 0, y: "-50" })), "shapes.kite-up.reference.y");
});

/** Kite with a middle and a side set of anchors on both its shapes. */
const kiteWithBoth = (): Record<string, any> => {
  const config = kite();
  for (const shape of Object.values<any>(config.shapes)) {
    shape.anchorsPlace = "middle";
    shape.otherAnchors = { crotchetUp: { x: 170, y: -20 }, crotchetDown: { x: -170, y: 20 } };
  }
  return config;
};

test("loadNotation reads both sets of a shape's anchors, and one set alone as before", () => {
  const both = loadNotation(kiteWithBoth());
  const { anchors, anchorsPlace, otherAnchors } = both.shapes["kite-up"];
  assert.deepEqual(anchors, loadNotation(kite()).shapes["kite-up"].anchors);
  assert.equal(anchorsPlace, "middle");
  assert.deepEqual(otherAnchors, { crotchetUp: { x: 170, y: -20 }, crotchetDown: { x: -170, y: 20 } });
  assert.deepEqual(both.stems, { own: "middle", choosable: true });

  const alone = kite();
  for (const shape of Object.values<any>(alone.shapes)) {
    delete shape.anchorsPlace;
    delete shape.otherAnchors;
  }
  const one = loadNotation(alone);
  assert.ok(!("anchorsPlace" in one.shapes["kite-up"]));
  assert.ok(!("otherAnchors" in one.shapes["kite-up"]));
  assert.deepEqual(one.stems, { own: null, choosable: false });
  for (const shape of Object.values<any>(alone.shapes)) shape.anchorsPlace = "side";
  assert.deepEqual(loadNotation(alone).stems, { own: "side", choosable: false });
});

test("loadNotation refuses anchors at no known place, and other anchors with no place or a point missing", () => {
  const at = "shapes.kite-up";
  assert.equal(fieldOf(setAt(kiteWithBoth(), `${at}.anchorsPlace`, "top")), `${at}.anchorsPlace`);
  assert.equal(fieldOf(setAt(kiteWithBoth(), `${at}.anchorsPlace`, undefined)), `${at}.anchorsPlace`);
  for (const point of ["crotchetUp", "crotchetDown"]) {
    const field = `${at}.otherAnchors.${point}`;
    assert.equal(fieldOf(setAt(kiteWithBoth(), field, undefined)), field);
  }
});

test("loadNotation lets the stem's place be chosen only when every shape a head resolves to has both sets", () => {
  assert.equal(loadNotation(setAt(kiteWithBoth(), "shapes.kite-up.otherAnchors", undefined)).stems.choosable, false);
  // A shape no head resolves to does not count.
  const unused = kiteWithBoth();
  unused.shapes.unused = { ...unused.shapes["kite-up"] };
  delete unused.shapes.unused.otherAnchors;
  delete unused.shapes.unused.anchorsPlace;
  assert.deepEqual(loadNotation(unused).stems, { own: "middle", choosable: true });
});

test("ruleMatches holds a rule to its pitch classes and durations", () => {
  const rule = (pitchClasses: "all" | number[], durations: "all" | string[]) => ({
    name: "r",
    priority: 0,
    match: { pitchClasses, durations },
    apply: {},
  });
  assert.ok(ruleMatches(rule("all", "all"), 3, "minim"));
  assert.ok(ruleMatches(rule([3], ["minim"]), 3, "minim"));
  assert.ok(!ruleMatches(rule([4], "all"), 3, "minim"));
  assert.ok(!ruleMatches(rule("all", ["crotchet"]), 3, "minim"));
});

test("loadNotation reads past engine.stemsBehindHeads and engine.falseHollowColor", () => {
  const plain = setAt(setAt(kite(), "engine.stemsBehindHeads", undefined), "engine.falseHollowColor", undefined);
  for (const [field, value] of [["stemsBehindHeads", true], ["stemsBehindHeads", false], ["falseHollowColor", "#fffff0"]] as const) {
    assert.deepEqual(loadNotation(setAt(kite(), `engine.${field}`, value)), loadNotation(plain), field);
  }
});

test("loadNotation sorts noteheadRules by priority", () => {
  const config = kite();
  config.noteheadRules.reverse();
  assert.deepEqual(
    loadNotation(config).noteheadRules.map((r) => r.priority),
    [0, 1, 2, 3, 4],
  );
});

test("SOURCES.json records the copied file and the commit it came from", () => {
  const sources = JSON.parse(readFileSync(join(fixtures, "SOURCES.json"), "utf8"));
  assert.match(sources.configurator.commit, /^[0-9a-f]{40}$/);
  assert.equal(
    sources.configurator.files["kite-4-369-config.json"],
    "cnb/fixtures/kite-4-369-config.json",
  );
});

test("loadNotation names each missing field", () => {
  const required = [
    "version",
    "shapes",
    "shapes.kite-up.svgPath",
    "shapes.kite-up.naturalWidth",
    "shapes.kite-up.naturalHeight",
    "shapes.kite-up.semitoneHeight",
    "shapes.kite-up.anchors",
    "shapes.kite-up.anchors.crotchetUp",
    "shapes.kite-down.anchors.crotchetDown",
    "staff",
    "staff.semitonePattern",
    "staff.midpoint",
    "staff.semitonesPerStaffSpace",
    "ledgers",
    "ledgers.templates",
    "ledgers.proximityRule",
    "noteheadRules",
    "durations",
    "durations.representationMode",
    "durations.definitions",
  ];
  for (const path of required) {
    assert.equal(fieldOf(setAt(kite(), path, undefined)), path, `removing ${path}`);
  }
});

test("loadNotation names the field inside a list", () => {
  const config = kite();
  delete config.noteheadRules[2].match.pitchClasses;
  assert.equal(fieldOf(config), "noteheadRules[2].match.pitchClasses");
  const ledger = kiteWithLedger();
  delete ledger.ledgers.templates[0].triggerPCs;
  assert.equal(fieldOf(ledger), "ledgers.templates[0].triggerPCs");
  const duration = kite();
  delete duration.durations.definitions[1].hasStem;
  assert.equal(fieldOf(duration), "durations.definitions[1].hasStem");
});

test("loadNotation names a field of the wrong type", () => {
  assert.equal(fieldOf(setAt(kite(), "staff.midpoint", "12")), "staff.midpoint");
  assert.equal(fieldOf(setAt(kite(), "staff.semitonePattern", [3, "6"])), "staff.semitonePattern[1]");
  assert.equal(fieldOf(setAt(kite(), "pitchAxis", { enabled: "true" })), "pitchAxis.enabled");
  assert.equal(fieldOf(setAt(kite(), "pitchAxis", "on")), "pitchAxis");
  assert.equal(fieldOf(null), "config");
});

test("loadNotation names each unsupported field", () => {
  const cases: [string, unknown, string][] = [
    ["version", "2.0", "version"],
    ["palette", { colors: ["#000000"] }, "palette"],
    ["pitchAxis", { enabled: true }, "pitchAxis.enabled"],
    ["durations.representationMode", "stack", "durations.representationMode"],
    ["staff.semitonePattern", [], "staff.semitonePattern"],
  ];
  for (const [path, value, field] of cases) {
    assert.equal(fieldOf(setAt(kite(), path, value)), field, `${path} = ${JSON.stringify(value)}`);
  }
  const mode = kiteWithLedger();
  mode.ledgers.templates[0].triggerMode = "always";
  assert.equal(fieldOf(mode), "ledgers.templates[0].triggerMode");
  const shape = kite();
  shape.noteheadRules[3].apply.shape = "oval";
  assert.equal(fieldOf(shape), "noteheadRules[3].apply.shape");
  const crotchet = kite();
  crotchet.durations.definitions = crotchet.durations.definitions.slice(1);
  assert.equal(fieldOf(crotchet), "durations.definitions");
});

test("loadNotation accepts a disabled pitchAxis", () => {
  assert.ok(loadNotation(setAt(kite(), "pitchAxis", { enabled: false })));
});

const pack = (name: string): Record<string, any> =>
  JSON.parse(readFileSync(join(fixtures, "packs", name, `${name}-config.json`), "utf8"));

const NO_CLEF = { enabled: false, kind: null, semitoneHeight: null, paddingH: 12 };
const SEPARATOR = { enabled: true, color: "#ffd42a", thicknessPct: 160, extentSemis: 12 };
const SIGNATURE = {
  style: "notehead-chords",
  rule: "scale-from-tonic",
  tonicOctave: null,
  separator: SEPARATOR,
  paddingH: 12,
};

test("loadNotation reads each bundled pack's clef and key signature as its config gives them", () => {
  const dozenal = { enabled: true, kind: "dozenal", semitoneHeight: null, paddingH: 12 };
  for (const name of PACKS) {
    const notation = loadNotation(pack(name));
    assert.deepEqual(notation.clef, dozenal, `${name}'s clef`);
    assert.deepEqual(notation.keySignature, { enabled: true, ...SIGNATURE }, `${name}'s key signature`);
  }
  // A config with neither has both off.
  const neither = loadNotation(setAt(setAt(kite(), "clef", undefined), "keys", undefined));
  assert.deepEqual(neither.clef, NO_CLEF);
  assert.deepEqual(neither.keySignature, { enabled: false, ...SIGNATURE });
});

test("loadNotation reads a key signature on only when keys are on too", () => {
  const config = setAt(pack("oval-4-369"), "keys.enabled", false);
  assert.equal(loadNotation(config).keySignature.enabled, false);
});

test("loadNotation reads a clef's height, gutter and a key signature's separator and tonic octave", () => {
  const clef = setAt(setAt(pack("oval-3-3579"), "clef.glyphs.dozenal.semitoneHeight", 9), "clef.gutter.paddingH", 24);
  assert.deepEqual(loadNotation(clef).clef, { enabled: true, kind: "dozenal", semitoneHeight: 9, paddingH: 24 });
  const config = pack("oval-4-369");
  config.keys.keySignature.separator = { enabled: false, color: "#000000", thicknessPct: 80, extentSemis: 6 };
  config.keys.keySignature.placement.tonicOctave = 1;
  const signature = loadNotation(config).keySignature;
  assert.deepEqual(signature.separator, { enabled: false, color: "#000000", thicknessPct: 80, extentSemis: 6 });
  assert.equal(signature.tonicOctave, 1);
});

test("loadNotation refuses a clef kind and a key signature style it does not draw, naming the field", () => {
  assert.equal(
    fieldOf(setAt(pack("oval-3-3579"), "clef.glyphs.dozenal.kind", "glyph")),
    "clef.glyphs.dozenal.kind",
  );
  assert.equal(fieldOf(setAt(pack("oval-3-3579"), "clef.active", "treble")), "clef.active");
  assert.equal(
    fieldOf(setAt(pack("oval-4-369"), "keys.keySignature.style", "accidentals")),
    "keys.keySignature.style",
  );
  assert.equal(
    fieldOf(setAt(pack("oval-4-369"), "keys.keySignature.placement.rule", "fifths")),
    "keys.keySignature.placement.rule",
  );
  assert.equal(fieldOf(setAt(pack("oval-4-369"), "clef.active", undefined)), "clef.active");
});

const LINE_DEFAULTS = { reveal: "group", floating: "next-group", gapLedgersHold: true, lineStyle: "staff" };

test("loadNotation reads each bundled pack's staff extensions: the octave pattern with the defaults", () => {
  for (const name of PACKS) {
    const { templates, proximityRule, ...rest } = loadNotation(pack(name)).ledgers;
    assert.deepEqual(rest, { beyondStaff: "octave-pattern", ...LINE_DEFAULTS }, name);
  }
});

test("loadNotation gives a config without the staff extensions' fields their defaults", () => {
  const config = kite();
  for (const field of ["beyondStaff", "reveal", "floating", "gapLedgersHold", "lineStyle"]) delete config.ledgers[field];
  const { templates, proximityRule, ...rest } = loadNotation(config).ledgers;
  assert.deepEqual(rest, { beyondStaff: "ledgers", ...LINE_DEFAULTS });
});

test("loadNotation reads the staff extensions' settings and a custom line style as given", () => {
  const custom = { thickness: 0.15, color: "#1a1a1a", length: 2.5, join: false };
  const config = kite();
  Object.assign(config.ledgers, { reveal: "line", floating: "wait", gapLedgersHold: false, lineStyle: custom });
  const { ledgers } = loadNotation(config);
  assert.equal(ledgers.reveal, "line");
  assert.equal(ledgers.floating, "wait");
  assert.equal(ledgers.gapLedgersHold, false);
  assert.deepEqual(ledgers.lineStyle, custom);
  assert.equal(loadNotation(setAt(kite(), "ledgers.lineStyle", "ledgers")).ledgers.lineStyle, "ledgers");
});

test("loadNotation refuses each bad staff-extension value, naming the field and the value", () => {
  const custom = () => ({ thickness: 0.15, color: "#1a1a1a", length: 2.5, join: false });
  const cases: [string, unknown, string, string][] = [
    ["ledgers.beyondStaff", "octave-groups", "ledgers.beyondStaff", '"octave-groups"'],
    ["ledgers.beyondStaff", "none", "ledgers.beyondStaff", '"none"'],
    ["ledgers.reveal", "all", "ledgers.reveal", '"all"'],
    ["ledgers.floating", "never", "ledgers.floating", '"never"'],
    ["ledgers.gapLedgersHold", "yes", "ledgers.gapLedgersHold", '"yes"'],
    ["ledgers.lineStyle", "dashed", "ledgers.lineStyle", '"dashed"'],
    ["ledgers.lineStyle", { ...custom(), thickness: 0 }, "ledgers.lineStyle.thickness", "0"],
    ["ledgers.lineStyle", { ...custom(), length: "2" }, "ledgers.lineStyle.length", '"2"'],
    ["ledgers.lineStyle", { ...custom(), color: "black" }, "ledgers.lineStyle.color", '"black"'],
    ["ledgers.lineStyle", { ...custom(), join: 1 }, "ledgers.lineStyle.join", "1"],
  ];
  for (const [path, value, field, shown] of cases) {
    const what = `${path} = ${JSON.stringify(value)}`;
    assert.throws(
      () => loadNotation(setAt(kite(), path, value)),
      (error: unknown) => error instanceof NotationError && error.field === field && error.message.includes(shown),
      what,
    );
  }
  for (const missing of ["thickness", "color", "length", "join"]) {
    const style: Record<string, unknown> = custom();
    delete style[missing];
    assert.equal(fieldOf(setAt(kite(), "ledgers.lineStyle", style)), `ledgers.lineStyle.${missing}`, missing);
  }
});
