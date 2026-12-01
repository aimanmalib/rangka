// `pulihTemplatHadir` and `semaiHadirDemo` (demo R10, J9-d): a template sesi that the lazy close shut inside its planned
// length is reopened, `kehadiran` is not touched, and a second run writes nothing. The template is made by the real seeds.

import { type Db, skema } from "@rangka/teras/pelayan";
import type { TemplatDisemai } from "@rangka/teras/ujian/demo";
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import benihMentah from "../../benih.json" with { type: "json" };
import { skemaBenihHadir } from "../benih/benih";
import { kehadiran, sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { tutupLuputSatu } from "../servis/sesiTutup";
import { pulihTemplatHadir, semaiHadirDemo } from "./semai";
import { semaiTemplatHadir } from "./ujian/fixture";
import { ringkasanHadir } from "./ujian/ringkasan";

const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const MASA_HAD = 120_000;
const data = skemaBenihHadir.parse(benihMentah);

let db: Db;
let templat: TemplatDisemai;
let asal: typeof sesiHadir.$inferSelect;

const bacaSesi = async (id: string) => {
  const [baris] = await db.select().from(sesiHadir).where(eq(sesiHadir.id, id));
  return baris;
};
const bilKehadiran = async () =>
  (await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, templat.organisasiId))).length;

beforeEach(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
  const [terbuka] = await db
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.organisasi_id, templat.organisasiId), eq(sesiHadir.status, "dibuka")));
  if (terbuka === undefined) throw new Error("the fixture template has no open sesi");
  asal = terbuka;
  expect(await tutupLuputSatu(db, terbuka)).toBe(true);
}, MASA_HAD);

describe("pulihTemplatHadir", { timeout: MASA_HAD }, () => {
  it("reopens the sesi that the expiry close shut, leaves kehadiran alone, and a second run does nothing", async () => {
    expect((await bacaSesi(asal.id))?.status).toBe("ditutup");
    const kehadiranSebelum = await bilKehadiran();

    expect(await pulihTemplatHadir(db, data, templat.disemaiPada)).toBe(1);
    expect(await bacaSesi(asal.id)).toMatchObject({ status: "dibuka", tamat: null, mula: asal.mula });
    expect(await bilKehadiran()).toBe(kehadiranSebelum);

    const sebelum = await ringkasanHadir(db, templat.organisasiId);
    expect(await pulihTemplatHadir(db, data, templat.disemaiPada)).toBe(0);
    expect(await ringkasanHadir(db, templat.organisasiId)).toBe(sebelum);
  });

  it("leaves a sesi alone whose planned end is not after the template instant", async () => {
    const lewatPanjang = asal.mula + asal.panjang_minit * 60_000;
    expect(await pulihTemplatHadir(db, data, lewatPanjang)).toBe(0);
    expect((await bacaSesi(asal.id))?.status).toBe("ditutup");
  });

  it("leaves the sesi that the file lists as closed alone", async () => {
    const tutupAsal = await db
      .select()
      .from(sesiHadir)
      .where(and(eq(sesiHadir.organisasi_id, templat.organisasiId), eq(sesiHadir.status, "ditutup")));
    await pulihTemplatHadir(db, data, templat.disemaiPada);
    for (const s of tutupAsal.filter((x) => x.id !== asal.id)) {
      expect((await bacaSesi(s.id))?.status).toBe("ditutup");
    }
  });

  it("does nothing, without error, when the organisation of the file does not exist", async () => {
    expect(await pulihTemplatHadir(db, { ...data, organisasi: "tiada-organisasi-ini" }, templat.disemaiPada)).toBe(0);
  });

  it("semaiHadirDemo runs the seed and then the repair", async () => {
    await semaiHadirDemo(db, templat.disemaiPada, SEMAI);
    expect((await bacaSesi(asal.id))?.status).toBe("dibuka");
    const [org] = await db.select().from(skema.organisasi).where(eq(skema.organisasi.id, templat.organisasiId));
    expect(org).toBeDefined();
  });
});
