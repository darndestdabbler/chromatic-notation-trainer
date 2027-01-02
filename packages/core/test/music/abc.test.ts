import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AbcError, parseAbc } from "../../src/music/abc.ts";
import { parsePhrase, songs } from "../../src/index.ts";

const fixtures = join(import.meta.dirname, "..", "..", "fixtures", "abc");

/** A tune of `header` fields (X: first) and `body`, in C unless the header gives K:. */
const tune = (header: string, body: string) =>
  parseAbc(`X:1\n${header}${/^K:/m.test(header) ? "" : "\nK:C"}\n${body}`);

/** Each ABC tune reads to the phrase its LilyPond text gives. */
function same(cases: [string, string, string][]): void {
  for (const [header, body, lilypond] of cases) {
    assert.deepEqual(tune(header, body), parsePhrase(lilypond), JSON.stringify(body));
  }
}

test("parseAbc reads each built-in song written in ABC as its LilyPond melody", () => {
  for (const { id, melody } of songs) {
    assert.deepEqual(parseAbc(readFileSync(join(fixtures, `${id}.abc`), "utf8")), parsePhrase(melody), id);
  }
});

test("parseAbc reads notes across each octave's boundary and an octave's leap", () => {
  same([
    ["M:4/4\nL:1/4", "B, C B c | b c' C c | c C C,, c''", "\\time 4/4 \\key c \\major b4 c'4 b'4 c''4 | b''4 c'''4 c'4 c''4 | c''4 c'4 c,4 c''''4"],
  ]);
});

test("parseAbc reads each length from a whole note to a sixteenth, dotted and double dotted, under L:1/4", () => {
  same([
    [
      "M:4/4\nL:1/4",
      "C4 | C3 C | C7/2 C/ | C2 C3/2 C/ | C7/4 C/4 C3/4 C/4 C | C/ C/ C// C// C// C// C2 | C7/8 C7/8 C/4 C2",
      "\\time 4/4 \\key c \\major c'1 | c'2. c'4 | c'2.. c'8 | c'2 c'4. c'8 | c'4.. c'16 c'8. c'16 c'4 | " +
        "c'8 c'8 c'16 c'16 c'16 c'16 c'2 | c'8.. c'8.. c'16 c'2",
    ],
    ["M:3/2\nL:1/4", "C6", "\\time 3/2 \\key c \\major c'1."],
    ["M:7/4\nL:1/4", "C7", "\\time 7/4 \\key c \\major c'1.."],
  ]);
});

test("parseAbc reads each length under L:1/8, and with no L: by the metre", () => {
  const eighths =
    "C8 | C6 C2 | C7 C | C4 C3 C | C7/2 C/ C3/2 C/ C2 | C C C/ C/ C/ C/ C4 | C7/4 C7/4 C/ C4 | CDEF GABc";
  const lilypond =
    "\\time 4/4 \\key c \\major c'1 | c'2. c'4 | c'2.. c'8 | c'2 c'4. c'8 | c'4.. c'16 c'8. c'16 c'4 | " +
    "c'8 c'8 c'16 c'16 c'16 c'16 c'2 | c'8.. c'8.. c'16 c'2 | c'8 d'8 e'8 f'8 g'8 a'8 b'8 c''8";
  same([
    ["M:4/4\nL:1/8", eighths, lilypond],
    // No L:: an eighth for 4/4, C and 3/4, a sixteenth below 3/4.
    ["M:4/4", eighths, lilypond],
    ["M:C", "C8", "\\time 4/4 \\key c \\major c'1"],
    ["M:C|", "C8", "\\time 2/2 \\key c \\major c'1"],
    ["M:3/4", "C6", "\\time 3/4 \\key c \\major c'2."],
    [
      "M:2/4",
      "C8 | C4 C4 | C6 C2 | C2 C2 C C C2 | C7 C",
      "\\time 2/4 \\key c \\major c'2 | c'4 c'4 | c'4. c'8 | c'8 c'8 c'16 c'16 c'8 | c'4.. c'16",
    ],
  ]);
});

test("parseAbc applies the key's sharps and flats, and an accidental holds to its bar's end in every octave", () => {
  same([
    ["M:4/4\nL:1/4\nK:G", "F =F F f | F2 _B B |", "\\time 4/4 \\key g \\major fis'4 f'4 f'4 f''4 | fis'2 bes'4 bes'4"],
    ["M:4/4\nL:1/4\nK:Bb", "B E A =B | B ^c c C", "\\time 4/4 \\key bes \\major bes'4 ees'4 a'4 b'4 | bes'4 cis''4 cis''4 cis'4"],
    ["M:4/4\nL:1/4\nK:Em", "E F G D", "\\time 4/4 \\key e \\minor e'4 fis'4 g'4 d'4"],
    ["M:4/4\nL:1/4\nK:F# minor", "F G C D", "\\time 4/4 \\key fis \\minor fis'4 gis'4 cis'4 d'4"],
    ["M:4/4\nL:1/4\nK:Dmaj", "F C B b", "\\time 4/4 \\key d \\major fis'4 cis'4 b'4 b''4"],
  ]);
});

test("parseAbc reads rests and ties, a tie across a bar line too", () => {
  same([
    ["M:4/4\nL:1/4", "z C- C z/ C/- | C3 z |]", "\\time 4/4 \\key c \\major r4 c'4~ c'4 r8 c'8~ | c'2. r4"],
  ]);
});

