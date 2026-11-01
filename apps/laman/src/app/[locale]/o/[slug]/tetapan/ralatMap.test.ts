import { describe, expect, it } from "vitest";
import { buatRalatMap } from "./ralatMap";

describe("buatRalatMap", () => {
  it("shortens waktuOperasi.hari.campo to waktuOperasi.hari", () => {
    const ralat = [{ medan: "waktuOperasi.isn.tutup", kunci: "ralat.tutup" }];
    const hasil = buatRalatMap(ralat);
    expect(hasil).toEqual({ "waktuOperasi.isn": "ralat.tutup" });
    expect(hasil["waktuOperasi.isn.tutup"]).toBeUndefined();
  });

  it("keeps first error when two errors exist for the same day", () => {
    const ralat = [
      { medan: "waktuOperasi.isn.buka", kunci: "ralat.buka" },
      { medan: "waktuOperasi.isn.tutup", kunci: "ralat.tutup" },
    ];
    const hasil = buatRalatMap(ralat);
    expect(hasil).toEqual({ "waktuOperasi.isn": "ralat.buka" });
  });

  it("keeps non-waktuOperasi fields as-is", () => {
    const ralat = [{ medan: "nama", kunci: "ralat.nama.pendek" }];
    const hasil = buatRalatMap(ralat);
    expect(hasil).toEqual({ nama: "ralat.nama.pendek" });
  });

  it("handles mixed fields and shortens only waktuOperasi", () => {
    const ralat = [
      { medan: "nama", kunci: "ralat.nama" },
      { medan: "warna", kunci: "ralat.warna" },
      { medan: "waktuOperasi.isn.buka", kunci: "ralat.buka" },
    ];
    const hasil = buatRalatMap(ralat);
    expect(hasil).toEqual({
      nama: "ralat.nama",
      warna: "ralat.warna",
      "waktuOperasi.isn": "ralat.buka",
    });
  });
});
