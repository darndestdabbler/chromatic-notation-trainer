// Builds an instrument's bank, apps/trainer/assets/sounds/<instrument>/: one
// sample every three semitones over the instrument's sounding range, rendered
// from its soundfont preset by fluidsynth, levelled to one loudness (each
// sample's first second brought to the bank's RMS) and encoded by ffmpeg as
// two-second mono mp3s with a fade-out, each named by its MIDI number, and
// LICENSE.md, which says how they were made and carries the soundfont's notice
// verbatim.
//
//   node tools/build-bank.mjs --instrument <piano|mandolin|ukulele|guitar> [--soundfont <path.sf2|.sf3>]
//       build the bank
//   node tools/build-bank.mjs --check --instrument <id> [--soundfont <path>]
//       write nothing; exit 1 if a sample is missing or empty, a sample is
//       there that the bank does not have, a sample's first second's RMS is
//       more than 1.5 dB from the bank's median, or LICENSE.md is not what a
//       build would write
//
// fluidsynth is found on PATH or at FLUIDSYNTH, ffmpeg on PATH or at FFMPEG.
// The soundfont's notice is read from `<soundfont name>_License.md` beside
// it, as MuseScore ships it. The default soundfont is MuseScore 4's MS Basic
// (MuseScore General 0.2, from FluidR3, MIT).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SOUNDS = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "trainer", "assets", "sounds");
const DEFAULT_SOUNDFONT = "C:/Program Files/MuseScore 4/sound/MS Basic.sf3";
/**
 * Each bank: its soundfont preset, its samples' MIDI numbers, fluidsynth's
 * output gain, the RMS in dBFS each sample's first second is levelled to (as
 * loud as the bank's sharpest attack allows, peaking under full scale), and
 * the words its LICENSE.md uses for them.
 */
const INSTRUMENTS = {
  piano: {
    preset: { bank: 0, program: 0, name: "Grand Piano" },
    keys: every3(39, 96), // every pitch of C3 (48) to B6 (95), the NoteComb's F#3 to B5 among them, within a semitone of one
    gain: 5,
    rms: -21,
    title: "Piano",
    count: "Twenty piano",
    lowest: "E♭2",
    highest: "C7",
  },
  mandolin: {
    preset: { bank: 16, program: 25, name: "Mandolin" },
    keys: every3(56, 83), // every sounding pitch of G3 (55) to B5 (83) within a semitone of one
    gain: 2,
    rms: -23,
    title: "Mandolin",
    count: "Ten mandolin",
    lowest: "A♭3",
    highest: "B5",
  },
  ukulele: {
    preset: { bank: 8, program: 24, name: "Ukulele" },
    keys: every3(61, 85), // every sounding pitch of C4 (60) to C6 (84) within a semitone of one
    gain: 2,
    rms: -25,
    title: "Ukulele",
    count: "Nine ukulele",
    lowest: "C♯4",
    highest: "C♯6",
  },
  guitar: {
    preset: { bank: 0, program: 24, name: "Nylon String Guitar" },
    keys: every3(49, 94), // every pitch of C3 (48) to B6 (95), the NoteComb's F#3 to B5 among them, within a semitone of one
    gain: 3,
    rms: -27,
    title: "Guitar",
    count: "Sixteen guitar",
    lowest: "C♯3",
    highest: "B♭6",
  },
};
const VELOCITY = 100;
/** Each sample's length, the time the key is held, and the fade-out at its end. */
const SECONDS = 2;
const HOLD = 1.8;
const FADE = 0.5;
/** How far a sample's loudness may be from the bank's median, in dB, and the most a levelled sample may peak at, in dBFS. */
const SPREAD = 1.5;
const CEILING = -0.5;

const args = process.argv.slice(2);
const check = args.includes("--check");
const at = args.indexOf("--soundfont");
const soundfont = at >= 0 ? args[at + 1] : DEFAULT_SOUNDFONT;
const id = args[args.indexOf("--instrument") + 1];
if (!args.includes("--instrument") || !Object.hasOwn(INSTRUMENTS, id)) {
  console.error(`give the instrument: --instrument ${Object.keys(INSTRUMENTS).join(" or ")}`);
  process.exit(1);
}
const { preset: PRESET, keys: KEYS, gain: GAIN, rms: RMS, ...words } = INSTRUMENTS[id];
const OUT = join(SOUNDS, id);
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";

/** The MIDI numbers from `from` to `to`, three semitones apart. */
function every3(from, to) {
  return Array.from({ length: (to - from) / 3 + 1 }, (_, i) => from + 3 * i);
}

function notice() {
  const path = join(dirname(soundfont), `${basename(soundfont, extname(soundfont))}_License.md`);
  if (!existsSync(path)) {
    console.error(`no licence notice beside the soundfont: ${path}`);
    process.exit(1);
  }
  return readFileSync(path, "utf8");
}

