// Tests of `semaiSemulaTempah` (the nightly re-anchor of the haunted-house showcase organisation). The organisation and
// users are fixtures; the seed data is the real benih-rumah-hantu.json with fixture e-mails, and the zone and opening
// hours are read from the teras seed file, so no hours are written here.

import { hariMingguTarikh, minitDariJam, tarikhDiZon } from "@rangka/teras";
import { type Db, skema } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli, tulisTetapanOrg } from "@rangka/teras/ujian";
import { semaiTerasPenuh } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import terasMentah from "../../../../packages/teras/benih.json" with { type: "json" };
import benihMentah from "../../benih.json" with { type: "json" };
import hantuMentah from "../../benih-rumah-hantu.json" with { type: "json" };
import { type BenihTempah, hariBukaKe, semaiTempah, skemaBenihTempah } from "../benih/benih";
import { sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { buatTempahan } from "../servis/tempahan";
import { tetapanOrgContoh, tetapanTempahContoh, tulisTetapanTempahMentah } from "../ujian/fixture";
import { semaiSemulaTempah, semaiTempahDemo } from "./semai";

const ORG_ID = "org-hantu";
const HARI = 86_400_000;
const T1 = Date.UTC(2030, 0, 10, 2, 0, 0); // a Thursday, 10:00 local in the haunted-house zone
const T2 = T1 + 7 * HARI; // the next Thursday
const T3 = T1 + 11 * HARI; // a Monday, a closed day

const asal = skemaBenihTempah.parse(hantuMentah);
const data: BenihTempah = {
  ...asal,
  pengguna: { pentadbir: "pentadbir-hantu@contoh.test", staf: "staf-hantu@contoh.test" },
};
const orgTeras = terasMentah.organisasi.find((o) => o.slug === asal.organisasi);
if (orgTeras === undefined) throw new Error("the haunted house is missing from the teras seed");
const zon = (orgTeras.tetapan as { zonMasa?: string }).zonMasa;
if (zon === undefined) throw new Error("the haunted house has no zonMasa in the teras seed");
const waktu = orgTeras.tetapan.waktuOperasi as ReturnType<typeof tetapanOrgContoh>["waktuOperasi"];
const nol = asal.tempahan.filter((t) => t.hari === 0);
const mulaAwalNol = Math.min(...nol.map((t) => minitDariJam(t.mula)));
const hariNol = (t: number) => hariBukaKe(0, new Date(t), zon, waktu, mulaAwalNol);
const hariSatu = (t: number) => hariBukaKe(1, new Date(t), zon, waktu);
const tarikhMula = (mula: number) => tarikhDiZon(new Date(mula), zon);

async function sediakan(): Promise<Db> {
  const db = await dbUjianTempah();
  await buatOrganisasi(db, ORG_ID, data.organisasi);
  await tulisTetapanOrg(db, ORG_ID, tetapanOrgContoh({ zonMasa: zon, waktuOperasi: waktu }));
  await tulisTetapanTempahMentah(db, ORG_ID, tetapanTempahContoh({ perluKelulusan: true }));
  await buatPenggunaDanAhli(db, ORG_ID, "pentadbir-hantu", "pentadbir");
  await buatPenggunaDanAhli(db, ORG_ID, "staf-hantu", "staf");
  return db;
}

const semuaTempahan = (db: Db) => db.select().from(tempahan).where(eq(tempahan.organisasi_id, ORG_ID));

describe("semaiSemulaTempah", { timeout: 60_000 }, () => {
  it("seeds from a Thursday morning: nothing before that instant, the first booking on that Thursday", async () => {
    const db = await sediakan();
    const hasil = await semaiSemulaTempah(db, data, new Date(T1));
    expect(hasil.tempahan).toBe(data.tempahan.length);

    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(data.tempahan.length);
    for (const r of baris) expect(r.mula).toBeGreaterThanOrEqual(T1);
    const pertama = baris.find((r) => r.tajuk === nol[0]?.tajuk);
    expect(pertama && tarikhMula(pertama.mula)).toBe(tarikhDiZon(new Date(T1), zon));
    expect(hariMingguTarikh(tarikhDiZon(new Date(T1), zon))).toBe("kha");
  });

  it.each([
    ["seven days later", T2],
    ["eleven days later, on a closed Monday", T3],
  ])("re-anchors on a run %s: every booking, none on the old dates, each on its open night", async (_n, t) => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const lama = new Set((await semuaTempahan(db)).map((r) => r.id));

    await semaiSemulaTempah(db, data, new Date(t));
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(data.tempahan.length);
    for (const r of baris) {
      expect(lama.has(r.id)).toBe(false);
      expect(r.mula).toBeGreaterThanOrEqual(t);
    }
    // every row of the file is on the date its `hari` names
    for (const f of data.tempahan) {
      const r = baris.find((x) => x.tajuk === f.tajuk);
      expect(r && tarikhMula(r.mula), f.tajuk).toBe(
        f.hari === 0 ? hariNol(t) : hariBukaKe(f.hari, new Date(t), zon, waktu),
      );
    }
    const pertama = baris.find((r) => r.tajuk === nol[0]?.tajuk);
    expect(pertama && tarikhMula(pertama.mula)).toBe(hariNol(t));
    const kedua = baris.find((r) => r.tajuk === data.tempahan.find((x) => x.hari === 1)?.tajuk);
    expect(kedua && tarikhMula(kedua.mula)).toBe(hariSatu(t));
    if (t === T3) expect(waktu[hariMingguTarikh(tarikhDiZon(new Date(t), zon))]).toBeNull();
  });

  it("deletes a visitor's booking on a seeded slot and does not throw", async () => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const slot = nol[0];
    if (slot === undefined) throw new Error("no day-0 row in the haunted-house seed");
    const idSumber = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).find(
      (s) => s.nama_ms === asal.sumber.find((x) => x.kunci === slot.sumber)?.namaMs,
    )?.id;
    if (idSumber === undefined) throw new Error("seeded sumber not found");

    // A visitor takes the slot that the next run will seed.
    const lawat = await buatTempahan(db, {
      organisasiId: ORG_ID,
      aktorId: "staf-hantu",
      sumberId: idSumber,
      tarikh: hariNol(T2),
      mulaSlot: minitDariJam(slot.mula),
      tamatSlot: minitDariJam(slot.tamat),
      tajuk: "Tempahan pelawat",
      sekarang: new Date(T2),
    });
    expect(lawat.ok).toBe(true);

    await expect(semaiSemulaTempah(db, data, new Date(T2))).resolves.toEqual({
      sumber: 0,
      tempahan: data.tempahan.length,
    });
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(data.tempahan.length);
    expect(baris.some((r) => r.tajuk === "Tempahan pelawat")).toBe(false);
  });

  it("keeps the sumber rows (same ids, still 3)", async () => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const sebelum = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).map((s) => s.id).sort();
    expect(sebelum).toHaveLength(3);

    await semaiSemulaTempah(db, data, new Date(T2));
    const selepas = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).map((s) => s.id).sort();
    expect(selepas).toEqual(sebelum);
  });

  it("documents why it exists: semaiTempah alone keeps the first-run dates a week later", async () => {
    const db = await sediakan();
    await semaiTempah(db, data, new Date(T1));
    const pertama = (await semuaTempahan(db)).map((r) => `${r.tajuk}|${r.mula}`).sort();
    const hasil = await semaiTempah(db, data, new Date(T2));
    expect(hasil.tempahan).toBe(0);
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(data.tempahan.length);
    // nothing moved: the rows still sit on the dates of the first run (the last day-4 row is already a week ahead)
    expect(baris.map((r) => `${r.tajuk}|${r.mula}`).sort()).toEqual(pertama);
    expect(baris.some((r) => r.mula < T2)).toBe(true);
  });
});

