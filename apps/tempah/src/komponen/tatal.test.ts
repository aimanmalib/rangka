import { jarakTatal } from "@rangka/ui/komponen";
import { describe, expect, it } from "vitest";
import { atasPanelLekat, gabungKawasan, sasaranTatal } from "./tatal";

const ruang = { atas: 100, bawah: 600 };
const jarak = 10;

describe("sasaranTatal", () => {
  const pilihan = { sumberId: "s1", dari: 2, hingga: 4 };

  it("targets the first clashing cell, without the next cell", () => {
    expect(sasaranTatal(pilihan, (i) => i >= 3, "s1:2")).toEqual({ kunci: "s1:3", denganSeterusnya: false });
  });

  it("falls back to the last tapped cell, with the next cell", () => {
    expect(sasaranTatal(pilihan, () => false, "s1:4")).toEqual({ kunci: "s1:4", denganSeterusnya: true });
    expect(sasaranTatal(null, () => false, "s2:1")).toEqual({ kunci: "s2:1", denganSeterusnya: true });
  });

  it("returns null when there is nothing to show", () => {
    expect(sasaranTatal(null, () => false, null)).toBeNull();
    expect(sasaranTatal(pilihan, () => false, null)).toBeNull();
  });
});

describe("gabungKawasan", () => {
  it("returns the cell itself when there is no next cell", () => {
    const a = { atas: 300, bawah: 344 };
    expect(gabungKawasan(a, null)).toEqual(a);
  });

  it("spans the top of the cell to the bottom of the next cell", () => {
    expect(gabungKawasan({ atas: 300, bawah: 344 }, { atas: 344, bawah: 388 })).toEqual({ atas: 300, bawah: 388 });
  });

  it("makes jarakTatal reveal the next cell, or align the top when too tall", () => {
    const gabung = gabungKawasan({ atas: 540, bawah: 584 }, { atas: 584, bawah: 628 });
    expect(jarakTatal(gabung, ruang, jarak)).toBe(628 - (600 - jarak));
    const tinggi = gabungKawasan({ atas: 300, bawah: 344 }, { atas: 344, bawah: 1000 });
    expect(jarakTatal(tinggi, ruang, jarak)).toBe(300 - (100 + jarak));
  });
});

describe("atasPanelLekat", () => {
  it("corrects a stale rect that sits below the screen", () => {
    expect(atasPanelLekat({ atas: 475, bawah: 679 }, 640, 0)).toBe(436);
  });

  it("keeps the top of a docked panel", () => {
    expect(atasPanelLekat({ atas: 436, bawah: 640 }, 640, 0)).toBe(436);
  });

  it("keeps the real top of a panel in flow higher up", () => {
    expect(atasPanelLekat({ atas: 300, bawah: 504 }, 640, 0)).toBe(300);
  });

  it("accounts for a bottom offset", () => {
    expect(atasPanelLekat({ atas: 475, bawah: 679 }, 640, 64)).toBe(372);
    expect(atasPanelLekat({ atas: 300, bawah: 504 }, 640, 64)).toBe(300);
  });
});
