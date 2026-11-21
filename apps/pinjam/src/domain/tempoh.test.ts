import { describe, expect, it } from "vitest";
import { tetapanPinjaman } from "../konfig";
import { hariLewat, hariPinjamSah, statusPinjaman, tarikhPulang } from "./tempoh";

const { hariMaks } = tetapanPinjaman;
const JAM = 3_600_000;
const KL = "Asia/Kuala_Lumpur";
const NY = "America/New_York";

describe("tarikhPulang", () => {
  it("returns the start of the day after the last loan day in Kuala Lumpur", () => {
    // 2030-06-03 + 7 days -> due at 2030-06-11 00:00 local (UTC+8).
    expect(tarikhPulang("2030-06-03", 7, KL)).toBe(Date.UTC(2030, 5, 10, 16));
  });

  it("handles a period of 1 day", () => {
    expect(tarikhPulang("2030-06-03", 1, KL)).toBe(Date.UTC(2030, 5, 4, 16));
  });

  it("handles a period equal to hariMaks", () => {
    const dijangka = Date.UTC(2030, 5, 3 + hariMaks, 16);
    expect(tarikhPulang("2030-06-03", hariMaks, KL)).toBe(dijangka);
  });

  it.each([0, 1.5, -1])("returns null for the invalid period %s", (hari) => {
    expect(tarikhPulang("2030-06-03", hari, KL)).toBeNull();
  });

  it("returns null for an invalid date", () => {
    expect(tarikhPulang("2030-02-30", 7, KL)).toBeNull();
  });

  it("follows local midnight across the New York spring change", () => {
    const pulangA = tarikhPulang("2030-03-08", 1, NY);
    const pulangB = tarikhPulang("2030-03-09", 1, NY);
    // Local 2030-03-10 00:00 is still EST (UTC-5); local 2030-03-11 00:00 is EDT (UTC-4).
    expect(pulangA).toBe(Date.UTC(2030, 2, 10, 5));
    expect(pulangB).toBe(Date.UTC(2030, 2, 11, 4));
    if (pulangA === null || pulangB === null) throw new Error("tarikhPulang null untuk input sah");
    expect(pulangB - pulangA).toBe(23 * JAM);
  });
});

describe("hariPinjamSah", () => {
  it.each([1, hariMaks])("accepts %s days", (hari) => {
    expect(hariPinjamSah(hari, hariMaks)).toBe(true);
  });

  it.each([0, hariMaks + 1, 1.5, Number.NaN])("rejects %s days", (hari) => {
    expect(hariPinjamSah(hari, hariMaks)).toBe(false);
  });
});

describe("statusPinjaman", () => {
  const tamat = Date.UTC(2030, 5, 10, 16);

  it("is dipinjam one millisecond before the due instant", () => {
    expect(statusPinjaman({ tarikhPulang: tamat }, tamat - 1)).toBe("dipinjam");
  });

  it("is lewat exactly at the due instant", () => {
    expect(statusPinjaman({ tarikhPulang: tamat }, tamat)).toBe("lewat");
  });

  it("is dipulangkan when returned before due and read after due", () => {
    const pinjaman = { tarikhPulang: tamat, dipulangkanPada: tamat - 2 * JAM };
    expect(statusPinjaman(pinjaman, tamat + JAM)).toBe("dipulangkan");
  });

  it("a loan returned at exactly the instant it is read is dipulangkan", () => {
    const pulang = tamat + JAM;
    expect(statusPinjaman({ tarikhPulang: tamat, dipulangkanPada: pulang }, pulang)).toBe("dipulangkan");
  });

  it("is lewat when returned after due and read between due and return", () => {
    const pinjaman = { tarikhPulang: tamat, dipulangkanPada: tamat + 5 * JAM };
    expect(statusPinjaman(pinjaman, tamat + JAM)).toBe("lewat");
  });
});

describe("hariLewat", () => {
  // Due at 2030-06-11 00:00 Kuala Lumpur; the last loan day is 2030-06-10.
  const tamat = Date.UTC(2030, 5, 10, 16);
  const pinjaman = { tarikhPulang: tamat };

  it("is 0 while the loan is dipinjam", () => {
    expect(hariLewat(pinjaman, tamat - 1, KL)).toBe(0);
  });

  it("is 1 exactly at the due instant (00:00 local)", () => {
    expect(hariLewat(pinjaman, tamat, KL)).toBe(1);
  });

  it("is 1 on the first local day after the due date", () => {
    expect(hariLewat(pinjaman, tamat + 12 * JAM, KL)).toBe(1);
  });

  it("is 3 two days later at 23:59 local", () => {
    // 2030-06-13 23:59 local (UTC+8) = 2030-06-13 15:59 UTC.
    expect(hariLewat(pinjaman, Date.UTC(2030, 5, 13, 15, 59), KL)).toBe(3);
  });

  it("is 0 once the item is returned", () => {
    const pulang = { tarikhPulang: tamat, dipulangkanPada: tamat + 5 * JAM };
    expect(hariLewat(pulang, tamat + 30 * JAM, KL)).toBe(0);
  });
});