test("parseAbc reads past the header's other fields, comments, spaces and continued lines", () => {
  const phrase = parseAbc(
    "X:7\nT:A tune\nC:A composer\nN:A note\nQ:1/4=96\nR:reel\n%%MIDI program 1\nM:4/4 % the metre\nL:1/4\nK:C\n" +
      "% a comment\nC D \\ % continued\nE F || G4 |]\n",
  );
  assert.deepEqual(phrase, parsePhrase("\\time 4/4 \\key c \\major c'4 d'4 e'4 f'4 | g'1"));
});

/** Tunes outside the subset, each with the line, the column and the text at fault and the words for it. */
const faults: [string, number, number, string, RegExp][] = [
  ["X:1\nM:4/4\nL:1/4\nK:C\n[CEG] C C C |", 5, 1, "[CEG]", /chords are not supported yet/],
  ["X:1\nM:4/4\nL:1/4\nK:C\n|: C D E F :|", 5, 1, "|:", /repeats are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F :|", 5, 9, ":|", /repeats are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F |1 G4 |", 5, 9, "|1", /endings are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F [2 G4 |", 5, 9, "[2", /endings are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\n(3CDE C C C |", 5, 1, "(3", /tuplets are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC {g}D E F |", 5, 3, "{g}", /grace notes are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\n!trill!C D E F |", 5, 1, "!trill!", /decorations are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC ~D E F |", 5, 3, "~", /decorations are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\n\"Am\"C D E F |", 5, 1, "\"Am\"", /chord symbols/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC>D E F |", 5, 2, ">", /broken rhythm is not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F |\nw: do re mi fa", 6, 1, "w:", /lyrics are not supported/],
  ["X:1\nM:4/4\nL:1/4\nV:1\nK:C\nC D E F |", 4, 1, "V:", /a second voice is not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F & G A B c |", 5, 9, "&", /a second voice is not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F |\nK:G\nG A B c |", 6, 1, "K:", /a field is not supported inside the music/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D [K:G] E F |", 5, 5, "[K:", /a field is not supported inside the music/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC ^^D E F |", 5, 3, "^^D", /double sharps are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC __D E F |", 5, 3, "__D", /double flats are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC5 |", 5, 1, "C5", /write it as tied notes/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC/3 C C C |", 5, 1, "C/3", /write it as tied notes/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E | F G A B |", 5, 7, "|", /bar 1 is too short for M:4\/4; a pickup bar/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F | G A B |", 5, 17, "|", /bar 2 is too short for M:4\/4$/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F | G A", 5, 13, "A", /bar 2 is too short/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F G |", 5, 9, "G", /bar 1 is too long for M:4\/4/],
  ["X:1\nM:4/4\nL:1/4\nK:Ddor\nC D E F |", 4, 3, "Ddor", /is not a key this reader knows/],
  ["X:1\nM:4/4\nL:1/4\nK:G#\nC D E F |", 4, 3, "G#", /is not a key this reader knows/],
  ["X:1\nM:5/7\nL:1/4\nK:C\nC D E F |", 2, 3, "5/7", /is not a meter this reader knows/],
  ["X:1\nM:none\nK:C\nC D E F |", 2, 3, "none", /is not a meter this reader knows/],
  ["X:1\nL:1/4\nK:C\nC D E F |", 3, 1, "K:C", /comes before any M: field/],
  ["X:1\nM:4/4\nL:1/4\nC D E F |", 4, 1, "C D E F |", /is music before K:/],
  ["X:1\nM:4/4\nL:1/4", 3, 1, "L:1/4", /the tune has no K: field/],
  ["T:No number\nM:4/4\nK:C\nC8 |", 1, 1, "T:No number", /a tune starts with X:/],
  ["X:1\nM:4/4\nL:1/4\nK:C\n-C D E F |", 5, 1, "-", /ties no note/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F- |]", 5, 8, "-", /ties the last note to nothing/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D \\ E F |", 5, 5, "\\", /continues a line only at the line's end/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E x |", 5, 7, "x", /invisible rests/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F | Z |", 5, 11, "Z", /rests of whole bars/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F [| G4 |", 5, 9, "[|", /is not a bar line this reader knows/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC (D E) F |", 5, 3, "(", /slurs are not supported/],
  ["X:1\nM:4/4\nL:1/4\nK:C\nC D E F | ^z G A B |", 5, 11, "^z", /a rest takes no accidental/],
];

test("parseAbc refuses each fault by its name, with its line, column and text", () => {
  for (const [source, line, column, text, message] of faults) {
    assert.throws(
      () => parseAbc(source),
      (e: unknown) =>
        e instanceof AbcError && e.line === line && e.column === column && e.text === text && message.test(e.message),
      `${JSON.stringify(source)}: expected line ${line}, column ${column}, ${JSON.stringify(text)}, ${message}`,
    );
  }
});

test("parseAbc says what to write instead with each fault", () => {
  for (const [source] of faults) {
    assert.throws(() => parseAbc(source), (e: unknown) => e instanceof AbcError && e.instead !== "", source);
  }
  assert.throws(() => parseAbc(faults[0][0]), { instead: "One note at a time: a program holds no chords yet." });
});

test("AbcError names the line, the column and the text in its message", () => {
  const error = new AbcError(3, 7, "[CEG]", "chords are not supported yet");
  assert.equal(error.message, 'line 3, column 7, "[CEG]": chords are not supported yet');
  assert.equal(error.name, "AbcError");
});
