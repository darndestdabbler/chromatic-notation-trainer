import { test } from "node:test";
import assert from "node:assert/strict";
import { clickEvents, frequency, parsePhrase, passEvents, phraseEvents, type Phase } from "../../src/index.ts";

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

const PHASES: Phase[] = ["listen", "your-turn"];
/** Two bars of eighths, as the generator gives them: 4/4, a beat a pair. */
const eighths = parsePhrase(
  "\\time 4/4 \\key c \\major c'8 d'8 c'8 d'8 c'8 d'8 c'8 d'8 | d'8 c'8 d'8 c'8 d'8 c'8 d'8 c'8",
);

test("passEvents clicks the four quarter beats of an eighth bar with the click on, a pair of eighths a beat, the downbeats accented", () => {
  const { clicks } = passEvents(eighths, "listen", true, 0, 60);
  assert.deepEqual(
    clicks.map((c) => [c.start, c.accent]),
    [0, 1, 2, 3, 4, 5, 6, 7].map((beat) => [beat, beat % 4 === 0]),
  );
  const pairs = passEvents(eighths, "listen", true, 0, 60).notes.filter((n) => n.note % 2 === 0);
  assert.deepEqual(
    pairs.map((n) => n.start),
    clicks.map((c) => c.start),
  );
});

test("passEvents clicks every beat in both phases with the click on, and none with it off", () => {
  for (const phase of PHASES) {
    assert.deepEqual(passEvents(quarters, phase, true, 0, 120).clicks, clickEvents(quarters.time, 2, 120), phase);
    assert.deepEqual(passEvents(quarters, phase, false, 0, 120).clicks, [], phase);
  }
});

test("passEvents lights a marker on every beat in both phases, the click on or off", () => {
  for (const phase of PHASES) {
    for (const click of [true, false]) {
      assert.deepEqual(
        passEvents(quarters, phase, click, 0, 120).markers,
        clickEvents(quarters.time, 2, 120).map((c, beat) => ({ beat, start: c.start })),
        `${phase} click ${click}`,
      );
    }
  }
});

test("passEvents sounds the notes in Listen and none in Your turn", () => {
  for (const click of [true, false]) {
    assert.deepEqual(passEvents(quarters, "listen", click, -2, 60).notes, phraseEvents(quarters, -2, 60));
    assert.deepEqual(passEvents(quarters, "your-turn", click, -2, 60).notes, []);
  }
});

test("passEvents lights every head at its note's start in both phases, the click on or off", () => {
  for (const phase of PHASES) {
    for (const click of [true, false]) {
      assert.deepEqual(
        passEvents(quarters, phase, click, 0, 60).heads,
        [
          { bar: 0, note: 0, start: 0 },
          { bar: 0, note: 1, start: 1 },
          { bar: 0, note: 2, start: 2 },
          { bar: 0, note: 3, start: 3 },
          { bar: 1, note: 0, start: 4 },
        ],
        `${phase} click ${click}`,
      );
    }
  }
});

test("passEvents ends after the phrase's bars, so Your turn lasts as long as Listen", () => {
  assert.equal(passEvents(quarters, "listen", false, 0, 60).end, 8);
  assert.equal(passEvents(quarters, "your-turn", false, 0, 60).end, 8);
  assert.equal(passEvents(quarters, "your-turn", true, 0, 120).end, 4);
  assert.equal(passEvents(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8"), "listen", false, 0, 60).end, 3);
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
