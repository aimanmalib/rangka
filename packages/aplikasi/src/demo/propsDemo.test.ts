// propsDemo: the props the sign-in page hands to the client form. Only what the browser may see.

import { describe, expect, it } from "vitest";
import { propsDemo } from "./propsDemo";
import { tetapanDemo } from "./tetapan";

const rahsia = "x".repeat(64);

describe("propsDemo", () => {
  it("is undefined while the demo is off", () => {
    const mati = tetapanDemo({ env: {}, log: () => {} });
    expect(mati.tetapan.hidup).toBe(false);
    expect(propsDemo(mati)).toBeUndefined();
  });

  it("gives only kunci, label, umurJam and tetingkapMinit while the demo is on", () => {
    const hidup = tetapanDemo({ env: { RANGKA_DEMO_RAHSIA: rahsia }, log: () => {} });
    expect(hidup.tetapan.hidup).toBe(true);
    const props = propsDemo(hidup);
    expect(props).toBeDefined();
    expect(Object.keys(props ?? {}).sort()).toEqual(["butang", "tetingkapMinit", "umurJam"]);
    expect(props?.umurJam).toBe(hidup.tetapan.umurJam);
    expect(props?.tetingkapMinit).toBe(hidup.tetapan.had.tetingkapMinit);
    expect(props?.butang).toEqual(hidup.tetapan.butang.map((b) => ({ kunci: b.kunci, label: b.label })));
    for (const b of props?.butang ?? []) expect(Object.keys(b).sort()).toEqual(["kunci", "label"]);
  });

  it("does not leak the secret or a role into the serialised props", () => {
    const hidup = tetapanDemo({ env: { RANGKA_DEMO_RAHSIA: rahsia }, log: () => {} });
    const json = JSON.stringify(propsDemo(hidup));
    expect(json).not.toContain(rahsia);
    expect(json).not.toContain("peranan");
  });
});
