import { test } from "node:test";
import assert from "node:assert/strict";
import { clickEvents, frequency, leadInBeats, parsePhrase, passEvents, phraseEvents, type Phase } from "../../src/index.ts";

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
const waltz = parsePhrase("\\time 3/4 \\key c \\major c'4 d'4 e'4");

test("leadInBeats gives a full bar's beats, or the bar's last two", () => {
  assert.equal(leadInBeats({ beats: 4, beatUnit: 4 }, "full"), 4);
  assert.equal(leadInBeats({ beats: 4, beatUnit: 4 }, "two"), 2);
  assert.equal(leadInBeats({ beats: 3, beatUnit: 4 }, "full"), 3);
  assert.equal(leadInBeats({ beats: 3, beatUnit: 4 }, "two"), 2);
  assert.equal(leadInBeats({ beats: 3, beatUnit: 8 }, "full"), 3);
  assert.equal(leadInBeats({ beats: 3, beatUnit: 8 }, "two"), 2);
});

test("passEvents counts a 4/4 bar's full lead-in 1 2 3 4 and the short one 3 4, in both phases, the click off or on", () => {
  for (const phase of PHASES) {
    for (const click of [false, true]) {
      const full = passEvents(quarters, phase, click, 0, 60, 4).clicks.slice(0, 4);
      assert.deepEqual(full, [
        { start: 0, accent: true, count: 1 },
        { start: 1, accent: false, count: 2 },
        { start: 2, accent: false, count: 3 },
        { start: 3, accent: false, count: 4 },
      ], `${phase} click ${click}`);
      const short = passEvents(quarters, phase, click, 0, 60, 2).clicks.slice(0, 2);
      assert.deepEqual(short, [
        { start: 0, accent: false, count: 3 },
        { start: 1, accent: false, count: 4 },
      ], `${phase} click ${click}`);
    }
  }
});

test("passEvents counts a 3/4 bar's full lead-in 1 2 3 and the short one 2 3, in both phases, the click off or on", () => {
  for (const phase of PHASES) {
    for (const click of [false, true]) {
      const counts = (leadIn: number) =>
        passEvents(waltz, phase, click, 0, 60, leadIn).clicks.slice(0, leadIn).map((c) => [c.start, c.accent, c.count]);
      assert.deepEqual(counts(3), [[0, true, 1], [1, false, 2], [2, false, 3]], `${phase} click ${click}`);
      assert.deepEqual(counts(2), [[0, false, 2], [1, false, 3]], `${phase} click ${click}`);
    }
  }
});

test("passEvents gives only the count-in's clicks with the click off, and every beat of the bars after it with it on", () => {
  for (const phase of PHASES) {
    assert.deepEqual(passEvents(quarters, phase, false, 0, 120, 4).clicks.length, 4, phase);
    assert.deepEqual(
      passEvents(quarters, phase, true, 0, 120, 4).clicks.slice(4),
      clickEvents(quarters.time, 2, 120).map((c) => ({ ...c, start: c.start + 2 })),
      phase,
    );
    assert.deepEqual(
      passEvents(quarters, phase, true, 0, 120, 2).clicks.slice(2),
      clickEvents(quarters.time, 2, 120).map((c) => ({ ...c, start: c.start + 1 })),
      phase,
    );
  }
});

test("passEvents clicks the four quarter beats of an eighth bar with the click on, a pair of eighths a beat, the downbeats accented", () => {
  const { clicks, notes } = passEvents(eighths, "listen", true, 0, 60, 4);
  const bars = clicks.slice(4);
  assert.deepEqual(
    bars.map((c) => [c.start, c.accent, c.count]),
    [0, 1, 2, 3, 4, 5, 6, 7].map((beat) => [beat + 4, beat % 4 === 0, (beat % 4) + 1]),
  );
  const pairs = notes.filter((n) => n.note % 2 === 0);
  assert.deepEqual(
    pairs.map((n) => n.start),
    bars.map((c) => c.start),
  );
});

test("passEvents gives no beat markers: the rhythm graph shows the beats", () => {
  for (const phase of PHASES) {
    assert.deepEqual(Object.keys(passEvents(quarters, phase, true, 0, 60, 4)).sort(), ["clicks", "end", "heads", "notes"]);
  }
});

test("passEvents sounds the notes after the lead-in in Listen and none in Your turn", () => {
  for (const click of [true, false]) {
    for (const leadIn of [4, 2]) {
      assert.deepEqual(
        passEvents(quarters, "listen", click, -2, 60, leadIn).notes,
        phraseEvents(quarters, -2, 60).map((e) => ({ ...e, start: e.start + leadIn })),
      );
      assert.deepEqual(passEvents(quarters, "your-turn", click, -2, 60, leadIn).notes, []);
    }
  }
});

test("passEvents lights every head at its note's start, the lead-in's beats in, in both phases, the click on or off", () => {
  for (const phase of PHASES) {
    for (const click of [true, false]) {
      assert.deepEqual(
        passEvents(quarters, phase, click, 0, 60, 4).heads,
        [
          { bar: 0, note: 0, start: 4 },
          { bar: 0, note: 1, start: 5 },
          { bar: 0, note: 2, start: 6 },
          { bar: 0, note: 3, start: 7 },
          { bar: 1, note: 0, start: 8 },
        ],
        `${phase} click ${click}`,
      );
      assert.equal(passEvents(quarters, phase, click, 0, 60, 2).heads[0].start, 2, `${phase} click ${click}`);
    }
  }
});

test("passEvents ends after the lead-in and the phrase's bars, so Your turn lasts as long as Listen", () => {
  assert.equal(passEvents(quarters, "listen", false, 0, 60, 4).end, 12);
  assert.equal(passEvents(quarters, "your-turn", false, 0, 60, 4).end, 12);
  assert.equal(passEvents(quarters, "your-turn", true, 0, 120, 4).end, 6);
  assert.equal(passEvents(quarters, "listen", false, 0, 60, 2).end, 10);
  assert.equal(passEvents(parsePhrase("\\time 3/8 \\key c \\major c'8 d'8 e'8"), "listen", false, 0, 60, 3).end, 6);
});

test("clickEvents clicks each beat, counted in its bar, with the downbeats accented", () => {
  assert.deepEqual(clickEvents({ beats: 4, beatUnit: 4 }, 2, 120), [
    { start: 0, accent: true, count: 1 },
    { start: 0.5, accent: false, count: 2 },
    { start: 1, accent: false, count: 3 },
    { start: 1.5, accent: false, count: 4 },
    { start: 2, accent: true, count: 1 },
    { start: 2.5, accent: false, count: 2 },
    { start: 3, accent: false, count: 3 },
    { start: 3.5, accent: false, count: 4 },
  ]);
  assert.deepEqual(
    clickEvents({ beats: 3, beatUnit: 4 }, 1, 60).map((c) => [c.accent, c.count]),
    [[true, 1], [false, 2], [false, 3]],
  );
});
