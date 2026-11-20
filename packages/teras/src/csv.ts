// CSV text for report exports (R13), shared by Tempah and Hadir. Pure: no DB, no clock, no Node-only API.
// Two rules: a text cell that a spreadsheet could read as a formula gets a leading quote (OWASP CSV injection),
// then RFC 4180 quoting. Numbers are plain decimal text and never guarded.

export type NilaiSel = string | number | null;

const BOM = "\uFEFF";
const AKHIR_BARIS = "\r\n";
/** First characters that make a spreadsheet treat a cell as a formula (or as a command, for tab and CR). */
const PERMULAAN_BERBAHAYA = new Set(["=", "+", "-", "@", "\t", "\r"]);

/** One cell, guarded and quoted. `null` is an empty cell. */
export function selCsv(nilai: NilaiSel): string {
  if (nilai === null) return "";
  if (typeof nilai === "number") return Number.isFinite(nilai) ? String(nilai) : "";
  const teks = PERMULAAN_BERBAHAYA.has(nilai.charAt(0)) ? `'${nilai}` : nilai;
  const perluPetikan = /[,"\n\r]/.test(teks) || teks.startsWith(" ") || teks.endsWith(" ");
  return perluPetikan ? `"${teks.replaceAll('"', '""')}"` : teks;
}

const barisCsv = (sel: readonly NilaiSel[]): string => sel.map(selCsv).join(",") + AKHIR_BARIS;

/** A whole document: UTF-8 byte order mark, header row, data rows, comma separator, CRLF line endings. */
export function janaCsv(kepala: readonly string[], baris: readonly (readonly NilaiSel[])[]): string {
  return BOM + barisCsv(kepala) + baris.map(barisCsv).join("");
}
