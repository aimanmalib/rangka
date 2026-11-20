// Answers of the report export routes (Tempah, Hadir): a CSV file download and a short plain-text refusal. Web `Response`
// only (no next/*), so it is safe next to the rest of the index. The header block lives here once.
// Jawapan laluan eksport laporan: muat turun CSV dan penolakan teks biasa.

const TEKS_BIASA = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } as const;

/** Only ASCII letters, digits, dot, underscore and hyphen, so a header value is plain whatever a message or slug says. */
export const selamatFail = (nama: string): string => nama.replace(/[^A-Za-z0-9._-]/g, "-");

/** A CSV download: UTF-8, an attachment with an ASCII-only file name, never cached or sniffed. */
export function jawabCsv(nama: string, csv: string): Response {
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${selamatFail(nama)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** A short plain-text refusal (default 403), never cached. */
export function tolakTeks(teks: string, status = 403): Response {
  return new Response(teks, { status, headers: { ...TEKS_BIASA } });
}
