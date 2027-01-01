// Checks a teacher's program (docs/program-files.md) as the trainer reads it.
//
//   npm run check-program -- <file.abc or address> [--json]
//
// It prints each fault with its line and what to write instead, the first in
// each series, and exits 1; with none, what the program holds, so that its
// writer can compare it with what was meant. --json prints the same as JSON.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { midiNumber, readProgram } from "@cnt/core";
import { readText } from "./read-text.mjs";

const ALTERS = { "-1": "b", 0: "", 1: "#" };
const spelled = ({ step, alter }) => step.toUpperCase() + ALTERS[alter];
/** A pitch by its name and octave, middle C being C4. */
const named = (pitch) => spelled(pitch) + (pitch.octave + 3);

/** What a series holds; its notes bar by bar at the pitch they sound, a rest as z. */
function describe({ number, name, kind, passes, phrase }) {
  const pitches = phrase.bars.flat().flatMap((note) => note.pitch ?? []).sort((a, b) => midiNumber(a) - midiNumber(b));
  return {
    number,
    name,
    kind,
    passes,
    metre: `${phrase.time.beats}/${phrase.time.beatUnit}`,
    key: `${spelled(phrase.key.tonic)} ${phrase.key.mode}`,
    bars: phrase.bars.length,
    notes: pitches.length,
    range: { lowest: named(pitches[0]), highest: named(pitches.at(-1)) },
    music: phrase.bars.map((bar) => bar.map((note) => (note.pitch ? named(note.pitch) : "z") + (note.tie ? "-" : "")).join(" ")),
  };
}

/** A program's faults, `{ faults }`, or what it holds, `{ title, passes, series }`. */
export function checkProgram(source) {
  const { program, faults } = readProgram(source);
  if (faults.length) return { faults: faults.map(({ line, message, instead }) => ({ line, message, instead })) };
  return { title: program.title, passes: program.passes, series: program.series.map(describe) };
}

const count = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;

/** checkProgram's result in words. */
export function inWords(result) {
  if (result.faults) return result.faults.map((f) => `${f.message}\n  Write instead: ${f.instead}`).join("\n");
  return [
    result.title,
    `Passes: ${result.passes.join(", ")}`,
    ...result.series.map((s) =>
      [
        "",
        `X:${s.number} ${s.name}`,
        `  ${s.kind === "bars" ? "a bar at a time" : "two bars at a time"}; passes: ${s.passes.join(", ")}`,
        `  ${count(s.notes, "note")}, ${count(s.bars, "bar")} of ${s.metre}, ${s.key}, ${s.range.lowest} to ${s.range.highest}`,
        `  ${s.music.join(" | ")}`,
      ].join("\n"),
    ),
  ].join("\n");
}

async function main(args) {
  const places = args.filter((arg) => arg !== "--json");
  if (places.length !== 1 || places[0].startsWith("-")) {
    console.error("Usage: npm run check-program -- <file.abc or address> [--json]");
    return 1;
  }
  const result = checkProgram(await readText(places[0]));
  const text = args.includes("--json") ? JSON.stringify(result, null, 2) : inWords(result);
  if (result.faults && !args.includes("--json")) console.error(text);
  else console.log(text);
  return result.faults ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
