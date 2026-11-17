import { readFile } from "node:fs/promises";
import { join } from "node:path";

export interface Keperluan {
  id: string;
  tajuk: string;
  teks: string;
}

const POLA_SPEC = /^[a-z0-9-]+$/;
const POLA_TAJUK = /^## (R\d+) — (.*)$/;

/** Reads `.kiro/specs/<spec>/requirements.md` and splits it on `## R<n> — <title>` headings. */
export async function keperluanSpec(akar: string, spec: string, id?: string): Promise<Keperluan[]> {
  if (!POLA_SPEC.test(spec)) throw new Error(`Invalid spec name "${spec}": use lowercase letters, digits and "-".`);

  let isi: string;
  try {
    isi = await readFile(join(akar, ".kiro", "specs", spec, "requirements.md"), "utf8");
  } catch {
    throw new Error(`Unknown spec "${spec}": .kiro/specs/${spec}/requirements.md not found.`);
  }

  const semua: Keperluan[] = [];
  let baris: string[] = [];
  let semasa: { id: string; tajuk: string } | null = null;

  const tutup = () => {
    if (semasa) semua.push({ ...semasa, teks: baris.join("\n").trim() });
    baris = [];
  };

  for (const garis of isi.split(/\r?\n/)) {
    const padan = POLA_TAJUK.exec(garis);
    if (padan) {
      tutup();
      semasa = { id: padan[1] ?? "", tajuk: (padan[2] ?? "").trim() };
    } else if (/^#{1,2} /.test(garis)) {
      tutup();
      semasa = null;
    } else {
      baris.push(garis);
    }
  }
  tutup();

  if (id === undefined) return semua;
  const dijumpai = semua.filter((k) => k.id === id);
  if (dijumpai.length === 0) {
    const ada = semua.map((k) => k.id).join(", ") || "none";
    throw new Error(`Unknown requirement "${id}" in spec "${spec}". Available: ${ada}.`);
  }
  return dijumpai;
}
