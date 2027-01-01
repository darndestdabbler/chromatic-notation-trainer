// A rational duration in whole notes: 1/4 is a quarter note. Always reduced,
// with a positive denominator, so two equal durations are deep-equal.

export interface Duration {
  num: number;
  den: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** The duration num/den, reduced. */
export function duration(num: number, den: number): Duration {
  if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) {
    throw new RangeError(`not a duration: ${num}/${den}`);
  }
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den) || 1;
  return { num: (sign * num) / g, den: (sign * den) / g };
}

export function add(a: Duration, b: Duration): Duration {
  return duration(a.num * b.den + b.num * a.den, a.den * b.den);
}

/** Negative when a is shorter than b, zero when equal, positive when longer. */
export function compare(a: Duration, b: Duration): number {
  return Math.sign(a.num * b.den - b.num * a.den);
}

/** The note values the subset writes: 1 whole, 2 half, 4 quarter, 8 eighth, 16 sixteenth. */
export const BASES = [1, 2, 4, 8, 16] as const;

/** A note value written as its base and dots: each dot adds half the last. */
export function noteValue(base: number, dots: number): Duration {
  if (!(BASES as readonly number[]).includes(base)) throw new RangeError(`not a note value: ${base}`);
  if (!Number.isInteger(dots) || dots < 0) throw new RangeError(`not a dot count: ${dots}`);
  // base, plus half, plus a quarter...: (2^(dots+1) - 1) / (base * 2^dots)
  const p = 2 ** dots;
  return duration(2 * p - 1, base * p);
}
