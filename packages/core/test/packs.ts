/** The nine bundled packs' ids, in the order the app lists them. */
export const PACKS = [
  "kite-4-369",
  "oval-4-369",
  "oval-3-369",
  "oval-2-3579",
  "oval-3-3579",
  "oval-3-48",
  "oval-4-48",
  "heart-4-369",
  "para-3-3579",
];

/**
 * Each pack's stem past its head (from the head's far edge to the tip), in
 * semitones, by the operator's rule 3 (session 119's second form): 0.52 of a
 * staff space and 1.92 times the head's size, the square root of its area.
 */
export const STEM_PAST_HEAD: Record<string, number> = {
  "kite-4-369": 6.9906,
  "oval-4-369": 8.5791,
  "oval-3-369": 7.8129,
  "oval-2-3579": 5.2087,
  "oval-3-3579": 6.3044,
  "oval-3-48": 8.3329,
  "oval-4-48": 10.4172,
  "heart-4-369": 8.3644,
  "para-3-3579": 6.0437,
};
