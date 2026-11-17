// SenaraiAudit.tsx — Read-only audit log list (server component).
// R6: only renders data — no mutations.
// Action labels come from messages; time formatted with Intl per org timezone.

import type { Tetapan } from "@rangka/teras";
import { getTranslations } from "next-intl/server";
import styles from "./tetapan.module.css";

// ---------------------------------------------------------------------------
// Row type — matches what senaraiAudit returns from @rangka/teras/pelayan
// ---------------------------------------------------------------------------

interface BarisAudit {
  id: number;
  tindakan: string;
  sasaran: string;
  butiran: Record<string, unknown> | null;
  pada: Date;
  aktor_id: string | null;
}

interface Props {
  baris: BarisAudit[];
  locale: string;
  zonMasa: Tetapan["zonMasa"];
  /** Optional overrides (dashboard uses its own heading and empty text) */
  tajuk?: string;
  kosong?: string;
}

// ---------------------------------------------------------------------------
// Helper — format changed keys from butiran when it is an object/array
// ---------------------------------------------------------------------------

function formatButiran(butiran: Record<string, unknown> | null): string | null {
  if (!butiran) return null;

  // simpanTetapan stores { kunciDiubah: string[] }
  const kunci = butiran.kunciDiubah;
  if (Array.isArray(kunci) && kunci.length > 0) {
    return (kunci as string[]).join(", ");
  }

  return null;
}

// ---------------------------------------------------------------------------
// Helper — tindakan key → safe message key (dots → underscores)
// e.g. "tetapan.simpan" → "tetapan_simpan"
// Falls back to raw tindakan string if no message key found.
// ---------------------------------------------------------------------------

function tindakanKunci(tindakan: string): string {
  return tindakan.replace(/\./g, "_");
}

// ---------------------------------------------------------------------------
// SenaraiAudit
// ---------------------------------------------------------------------------

export default async function SenaraiAudit({ baris, locale, zonMasa, tajuk, kosong }: Props) {
  const t = await getTranslations({ locale, namespace: "tetapan.audit" });
  const tajukTeks = tajuk ?? t("tajuk");

  const pemformat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zonMasa,
  });

  return (
    <section className={styles.panelAudit} aria-labelledby="tajuk-audit">
      <h2 id="tajuk-audit" className={styles.tajukAudit}>
        {tajukTeks}
      </h2>

      {baris.length === 0 ? (
        <p className={styles.auditKosong}>{kosong ?? t("kosong")}</p>
      ) : (
        <ol className={styles.senaraiAudit} aria-label={tajukTeks}>
          {baris.map((b) => {
            // Try to find a translated label; fall back to raw tindakan
            const kunci = tindakanKunci(b.tindakan);
            let label: string;
            try {
              label = t(`tindakan.${kunci}` as Parameters<typeof t>[0]);
            } catch {
              label = b.tindakan;
            }

            const butiran = formatButiran(b.butiran);
            const masa = pemformat.format(new Date(b.pada));

            return (
              <li key={b.id} className={styles.itemAudit}>
                <span className={styles.auditTindakan}>{label}</span>
                {butiran && <span className={styles.auditButiran}>{butiran}</span>}
                <time className={styles.auditMasa} dateTime={new Date(b.pada).toISOString()}>
                  {masa}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
