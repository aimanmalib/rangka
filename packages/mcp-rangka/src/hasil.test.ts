import { describe, expect, it } from "vitest";
import { bungkus } from "./hasil";

describe("bungkus", () => {
  it("returns the result as JSON text content", async () => {
    const hasil = await bungkus(() => ({ a: 1 }));
    expect(hasil.isError).toBeUndefined();
    expect(JSON.parse((hasil.content[0] as { text: string }).text)).toEqual({ a: 1 });
  });

  it("turns a thrown error into isError with the message", async () => {
    const hasil = await bungkus(async () => {
      throw new Error("boom");
    });
    expect(hasil.isError).toBe(true);
    expect((hasil.content[0] as { text: string }).text).toBe("boom");
  });
});
