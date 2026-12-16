import { test } from "node:test";
import assert from "node:assert/strict";
import { frequency, noteEvents, soundingPitch } from "../../src/index.ts";

const CONCERT = 0;
const B_FLAT = -2;
const E_FLAT_ALTO = -9;

test("soundingPitch leaves a concert instrument's written pitch alone", () => {
  assert.equal(soundingPitch(60, CONCERT), 60);
});

test("soundingPitch sounds a B-flat instrument's written C as the B-flat below", () => {
  assert.equal(soundingPitch(60, B_FLAT), 58);
});

test("soundingPitch sounds an E-flat alto's written C as the E-flat a major sixth below", () => {
  assert.equal(soundingPitch(60, E_FLAT_ALTO), 51);
});

test("frequency puts A4 at 440 Hz and middle C at 261.63 Hz", () => {
  assert.equal(frequency(69), 440);
  assert.equal(frequency(81), 880);
  assert.ok(Math.abs(frequency(60) - 261.6256) < 1e-4);
});

test("noteEvents gives one event at sounding pitch, starting at 0", () => {
  assert.deepEqual(noteEvents(69, B_FLAT, 1, 60), [
    { start: 0, duration: 1, midi: 67, frequency: frequency(67) },
  ]);
});

test("noteEvents times the note from its beats and the tempo", () => {
  assert.equal(noteEvents(60, CONCERT, 1, 120)[0].duration, 0.5);
  assert.equal(noteEvents(60, CONCERT, 4, 90)[0].duration, 4 * 60 / 90);
});
