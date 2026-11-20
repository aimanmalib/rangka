// Property of the resource type keys (R3, R2): whatever the labels, the derived keys are unique, non-empty and made of
// `a-z`, `0-9` and `-`, and a key that already exists is never reused. Validates R3 (type keys the schema accepts).
// The checks are plain predicates (not `expect` in loops) and the runs are few, so the file stays fast on a slow machine.
// `turunSemuaKunci` and `nomborKetat` now live in `@rangka/teras`; teras has no fast-check, so their properties stay here.

import { nomborKetat, turunSemuaKunci } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { skemaTetapanTempah } from "../tetapan/skema";
import { tetapanTempahContoh } from "../ujian/fixture";
import { bacaBorangTetapan } from "./borangTetapan";

const MASA_HAD = 30_000;
const RUNS = { numRuns: 40 };
const bentukKunci = /^[a-z0-9-]+$/;
const arbLabel = fc.oneof(fc.string({ maxLength: 20 }), fc.string({ unit: "grapheme", maxLength: 20 }));
const arbKunciSedia = fc.array(fc.stringMatching(/^[a-z0-9-]{1,8}$/), { maxLength: 10 });

describe("turunSemuaKunci (property)", { timeout: MASA_HAD }, () => {
  it("gives one unique, non-empty, well-formed key per label, none already in use", () => {
    fc.assert(
      fc.property(fc.array(arbLabel, { maxLength: 30 }), arbKunciSedia, (label, sedia) => {
        const kunci = turunSemuaKunci(label, sedia);
        return (
          kunci.length === label.length &&
          new Set(kunci).size === kunci.length &&
          kunci.every((k) => bentukKunci.test(k) && !sedia.includes(k))
        );
      }),
      RUNS,
    );
  });
});

describe("bacaBorangTetapan (property)", { timeout: MASA_HAD }, () => {
  const dasar = tetapanTempahContoh();
  const had = { panjangLabelJenisMaks: 40, bilJenisMaks: 40 };
  const kunciAsal = dasar.jenisSumber.map((j) => j.kunci);

  it("rows added with any labels get keys that never touch the existing ones and never break the key rules", () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(arbLabel, arbLabel), { minLength: 1, maxLength: 12 }), (pasangan) => {
        const badan = {
          panjangSlotMinit: String(dasar.panjangSlotMinit),
          panjangMaksMinit: String(dasar.panjangMaksMinit),
          hariKeHadapan: String(dasar.hariKeHadapan),
          perluKelulusan: dasar.perluKelulusan,
          jenisKunci: kunciAsal.concat(pasangan.map(() => "")),
          jenisMs: dasar.jenisSumber.map((j) => j.label.ms).concat(pasangan.map(([ms]) => ms)),
          jenisEn: dasar.jenisSumber.map((j) => j.label.en).concat(pasangan.map(([, en]) => en)),
        };
        const { calon } = bacaBorangTetapan(badan, had);
        const kunci = (calon as { jenisSumber: { kunci: string }[] }).jenisSumber.map((j) => j.kunci);
        const hasil = skemaTetapanTempah.safeParse(calon);
        // The only schema complaints can be about an empty label, never about a key.
        const hanyaLabel = hasil.success || hasil.error.issues.every((isu) => isu.path.slice(-2, -1)[0] === "label");
        return (
          new Set(kunci).size === kunci.length &&
          kunci.slice(0, kunciAsal.length).every((k, i) => k === kunciAsal[i]) &&
          kunci.every((k) => bentukKunci.test(k)) &&
          hanyaLabel
        );
      }),
      RUNS,
    );
  });
});

describe("nomborKetat (property)", { timeout: MASA_HAD }, () => {
  it("reads the decimal text of any whole number up to 15 digits back as that number", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 999_999_999_999_999 }),
        fc.constantFrom("", " ", "  "),
        (n, ruang) => nomborKetat(`${ruang}${n}${ruang}`) === n,
      ),
      RUNS,
    );
  });

  it("leaves any text that is not plain digits as text", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !/^\s*[0-9]{1,15}\s*$/.test(s)),
        (s) => nomborKetat(s) === s,
      ),
      RUNS,
    );
    expect(nomborKetat("1e2")).toBe("1e2");
  });
});
