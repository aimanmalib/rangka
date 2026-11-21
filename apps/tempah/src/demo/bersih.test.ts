// Sweep of an expired Tempah demo tenant (demo task 8, R4). Two real clones of the real template; the expired one is
// removed with its tempahan, sumber, settings, users and organisation; the other clone and the template stay
// byte-identical. The scenario is shared with Hadir (`ujiSapuanAplikasi`).

import type { Db } from "@rangka/teras/pelayan";
import { type TemplatDisemai, ujiSapuanAplikasi } from "@rangka/teras/ujian/demo";
import { beforeAll, describe, it } from "vitest";
import { dbUjianTempah } from "../db/ujian";
import { demoTempah } from "./index";
import { semaiTemplatTempah } from "./ujian/fixture";
import { kiraanTempah, ringkasanTempah } from "./ujian/ringkasan";

const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 2 * 86_400_000;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianTempah();
  templat = await semaiTemplatTempah(db, SEMAI);
}, MASA_HAD);

describe("bersihLuput with the Tempah part", { timeout: MASA_HAD }, () => {
  it("removes the expired tenant's tempahan, sumber, settings, users and organisation and nothing else", async () => {
    await ujiSapuanAplikasi(db, {
      templat,
      bahagian: demoTempah,
      sekarang: SEKARANG,
      benih: 31,
      kiraan: async (id) => {
        const k = await kiraanTempah(db, id);
        return k.sumber + k.tempahan + k.tetapan;
      },
      ringkasan: (id) => ringkasanTempah(db, id),
    });
  });
});
