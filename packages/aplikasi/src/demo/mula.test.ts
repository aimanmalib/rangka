// Tests of the demo start handler, steps 0 and 1 and the failure paths (demo task 13: R3, R4; D10). Invented data only.
// The template is the real teras seed, jury member included; see `mulaUjian.ts`.

import { bahagianKosong } from "@rangka/teras/ujian/demo";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  aplikasiUji,
  kiraanMula,
  lokasi,
  type mintaMula,
  rahsiaDemoUji,
  sediaMula,
  slugDari,
  tetapanUji,
  urlAsasMula,
} from "./mulaUjian";

type Sedia = Awaited<ReturnType<typeof sediaMula>>;
type Minta = Parameters<typeof mintaMula>[0];
let s: Sedia;

beforeAll(async () => {
  s = await sediaMula();
}, 120_000);

afterEach(() => {
  s.jam.nilai = null;
  s.tetapan.semasa = tetapanUji();
  vi.restoreAllMocks();
});

describe("pengendaliMula: step 0, method and origin", () => {
  const cegah = async (p: Minta, status: number) => {
    const sebelum = await kiraanMula(s.db);
    const res = await s.minta(p);
    expect(res.status).toBe(status);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.getSetCookie()).toEqual([]);
    expect(await kiraanMula(s.db)).toEqual(sebelum);
  };

  it.each([
    ["a foreign Origin", { asal: "http://evil.example" }],
    ["Origin: null", { asal: "null" }],
    ["an empty Origin", { asal: "" }],
    ["the right host on another scheme", { asal: "https://localhost" }],
    ["the right host on another port", { asal: "http://localhost:3999" }],
    ["no Origin and no Referer", { asal: null }],
    ["no Origin and a foreign Referer", { asal: null, referer: "http://evil.example/ms/masuk" }],
    ["no Origin and a Referer that is not a URL", { asal: null, referer: "bukan url" }],
    ["a foreign Origin even with the right Referer", { asal: "http://evil.example", referer: `${urlAsasMula}/ms` }],
  ])("answers 403 and creates nothing for %s", async (_nama, p) => {
    await cegah(p, 403);
  });

  it.each(["GET", "HEAD", "PUT", "PATCH", "DELETE"])("answers 405 with Allow: POST for %s", async (kaedah) => {
    const sebelum = await kiraanMula(s.db);
    const res = await s.minta({ kaedah });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
    expect(await kiraanMula(s.db)).toEqual(sebelum);
  });

  it("answers 405 for a GET with a foreign Origin too (the method is judged first)", async () => {
    await cegah({ kaedah: "GET", asal: "http://evil.example" }, 405);
  });

  it("accepts the right Origin, and a right Referer when Origin is absent", async () => {
    expect((await s.minta({ asal: urlAsasMula })).status).toBe(303);
    const res = await s.minta({ asal: null, referer: `${urlAsasMula}/ms/masuk?demo=1` });
    expect(res.status).toBe(303);
    expect(slugDari(res)).not.toBe("");
  });
});

describe("pengendaliMula: step 1, demo off or unknown button", () => {
  const mati = async (p: Minta & { lokal?: string }, lokal = "ms") => {
    const sebelum = await kiraanMula(s.db);
    const res = await s.minta(p);
    expect(res.status).toBe(303);
    expect(lokasi(res)).toBe(`/${lokal}/masuk?demo=mati`);
    expect(res.headers.getSetCookie()).toEqual([]);
    expect(await kiraanMula(s.db)).toEqual(sebelum);
  };

  it("redirects to ?demo=mati when the demo is off in the settings", async () => {
    s.tetapan.semasa = tetapanUji({ hidup: false });
    await mati({});
  });

  it("redirects to ?demo=mati when the secret is missing or too short", async () => {
    s.tetapan.semasa = tetapanUji({}, null);
    await mati({});
    s.tetapan.semasa = tetapanUji({}, rahsiaDemoUji.slice(0, 5));
    await mati({});
  });

  it.each([["root"], ["Admin"], [""], ["admin "]])("redirects to ?demo=mati for the button %j", async (butang) => {
    await mati({ butang });
  });

  it("redirects to ?demo=mati when the button field is absent", async () => {
    await mati({ butang: null });
  });

  it("keeps the locale of the form, and falls back to the default for an unknown one", async () => {
    await mati({ butang: "root", lokal: "en" }, "en");
    await mati({ butang: "root", lokal: "fr" }, "ms");
  });

  it("answers for the buttons in the settings only", async () => {
    s.tetapan.semasa = tetapanUji({ butang: [{ kunci: "guru", peranan: "staf", label: "demo.cubaGuru" }] });
    await mati({ butang: "admin" });
    expect((await s.minta({ butang: "guru" })).status).toBe(303);
  });
});

describe("pengendaliMula: failures", () => {
  it("rolls back and redirects to ?demo=gagal when the app part throws, with one log line without secrets", {
    timeout: 120_000,
  }, async () => {
    const gagal = await sediaMula({
      bahagian: {
        ...bahagianKosong,
        aplikasi: aplikasiUji,
        klon: async () => {
          throw new Error("meletup di tengah klon");
        },
      },
    });
    const ralat = vi.spyOn(console, "error").mockImplementation(() => {});
    const sebelum = await kiraanMula(gagal.db, false);
    const sebelumHad = await kiraanMula(gagal.db);
    const res = await gagal.minta({ ip: "203.0.113.77" });

    expect(res.status).toBe(303);
    expect(lokasi(res)).toBe("/ms/masuk?demo=gagal");
    expect(res.headers.getSetCookie()).toEqual([]);
    expect(await kiraanMula(gagal.db, false)).toEqual(sebelum);
    // Only the rate-limit counter of the attempt stays: a start attempt counts, whatever came of it.
    expect((await kiraanMula(gagal.db)).demoHad).toBe((sebelumHad.demoHad ?? 0) + 1);

    expect(ralat).toHaveBeenCalledTimes(1);
    const baris = String(ralat.mock.calls[0]?.join(" "));
    expect(baris).not.toContain("203.0.113.77");
    expect(baris).not.toContain("uji-");
    expect(baris).not.toContain(gagal.templatId);
  });

  it("redirects to ?demo=gagal and says why when the app has no template row", { timeout: 120_000 }, async () => {
    const ralat = vi.spyOn(console, "error").mockImplementation(() => {});
    const tanpa = await sediaMula({ aplikasi: "tiada-templat" });
    const sebelum = await kiraanMula(tanpa.db);
    const res = await tanpa.minta({});
    expect(lokasi(res)).toBe("/ms/masuk?demo=gagal");
    expect(await kiraanMula(tanpa.db)).toEqual(sebelum);
    expect(String(ralat.mock.calls[0]?.join(" "))).toContain("template");
  });
});