// The template file is restored on every reset. Both databases are built by the real seeds (the full teras seed, then
// `semaiTempahDemo`); nothing here asserts a value of benih.json, only that an edited copy equals a fresh one.
describe("semaiTempahDemo restores the template", { timeout: 180_000 }, () => {
  const slug = skemaBenihTempah.parse(benihMentah).organisasi;
  const SAAT_TEMPLAT = Date.UTC(2030, 0, 7, 6, 0, 0);
  const SEKARANG = SAAT_TEMPLAT + 3 * HARI;

  async function benihBaharu() {
    const db = await dbUjianTempah();
    await semaiTerasPenuh(db);
    await semaiTempahDemo(db, SAAT_TEMPLAT, SEKARANG);
    return db;
  }

  async function orgId(db: Db) {
    const [o] = await db
      .select({ id: skema.organisasi.id })
      .from(skema.organisasi)
      .where(eq(skema.organisasi.slug, slug));
    if (o === undefined) throw new Error("template organisation missing");
    return o.id;
  }

  const urut = (a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b));

  async function ringkas(db: Db) {
    const id = await orgId(db);
    const rs = await db.select().from(sumber).where(eq(sumber.organisasi_id, id));
    const nama = new Map(rs.map((s) => [s.id, s.nama_ms]));
    const rt = await db.select().from(tempahan).where(eq(tempahan.organisasi_id, id));
    return {
      sumber: rs
        .map((s) => ({ ms: s.nama_ms, en: s.nama_en, jenis: s.jenis, kapasiti: s.kapasiti, aktif: s.aktif }))
        .sort(urut),
      tempahan: rt
        .map((t) => ({
          tajuk: t.tajuk,
          sumber: nama.get(t.sumber_id),
          mula: t.mula,
          tamat: t.tamat,
          status: t.status,
        }))
        .sort(urut),
    };
  }

  it("brings an edited template back to what a fresh seed gives", async () => {
    const segar = await ringkas(await benihBaharu());

    const db = await benihBaharu();
    const id = await orgId(db);
    const rs = (await db.select().from(sumber).where(eq(sumber.organisasi_id, id))).sort((a, b) =>
      a.nama_ms.localeCompare(b.nama_ms),
    );
    const rt = await db.select().from(tempahan).where(eq(tempahan.organisasi_id, id));
    const pertama = rs[0];
    const kedua = rs[1] ?? pertama;
    const tempahanAda = rt[0];
    if (pertama === undefined || kedua === undefined || tempahanAda === undefined) {
      throw new Error("the template has no sumber or no tempahan");
    }

    await db.update(sumber).set({ nama_en: "Edited name", kapasiti: 9999 }).where(eq(sumber.id, pertama.id));
    await db.update(sumber).set({ aktif: false }).where(eq(sumber.id, kedua.id));
    await db.insert(sumber).values({ ...pertama, id: "sumber-tambahan", nama_ms: "Sumber tambahan", nama_en: "Extra" });
    await db.delete(tempahan).where(eq(tempahan.id, tempahanAda.id));
    const jauh = Date.UTC(2090, 0, 1, 2, 0, 0); // far from every seeded slot
    await db.insert(tempahan).values({
      ...tempahanAda,
      id: "tempahan-asing",
      sumber_id: pertama.id,
      mula: jauh,
      tamat: jauh + 3_600_000,
      tajuk: "Tajuk asing",
      status: "diluluskan",
    });
    expect(await ringkas(db)).not.toEqual(segar);

    await semaiTempahDemo(db, SAAT_TEMPLAT, SEKARANG);
    expect(await ringkas(db)).toEqual(segar);
  });
});
