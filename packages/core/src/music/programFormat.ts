// The program format, format 1, as data: what a program file may hold, and
// what the readers refuse, in what words and with what to write instead.
// music/abc.ts and curriculum/program.ts take their refusals' words from
// here; docs/program-files.md shows the same rows to a teacher, and
// site/schemas/program-format-1.json gives them to a program
// (tools/build-program-format.mjs). A test holds the three to one another.
// The words are Markdown, as the page shows them; `says` is plain.

/** Something a program may hold. */
export interface Construct {
  symbol: string;
  meaning: string;
  /** The fields its bar is written under, where they are not M:4/4, L:1/4 and K:C. */
  under: string;
  /** A bar that uses it. */
  bar: string;
}

/** Something a reader refuses. */
export interface Refusal {
  wrote: string;
  instead: string;
  /** The reader's words for it, each {name} filled in from the file. */
  says: string;
}

/** The trainer's own lines, which other ABC programs pass over. */
export const directives: Construct[] = [
  { symbol: "`%%program-title`", meaning: "The program's title, before the first tune.", under: "", bar: "`C D E F |]`" },
  { symbol: "`%%program-passes`", meaning: "The passes, before the first tune for the program, or inside a tune for that series.", under: "", bar: "`C D E F |]`" },
  { symbol: "`%%series`", meaning: "`bars` or `score`, inside a tune.", under: "", bar: "`C D E F |]`" },
];

/** The part of ABC the trainer reads. */
export const constructs: Construct[] = [
  { symbol: "`X:`", meaning: "The series' number: `X:3`.", under: "", bar: "`C D E F |]`" },
  { symbol: "`T:`", meaning: "The series' name: `T:Steps up`.", under: "", bar: "`C D E F |]`" },
  { symbol: "`M:`", meaning: "The meter: a fraction, or `C` for 4/4 and `C|` for 2/2.", under: "`M:3/4`", bar: "`C D E |]`" },
  { symbol: "`M:C`", meaning: "4/4, common time.", under: "`M:C`", bar: "`C D E F |]`" },
  { symbol: "`M:C|`", meaning: "2/2, cut time.", under: "`M:C|`", bar: "`C2 E2 |]`" },
  { symbol: "`M:6/8`", meaning: "Six eighths a bar.", under: "`M:6/8` `L:1/8`", bar: "`C D E F G A |]`" },
  { symbol: "`L:`", meaning: "The unit note: the length of a letter written alone. Left out, it is an eighth (a sixteenth in a meter shorter than 3/4).", under: "`L:1/8`", bar: "`C2 D2 E2 F2 |]`" },
  { symbol: "`K:`", meaning: "The key: a major key by its tonic, `K:G`, `K:Bb`, `K:F#`. Its sharps or flats apply to every note written without an accidental.", under: "`K:G`", bar: "`G A B F |]`" },
  { symbol: "`K:` *m*", meaning: "A minor key: `K:Am`, `K:Em`, `K:Dm`.", under: "`K:Am`", bar: "`A, B, C D |]`" },
  { symbol: "`C` to `B`", meaning: "The octave from middle C up.", under: "", bar: "`C D E F |]`" },
  { symbol: "`c` to `b`", meaning: "The octave above.", under: "", bar: "`c d e f |]`" },
  { symbol: "`'`", meaning: "An octave higher, once for each: `c'` is two octaves above middle C.", under: "", bar: "`a b c' d' |]`" },
  { symbol: "`,`", meaning: "An octave lower, once for each: `C,` is the C below middle C.", under: "", bar: "`A, B, C D |]`" },
  { symbol: "`^`", meaning: "Sharp.", under: "", bar: "`C ^C D ^D |]`" },
  { symbol: "`_`", meaning: "Flat.", under: "", bar: "`E _E D _D |]`" },
  { symbol: "`=`", meaning: "Natural: undoes the key's sharp or flat, or an earlier accidental in the bar.", under: "`K:G`", bar: "`G =F G F |]`" },
  { symbol: "An accidental's bar", meaning: "An accidental holds for that note to the end of its bar, in every octave.", under: "", bar: "`^F G F f |]`" },
  { symbol: "A number after a note", meaning: "The note's length, as so many units: under `L:1/4`, `C2` is a half note and `C4` a whole note.", under: "", bar: "`C2 E2 |]`" },
  { symbol: "`/`", meaning: "Half the unit: `C/` (or `C/2`) is an eighth under `L:1/4`.", under: "", bar: "`C/ D/ E/ F/ G2 |]`" },
  { symbol: "`//`", meaning: "A quarter of the unit: `C//` (or `C/4`) is a sixteenth under `L:1/4`.", under: "", bar: "`C// D// E// F// G/4 A/4 B/4 c/4 d2 |]`" },
  { symbol: "`3/2`", meaning: "A dotted note: one and a half units.", under: "", bar: "`C3/2 D/ E2 |]`" },
  { symbol: "`7/4`", meaning: "A double-dotted note: one and three quarter units.", under: "", bar: "`C7/4 D// E2 |]`" },
  { symbol: "`z`", meaning: "A rest, its length written as a note's is.", under: "", bar: "`C z2 E |]`" },
  { symbol: "`-`", meaning: "A tie to the next note, of the same pitch: inside a bar, or across a bar line.", under: "", bar: "`C2- C D |]`" },
  { symbol: "`|`", meaning: "A bar line. Every bar fills its meter exactly.", under: "", bar: "`C D E F | G A B c |]`" },
  { symbol: "`||`", meaning: "A double bar line.", under: "", bar: "`C D E F || G A B c |]`" },
  { symbol: "`|]`", meaning: "The final bar line.", under: "", bar: "`C4 |]`" },
  { symbol: "A space", meaning: "Only groups notes for the eye; it changes nothing the trainer plays.", under: "`L:1/8`", bar: "`CDEF GABc |]`" },
  { symbol: "`%`", meaning: "A comment, to the end of its line.", under: "", bar: "`C D E F |] % the last bar`" },
  { symbol: "`\\`", meaning: "At a line's end, joins the next line to it. Music lines join anyway, so it changes nothing.", under: "", bar: "`C D E F | \\`" },
];

