// The haunted house as a second Tempah demo template (demo R12, J27-2). Validates demo R2 and R12.
// Part 1: a copy of the haunted template has its 3 sumber, every booking on an open day (Thursday to Sunday in the
// organisation zone) inside that day's opening hours, and no overlap, whatever weekday the template was seeded on and
// whatever weekday and hour the copy is made (a copy made on a closed day starts on the next open evening).
// Part 2: the mounted start route. The haunted button and the admin button give two different tenants, and the school
// copy is not touched. Hours, zone and names are read from the seed files and the copy, never typed here.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { kukiDariJawapan, lokasi, mintaMula, rahsiaDemoUji } from "@rangka/aplikasi/demo/mulaUjian";
import { bacaanTempatan, hariMingguTarikh, minitDariJam, tarikhDiZon } from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { klonUji, orgIkutSlugUji, tandaDemoIkutSlugUji } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as route from "@/app/api/demo/mula/route";
import * as pelayan from "@/lib/pelayan";
import hantuMentah from "../../benih-rumah-hantu.json" with { type: "json" };
import { skemaBenihTempah } from "../benih/benih";
import { sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { demoTempah, kunciTemplatRumahHantu } from "./index";
import { semaiTemplatRumahHantu, semaiTemplatTempah } from "./ujian/fixture";
import { adaBertindih, proyeksiTempahan, ringkasanTempah } from "./ujian/ringkasan";

const MS_SEHARI = 86_400_000;
const MASA_HAD = 300_000;
const data = skemaBenihTempah.parse(hantuMentah);
// 2030-01-10 02:00 UTC is a Thursday, 10:00 local in Asia/Kuala_Lumpur (the zone is read back from the copy).
const KHAMIS_PAGI = Date.UTC(2030, 0, 10, 2, 0, 0);

describe("klon Tempah: the haunted-house template", { timeout: MASA_HAD }, () => {
  it("for every seed weekday and every copy weekday and hour: 3 sumber, every booking on an open evening inside the opening hours, no overlap", async () => {
    for (let hariSemai = 0; hariSemai < 7; hariSemai++) {
      const db = await dbUjianTempah();
      const semai = KHAMIS_PAGI + hariSemai * MS_SEHARI;
      const templat = await semaiTemplatRumahHantu(db, semai);
      let benih = 100 * (hariSemai + 1);

      for (let hariKlon = 0; hariKlon < 7; hariKlon++) {
        // 10:00 local (before opening) and 23:45 local (after the last slot started) of the copy day
        for (const tambah of [0, 13 * 3_600_000 + 45 * 60_000]) {
          const sekarang = semai + (3 + hariKlon) * MS_SEHARI + tambah;
          const hasil = await klonUji(db, templat, demoTempah, { sekarang, benih: benih++ });
          const { zonMasa, waktuOperasi } = await bacaTetapan(db, hasil.organisasiId);
          const lokasiSalinan = `seed day ${hariSemai}, copy day ${hariKlon}, +${tambah}`;

          const salinanSumber = await db.select().from(sumber).where(eq(sumber.organisasi_id, hasil.organisasiId));
          expect(salinanSumber, lokasiSalinan).toHaveLength(data.sumber.length);
          const salinan = await proyeksiTempahan(db, hasil.organisasiId);
          expect(salinan, lokasiSalinan).toHaveLength(data.tempahan.length);

          for (const t of salinan) {
            const mula = bacaanTempatan(zonMasa, t.mula);
            const jam = waktuOperasi[hariMingguTarikh(mula.tarikh)];
            expect(jam, `${lokasiSalinan}: ${mula.tarikh} must be an open day`).not.toBeNull();
            expect(mula.minitHari, lokasiSalinan).toBeGreaterThanOrEqual(minitDariJam(jam?.buka ?? "23:59"));
            expect(bacaanTempatan(zonMasa, t.tamat).minitHari, lokasiSalinan).toBeLessThanOrEqual(
              minitDariJam(jam?.tutup ?? "00:00"),
            );
          }
          expect(adaBertindih(salinan), lokasiSalinan).toBe(false);
          const awal = Math.min(...salinan.map((t) => t.mula));
          expect(tarikhDiZon(new Date(awal), zonMasa) >= tarikhDiZon(new Date(sekarang), zonMasa), lokasiSalinan).toBe(
            true,
          );
        }
      }
    }
  });

  it("a copy made on a closed Monday puts its first booking on the next Thursday evening", async () => {
    const db = await dbUjianTempah();
    const templat = await semaiTemplatRumahHantu(db, KHAMIS_PAGI);
    const isnin = KHAMIS_PAGI + 4 * MS_SEHARI + 3_600_000; // Monday 11:00 local
    const hasil = await klonUji(db, templat, demoTempah, { sekarang: isnin, benih: 7 });
    const { zonMasa } = await bacaTetapan(db, hasil.organisasiId);
    expect(hariMingguTarikh(tarikhDiZon(new Date(isnin), zonMasa))).toBe("isn");
    const salinan = await proyeksiTempahan(db, hasil.organisasiId);
    const tarikh = salinan.map((t) => bacaanTempatan(zonMasa, t.mula).tarikh).sort();
    expect(hariMingguTarikh(tarikh[0] ?? "")).toBe("kha");
    expect(tarikh[0] ?? "").toBe(tarikhDiZon(new Date(isnin + 3 * MS_SEHARI), zonMasa));
  });

  it("the template itself is unchanged by a copy", async () => {
    const db = await dbUjianTempah();
    const templat = await semaiTemplatRumahHantu(db, KHAMIS_PAGI);
    const sebelum = await ringkasanTempah(db, templat.organisasiId);
    await klonUji(db, templat, demoTempah, { sekarang: KHAMIS_PAGI + 5 * MS_SEHARI, benih: 9 });
    expect(await ringkasanTempah(db, templat.organisasiId)).toBe(sebelum);
    expect(await db.select().from(tempahan).where(eq(tempahan.organisasi_id, templat.organisasiId))).toHaveLength(
      data.tempahan.length,
    );
  });
});

describe("start route: haunted button and school buttons", { timeout: MASA_HAD }, () => {
  let folder = "";
  let db: Db;
  const asal = () => new URL(pelayan.urlAsasAplikasi()).origin;
  const tekan = (butang: string, kuki?: string) =>
    route.POST(mintaMula({ asal: asal(), butang, lokal: "en", ...(kuki === undefined ? {} : { kuki }) }));
  const slugDari = (res: Response) => /^\/en\/o\/([^/?]+)$/.exec(lokasi(res))?.[1] ?? "";

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), "rangka-hantu-demo-"));
    vi.stubEnv("RANGKA_DB_URL", `file:${join(folder, "ujian.db")}`);
    vi.stubEnv("RANGKA_DEMO_RAHSIA", rahsiaDemoUji);
    db = await pelayan.dapatDb();
    await semaiTemplatTempah(db, Date.now());
    await semaiTemplatRumahHantu(db, Date.now());
  }, MASA_HAD);

  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  it("lists three buttons for Tempah, the third naming the haunted template", () => {
    const butang = pelayan.tetapanDemoAplikasi().tetapan.butang;
    expect(butang).toHaveLength(3);
    expect(butang.map((b) => b.kunci)).toEqual(["admin", "guru", "hantu"]);
    expect(butang[2]?.templat).toBe(kunciTemplatRumahHantu);
    expect(butang[0]?.templat).toBeUndefined();
    expect(pelayan.demoAplikasi.templat).toEqual([kunciTemplatRumahHantu]);
  });

  it("the haunted button then the admin button give two different tenants, and the school copy is not touched", async () => {
    const hantu = await tekan("hantu");
    expect(hantu.status).toBe(303);
    const slugHantu = slugDari(hantu);
    expect(slugHantu).not.toBe("");

    const sekolah = await tekan("admin", kukiDariJawapan(hantu));
    expect(sekolah.status).toBe(303);
    const slugSekolah = slugDari(sekolah);
    expect(slugSekolah).not.toBe("");
    expect(slugSekolah).not.toBe(slugHantu);

    const orgHantu = await orgIkutSlugUji(db, slugHantu);
    const orgSekolah = await orgIkutSlugUji(db, slugSekolah);
    expect(orgHantu?.nama).not.toBe(orgSekolah?.nama);
    expect((await tandaDemoIkutSlugUji(db, slugHantu))?.templat).toBe(kunciTemplatRumahHantu);
    expect((await tandaDemoIkutSlugUji(db, slugSekolah))?.templat).not.toBe(kunciTemplatRumahHantu);

    // the haunted copy holds the haunted sumber and bookings; the school copy holds the school's
    const sumberHantu = await db
      .select()
      .from(sumber)
      .where(eq(sumber.organisasi_id, orgHantu?.id ?? ""));
    expect(sumberHantu.map((s) => s.nama_en).sort()).toEqual(data.sumber.map((s) => s.namaEn).sort());
    expect(
      await db
        .select()
        .from(tempahan)
        .where(eq(tempahan.organisasi_id, orgHantu?.id ?? "")),
    ).toHaveLength(data.tempahan.length);
    const sumberSekolah = await db
      .select()
      .from(sumber)
      .where(eq(sumber.organisasi_id, orgSekolah?.id ?? ""));
    for (const s of sumberSekolah) expect(data.sumber.map((x) => x.namaEn)).not.toContain(s.nama_en);

    // pressing the haunted button again from the school session starts a third tenant; the school copy stays as it was
    const ringkasan = await ringkasanTempah(db, orgSekolah?.id ?? "");
    const lagi = await tekan("hantu", kukiDariJawapan(sekolah));
    expect(slugDari(lagi)).not.toBe("");
    expect([slugHantu, slugSekolah]).not.toContain(slugDari(lagi));
    expect(await ringkasanTempah(db, orgSekolah?.id ?? "")).toBe(ringkasan);
    expect(await db.select().from(skema.demoOrganisasi)).toHaveLength(3);
  });

  it("the same browser pressing the haunted button twice stays in one haunted tenant", async () => {
    const satu = await tekan("hantu");
    const dua = await tekan("hantu", kukiDariJawapan(satu));
    expect(slugDari(dua)).toBe(slugDari(satu));
  });
});
