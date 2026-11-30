// keadaanDemo: what the sign-in URL says about the demo block (position, error, wait in minutes).

import { describe, expect, it } from "vitest";
import { keadaanDemo } from "./keadaanDemo";

const dari = (query: string) => keadaanDemo(new URLSearchParams(query));

describe("keadaanDemo", () => {
  it("demo=1 puts the block on top without an error", () => {
    expect(dari("demo=1")).toEqual({ diAtas: true, ralat: null, minit: null });
  });

  it("no demo parameter still puts the block on top", () => {
    expect(dari("")).toEqual({ diAtas: true, ralat: null, minit: null });
    expect(dari("ke=%2Fms%2Fo%2Fx")).toEqual({ diAtas: true, ralat: null, minit: null });
  });

  it.each(["mati", "penuh", "gagal"] as const)("demo=%s shows that error on top and ignores minit", (kod) => {
    expect(dari(`demo=${kod}&minit=5`)).toEqual({ diAtas: true, ralat: kod, minit: null });
  });

  it("demo=had carries a positive whole minit up to 1440", () => {
    expect(dari("demo=had&minit=7")).toEqual({ diAtas: true, ralat: "had", minit: 7 });
    expect(dari("demo=had&minit=1")).toMatchObject({ minit: 1 });
    expect(dari("demo=had&minit=1440")).toMatchObject({ minit: 1440 });
  });

  it.each(["", "0", "-3", "1441", "2.5", "1e2", "abc", " 5", "5 ", "+5", "0x10", "99999999999999999999"])(
    "demo=had with minit=%j gives minit null",
    (minit) => {
      expect(dari(`demo=had&minit=${encodeURIComponent(minit)}`)).toEqual({ diAtas: true, ralat: "had", minit: null });
    },
  );

  it("demo=had without minit gives minit null", () => {
    expect(dari("demo=had")).toEqual({ diAtas: true, ralat: "had", minit: null });
  });

  it.each(["", "0", "2", "MATI", "had ", "constructor", "__proto__", "mati,had"])(
    "unknown demo value %j means no error and the block stays on top",
    (nilai) => {
      expect(dari(`demo=${encodeURIComponent(nilai)}&minit=5`)).toEqual({ diAtas: true, ralat: null, minit: null });
    },
  );
});
