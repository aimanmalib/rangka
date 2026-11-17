import { sasaranSelamat } from "@rangka/aplikasi/masuk";
import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import type { Peranan, Tetapan } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { keputusanLayout, pautanMasuk } from "./keputusanLayout";

const pengguna = { id: "u1", name: "Nama Ujian", email: "ujian@contoh.invalid" };

function ok(peranan: Peranan): KonteksOrg {
  return {
    jenis: "ok",
    pengguna,
    organisasi: { id: "o1", slug: "org-ujian", nama: "Org Ujian" },
    peranan,
    // The decision never reads the settings.
    tetapan: {} as Tetapan,
  };
}

describe("keputusanLayout", () => {
  it("sends a signed-out visitor to sign-in, coming back to the organisation", () => {
    expect(keputusanLayout({ jenis: "belum-masuk" }, "ms", "org-ujian")).toEqual({
      tindakan: "alih",
      ke: "/ms/masuk?ke=%2Fms%2Fo%2Forg-ujian",
    });
  });

  it("keeps the locale in both the sign-in path and the return target", () => {
    const hasil = keputusanLayout({ jenis: "belum-masuk" }, "en", "org-ujian");
    expect(hasil).toEqual({ tindakan: "alih", ke: "/en/masuk?ke=%2Fen%2Fo%2Forg-ujian" });
  });

  it("answers not found for an unknown slug", () => {
    expect(keputusanLayout({ jenis: "tiada-org" }, "ms", "tiada")).toEqual({ tindakan: "tiada" });
  });

  it("refuses a signed-in non-member", () => {
    expect(keputusanLayout({ jenis: "tiada-akses", pengguna }, "ms", "org-ujian")).toEqual({ tindakan: "tolak" });
  });

  it.each(["pentadbir", "staf", "pengguna"] as const)("shows the shell for a member with role %s", (peranan) => {
    expect(keputusanLayout(ok(peranan), "ms", "org-ujian")).toEqual({ tindakan: "tunjuk" });
  });
});

describe("pautanMasuk", () => {
  it("encodes the return target so it is a single query value", () => {
    const url = pautanMasuk("ms", "org-ujian");
    const ke = new URL(url, "http://x.invalid").searchParams.get("ke");
    expect(ke).toBe("/ms/o/org-ujian");
    expect(url.split("?ke=")[1]).not.toContain("/");
  });

  it("round-trips through sasaranSelamat to the organisation home", () => {
    const ke = new URL(pautanMasuk("en", "org-ujian"), "http://x.invalid").searchParams.get("ke");
    expect(sasaranSelamat(ke, "en")).toBe("/en/o/org-ujian");
  });
});
