// Slug of a demo tenant: a prefix plus the base32 text of random bytes (demo R1: at least 80 bits, from a secure source).
// Pure: the random source is a parameter, so tests inject bytes and the caller passes node:crypto.

import { slugSah } from "../peranan";

const ABJAD = "abcdefghijklmnopqrstuvwxyz234567"; // RFC 4648 base32, lowercase
const BIT_ABJAD = 5;

/** Lowercase RFC 4648 base32 of `bait`, without `=` padding. */
export function base32(bait: Uint8Array): string {
  let hasil = "";
  let simpanan = 0;
  let bit = 0;
  for (const b of bait) {
    simpanan = (simpanan << 8) | b;
    bit += 8;
    while (bit >= BIT_ABJAD) {
      hasil += ABJAD.charAt((simpanan >>> (bit - BIT_ABJAD)) & 31);
      bit -= BIT_ABJAD;
    }
    simpanan &= (1 << bit) - 1;
  }
  if (bit > 0) hasil += ABJAD.charAt((simpanan << (BIT_ABJAD - bit)) & 31);
  return hasil;
}

/** Number of base32 characters (no padding) that `bilBait` bytes need. */
export function panjangBase32(bilBait: number): number {
  return Math.ceil((bilBait * 8) / BIT_ABJAD);
}

/**
 * `awalan` + base32 of `bait` bytes drawn from `rawak(bait)`. Throws `RangeError` when `bait` is not a positive whole
 * number, when the source returns another number of bytes, or when the result is not a valid organisation slug
 * (`slugSah`), so a caller can never store a slug the rest of the skeleton would refuse.
 */
export function slugDemo(awalan: string, bait: number, rawak: (n: number) => Uint8Array): string {
  if (!Number.isInteger(bait) || bait < 1) throw new RangeError(`Invalid byte count ${bait}`);
  const data = rawak(bait);
  if (data.length !== bait) throw new RangeError(`Random source returned ${data.length} bytes, expected ${bait}`);
  const slug = awalan + base32(data);
  if (!slugSah(slug)) throw new RangeError("The prefix and random part do not make a valid slug"); // never name the slug
  return slug;
}
