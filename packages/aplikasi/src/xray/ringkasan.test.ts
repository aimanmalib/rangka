import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import ms from "@rangka/teras/mesej/ms.json" with { type: "json" };
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { peratus } from "./jenis";
import { angkaRingkasan } from "./ringkasan";

const aplikasi = Object.keys(peratus);

describe("angkaRingkasan", () => {
  it("has data for both apps that mount X-ray", () => {
    expect(aplikasi).toEqual(expect.arrayContaining(["tempah", "hadir"]));
  });

  it.each(aplikasi)("numbers for %s equal peratus.json", (nama) => {
    const mentah = peratus[nama];
    const angka = angkaRingkasan(peratus, nama);
    expect(mentah).toBeDefined();
    expect(angka).not.toBeNull();
    expect(angka?.peratusRangka).toBe(mentah?.peratusRangka);
    expect(angka?.baris).toBe((mentah?.rangka.baris ?? 0) + (mentah?.aplikasi.baris ?? 0));
    expect((angka?.peratusRangka ?? 0) + (angka?.peratusAplikasi ?? 0)).toBe(100);
  });

  it("is null for an app with no data", () => {
    expect(angkaRingkasan(peratus, "tiada-aplikasi")).toBeNull();
  });

  it.each([
    ["ms", ms],
    ["en", en],
  ] as const)("the %s summary sentence carries the numbers of peratus.json", (lokal, mesej) => {
    const t = createTranslator({ locale: lokal, messages: mesej, namespace: "xray" });
    for (const nama of aplikasi) {
      const angka = angkaRingkasan(peratus, nama);
      if (angka === null) throw new Error("no numbers");
      const teks = t("ringkasan", { nama: t(`nama.${nama as "tempah" | "hadir"}`), ...angka });
      const nombor = new Intl.NumberFormat(lokal);
      expect(teks).toContain(`${nombor.format(angka.peratusRangka)} %`);
      expect(teks).toContain(`${nombor.format(angka.peratusAplikasi)} %`);
      expect(teks).toContain(nombor.format(angka.baris));
    }
  });

  it.each([
    ["ms", ms],
    ["en", en],
  ] as const)("the %s compact line, figures and line count carry the same numbers", (lokal, mesej) => {
    const t = createTranslator({ locale: lokal, messages: mesej, namespace: "xray" });
    const nombor = new Intl.NumberFormat(lokal);
    for (const nama of aplikasi) {
      const angka = angkaRingkasan(peratus, nama);
      if (angka === null) throw new Error("no numbers");
      const kecil = t(`nama.${nama as "tempah" | "hadir"}`).toLocaleLowerCase(lokal);
      const ringkas = t("ringkas", { nama: kecil, ...angka });
      expect(ringkas).toContain(`${nombor.format(angka.peratusRangka)} %`);
      expect(ringkas).toContain(`${kecil} ${nombor.format(angka.peratusAplikasi)} %`);
      expect(ringkas).toBe(ringkas.toLocaleLowerCase(lokal)); // lowercase label (REKA)
      expect(t("peratus", { nilai: angka.peratusRangka })).toBe(`${nombor.format(angka.peratusRangka)} %`);
      expect(t("baris", angka)).toContain(nombor.format(angka.baris));
    }
  });
});
