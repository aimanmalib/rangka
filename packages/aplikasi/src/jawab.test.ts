import { describe, expect, it } from "vitest";
import { jawabCsv, selamatFail, tolakTeks } from "./jawab";

describe("selamatFail", () => {
  it("keeps ASCII letters, digits, dot, underscore and hyphen and replaces the rest", () => {
    expect(selamatFail("laporan-a_b.1.csv")).toBe("laporan-a_b.1.csv");
    expect(selamatFail('a "b"/c\r\nd é')).toBe("a--b--c--d--");
  });
});

describe("jawabCsv", () => {
  it("is a UTF-8 attachment, never cached, not sniffed, with a safe file name", async () => {
    const r = jawabCsv('x"y.csv', "a,b\r\n");
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("Content-Disposition")).toBe('attachment; filename="x-y.csv"');
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await r.text()).toBe("a,b\r\n");
  });
});

describe("tolakTeks", () => {
  it("answers 403 plain text, never cached, by default", async () => {
    const r = tolakTeks("tidak boleh");
    expect(r.status).toBe(403);
    expect(r.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.text()).toBe("tidak boleh");
  });

  it("takes another status", () => {
    expect(tolakTeks("", 400).status).toBe(400);
  });
});
