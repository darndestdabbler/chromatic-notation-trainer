import { test } from "node:test";
import assert from "node:assert/strict";
import { clickEvents, frequency, parsePhrase, phraseEvents } from "../../src/index.ts";

const quarters = parsePhrase("\\time 4/4 \\key c \\major c'4 d'4 e'4 f'4 | g'1");

test("phraseEvents times a bar of quarters at 60 bpm on the beats, at sounding pitch", () => {
  const events = phraseEvents(quarters, 0, 60);
  assert.deepEqual(
    events.slice(0, 4).map((e) => [e.start, e.duration, e.midi, e.bar, e.note]),
    [
      [0, 1, 60, 0, 0],
      [1, 1, 62, 0, 1],
      [2, 1, 64, 0, 2],
      [3, 1, 65, 0, 3],
    ],
  );
  assert.equal(events[0].frequency, frequency(60));
});

test("phraseEvents makes a whole note last the bar", () => {
  const whole = phraseEvents(quarters, 0, 60)[4];
  assert.deepEqual([whole.start, whole.duration, whole.midi, whole.bar, whole.note], [4, 4, 67, 1, 0]);
});

test("phraseEvents at half the bpm doubles every start and duration and changes no pitch", () => {
  const fast = phraseEvents(quarters, 0, 120);
  const slow = phraseEvents(quarters, 0, 60);
  assert.equal(slow.length, fast.length);
  slow.forEach((e, i) => {
    assert.equal(e.start, fast[i].start * 2);
    assert.equal(e.duration, fast[i].duration * 2);
    assert.equal(e.midi, fast[i].midi);
    assert.equal(e.frequency, fast[i].frequency);
  });
});

test("phraseEvents shifts midi by the transposition", () => {
  const concert = phraseEvents(quarters, 0, 60);
  const bFlat = phraseEvents(quarters, -2, 60);
  bFlat.forEach((e, i) => {
    assert.equal(e.midi, concert[i].midi - 2);
    assert.equal(e.frequency, frequency(e.midi));
  });
});

test("phraseEvents lets a rest take its time and a tie lengthen the note before it", () => {
  const events = phraseEvents(parsePhrase("\\time 4/4 \\key c \\major r4 c'2 ~ c'4 | d'1"), 0, 60);
  assert.deepEqual(
    events.map((e) => [e.start, e.duration, e.midi, e.bar, e.note]),
    [
      [1, 3, 60, 0, 1],
      [4, 4, 62, 1, 0],
    ],
  );
});

test("phraseEvents times the beat as the time signature's beat unit", () => {
  const events = phraseEvents(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8"), 0, 60);
  assert.deepEqual(
    events.map((e) => e.start),
    [0, 1, 2],
  );
});

test("clickEvents clicks each beat with the downbeats accented", () => {
  assert.deepEqual(clickEvents({ beats: 4, beatUnit: 4 }, 2, 120), [
    { start: 0, accent: true },
    { start: 0.5, accent: false },
    { start: 1, accent: false },
    { start: 1.5, accent: false },
    { start: 2, accent: true },
    { start: 2.5, accent: false },
    { start: 3, accent: false },
    { start: 3.5, accent: false },
  ]);
  assert.deepEqual(
    clickEvents({ beats: 3, beatUnit: 4 }, 1, 60).map((c) => c.accent),
    [true, false, false],
  );
});
