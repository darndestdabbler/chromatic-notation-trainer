import { test } from "node:test";
import assert from "node:assert/strict";
import { fretboardSvg, fretPosition, MARK_COLOUR } from "../../src/instruments/fretboard.ts";

/** GDAE, the mandolin's and the violin's tuning. */
const GDAE = [55, 62, 69, 76];
const FRETS = 12;

/** The marks an SVG draws: string, fret, centre and whether filled. */
function marks(svg: string) {
  return [...svg.matchAll(/<circle data-string="(\d+)" data-fret="(\d+)" cx="([-\d.]+)" cy="([-\d.]+)"[^>]*fill="([^"]+)"/g)].map(
    (m) => ({ string: Number(m[1]), fret: Number(m[2]), x: Number(m[3]), y: Number(m[4]), filled: m[5] !== "none" }),
  );
}

/** The strings' lines, by their y, top to bottom, and the vertical lines' x, left to right. */
function lines(svg: string) {
  const all = [...svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)].map((m) =>
    m.slice(1, 5).map(Number),
  );
  return {
    strings: all.filter(([, y1, , y2]) => y1 === y2).map(([, y]) => y),
    frets: all.filter(([x1, , x2]) => x1 === x2).map(([x]) => x),
  };
}

test("fretPosition chooses the lowest fret: the highest string that reaches the pitch", () => {
  assert.deepEqual(fretPosition(GDAE, FRETS, 62), { string: 1, fret: 0 }); // D4, the open D, not the G string's 7th fret
  assert.deepEqual(fretPosition(GDAE, FRETS, 67), { string: 1, fret: 5 }); // G4 on the D string
  assert.deepEqual(fretPosition(GDAE, FRETS, 61), { string: 0, fret: 6 }); // C#4, below the open D
  assert.deepEqual(fretPosition(GDAE, FRETS, 88), { string: 3, fret: 12 });
});

test("fretPosition throws a RangeError for a pitch below the lowest string or past the last fret", () => {
  for (const written of [54, 89]) {
    assert.throws(
      () => fretPosition(GDAE, FRETS, written),
      (e: unknown) => e instanceof RangeError && e.message.includes(String(written)),
    );
  }
  assert.throws(() => fretboardSvg(GDAE, FRETS, 54), RangeError);
});

test("fretboardSvg draws one string a line, the highest on top, the nut and each fret", () => {
  const svg = fretboardSvg(GDAE, FRETS, 62);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">.*<\/svg>$/);
  const { strings, frets } = lines(svg);
  assert.equal(strings.length, 4);
  assert.deepEqual([...strings].sort((a, b) => b - a), strings, "the low G string is drawn lowest");
  assert.equal(frets.length, FRETS + 1);
});

test("fretboardSvg names each string at the nut, low to high from the bottom", () => {
  const names = [...fretboardSvg(GDAE, FRETS, 62).matchAll(/<text x="[^"]+" y="([\d.]+)"[^>]*>([^<]+)<\/text>/g)]
    .map((m) => ({ y: Number(m[1]), name: m[2] }))
    .sort((a, b) => b.y - a.y);
  assert.deepEqual(
    names.map((n) => n.name),
    ["G", "D", "A", "E"],
  );
});

test("fretboardSvg marks each open string hollow, on its own string, before the nut", () => {
  for (const [string, open] of GDAE.entries()) {
    const svg = fretboardSvg(GDAE, FRETS, open);
    const drawn = marks(svg);
    assert.equal(drawn.length, 1, `open ${open}`);
    assert.deepEqual([drawn[0].string, drawn[0].fret, drawn[0].filled], [string, 0, false], `open ${open}`);
    assert.equal(drawn[0].y, lines(svg).strings[string], `open ${open} sits on its string`);
    assert.ok(drawn[0].x < Math.min(...lines(svg).frets), `open ${open} sits before the nut`);
  }
});

test("fretboardSvg marks a stopped note on each string, filled, between its fret and the one before", () => {
  for (const [string, fret, written] of [
    [0, 4, 59], // B3 on the G string
    [1, 5, 67], // G4 on the D string
    [2, 3, 72], // C5 on the A string
    [3, 7, 83], // B5 on the E string
  ]) {
    const svg = fretboardSvg(GDAE, FRETS, written);
    const [mark] = marks(svg);
    assert.deepEqual([mark.string, mark.fret, mark.filled], [string, fret, true], `written ${written}`);
    assert.match(svg, new RegExp(`fill="${MARK_COLOUR}"`));
    const { strings, frets } = lines(svg);
    assert.equal(mark.y, strings[string], `written ${written} sits on its string`);
    const xs = [...frets].sort((a, b) => a - b);
    assert.ok(mark.x > xs[fret - 1] && mark.x < xs[fret], `written ${written} sits behind fret ${fret}`);
  }
});
