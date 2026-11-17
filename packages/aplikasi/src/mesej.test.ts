import { describe, expect, it } from "vitest";
import { gabungMesej } from "./mesej";

describe("gabungMesej", () => {
  it("menggabung kunci bersarang dan nilai aplikasi menang", () => {
    const teras = { a: { b: "teras-b", c: "teras-c" }, d: "teras-d" };
    const aplikasi = { a: { b: "app-b", e: "app-e" }, f: "app-f" };
    expect(gabungMesej(teras, aplikasi)).toEqual({
      a: { b: "app-b", c: "teras-c", e: "app-e" },
      d: "teras-d",
      f: "app-f",
    });
  });

  it("tidak mengubah objek input", () => {
    const teras = { a: { b: "x" } };
    gabungMesej(teras, { a: { b: "y" } });
    expect(teras).toEqual({ a: { b: "x" } });
  });

  it("mengabaikan kunci __proto__", () => {
    const aplikasi = JSON.parse('{"__proto__": {"cemar": "ya"}, "ok": "baik"}') as Record<string, unknown>;
    const hasil = gabungMesej({}, aplikasi);
    expect(Object.getPrototypeOf(hasil)).toBe(Object.prototype);
    expect(hasil).toEqual({ ok: "baik" });
  });
});
