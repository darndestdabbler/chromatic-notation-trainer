// Writes site/schemas/program-format-1.json, the program format as data for a
// program or an AI to read, from the core's table of it
// (packages/core/src/music/programFormat.ts). Run it when the table changes;
// a core test fails until the file and docs/program-files.md agree with it.
//
//   node --import tsx tools/build-program-format.mjs
import { writeFileSync } from "node:fs";
import { constructs, directives, musicRefusals, programRefusals } from "@cnt/core";

const summary = {
  title: "Chromatic Notation Trainer program files",
  format: 1,
  description:
    "What a program file, ABC text, may hold and what the trainer refuses, with what to write instead. " +
    "A summary, not a JSON Schema: a program is checked with `npm run check-program -- <file.abc or address>` in a clone of the trainer. " +
    "The texts are Markdown; each bar is written under M:4/4, L:1/4 and K:C unless `under` says otherwise, and `says` is the trainer's message.",
  page: "https://notationtrainer.darndestdabbler.org/guide/program-files.html",
  directives,
  constructs,
  refused: { music: musicRefusals, program: programRefusals },
};
writeFileSync(new URL("../site/schemas/program-format-1.json", import.meta.url), JSON.stringify(summary, null, 2) + "\n");
