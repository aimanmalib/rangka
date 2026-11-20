import { describe, expect, it } from "vitest";
import { formatMulaRingkas } from "./mulaRingkas";

describe("formatMulaRingkas", () => {
  const t = Date.UTC(2030, 5, 10, 16, 30); // 00:30 the next day in Kuala Lumpur

  it("leaves the year out inside the period's year and writes it in another year", () => {
    expect(formatMulaRingkas(t, "en", "UTC", 2030).teks).not.toMatch(/2030/);
    expect(formatMulaRingkas(t, "en", "UTC", 2029).teks).toMatch(/2030/);
  });

  it("reads the local day of the given zone and the year of that zone", () => {
    const hujung = Date.UTC(2030, 11, 31, 20, 0); // already 2031 in Kuala Lumpur
    expect(formatMulaRingkas(hujung, "en", "Asia/Kuala_Lumpur", 2030).teks).toMatch(/2031/);
    expect(formatMulaRingkas(hujung, "en", "UTC", 2030).teks).not.toMatch(/2030|2031/);
    expect(formatMulaRingkas(t, "en", "Asia/Kuala_Lumpur", 2030).teks).toMatch(/11/);
  });

  it("gives the instant as ISO", () => {
    expect(formatMulaRingkas(t, "ms", "UTC", 2030).iso).toBe("2030-06-10T16:30:00.000Z");
  });
});
