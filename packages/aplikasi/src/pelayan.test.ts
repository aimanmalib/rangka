// packages/aplikasi/src/pelayan.test.ts
// Ujian kilang pelayan tanpa Next: next/headers dan teras/pelayan ditiru.
// Tests for the server factory without Next: next/headers and teras/pelayan are mocked.

import type { Db } from "@rangka/teras/pelayan";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ciptaAuthTiruan = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@rangka/teras/pelayan", () => ({
  ciptaAuth: ciptaAuthTiruan,
  bacaTetapan: vi.fn(),
  organisasiIkutSlug: vi.fn(),
  perananAhli: vi.fn(),
}));

import { ciptaPelayan } from "./pelayan";

const dbPalsu = { palsu: true } as unknown as Db;

function pilihan(bukaDb: () => Promise<Db>) {
  return { namaKuki: "ujian", bukaDb, urlAsasLalai: "http://lalai.test" };
}

beforeEach(() => {
  ciptaAuthTiruan.mockReset();
  ciptaAuthTiruan.mockReturnValue({ api: { getSession: async () => null } });
  vi.stubEnv("BETTER_AUTH_SECRET", undefined);
  vi.stubEnv("BETTER_AUTH_URL", undefined);
  vi.stubEnv("NODE_ENV", "test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ciptaPelayan: dapatDb", () => {
  it("opens the database once and reuses it", async () => {
    const bukaDb = vi.fn(async () => dbPalsu);
    const { dapatDb } = ciptaPelayan(pilihan(bukaDb));
    const [a, b] = await Promise.all([dapatDb(), dapatDb()]);
    expect(a).toBe(dbPalsu);
    expect(b).toBe(dbPalsu);
    await dapatDb();
    expect(bukaDb).toHaveBeenCalledTimes(1);
  });

  it("retries after a failed open", async () => {
    const bukaDb = vi.fn<() => Promise<Db>>().mockRejectedValueOnce(new Error("gagal")).mockResolvedValue(dbPalsu);
    const { dapatDb } = ciptaPelayan(pilihan(bukaDb));
    await expect(dapatDb()).rejects.toThrow("gagal");
    await expect(dapatDb()).resolves.toBe(dbPalsu);
    expect(bukaDb).toHaveBeenCalledTimes(2);
  });

  it("keeps separate state per factory call", async () => {
    const a = vi.fn(async () => dbPalsu);
    const b = vi.fn(async () => dbPalsu);
    await ciptaPelayan(pilihan(a)).dapatDb();
    await ciptaPelayan(pilihan(b)).dapatDb();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe("ciptaPelayan: dapatAuth", () => {
  it("passes the cookie name, env secret and env URL to ciptaAuth", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "rahsia-ujian");
    vi.stubEnv("BETTER_AUTH_URL", "http://env.test");
    const { dapatAuth } = ciptaPelayan(pilihan(async () => dbPalsu));
    await dapatAuth();
    expect(ciptaAuthTiruan).toHaveBeenCalledWith(dbPalsu, {
      rahsia: "rahsia-ujian",
      urlAsas: "http://env.test",
      namaKuki: "ujian",
      daftarAwam: false,
    });
  });

  it("passes the sign-up switch to ciptaAuth (on only when the app says so)", async () => {
    const { dapatAuth } = ciptaPelayan({ ...pilihan(async () => dbPalsu), daftarAwam: () => true });
    await dapatAuth();
    expect(ciptaAuthTiruan.mock.calls[0]?.[1].daftarAwam).toBe(true);
  });

  it("falls back to the app default URL and a dev secret outside production", async () => {
    const { dapatAuth } = ciptaPelayan(pilihan(async () => dbPalsu));
    await dapatAuth();
    const [, hujah] = ciptaAuthTiruan.mock.calls[0] ?? [];
    expect(hujah.urlAsas).toBe("http://lalai.test");
    expect(typeof hujah.rahsia).toBe("string");
    expect(hujah.rahsia.length).toBeGreaterThan(0);
  });

  it("requires BETTER_AUTH_SECRET in production and can retry once it is set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { dapatAuth } = ciptaPelayan(pilihan(async () => dbPalsu));
    await expect(dapatAuth()).rejects.toThrow("BETTER_AUTH_SECRET");
    expect(ciptaAuthTiruan).not.toHaveBeenCalled();
    vi.stubEnv("BETTER_AUTH_SECRET", "rahsia-produksi");
    await dapatAuth();
    expect(ciptaAuthTiruan).toHaveBeenCalledTimes(1);
  });

  it("builds the auth instance once", async () => {
    const { dapatAuth } = ciptaPelayan(pilihan(async () => dbPalsu));
    const [a, b] = await Promise.all([dapatAuth(), dapatAuth()]);
    expect(a).toBe(b);
    expect(ciptaAuthTiruan).toHaveBeenCalledTimes(1);
  });
});

describe("ciptaPelayan: sesi dan konteks", () => {
  it("returns null session and belum-masuk when nobody is signed in", async () => {
    const { sesiSemasa, muatKonteksOrg } = ciptaPelayan(pilihan(async () => dbPalsu));
    expect(await sesiSemasa()).toBeNull();
    expect(await muatKonteksOrg("contoh")).toEqual({ jenis: "belum-masuk" });
  });
});
