// Sweep of an expired Hadir demo tenant (demo task 8, R4). Two real clones of the real template; the expired one is
// removed with its sesi, jangkaan, kehadiran, settings, users and organisation; the other clone and the template stay
// byte-identical. The kehadiran of a clone are not manual, so the delete only works through the demo exemption of
// trigger `kehadiran_padam_manual_sahaja` (migration 0002), which holds while the demo marker still exists.
// The scenario is shared with Tempah (`ujiSapuanAplikasi`).

import type { Db } from "@rangka/teras/pelayan";
import { type TemplatDisemai, ujiSapuanAplikasi } from "@rangka/teras/ujian/demo";
import { beforeAll, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { demoHadir } from "./index";
import { semaiTemplatHadir } from "./ujian/fixture";
import { kiraanHadir, ringkasanHadir } from "./ujian/ringkasan";

const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 2 * 86_400_000;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
}, MASA_HAD);

describe("bersihLuput with the Hadir part", { timeout: MASA_HAD }, () => {
  it("removes the expired tenant's sesi, kehadiran (also non-manual), users and organisation and nothing else", async () => {
    // The template has check-ins that are not manual, so the delete really goes through the trigger exemption.
    expect((await kiraanHadir(db, templat.organisasiId)).kehadiran).toBeGreaterThan(0);
    await ujiSapuanAplikasi(db, {
      templat,
      bahagian: demoHadir,
      sekarang: SEKARANG,
      benih: 41,
      kiraan: async (id) => {
        const k = await kiraanHadir(db, id);
        return k.sesi + k.jangkaan + k.kehadiran + k.kod + k.cubaan + k.tetapan;
      },
      ringkasan: (id) => ringkasanHadir(db, id),
    });
  });
});
