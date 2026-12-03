// Tests of the demo settings loader (demo R8). Bounds and defaults are read from the file; no default number is asserted.

import { describe, expect, it, vi } from "vitest";
import lalaiMentah from "../../demo.lalai.json" with { type: "json" };
import { hadDemoLalai, muatLalaiDemo, namaRahsiaDemo, tetapanDemo, tetapanDemoLalai } from "./tetapan";

const had = hadDemoLalai;
const rahsiaSah = "Zq9!".repeat(Math.ceil(had.rahsiaPanjangMin / 4)).slice(0, had.rahsiaPanjangMin);
const envSah = { [namaRahsiaDemo]: rahsiaSah };

type FailMentah = { demo: Record<string, unknown>; had: Record<string, unknown> };
const salinFail = () => JSON.parse(JSON.stringify(lalaiMentah)) as FailMentah;

function muat(ganti?: unknown, env: Record<string, string | undefined> = envSah) {
  const log = vi.fn<(baris: string) => void>();
  const konfig = ganti === undefined ? undefined : { tetapan: { tetapanDemo: ganti } };
  return { log, hasil: () => tetapanDemo({ konfig, env, log }) };
}

describe("the defaults file", () => {
  it("passes its own schema, and its defaults sit inside its bounds", () => {
    const { lalai } = muatLalaiDemo(lalaiMentah);
    expect(lalai).toEqual(tetapanDemoLalai);
    expect(lalai.umurJam).toBeGreaterThanOrEqual(had.umurJam.min);
    expect(lalai.umurJam).toBeLessThanOrEqual(had.umurJam.maks);
  });

  it("loads with no override and a good secret: settings as in the file, secret returned apart", () => {
    const { log, hasil } = muat();
    const { tetapan, rahsia } = hasil();
    expect(tetapan).toEqual(tetapanDemoLalai);
    expect(rahsia).toBe(rahsiaSah);
    expect(JSON.stringify(tetapan)).not.toContain(rahsiaSah);
    expect(log).not.toHaveBeenCalled();
  });

  it("has buttons with unique keys and a list of trusted ranges", () => {
    const kunci = tetapanDemoLalai.butang.map((b) => b.kunci);
    expect(kunci.length).toBeGreaterThan(0);
    expect(new Set(kunci).size).toBe(kunci.length);
    expect(tetapanDemoLalai.proksiDipercayai.length).toBeGreaterThan(0);
  });

  it("refuses a file whose bounds or values are wrong, naming the field", () => {
    const a = salinFail();
    a.demo.umurJam = had.umurJam.maks + 1;
    expect(() => muatLalaiDemo(a)).toThrow(/demo\.lalai\.json: demo\.umurJam/);
    const b = salinFail();
    b.had.umurJam = { min: 5, maks: 2 };
    expect(() => muatLalaiDemo(b)).toThrow(/demo\.lalai\.json: had\.umurJam/);
    const c = salinFail();
    c.had.rahsiaPanjangMin = 0;
    expect(() => muatLalaiDemo(c)).toThrow(/had\.rahsiaPanjangMin/);
    expect(() => muatLalaiDemo({ demo: {} })).toThrow(/demo\.lalai\.json/);
  });
});

