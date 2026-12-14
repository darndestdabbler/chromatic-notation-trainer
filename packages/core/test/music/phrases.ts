// The table of phrases the music and notation tests share. Every string is in
// the subset's canonical form unless it is the first of a respelling pair.

/** Four-bar phrases the renderer draws: whole, half, quarter and eighth notes only. */
export const phrases: { name: string; text: string }[] = [
  {
    name: "whole notes across middle C",
    text: "\\time 4/4 \\key c \\major g1 | b1 | d'1 | f'1",
  },
  {
    name: "half notes",
    text: "\\time 4/4 \\key c \\major a2 b2 | c'2 d'2 | e'2 f'2 | g'2 c'2",
  },
  {
    name: "the chromatic scale in quarters",
    text: "\\time 4/4 \\key c \\major c'4 cis'4 d'4 dis'4 | e'4 f'4 fis'4 g'4 | gis'4 a'4 ais'4 b'4 | c''4 b'4 bes'4 a'4",
  },
  {
    name: "eighth pairs on both sides of the midpoint",
    text: "\\time 4/4 \\key c \\major g8 a8 b8 c'8 d'8 e'8 f'8 g'8 | a8 b8 c'8 d'8 c'4 b4 | e'8 d'8 c'8 b8 a2 | f8 g8 a8 bes8 c'2",
  },
  {
    name: "lone eighths off the beat and before a quarter, and a pair",
    text: "\\time 4/4 \\key c \\major c'8 d'4 e'8 f'2 | g8 a4 b8 c'8 d'4 e'8 | a1 | f'4 e'8 d'8 c'2",
  },
  {
    name: "every value in one phrase",
    text: "\\time 4/4 \\key f \\major f1 | g2 a2 | bes4 c'4 d'8 e'8 f'4 | g'8 f'8 e'8 d'8 c'2",
  },
  {
    name: "three-four",
    text: "\\time 3/4 \\key g \\major g2 a4 | b4 c'4 d'4 | e'8 fis'8 g'4 a'4 | b'2 g'4",
  },
];

/** Canonical phrases of the subset the renderer does not draw: rests, dots, ties, sixteenths. */
export const subsetOnly: string[] = [
  "\\time 2/4 \\key g \\major r4 fis'4~ | fis'8. e'16 d'4",
  "\\time 6/8 \\key bes \\minor bes,4. des8 c8 bes,8 | aes,2.",
  "\\time 4/4 \\key a \\minor a,,1~ | a,,2 r2 | c'''4.. b''16 r2",
];

/** Spellings of the subset that print as their canonical form. */
export const respellings: [string, string][] = [
  ["c'4 d' e' f' | g'1", "\\time 4/4 \\key c \\major c'4 d'4 e'4 f'4 | g'1"],
  ["\\key es \\major \\time 3/4 es'4 as'2 |", "\\time 3/4 \\key ees \\major ees'4 aes'2"],
  ["c'4 ~ c'2.", "\\time 4/4 \\key c \\major c'4~ c'2."],
  ["c'2 c' d'1", "\\time 4/4 \\key c \\major c'2 c'2 | d'1"],
  ["\n  \\time 2/4\n  e'8 e' e'4|\n  r8. g16 g4\n", "\\time 2/4 \\key c \\major e'8 e'8 e'4 | r8. g16 g4"],
  ["", "\\time 4/4 \\key c \\major"],
];

/** Text outside the subset, and the token each must name. */
export const badTokens: { text: string; token: string }[] = [
  { text: "c'4 x4 d'2", token: "x4" },
  { text: "c'3", token: "c'3" },
  { text: "c'4. d'4 e'2", token: "e'2" },
  { text: "c'4 d'4 | e'1", token: "|" },
  { text: "c'4 d'4 e'4 f'4 g'4 | a'2.", token: "|" },
  { text: "c'4 d'4 e'4", token: "e'4" },
  { text: "\\time 3/5 c'2.", token: "3/5" },
  { text: "\\key h \\major", token: "h" },
  { text: "\\key is \\major", token: "is" },
  { text: "\\key c \\lydian", token: "\\lydian" },
  { text: "\\tempo 4 = 60", token: "\\tempo" },
  { text: "~ c'1", token: "~" },
  { text: "r4~ r2.", token: "~" },
  { text: "c'4 \\time 3/4", token: "\\time" },
  { text: "c'1 \\time", token: "\\time" },
  { text: "c'1~", token: "~" },
  { text: "r'1", token: "r'1" },
  { text: "c',1", token: "c',1" },
  { text: "c'.", token: "c'." },
  { text: "<c' e'>1", token: "<c'" },
];
