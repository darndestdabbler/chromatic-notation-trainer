import { test } from "node:test";
import assert from "node:assert/strict";
import { add, compare, duration, noteValue } from "../../src/index.ts";

test("duration reduces, keeps the denominator positive, and refuses a zero or fractional part", () => {
  assert.deepEqual(duration(2, 8), { num: 1, den: 4 });
  assert.deepEqual(duration(6, 4), { num: 3, den: 2 });
  assert.deepEqual(duration(1, -2), { num: -1, den: 2 });
  assert.deepEqual(duration(0, 5), { num: 0, den: 1 });
  assert.throws(() => duration(1, 0), RangeError);
  assert.throws(() => duration(1.5, 2), RangeError);
});

test("add sums two durations, reduced", () => {
  assert.deepEqual(add(duration(1, 4), duration(1, 4)), { num: 1, den: 2 });
  assert.deepEqual(add(duration(3, 8), duration(1, 8)), { num: 1, den: 2 });
  assert.deepEqual(add(duration(1, 2), duration(1, 3)), { num: 5, den: 6 });
});

test("compare orders durations", () => {
  assert.equal(compare(duration(1, 4), duration(2, 8)), 0);
  assert.equal(compare(duration(1, 8), duration(1, 4)), -1);
  assert.equal(compare(duration(3, 4), duration(1, 2)), 1);
});

test("noteValue gives the plain and dotted values of each base", () => {
  assert.deepEqual(noteValue(1, 0), { num: 1, den: 1 });
  assert.deepEqual(noteValue(2, 0), { num: 1, den: 2 });
  assert.deepEqual(noteValue(4, 0), { num: 1, den: 4 });
  assert.deepEqual(noteValue(8, 0), { num: 1, den: 8 });
  assert.deepEqual(noteValue(16, 0), { num: 1, den: 16 });
  assert.deepEqual(noteValue(2, 1), { num: 3, den: 4 });
  assert.deepEqual(noteValue(4, 1), { num: 3, den: 8 });
  assert.deepEqual(noteValue(4, 2), { num: 7, den: 16 });
  assert.throws(() => noteValue(3, 0), RangeError);
  assert.throws(() => noteValue(4, -1), RangeError);
});
