import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tetapanHadirContoh } from "./fixture";
import { type Kerosakan, PelaksanaIngatan } from "./ingatan";
import {
  type Ahli,
  arbAcak,
  arbAhli,
  arbMula,
  arbOperasi,
  arbSetelan,
  binaAcak,
  type Operasi,
  type PilihKod,
  type RujukOrang,
} from "./penjana";
import { huraikanPerbezaan, jalankanOperasi, pilihanJalan } from "./servis";

// Test values chosen here for the scenarios; none of them is a default of konfig.json.
const setelan = tetapanHadirContoh({
  panjangKod: 6,
  saatPutaran: 30,
  grace: 1,
  hadSalah: 3,
  saatKunci: 120,
  lewatMinit: 5,
  panjangSesiMinit: 60,
  hariTandaManual: 2,
  peranJangkaan: ["pengguna"],
});
const orang: Ahli[] = [
  { id: "orang-1", peranan: "staf" },
  { id: "orang-2", peranan: "pengguna" },
  { id: "orang-3", peranan: "pengguna" },
];
const mula = Date.UTC(2030, 0, 7, 1, 0, 0);

const semasa: PilihKod = { tipe: "semasa" };
const daftar = (o: RujukOrang, kod: PilihKod, sesi = 0): Operasi => ({ jenis: "daftar", sesi, orang: o, kod });
const tanda = (sasaran: RujukOrang, sesi = 0): Operasi => ({ jenis: "tanda", sesi, sasaran });
const tutup: Operasi = { jenis: "tutup", sesi: 0 };
const maju = (m: Extract<Operasi, { jenis: "majuMasa" }>["maju"]): Operasi => ({ jenis: "majuMasa", maju: m });
const salah: PilihKod = { tipe: "taip", nilai: "111111" };

async function jalan(ops: Operasi[], ganti: Partial<typeof setelan> = {}, rosak?: Kerosakan) {
  const s = { ...setelan, ...ganti };
  const pilihan = pilihanJalan({ setelan: s, mula, orang });
  const pelaksana = new PelaksanaIngatan(new Set(orang.map((o) => o.id)), binaAcak(7), rosak);
  return jalankanOperasi(ops, pelaksana, pilihan);
}

const jenisLangkah = (k: Awaited<ReturnType<typeof jalan>>) => k.langkah.map((l) => l.sebenar.jenis);

describe("pilihanJalan", () => {
  it("opens two sesi: the first now with the default roles expected, the second one window later with every other person", () => {
    const p = pilihanJalan({ setelan, mula, orang });
    expect(p.sesi.map((s) => s.id)).toEqual(["sesi-1", "sesi-2"]);
    expect(p.sesi[0]?.mula).toBe(mula);
    expect(p.sesi[0]?.jangkaanIds).toEqual(["orang-2", "orang-3"]);
    expect(p.sesi[1]?.mula).toBe(mula + setelan.saatPutaran * 1000);
    expect(p.sesi[1]?.jangkaanIds).toEqual(["orang-1", "orang-3"]);
    expect(p.sesi.every((s) => s.pembukaId === "orang-1" && s.panjangMinit === setelan.panjangSesiMinit)).toBe(true);
  });

  it("refuses a run without members", () => {
    expect(() => pilihanJalan({ setelan, mula, orang: [] })).toThrow();
  });
});

