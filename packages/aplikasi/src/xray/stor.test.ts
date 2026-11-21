import { describe, expect, it, vi } from "vitest";
import {
  bacaHidup,
  kunciStoran,
  langgan,
  mulaDariPersekitaran,
  type Storan,
  semulaStor,
  tetapHidup,
  togolHidup,
} from "./stor";

function storanPalsu(awal: Record<string, string> = {}): Storan & { isi: Record<string, string> } {
  const isi = { ...awal };
  return {
    isi,
    getItem: (k) => isi[k] ?? null,
    setItem: (k, v) => {
      isi[k] = v;
    },
    removeItem: (k) => {
      delete isi[k];
    },
  };
}

describe("stor X-ray", () => {
  it("is off by default", () => {
    semulaStor();
    expect(bacaHidup()).toBe(false);
  });

  it("toggles, notifies subscribers once per change and stops after unsubscribe", () => {
    semulaStor();
    const storan = storanPalsu();
    const panggil = vi.fn();
    const henti = langgan(panggil);
    togolHidup(storan);
    expect(bacaHidup()).toBe(true);
    tetapHidup(true, storan);
    expect(panggil).toHaveBeenCalledTimes(1);
    togolHidup(storan);
    expect(bacaHidup()).toBe(false);
    expect(panggil).toHaveBeenCalledTimes(2);
    henti();
    togolHidup(storan);
    expect(panggil).toHaveBeenCalledTimes(2);
  });

  it("keeps the state in the storage while on and clears it when off", () => {
    semulaStor();
    const storan = storanPalsu();
    tetapHidup(true, storan);
    expect(storan.isi[kunciStoran]).toBe("1");
    tetapHidup(false, storan);
    expect(storan.isi[kunciStoran]).toBeUndefined();
  });

  it("starts on from ?xray=1, or from the storage, and off from ?xray=0", () => {
    semulaStor();
    mulaDariPersekitaran("?xray=1", storanPalsu());
    expect(bacaHidup()).toBe(true);

    semulaStor();
    mulaDariPersekitaran("", storanPalsu({ [kunciStoran]: "1" }));
    expect(bacaHidup()).toBe(true);

    semulaStor();
    tetapHidup(true, storanPalsu());
    mulaDariPersekitaran("?xray=0", storanPalsu({ [kunciStoran]: "1" }));
    expect(bacaHidup()).toBe(false);

    semulaStor();
    mulaDariPersekitaran("?x=1", storanPalsu());
    expect(bacaHidup()).toBe(false);
  });

  it("still works when the storage throws", () => {
    semulaStor();
    const rosak: Storan = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => mulaDariPersekitaran("", rosak)).not.toThrow();
    tetapHidup(true, rosak);
    expect(bacaHidup()).toBe(true);
    semulaStor();
  });
});
