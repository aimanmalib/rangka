import type { Tetapan } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { janaSlot, keadaanSlot, type ParamSlot } from "./slot";

type Operasi = Tetapan["waktuOperasi"];

function seharian(buka: string, tutup: string): Operasi {
  const hari = { buka, tutup };
  return { isn: hari, sel: hari, rab: hari, kha: hari, jum: hari, sab: hari, aha: hari };
}

// Far in the past and with a huge window, so `boleh` is true unless a test says otherwise.
const jauh = new Date(Date.UTC(2020, 0, 1));

function param(ganti: Partial<ParamSlot>): ParamSlot {
  return {
    tarikh: "2030-06-17",
    zon: "UTC",
    waktuOperasi: seharian("08:00", "12:00"),
    panjangSlotMinit: 60,
    hariKeHadapan: 100_000,
    sekarang: jauh,
    ...ganti,
  };
}

const mulaMinit = (s: ReturnType<typeof janaSlot>): number[] => s.map((x) => x.mulaMinit);

describe("janaSlot", () => {
  it("starts at buka and steps by the slot length; a slot that would end after tutup is not offered", () => {
    const slot = janaSlot(param({ waktuOperasi: seharian("08:00", "11:30"), panjangSlotMinit: 60 }));
    expect(mulaMinit(slot)).toEqual([480, 540, 600]);
    expect(slot.at(-1)?.tamatMinit).toBe(660);
  });

  it("returns no slots on a closed weekday", () => {
    // 2030-03-10 is a Sunday (aha).
    const waktuOperasi: Operasi = { ...seharian("08:00", "12:00"), aha: null };
    expect(janaSlot(param({ tarikh: "2030-03-10", waktuOperasi }))).toEqual([]);
    expect(janaSlot(param({ tarikh: "2030-03-11", waktuOperasi }))).not.toEqual([]);
  });

  it("uses the opening hours of the weekday of the local date, not of the UTC date", () => {
    // 2030-06-17 is a Monday. Monday opens 01:00–03:00; every other day is closed.
    const waktuOperasi: Operasi = {
      isn: { buka: "01:00", tutup: "03:00" },
      sel: null,
      rab: null,
      kha: null,
      jum: null,
      sab: null,
      aha: null,
    };
    const slot = janaSlot(param({ tarikh: "2030-06-17", zon: "Asia/Kuala_Lumpur", waktuOperasi }));
    expect(slot).toHaveLength(2);
    // 01:00 local Monday is Sunday 17:00 UTC.
    expect(slot[0]?.mula).toBe(Date.UTC(2030, 5, 16, 17, 0));
  });

  it("derives slots from the new slot length on the next call", () => {
    const a = janaSlot(param({ panjangSlotMinit: 60 }));
    const b = janaSlot(param({ panjangSlotMinit: 30 }));
    expect(b).toHaveLength(a.length * 2);
  });

  describe("daylight-saving days", () => {
    it("drops slots that touch the spring-forward gap (New York, 2030-03-10)", () => {
      const slot = janaSlot(
        param({ tarikh: "2030-03-10", zon: "America/New_York", waktuOperasi: seharian("00:00", "06:00") }),
      );
      // 01:00–02:00 ends in the gap; 02:00–03:00 starts in it.
      expect(mulaMinit(slot)).toEqual([0, 180, 240, 300]);
    });

    it("drops a slot that spans the repeated autumn hour (New York, 2030-11-03)", () => {
      const slot = janaSlot(
        param({ tarikh: "2030-11-03", zon: "America/New_York", waktuOperasi: seharian("00:00", "03:00") }),
      );
      // 01:00–02:00 would last two real hours.
      expect(mulaMinit(slot)).toEqual([0, 120]);
      for (const s of slot) expect(s.tamat - s.mula).toBe(60 * 60_000);
    });

    it("handles the 30-minute shift in Lord Howe (2030-10-06, 30-minute slots)", () => {
      const slot = janaSlot(
        param({
          tarikh: "2030-10-06",
          zon: "Australia/Lord_Howe",
          waktuOperasi: seharian("01:00", "04:00"),
          panjangSlotMinit: 30,
        }),
      );
      // 01:30–02:00 ends in the gap, 02:00–02:30 starts in it.
      expect(mulaMinit(slot)).toEqual([60, 150, 180, 210]);
    });

    it("never overlaps on any of those days", () => {
      for (const [tarikh, zon] of [
        ["2030-03-10", "America/New_York"],
        ["2030-11-03", "America/New_York"],
        ["2030-03-31", "Europe/London"],
        ["2030-10-27", "Europe/London"],
        ["2030-04-07", "Australia/Lord_Howe"],
        ["2030-10-06", "Australia/Lord_Howe"],
      ] as const) {
        const slot = janaSlot(param({ tarikh, zon, waktuOperasi: seharian("00:00", "23:30"), panjangSlotMinit: 30 }));
        for (let i = 1; i < slot.length; i++) expect(slot[i]?.mula).toBeGreaterThanOrEqual(slot[i - 1]?.tamat ?? 0);
      }
    });
  });

  describe("boleh (R5)", () => {
    it("is false for a slot that starts at or before now, true for later ones", () => {
      const sekarang = new Date(Date.UTC(2030, 5, 17, 9, 0)); // exactly the 09:00 slot start (zone UTC)
      const slot = janaSlot(param({ sekarang }));
      expect(slot.map((s) => [s.mulaMinit, s.boleh])).toEqual([
        [480, false],
        [540, false],
        [600, true],
        [660, true],
      ]);
    });

    it("is false for every slot beyond the days-ahead limit, counted in the organisation's zone", () => {
      // 23:30 UTC on 2030-06-16 is already 2030-06-17 in Kuala Lumpur.
      const sekarang = new Date(Date.UTC(2030, 5, 16, 23, 30));
      const zon = "Asia/Kuala_Lumpur";
      const hari0 = janaSlot(param({ tarikh: "2030-06-18", zon, sekarang, hariKeHadapan: 1 }));
      const hari1 = janaSlot(param({ tarikh: "2030-06-19", zon, sekarang, hariKeHadapan: 1 }));
      expect(hari0.every((s) => s.boleh)).toBe(true);
      expect(hari1.length).toBeGreaterThan(0);
      expect(hari1.every((s) => !s.boleh)).toBe(true);
    });
  });
});

describe("keadaanSlot", () => {
  const slot = { mula: 100, tamat: 200, mulaMinit: 0, tamatMinit: 0, boleh: true };

  it("is free when no blocking tempahan overlaps", () => {
    expect(keadaanSlot(slot, [])).toBe("bebas");
    expect(
      keadaanSlot(slot, [
        { mula: 200, tamat: 300 },
        { mula: 0, tamat: 100 },
      ]),
    ).toBe("bebas");
  });

  it("is taken when a blocking tempahan overlaps, even partly", () => {
    expect(keadaanSlot(slot, [{ mula: 150, tamat: 250 }])).toBe("diambil");
  });

  it("is not bookable when past or out of range and nothing overlaps", () => {
    expect(keadaanSlot({ ...slot, boleh: false }, [])).toBe("tidakBoleh");
  });

  it("shows a taken slot as taken even if it is no longer bookable", () => {
    expect(keadaanSlot({ ...slot, boleh: false }, [{ mula: 100, tamat: 200 }])).toBe("diambil");
  });
});
