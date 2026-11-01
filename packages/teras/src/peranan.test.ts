import { describe, expect, it } from "vitest";
import { isPeranan, peranan, slugSah } from "./peranan";

describe("isPeranan", () => {
  it("mengesahkan nilai yang sah", () => {
    for (const p of peranan) {
      expect(isPeranan(p)).toBe(true);
    }
  });

  it("menolak rentetan rawak", () => {
    expect(isPeranan("admin")).toBe(false);
    expect(isPeranan("user")).toBe(false);
    expect(isPeranan("")).toBe(false);
  });

  it("menolak jenis bukan rentetan", () => {
    expect(isPeranan(null)).toBe(false);
    expect(isPeranan(undefined)).toBe(false);
    expect(isPeranan(42)).toBe(false);
    expect(isPeranan({})).toBe(false);
  });
});

describe("slugSah", () => {
  it("menerima slug yang sah", () => {
    expect(slugSah("sk-cempaka")).toBe(true);
    expect(slugSah("bengkel-jaya-motor")).toBe(true);
    expect(slugSah("org123")).toBe(true);
    expect(slugSah("abc")).toBe(true); // tepat 3 aksara
    expect(slugSah("a".repeat(40))).toBe(true); // tepat 40 aksara
  });

  it("menolak slug terlalu pendek", () => {
    expect(slugSah("ab")).toBe(false); // 2 aksara
    expect(slugSah("a")).toBe(false);
    expect(slugSah("")).toBe(false);
  });

  it("menolak slug terlalu panjang", () => {
    expect(slugSah("a".repeat(41))).toBe(false);
  });

  it("menolak huruf besar", () => {
    expect(slugSah("SK-Cempaka")).toBe(false);
    expect(slugSah("Org")).toBe(false);
  });

  it("menolak tanda sempang di awal", () => {
    expect(slugSah("-sk-cempaka")).toBe(false);
  });

  it("menolak tanda sempang di akhir", () => {
    expect(slugSah("sk-cempaka-")).toBe(false);
  });

  it("menolak aksara yang tidak dibenarkan", () => {
    expect(slugSah("sk_cempaka")).toBe(false); // underscore
    expect(slugSah("sk cempaka")).toBe(false); // space
    expect(slugSah("sk.cempaka")).toBe(false); // dot
    expect(slugSah("sk@cempaka")).toBe(false); // @
  });
});