/** What the ABC reader refuses in a tune's fields and music. */
export const musicRefusals = {
  chord: { wrote: "A chord: `[CEG]`", instead: "One note at a time: a program holds no chords yet.", says: "chords are not supported yet" },
  repeat: {
    wrote: "A repeat: `|:` `:|` `::`",
    instead: "The music written out, as many times as it is played.",
    says: "repeats are not supported yet: write the music out",
  },
  ending: { wrote: "An ending: `[1` `[2` `|1`", instead: "The music written out.", says: "endings are not supported yet: write the music out" },
  tuplet: {
    wrote: "A tuplet: `(3CDE`",
    instead: "A rhythm of whole, half, quarter, eighth and sixteenth notes, dotted or not.",
    says: "tuplets are not supported yet",
  },
  slur: { wrote: "A slur: `(CD)`", instead: "The notes alone.", says: "slurs are not supported yet" },
  graceNote: { wrote: "A grace note: `{g}`", instead: "The note alone.", says: "grace notes are not supported yet" },
  decoration: { wrote: "A decoration: `!trill!`, `~`, `.`", instead: "The note alone.", says: "decorations are not supported yet" },
  annotation: {
    wrote: 'A chord symbol or an annotation: `"C"`',
    instead: "Nothing: leave it out.",
    says: "chord symbols and annotations are not supported yet",
  },
  brokenRhythm: {
    wrote: "Broken rhythm: `C>D`",
    instead: "Each note's length: `C3/2 D/`.",
    says: "broken rhythm is not supported yet: write each note's length, such as C3/2 D/",
  },
  lyrics: { wrote: "Lyrics: `w:`", instead: "Nothing: leave them out.", says: "lyrics are not supported yet" },
  secondVoice: {
    wrote: "A second voice: `V:` or `&`",
    instead: "One voice; the other as a series of its own.",
    says: "a second voice is not supported yet",
  },
  fieldInMusic: {
    wrote: "A field inside the music: `[K:G]`, `M:3/4` after `K:`",
    instead: "A new series in the new key or meter.",
    says: "a field is not supported inside the music yet: header fields go before K:",
  },
  doubleAccidental: {
    wrote: "A double sharp or flat: `^^C`, `__E`",
    instead: "The note it sounds: `D` for `^^C`.",
    says: "double {accidentals} are not supported yet",
  },
  noSingleNote: {
    wrote: "A length no single note has: `C5`",
    instead: "Tied notes: `C4- C`.",
    says: "is no single note from a whole to a sixteenth: write it as tied notes",
  },
  notALength: {
    wrote: "A length that is not one: `C0`, `C//3`",
    instead: "A length such as `C2`, `C/2` or `C3/2`.",
    says: "is not a note length: write one such as C2, C/2 or C3/2",
  },
  pickup: {
    wrote: "A first bar too short, a pickup bar among them",
    instead: "A bar that fills the meter; a pickup bar filled out with rests before it.",
    says: "bar {bar} is too short for {metre}; a pickup bar is not supported yet",
  },
  shortBar: { wrote: "A later bar too short", instead: "A bar that fills the meter.", says: "bar {bar} is too short for {metre}" },
  longBar: { wrote: "A bar too long", instead: "A bar that fills the meter, and the rest in the next.", says: "bar {bar} is too long for {metre}" },
  invisibleRest: { wrote: "An invisible rest: `x`", instead: "A rest: `z`.", says: "invisible rests are not supported yet: write z" },
  wholeBarRest: {
    wrote: "A rest of whole bars: `Z`",
    instead: "A rest that fills each bar: `z4` in 4/4 under `L:1/4`.",
    says: "rests of whole bars are not supported yet: write z for each bar",
  },
  markedRest: {
    wrote: "A rest with an accidental or an octave mark: `^z`",
    instead: "The rest alone: `z`.",
    says: "a rest takes no accidental or octave mark",
  },
  tieFromNothing: {
    wrote: "A tie after no note: `z-`",
    instead: "`-` straight after the note it ties.",
    says: "ties no note: write - straight after the note it ties",
  },
  tieToNothing: {
    wrote: "A tie after the last note",
    instead: "The note alone, or the note it is tied to after it.",
    says: "ties the last note to nothing",
  },
  barLine: {
    wrote: "Another bar line: `[|`",
    instead: "`|`, `||` or `|]`.",
    says: "is not a bar line this reader knows: write |, || or |]",
  },
  continuation: {
    wrote: "`\\` before the end of its line",
    instead: "`\\` last on its line, or nothing.",
    says: "continues a line only at the line's end",
  },
  noMetre: {
    wrote: "No `M:` (free meter)",
    instead: "A meter: `M:4/4`.",
    says: "comes before any M: field: give the meter, such as M:4/4, before the key",
  },
  metre: {
    wrote: "A meter that is not a fraction of the notes the trainer reads: `M:none`, `M:5/7`",
    instead: "A fraction such as `M:3/4`, or `M:C` or `M:C|`.",
    says: "is not a meter this reader knows: write a fraction such as 3/4, or C or C|",
  },
  unit: {
    wrote: "A unit note that is not a fraction: `L:1`",
    instead: "A fraction such as `L:1/8`.",
    says: "is not a note length: write one such as 1/8",
  },
  key: {
    wrote: "A mode, or a key with no ordinary signature: `K:D dor`, `K:G#`",
    instead: "A major or minor key: `K:Dm`, `K:Ab`.",
    says: "is not a key this reader knows: write a major or minor key by its tonic, such as G, Bb or F#m",
  },
  musicBeforeKey: { wrote: "Music before `K:`", instead: "`K:` and the key, then the music.", says: "is music before K:, the key, which ends the header" },
  noKey: {
    wrote: "No `K:`",
    instead: "`K:` and the key as the last field, before the music.",
    says: "the tune has no K: field: the key ends the header, and the music follows it",
  },
  notATune: {
    wrote: "A space before a tune's `X:`",
    instead: "`X:` at the start of its line.",
    says: "a tune starts with X:, its reference number",
  },
  unknown: {
    wrote: "Anything else the table of symbols does not have: `?`",
    instead: "Only what the table has.",
    says: "is not ABC this reader knows",
  },
} satisfies Record<string, Refusal>;