function licence() {
  return `# ${words.title} bank

${words.count} samples, one every three semitones from MIDI ${KEYS[0]} (${words.lowest}) to
${KEYS.at(-1)} (${words.highest}), built by \`tools/build-bank.mjs\` from **${basename(soundfont)}** as
shipped with MuseScore 4 (MuseScore General 0.2), preset ${PRESET.program}, bank
${PRESET.bank} (*${PRESET.name}*), at velocity ${VELOCITY}: each key rendered by fluidsynth
without reverb or chorus, held ${HOLD} seconds, levelled so its first second's
RMS is ${RMS} dBFS, and encoded by ffmpeg as a ${SECONDS}-second mono mp3 with a
${FADE}-second fade-out. Each file is named by
its MIDI number. They ship under the soundfont's MIT licence, whose notice
and acknowledgements follow verbatim.

---
${notice()}`;
}

/** A one-track MIDI file: the preset chosen, then `midi` held for HOLD seconds. */
function midiFile(midi) {
  const division = 480; // ticks a quarter note; at the default 120 bpm, 960 a second
  const vlq = (n) => {
    const bytes = [n & 0x7f];
    while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
    return bytes;
  };
  const track = Buffer.from([
    ...[0, 0xb0, 0, PRESET.bank], // bank select
    ...[0, 0xc0, PRESET.program],
    ...[0, 0x90, midi, VELOCITY],
    ...vlq(Math.round(HOLD * 2 * division)), 0x80, midi, 0,
    ...[0, 0xff, 0x2f, 0], // end of track
  ]);
  const header = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, division >> 8, division & 0xff]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(track.length);
  return Buffer.concat([header, Buffer.from("MTrk"), length, track]);
}

/** A sound file's first second, mixed to mono: its RMS and its peak, in dBFS. */
function loudness(path) {
  const pcm = execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-i", path, "-t", "1", "-ac", "1", "-f", "f32le", "-"], {
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 1 << 24,
  });
  const samples = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length >> 2);
  let sum = 0;
  let peak = 0;
  for (const s of samples) {
    sum += s * s;
    peak = Math.max(peak, Math.abs(s));
  }
  const db = (x) => 20 * Math.log10(x);
  return { rms: db(Math.sqrt(sum / samples.length)), peak: db(peak) };
}

function build() {
  if (!existsSync(soundfont)) {
    console.error(`no soundfont at ${soundfont}; give one with --soundfont`);
    process.exit(1);
  }
  const fluidsynth = process.env.FLUIDSYNTH ?? "fluidsynth";
  mkdirSync(OUT, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "build-bank-"));
  try {
    for (const key of KEYS) {
      const mid = join(work, `${key}.mid`);
      const wav = join(work, `${key}.wav`);
      writeFileSync(mid, midiFile(key));
      execFileSync(fluidsynth, ["-ni", "-q", "-R", "0", "-C", "0", "-g", String(GAIN), "-r", "44100", "-F", wav, soundfont, mid], {
        stdio: ["ignore", "ignore", "inherit"],
      });
      const { rms, peak } = loudness(wav);
      const gain = RMS - rms;
      if (peak + gain > CEILING) {
        console.error(`${key}: levelled to ${RMS} dBFS it would peak at ${(peak + gain).toFixed(1)} dBFS; lower the bank's rms`);
        process.exit(1);
      }
      const out = join(OUT, `${key}.mp3`);
      execFileSync(
        ffmpeg,
        ["-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-t", String(SECONDS), "-ac", "1",
          "-af", `volume=${gain.toFixed(2)}dB,afade=t=out:st=${SECONDS - FADE}:d=${FADE}`,
          "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", out],
        { stdio: ["ignore", "ignore", "inherit"] },
      );
      console.log(`wrote ${out}, ${gain >= 0 ? "+" : ""}${gain.toFixed(1)} dB`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  writeFileSync(join(OUT, "LICENSE.md"), licence());
  console.log(`wrote ${join(OUT, "LICENSE.md")}`);
}

function checkBank() {
  const problems = [];
  for (const key of KEYS) {
    const path = join(OUT, `${key}.mp3`);
    if (!existsSync(path) || statSync(path).size === 0) problems.push(`missing or empty: ${path}`);
  }
  if (problems.length === 0) {
    const levels = KEYS.map((key) => [key, loudness(join(OUT, `${key}.mp3`)).rms]);
    const sorted = levels.map(([, rms]) => rms).sort((a, b) => a - b);
    const median = (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
    for (const [key, rms] of levels) {
      if (Math.abs(rms - median) > SPREAD) {
        problems.push(`not level: ${join(OUT, `${key}.mp3`)}, ${rms.toFixed(1)} dBFS against the bank's median ${median.toFixed(1)}`);
      }
    }
  }
  const wanted = new Set(KEYS.map((key) => `${key}.mp3`));
  for (const name of readdirSync(OUT)) {
    if (name.endsWith(".mp3") && !wanted.has(name)) problems.push(`not in the bank: ${join(OUT, name)}`);
  }
  const lf = (text) => text.replace(/\r\n/g, "\n");
  const path = join(OUT, "LICENSE.md");
  if (!existsSync(path) || lf(readFileSync(path, "utf8")) !== lf(licence())) problems.push(`not current: ${path}`);
  for (const problem of problems) console.error(problem);
  if (problems.length) {
    console.error(`run node tools/build-bank.mjs --instrument ${id}`);
    process.exit(1);
  }
  console.log(`current: ${KEYS.length} samples and LICENSE.md in ${OUT}`);
}

if (check) checkBank();
else build();
