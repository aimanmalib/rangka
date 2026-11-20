// Hadir clone: rows of the template that point at a user who is not a member are skipped and counted (demo task 7).
// Validates demo R2 ("no user is invented"). Own database: the setup adds rows that the immutability trigger would not let
// the test remove again.

import { type BahagianDemoAplikasi, type Db, skema } from "@rangka/teras/pelayan";
import { buatPengguna, buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { demoHadir } from "./index";
import { type HasilKlonHadir, klonHadir } from "./klon";
import { semaiTemplatHadir } from "./ujian/fixture";
import { kiraanHadir, proyeksiKehadiran, proyeksiSesi } from "./ujian/ringkasan";

const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 86_400_000;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
}, MASA_HAD);

describe("klon Hadir: rows that point at a non-member", { timeout: MASA_HAD }, () => {
  it("skips them and counts them: nothing is invented, everything else is copied", async () => {
    const asal = await kiraanHadir(db, templat.organisasiId);
    const [sesi] = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, templat.organisasiId)).limit(1);
    expect(sesi).toBeDefined();
    const org = templat.organisasiId;
    const luar = "uji-bukan-ahli";
    const baru = "uji-ahli-baru";
    await buatPengguna(db, luar);
    await buatPenggunaDanAhli(db, org, baru, "pengguna");

    // (1) An attendee who is no member, (2) the same person on the expected list.
    await db.insert(kehadiran).values({
      id: "uji-k-luar",
      organisasi_id: org,
      sesi_id: sesi?.id ?? "",
      pengguna_id: luar,
      status: "hadir",
      pada: sesi?.mula ?? 0,
      dijangka: false,
      manual: false,
      ditanda_oleh: null,
    });
    await db.insert(jangkaan).values({ sesi_id: sesi?.id ?? "", pengguna_id: luar, organisasi_id: org });
    // (3) A manual mark by a marker who is no member (the member being marked is fine).
    await db.insert(kehadiran).values({
      id: "uji-k-manual",
      organisasi_id: org,
      sesi_id: sesi?.id ?? "",
      pengguna_id: baru,
      status: "hadir",
      pada: sesi?.mula ?? 0,
      dijangka: false,
      manual: true,
      ditanda_oleh: luar,
    });
    // (4) A sesi opened by a non-member, with one expected person and one attendee (both members): the three rows go.
    await db.insert(sesiHadir).values({
      id: "uji-s-luar",
      organisasi_id: org,
      tajuk: "Sesi bekas ahli",
      jenis: sesi?.jenis ?? "",
      pembuka_id: luar,
      mula: sesi?.mula ?? 0,
      panjang_minit: sesi?.panjang_minit ?? 1,
      status: "ditutup",
      tamat: (sesi?.mula ?? 0) + 1,
      panjang_kod: sesi?.panjang_kod ?? 1,
      saat_putaran: sesi?.saat_putaran ?? 1,
      grace: sesi?.grace ?? 0,
      had_salah: sesi?.had_salah ?? 1,
      saat_kunci: sesi?.saat_kunci ?? 1,
      lewat_minit: sesi?.lewat_minit ?? 0,
    });
    await db.insert(jangkaan).values({ sesi_id: "uji-s-luar", pengguna_id: baru, organisasi_id: org });
    await db.insert(kehadiran).values({
      id: "uji-k-sesi-luar",
      organisasi_id: org,
      sesi_id: "uji-s-luar",
      pengguna_id: baru,
      status: "hadir",
      pada: sesi?.mula ?? 0,
      dijangka: true,
      manual: false,
      ditanda_oleh: null,
    });

    let hasilApp: HasilKlonHadir | undefined;
    const bahagian: BahagianDemoAplikasi = {
      ...demoHadir,
      klon: async (tx, ctx) => {
        hasilApp = await klonHadir(tx, ctx);
      },
    };
    const hasil = await klonUji(db, templat, bahagian, { sekarang: SEKARANG, benih: 1 });

    expect(hasilApp?.dilangkau).toBe(6);
    const salinan = await kiraanHadir(db, hasil.organisasiId);
    expect(salinan.sesi).toBe(asal.sesi);
    expect(salinan.jangkaan).toBe(asal.jangkaan);
    expect(salinan.kehadiran).toBe(asal.kehadiran);
    expect((await proyeksiSesi(db, hasil.organisasiId)).some((s) => s.tajuk === "Sesi bekas ahli")).toBe(false);
    const nama = await db.select({ name: skema.pengguna.name }).from(skema.pengguna).where(eq(skema.pengguna.id, luar));
    const kehadiranSalinan = await proyeksiKehadiran(db, hasil.organisasiId);
    expect(kehadiranSalinan.some((k) => k.pengguna === nama[0]?.name || k.penanda === nama[0]?.name)).toBe(false);
  });
});
