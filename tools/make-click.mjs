// Writes the metronome's click, apps/trainer/assets/sounds/click.wav: a 30 ms
// mono 16-bit 44.1 kHz sine burst at 1500 Hz with an exponential decay, then
// silence to half a second. The accent is the same click played faster, so
// higher.
//
// Why the silence (session 114, Demo 14's test 18 and item 14): on Android,
// react-native-audio-api decodes a sample through MediaCodec and resamples it
// to the context's rate with r8brain, which it never flushes at the end of the
// stream. A file shorter than the resampler's warm-up yields no frame at all,
// and the decode fails ("Cannot decode audio data: unsupported or invalid audio
// format"), so the 30 ms click never sounded on the phone, with any
// instrument. Half a second outlasts the warm-up; the samples cut from the
// tail are silence.
//
//   node tools/make-click.mjs           write the file
//   node tools/make-click.mjs --check   write nothing; exit 1 if the file differs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "trainer", "assets", "sounds", "click.wav");
const RATE = 44100;
const FREQUENCY = 1500;
const SECONDS = 0.03;
/** The file's whole length: the burst, then silence. */
const FILE_SECONDS = 0.5;
const PEAK = 0.8 * 32767;

function click() {
  const samples = Math.round(RATE * SECONDS);
  // Zeroed: what follows the burst is silence.
  const data = Buffer.alloc(Math.round(RATE * FILE_SECONDS) * 2);
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    const value = Math.round(PEAK * Math.exp(-t / 0.006) * Math.sin(2 * Math.PI * FREQUENCY * t));
    data.writeInt16LE(value, i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36, "ascii");
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const wav = click();
if (process.argv.includes("--check")) {
  let current;
  try {
    current = readFileSync(OUT);
  } catch {
    console.error(`missing: ${OUT}`);
    process.exit(1);
  }
  if (!current.equals(wav)) {
    console.error(`out of date: ${OUT}; run node tools/make-click.mjs`);
    process.exit(1);
  }
  console.log(`current: ${OUT}`);
} else {
  writeFileSync(OUT, wav);
  console.log(`wrote ${OUT} (${wav.length} bytes)`);
}