describe("the app override", () => {
  it("replaces single values and keeps the rest", () => {
    const { tetapan } = muat({ umurJam: had.umurJam.min, bilTenanMaks: had.bilTenanMaks.min }).hasil();
    expect(tetapan.umurJam).toBe(had.umurJam.min);
    expect(tetapan.bilTenanMaks).toBe(had.bilTenanMaks.min);
    expect(tetapan.awalanSlug).toBe(tetapanDemoLalai.awalanSlug);
    expect(tetapan.butang).toEqual(tetapanDemoLalai.butang);
  });

  it("takes the e-mail domain of demo users from the settings and can override it", () => {
    expect(tetapanDemoLalai.domainEmel).toMatch(/^[a-z0-9.-]+\.[a-z0-9-]+$/);
    expect(muat({ domainEmel: "contoh.test" }).hasil().tetapan.domainEmel).toBe("contoh.test");
  });

  it("accepts a template key on a button, and a button without one", () => {
    const butang = [
      { kunci: "satu", peranan: "staf", label: "demo.cubaGuru" },
      { kunci: "dua", peranan: "pentadbir", label: "demo.cubaAdmin", templat: "rumah-hantu" },
    ];
    expect(muat({ butang }).hasil().tetapan.butang).toEqual(butang);
    expect("templat" in (tetapanDemoLalai.butang[0] ?? {})).toBe(false);
  });

  it("writes no template key into the defaults file", () => {
    for (const b of (lalaiMentah as FailMentah).demo.butang as Record<string, unknown>[]) {
      expect(b).not.toHaveProperty("templat");
    }
  });

  it("merges `had` key by key and replaces lists whole", () => {
    const butang = [{ kunci: "satu", peranan: "staf", label: "demo.cubaGuru" }];
    const ganti = { had: { permulaan: had.permulaan.min }, butang, proksiDipercayai: ["10.0.0.0/8"] };
    const { tetapan } = muat(ganti).hasil();
    expect(tetapan.had).toEqual({ ...tetapanDemoLalai.had, permulaan: had.permulaan.min });
    expect(tetapan.butang).toEqual(butang);
    expect(tetapan.proksiDipercayai).toEqual(["10.0.0.0/8"]);
  });

  it("can switch the demo off, with an empty button list and no secret, without a log line", () => {
    const { log, hasil } = muat({ hidup: false, butang: [] }, {});
    const { tetapan, rahsia } = hasil();
    expect(tetapan.hidup).toBe(false);
    expect(rahsia).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  const butangSatu = (ganti: Record<string, unknown>) => [{ kunci: "x", peranan: "staf", label: "a", ...ganti }];
  const salah: [string, unknown, RegExp][] = [
    ["lifetime above the maximum", { umurJam: had.umurJam.maks + 1 }, /tetapanDemo\.umurJam/],
    ["lifetime below the minimum", { umurJam: had.umurJam.min - 1 }, /tetapanDemo\.umurJam/],
    ["lifetime not whole", { umurJam: 1.5 }, /tetapanDemo\.umurJam/],
    ["prefix with capitals", { awalanSlug: "Demo-" }, /tetapanDemo\.awalanSlug/],
    ["prefix with an underscore", { awalanSlug: "demo_" }, /tetapanDemo\.awalanSlug/],
    ["prefix starting with a hyphen", { awalanSlug: "-demo" }, /tetapanDemo\.awalanSlug/],
    ["empty prefix", { awalanSlug: "" }, /tetapanDemo\.awalanSlug/],
    ["prefix too long", { awalanSlug: "a".repeat(had.awalanSlug.maks + 1) }, /tetapanDemo\.awalanSlug/],
    [
      "prefix plus random part longer than the slug maximum",
      { awalanSlug: "a".repeat(had.awalanSlug.maks), panjangRawakByte: had.panjangRawakByte.maks },
      /tetapanDemo\.awalanSlug: prefix and random part make a slug of/,
    ],
    ["too few random bytes", { panjangRawakByte: had.panjangRawakByte.min - 1 }, /tetapanDemo\.panjangRawakByte/],
    ["limit window of 0", { had: { tetingkapMinit: 0 } }, /tetapanDemo\.had\.tetingkapMinit/],
    ["unknown key", { tidakAda: 1 }, /tidakAda/],
    ["unknown key in had", { had: { lain: 1 } }, /lain/],
    ["had not an object", { had: 5 }, /tetapanDemo\.had/],
    ["role that is not a skeleton role", { butang: butangSatu({ peranan: "admin" }) }, /butang\.0\.peranan/],
    ["empty label", { butang: butangSatu({ label: "" }) }, /butang\.0\.label/],
    ["template key with capitals", { butang: butangSatu({ templat: "Rumah" }) }, /butang\.0\.templat/],
    ["template key with an underscore", { butang: butangSatu({ templat: "rumah_hantu" }) }, /butang\.0\.templat/],
    ["template key empty", { butang: butangSatu({ templat: "" }) }, /butang\.0\.templat/],
    ["template key not text", { butang: butangSatu({ templat: 5 }) }, /butang\.0\.templat/],
    ["empty button list while on", { hidup: true, butang: [] }, /tetapanDemo\.butang/],
    [
      "duplicate button key",
      { butang: [...butangSatu({}), ...butangSatu({ peranan: "pentadbir" })] },
      /butang\.1\.kunci/,
    ],
    ["bad range (prefix too long)", { proksiDipercayai: ["10.0.0.0/8", "10.0.0.0/33"] }, /proksiDipercayai\.1/],
    ["range without a prefix", { proksiDipercayai: ["10.0.0.1"] }, /proksiDipercayai\.0/],
    ["sign-up flag not a boolean", { daftarAwam: "no" }, /tetapanDemo\.daftarAwam/],
    ["e-mail domain with capitals", { domainEmel: "Demo.Invalid" }, /tetapanDemo\.domainEmel/],
    ["e-mail domain of one label", { domainEmel: "localhost" }, /tetapanDemo\.domainEmel/],
    ["e-mail domain with an address in it", { domainEmel: "a@demo.invalid" }, /tetapanDemo\.domainEmel/],
    ["e-mail domain with an empty label", { domainEmel: "demo..invalid" }, /tetapanDemo\.domainEmel/],
    ["e-mail domain empty", { domainEmel: "" }, /tetapanDemo\.domainEmel/],
    ["e-mail domain not text", { domainEmel: 5 }, /tetapanDemo\.domainEmel/],
    ["override not an object", 5, /tetapanDemo/],
  ];
  it.each(salah)("throws for %s and names the field", (_nama, ganti, polanya) => {
    expect(() => muat(ganti).hasil()).toThrow(polanya);
  });
});

describe("the secret", () => {
  it("missing: the demo is off, one log line, no secret", () => {
    const { log, hasil } = muat(undefined, {});
    const { tetapan, rahsia } = hasil();
    expect(tetapan.hidup).toBe(false);
    expect(rahsia).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain(namaRahsiaDemo);
  });

  it("shorter than the minimum: off, one log line that does not hold the value", () => {
    const pendek = rahsiaSah.slice(0, had.rahsiaPanjangMin - 1);
    const { log, hasil } = muat(undefined, { [namaRahsiaDemo]: pendek });
    const { tetapan, rahsia } = hasil();
    expect(tetapan.hidup).toBe(false);
    expect(rahsia).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).not.toContain(pendek);
    expect(JSON.stringify(tetapan)).not.toContain(pendek);
  });

  it("exactly the minimum length is accepted", () => {
    const { log, hasil } = muat(undefined, { [namaRahsiaDemo]: rahsiaSah });
    expect(hasil().tetapan.hidup).toBe(tetapanDemoLalai.hidup);
    expect(log).not.toHaveBeenCalled();
  });

  it("an empty value, or one that is only spaces, counts as missing", () => {
    for (const nilai of ["", " ".repeat(had.rahsiaPanjangMin * 2)]) {
      const { log, hasil } = muat(undefined, { [namaRahsiaDemo]: nilai });
      expect(hasil().tetapan.hidup).toBe(false);
      expect(log).toHaveBeenCalledTimes(1);
    }
  });

  it("is not read when the demo is off by setting", () => {
    const { log, hasil } = muat({ hidup: false }, { [namaRahsiaDemo]: "x" });
    expect(hasil().rahsia).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });
});
