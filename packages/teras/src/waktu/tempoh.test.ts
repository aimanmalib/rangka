import { describe, expect, it } from "vitest";
import { tempohLaporan, tempohSebelum, tempohSelepas } from "./tempoh";

describe("tempohLaporan", () => {
  // 2026-11-18 is a Wednesday.
  it("takes the 7 dates from the configured first weekday that contain the date", () => {
    expect(tempohLaporan("minggu", "2026-11-18", 1)).toEqual({ dari: "2026-11-16", hingga: "2026-11-22" });
    expect(tempohLaporan("minggu", "2026-11-18", 7)).toEqual({ dari: "2026-11-15", hingga: "2026-11-21" });
    expect(tempohLaporan("minggu", "2026-11-18", 3)).toEqual({ dari: "2026-11-18", hingga: "2026-11-24" });
    expect(tempohLaporan("minggu", "2026-11-22", 1)).toEqual({ dari: "2026-11-16", hingga: "2026-11-22" });
    expect(tempohLaporan("minggu", "2026-11-23", 1)).toEqual({ dari: "2026-11-23", hingga: "2026-11-29" });
  });

  it("takes a calendar month from its first to its last day", () => {
    expect(tempohLaporan("bulan", "2026-11-18", 1)).toEqual({ dari: "2026-11-01", hingga: "2026-11-30" });
    expect(tempohLaporan("bulan", "2026-12-31", 1)).toEqual({ dari: "2026-12-01", hingga: "2026-12-31" });
    expect(tempohLaporan("bulan", "2026-01-01", 1)).toEqual({ dari: "2026-01-01", hingga: "2026-01-31" });
  });

  it("crosses a year boundary in a week", () => {
    expect(tempohLaporan("minggu", "2027-01-01", 1)).toEqual({ dari: "2026-12-28", hingga: "2027-01-03" });
  });

  it.each(["", "abc", "2026-02-30", "2026-13-01", "2026-1-1", "1969-12-31", "3000-01-01", "+010000-01-01"])(
    "returns null for the date %j",
    (tarikh) => {
      expect(tempohLaporan("minggu", tarikh, 1)).toBeNull();
      expect(tempohLaporan("bulan", tarikh, 1)).toBeNull();
    },
  );

  it.each([0, 8, 1.5, Number.NaN])("returns null for the first weekday %s on a week", (mulaMinggu) => {
    expect(tempohLaporan("minggu", "2026-11-18", mulaMinggu)).toBeNull();
  });
});

describe("tempohSebelum and tempohSelepas", () => {
  it("move a week by 7 dates", () => {
    const t = { dari: "2026-11-16", hingga: "2026-11-22" };
    expect(tempohSebelum("minggu", t)).toEqual({ dari: "2026-11-09", hingga: "2026-11-15" });
    expect(tempohSelepas("minggu", t)).toEqual({ dari: "2026-11-23", hingga: "2026-11-29" });
  });

  it("move a month to the neighbouring calendar month, across a year", () => {
    expect(tempohSebelum("bulan", { dari: "2027-01-01", hingga: "2027-01-31" })).toEqual({
      dari: "2026-12-01",
      hingga: "2026-12-31",
    });
    expect(tempohSelepas("bulan", { dari: "2026-12-01", hingga: "2026-12-31" })).toEqual({
      dari: "2027-01-01",
      hingga: "2027-01-31",
    });
    expect(tempohSebelum("bulan", { dari: "2028-03-01", hingga: "2028-03-31" })).toEqual({
      dari: "2028-02-01",
      hingga: "2028-02-29",
    });
  });

  it("return null instead of leaving the accepted dates", () => {
    expect(tempohSebelum("bulan", { dari: "1970-01-01", hingga: "1970-01-31" })).toBeNull();
    expect(tempohSebelum("minggu", { dari: "1970-01-01", hingga: "1970-01-07" })).toBeNull();
    expect(tempohSelepas("bulan", { dari: "2999-12-01", hingga: "2999-12-31" })).toBeNull();
    expect(tempohSelepas("minggu", { dari: "2999-12-25", hingga: "2999-12-31" })).toBeNull();
    expect(tempohSelepas("minggu", { dari: "x", hingga: "y" })).toBeNull();
  });
});
