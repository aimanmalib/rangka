import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface Modul {
  nama: string;
  jenis: "pakej" | "aplikasi";
  laluan: string;
  keterangan: string;
  eksport: string[];
}

const induk = [
  { folder: "packages", jenis: "pakej" },
  { folder: "apps", jenis: "aplikasi" },
] as const;

interface PackageJson {
  name?: unknown;
  description?: unknown;
  exports?: unknown;
}

/** Lists workspace packages and apps: only direct children of `packages/` and `apps/` that hold a package.json. */
export async function senaraiModul(akar: string): Promise<Modul[]> {
  const hasil: Modul[] = [];

  for (const { folder, jenis } of induk) {
    const dasar = join(akar, folder);
    if (!existsSync(dasar)) continue;
    const anak = await readdir(dasar, { withFileTypes: true });

    for (const entri of anak) {
      if (!entri.isDirectory()) continue;
      const fail = join(dasar, entri.name, "package.json");
      if (!existsSync(fail)) continue;

      let pkg: PackageJson;
      try {
        pkg = JSON.parse(await readFile(fail, "utf8")) as PackageJson;
      } catch {
        throw new Error(`Invalid JSON in ${folder}/${entri.name}/package.json`);
      }

      const eksport =
        typeof pkg.exports === "object" && pkg.exports !== null && !Array.isArray(pkg.exports)
          ? Object.keys(pkg.exports)
          : [];

      hasil.push({
        nama: typeof pkg.name === "string" ? pkg.name : entri.name,
        jenis,
        laluan: `${folder}/${entri.name}`,
        keterangan: typeof pkg.description === "string" ? pkg.description : "",
        eksport,
      });
    }
  }

  return hasil.sort((a, b) => (a.laluan < b.laluan ? -1 : a.laluan > b.laluan ? 1 : 0));
}
