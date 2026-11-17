import { describe, expect, it } from "vitest";
import { laluanDariAcara, pilihSemakan } from "./kait.mjs";

const konfig = {
  mesej: "(^|/)mesej/[^/]+\\.json$",
  pakej: "^packages/[^/]+/src/",
};
const cwd = "/work/repo";

describe("laluanDariAcara", () => {
  it("reads tool_input.path and strips the cwd prefix", () => {
    const e = { tool_input: { path: "/work/repo/apps/a/mesej/ms.json" } };
    expect(laluanDariAcara(e, cwd)).toEqual(["apps/a/mesej/ms.json"]);
  });

  it("reads tool_input.file_path", () => {
    const e = { tool_input: { file_path: "packages/x/src/a.ts" } };
    expect(laluanDariAcara(JSON.stringify(e), cwd)).toEqual(["packages/x/src/a.ts"]);
  });

  it("reads tool_input.ops[].path", () => {
    const e = { tool_input: { ops: [{ path: "/work/repo/a.ts" }, { path: "b.ts" }] } };
    expect(laluanDariAcara(e, cwd)).toEqual(["a.ts", "b.ts"]);
  });

  it("reads the IDE filePath shape", () => {
    expect(laluanDariAcara({ filePath: "/work/repo/packages/x/src/a.tsx" }, cwd)).toEqual(["packages/x/src/a.tsx"]);
  });

  it("returns [] when there is no path or the JSON is invalid", () => {
    expect(laluanDariAcara({ tool_input: {} }, cwd)).toEqual([]);
    expect(laluanDariAcara({}, cwd)).toEqual([]);
    expect(laluanDariAcara("not json", cwd)).toEqual([]);
  });
});

describe("pilihSemakan", () => {
  it("message file selects i18n only", () => {
    expect(pilihSemakan(["apps/a/mesej/en.json"], konfig)).toEqual({ i18n: true, vitest: false });
  });

  it("packages src file selects vitest only", () => {
    expect(pilihSemakan(["packages/teras/src/auth.ts"], konfig)).toEqual({
      i18n: false,
      vitest: true,
    });
  });

  it("apps page selects neither", () => {
    expect(pilihSemakan(["apps/a/app/page.tsx"], konfig)).toEqual({ i18n: false, vitest: false });
  });
});
