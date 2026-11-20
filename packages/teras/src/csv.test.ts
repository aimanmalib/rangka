// Worked examples for the CSV cell guard and document builder (R13). The property test is csv.property.test.ts.

import { describe, expect, it } from "vitest";
import { janaCsv, selCsv } from "./csv";

describe("selCsv", () => {
  it("guards text that starts like a formula", () => {
    expect(selCsv("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(selCsv("+60123456789")).toBe("'+60123456789");
    expect(selCsv("-1")).toBe("'-1");
    expect(selCsv("@x")).toBe("'@x");
    expect(selCsv("\tx")).toBe("'\tx");
  });

  it("guards a carriage return and then quotes it", () => {
    expect(selCsv("\rx")).toBe('"\'\rx"');
  });

  it("leaves a formula character that is not first alone", () => {
    expect(selCsv("a=b")).toBe("a=b");
    expect(selCsv("Bilik 1-A")).toBe("Bilik 1-A");
  });

  it("quotes a title with a comma and a quote, doubling the quote", () => {
    expect(selCsv('Mesyuarat "PIBG", bilik 2')).toBe('"Mesyuarat ""PIBG"", bilik 2"');
  });

  it("quotes text with a line break and text with a leading or trailing space", () => {
    expect(selCsv("a\nb")).toBe('"a\nb"');
    expect(selCsv(" a")).toBe('" a"');
    expect(selCsv("a ")).toBe('"a "');
  });

  it("keeps Malay and other non-ASCII text intact", () => {
    expect(selCsv("Perhimpunan Kokurikulum – Dewan Besar, Tingkat 2")).toBe(
      '"Perhimpunan Kokurikulum – Dewan Besar, Tingkat 2"',
    );
    expect(selCsv("Kelas Bahasa Cina 华文")).toBe("Kelas Bahasa Cina 华文");
  });

  it("writes null as an empty cell and a number as plain decimal text, never guarded", () => {
    expect(selCsv(null)).toBe("");
    expect(selCsv("")).toBe("");
    expect(selCsv(42)).toBe("42");
    expect(selCsv(-1)).toBe("-1");
    expect(selCsv(1.5)).toBe("1.5");
  });
});

describe("janaCsv", () => {
  it("starts with a byte order mark, uses CRLF and ends with one", () => {
    const csv = janaCsv(["a", "b"], [["x", 1]]);
    expect(csv).toBe("\uFEFFa,b\r\nx,1\r\n");
  });

  it("runs the header through the same guard", () => {
    expect(janaCsv(["=h", "ok"], [])).toBe("\uFEFF'=h,ok\r\n");
  });

  it("writes only the header when there are no rows", () => {
    expect(janaCsv(["a"], [])).toBe("\uFEFFa\r\n");
  });
});