/** What the program reader refuses in the program itself. */
export const programRefusals = {
  noTitle: {
    wrote: "No `%%program-title`",
    instead: "`%%program-title` and the program's name, before the first tune.",
    says: "the program has no title: write %%program-title and its name goes before the first tune",
  },
  emptyTitle: {
    wrote: "`%%program-title` with nothing after it",
    instead: "`%%program-title` and the program's name.",
    says: "%%program-title has no title: write the program's name after it",
  },
  noTune: {
    wrote: "No tune",
    instead: "A tune: `X:`, `T:`, `M:`, `K:` and its music.",
    says: "the program has no tune: a tune starts with X:, its number",
  },
  outsideTune: {
    wrote: "Music before an `X:`, or an empty line inside a tune",
    instead: "`X:` and its number at the start of each tune, and no empty line until its end.",
    says: "is outside a tune: a tune starts with X:, its number, and ends at an empty line",
  },
  notANumber: {
    wrote: "An `X:` that is not a whole number",
    instead: "`X:` and a whole number: `X:3`.",
    says: "X:{value} is not a series number: write a whole number, such as X:3",
  },
  numberTwice: {
    wrote: "The same `X:` number twice",
    instead: "A number of its own for each series.",
    says: "X:{number} is used twice: the first is on line {first}, and each series needs its own",
  },
  noName: {
    wrote: "A tune with no `T:`",
    instead: "`T:` and the series' name, before `K:`.",
    says: "the tune X:{number} has no T:, its name: write T: and the series' name before K:",
  },
  noNotes: { wrote: "A tune of rests alone", instead: "At least one note.", says: "the tune X:{number} has no notes" },
  programDirective: {
    wrote: "`%%program-` followed by a word the trainer does not know",
    instead: "`%%program-title` or `%%program-passes`.",
    says: "%%{name} is not a program directive: write %%program-title or %%program-passes",
  },
  seriesDirective: {
    wrote: "`%%series` with more joined to it: `%%series-kind`",
    instead: "`%%series bars` or `%%series score`.",
    says: "%%{name} is not a directive: write %%series bars or %%series score",
  },
  seriesKind: {
    wrote: "`%%series` followed by a word the trainer does not know",
    instead: "`%%series bars` or `%%series score`.",
    says: '"{value}" is not a kind of series: write %%series bars or %%series score',
  },
  unknownPass: {
    wrote: "A pass the trainer does not know",
    instead: "`listen` or `your-turn`.",
    says: '"{word}" is not a pass: write listen, your-turn or both, in the order wanted',
  },
  noPass: {
    wrote: "`%%program-passes` with nothing after it",
    instead: "`listen`, `your-turn` or both after it, or no `%%program-passes`.",
    says: "%%program-passes names no pass: write listen, your-turn or both, in the order wanted",
  },
  latePasses: {
    wrote: "`%%program-passes` between two tunes",
    instead: "`%%program-passes` before the first tune, or inside the tune it is for.",
    says: "%%program-passes goes before the first tune, or inside a tune for that series' own",
  },
  lateTitle: {
    wrote: "`%%program-title` inside a tune or after one",
    instead: "The title before the first tune.",
    says: "%%program-title goes before the first tune",
  },
  seriesOutside: {
    wrote: "`%%series` outside a tune",
    instead: "`%%series` after its tune's `X:`.",
    says: "%%series goes inside its tune, after X:",
  },
} satisfies Record<string, Refusal>;

/** A refusal's words, its {name}s filled in from `values`. */
export const inWords = ({ says }: Refusal, values: Record<string, string | number> = {}): string =>
  says.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