describe("runner against an implementation that follows the rules", () => {
  it("agrees on a check-in, a repeat, and an extra outside the expected list", async () => {
    const k = await jalan([daftar(1, semasa), daftar(1, semasa), daftar(0, semasa)]);
    expect(huraikanPerbezaan(k)).toBe("");
    expect(k.sepadan).toBe(true);
    expect(k.langkah[0]?.dijangka).toEqual({ jenis: "ok", pada: mula, status: "hadir", dijangka: true });
    expect(k.langkah[1]?.dijangka).toEqual({ jenis: "sudahHadir", pada: mula });
    expect(k.langkah[2]?.dijangka).toEqual({ jenis: "ok", pada: mula, status: "hadir", dijangka: false });
    expect(k.model.kehadiran("sesi-1").map((b) => b.penggunaId)).toEqual(["orang-1", "orang-2"]);
  });

  it("accepts the previous window with grace 1 and refuses it with grace 0", async () => {
    const ops = [daftar(0, semasa), maju({ tipe: "kePinggir", ofset: 0 }), daftar(1, { tipe: "sebelum" })];
    const dengan = await jalan(ops, { grace: 1 });
    const tanpa = await jalan(ops, { grace: 0 });
    expect(dengan.sepadan && tanpa.sepadan).toBe(true);
    expect(jenisLangkah(dengan)).toEqual(["ok", "masa", "ok"]);
    expect(jenisLangkah(tanpa)).toEqual(["ok", "masa", "kodSalah"]);
  });

  it("refuses a code two windows old, and accepts window n-1 up to the last ms before the edge that ends its grace", async () => {
    for (const grace of [0, 1] as const) {
      const k = await jalan(
        [daftar(0, semasa), maju({ tipe: "tetingkap", bil: 2 }), daftar(1, { tipe: "lebihLama" })],
        { grace },
      );
      expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
      expect(jenisLangkah(k)).toEqual(["ok", "masa", "kodSalah"]);
    }
    const tepi = await jalan([
      daftar(0, semasa),
      maju({ tipe: "kePinggir", ofset: 0 }),
      maju({ tipe: "kePinggir", ofset: -1 }),
      daftar(1, { tipe: "sebelum" }),
      maju({ tipe: "kePinggir", ofset: 0 }),
      daftar(2, { tipe: "lebihLama" }),
    ]);
    expect(tepi.sepadan, huraikanPerbezaan(tepi)).toBe(true);
    expect(jenisLangkah(tepi)).toEqual(["ok", "masa", "masa", "ok", "masa", "kodSalah"]);
  });

  it("locks a person out after the limit, refuses a correct code inside it, and allows a retry after it", async () => {
    const k = await jalan([
      daftar(1, salah),
      daftar(1, salah),
      daftar(1, salah),
      daftar(1, semasa),
      daftar(2, semasa),
      maju({ tipe: "minit", minit: 5 }),
      daftar(1, semasa),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(jenisLangkah(k)).toEqual(["kodSalah", "kodSalah", "kodSalah", "terkunci", "ok", "masa", "ok"]);
    expect(k.langkah[3]?.dijangka).toEqual({ jenis: "terkunci", saat: setelan.saatKunci });
  });

  it("counts a wrong shape as a wrong attempt, and lets an already marked person off", async () => {
    const k = await jalan([
      daftar(1, semasa),
      daftar(1, salah),
      daftar(1, salah),
      daftar(1, salah),
      daftar(2, { tipe: "taip", nilai: "" }),
      daftar(2, { tipe: "taip", nilai: "12a456" }),
      daftar(2, { tipe: "taip", nilai: "1234567" }),
      daftar(2, semasa),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(jenisLangkah(k)).toEqual([
      "ok",
      "sudahHadir",
      "sudahHadir",
      "sudahHadir",
      "kodSalah",
      "kodSalah",
      "kodSalah",
      "terkunci",
    ]);
  });

  it("refuses a closed sesi, erases its codes, still allows a manual mark, and then a late one", async () => {
    const k = await jalan([
      daftar(1, semasa),
      tutup,
      tutup,
      daftar(2, semasa),
      tanda(2),
      tanda(2),
      maju({ tipe: "ms", ms: 3 * 86_400_000 }),
      tanda(0),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(jenisLangkah(k)).toEqual([
      "ok",
      "ok",
      "sesiDitutup",
      "sesiDitutup",
      "ok",
      "sudahHadir",
      "masa",
      "sudahLepas",
    ]);
    expect(k.model.ditutup("sesi-1")).toBe(true);
    expect(k.langkah[4]?.dijangka).toMatchObject({ jenis: "ok", dijangka: true });
  });

  it("treats a sesi as closed from its planned end to the millisecond, and marks `lewat` after the threshold", async () => {
    const k = await jalan([
      daftar(1, semasa),
      maju({ tipe: "kePenghujung", sesi: 0, ofset: -1 }),
      daftar(2, semasa),
      maju({ tipe: "ms", ms: 1 }),
      daftar(0, semasa),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(jenisLangkah(k)).toEqual(["ok", "masa", "ok", "masa", "sesiDitutup"]);
    expect(k.langkah[2]?.dijangka).toMatchObject({ jenis: "ok", status: "lewat" });
  });

  it("calls a check-in `hadir` at the threshold and `lewat` one ms after it", async () => {
    const k = await jalan([
      maju({ tipe: "ms", ms: setelan.lewatMinit * 60_000 }),
      daftar(1, semasa),
      maju({ tipe: "ms", ms: 1 }),
      daftar(2, semasa),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(k.langkah[1]?.dijangka).toMatchObject({ jenis: "ok", status: "hadir" });
    expect(k.langkah[3]?.dijangka).toMatchObject({ jenis: "ok", status: "lewat" });
  });

  it("refuses a sesi that has not begun, and a person who is not a member", async () => {
    const k = await jalan([
      daftar(1, semasa, 1),
      tanda(1, 1),
      daftar("luar", semasa),
      tanda("luar"),
      maju({ tipe: "kePinggir", ofset: 0 }),
      daftar(1, semasa, 1),
    ]);
    expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
    expect(jenisLangkah(k)).toEqual(["belumMula", "belumMula", "bukanAhli", "bukanAhli", "masa", "ok"]);
  });

  it("agrees on any generated settings, start, people, seed and operations", async () => {
    const jalanan = arbSetelan.chain((s) =>
      fc.tuple(
        fc.constant(s),
        arbMula,
        arbAhli,
        arbAcak,
        arbOperasi({ panjangKod: s.panjangKod, bilOrang: 4, panjangMaks: 30 }),
      ),
    );
    const jenisDilihat = new Set<string>();
    await fc.assert(
      fc.asyncProperty(jalanan, async ([s, tMula, ahli, benih, ops]) => {
        const pilihan = pilihanJalan({ setelan: s, mula: tMula, orang: ahli });
        const pelaksana = new PelaksanaIngatan(new Set(ahli.map((a) => a.id)), benih.baru());
        const k = await jalankanOperasi(ops, pelaksana, pilihan);
        expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
        for (const l of k.langkah) jenisDilihat.add(l.dijangka.jenis);
      }),
      { numRuns: 100 },
    );
    // The run is not trivial: the main outcomes were all reached.
    for (const j of ["ok", "sudahHadir", "kodSalah", "sesiDitutup", "belumMula", "bukanAhli"]) {
      expect(jenisDilihat.has(j), j).toBe(true);
    }
  });
});

describe("runner against deliberately broken implementations", () => {
  it("reports a second row for one person (`duaBaris`)", async () => {
    const k = await jalan([daftar(1, semasa), daftar(1, semasa)], {}, "duaBaris");
    expect(k.sepadan).toBe(false);
    expect(k.langkah[0]?.sepadan).toBe(true);
    expect(k.langkah[1]).toMatchObject({
      sepadan: false,
      dijangka: { jenis: "sudahHadir" },
      sebenar: { jenis: "ok" },
    });
    expect(k.perbezaanAkhir.some((p) => p.includes("2 rows for orang-2"))).toBe(true);
    const laporan = huraikanPerbezaan(k);
    expect(laporan).toContain("step 1");
    expect(laporan).toContain("sudahHadir");
  });

  it("reports a code older than n - grace being accepted (`kodLama`)", async () => {
    for (const grace of [0, 1] as const) {
      const k = await jalan(
        [daftar(0, semasa), maju({ tipe: "tetingkap", bil: 2 }), daftar(1, { tipe: "lebihLama" })],
        { grace },
        "kodLama",
      );
      expect(k.sepadan).toBe(false);
      expect(k.langkah[2]).toMatchObject({ sepadan: false, dijangka: { jenis: "kodSalah" }, sebenar: { jenis: "ok" } });
      expect(k.perbezaanAkhir.some((p) => p.includes("kehadiran differs"))).toBe(true);
    }
  });

  it("is quiet when everything agrees", async () => {
    expect(huraikanPerbezaan(await jalan([daftar(1, semasa)]))).toBe("");
  });
});
