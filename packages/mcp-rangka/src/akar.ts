import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Walks up from `mula` until a folder holds `pnpm-workspace.yaml`; returns that folder. */
export function cariAkar(mula: string): string {
  let semasa = resolve(mula);
  for (;;) {
    if (existsSync(join(semasa, "pnpm-workspace.yaml"))) return semasa;
    const induk = dirname(semasa);
    if (induk === semasa) throw new Error(`No pnpm-workspace.yaml found above ${resolve(mula)}`);
    semasa = induk;
  }
}
