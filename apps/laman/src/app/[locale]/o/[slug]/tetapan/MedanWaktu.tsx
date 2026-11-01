"use client";

// MedanWaktu.tsx — Opening-hours row for one day.
// Used inside BorangTetapan's "Masa" fieldset.
// Each row: checkbox (open/closed) + two time inputs (buka, tutup).
// Disabled when the day is marked closed.

import { useTranslations } from "next-intl";
import type { ChangeEvent } from "react";
import type { HariMinggu } from "./jenis";
import styles from "./tetapan.module.css";

// ---------------------------------------------------------------------------
// Slot value — mirrors Tetapan["waktuOperasi"][HariMinggu]
// ---------------------------------------------------------------------------

export interface SlotWaktu {
  buka: string;
  tutup: string;
}

interface Props {
  /** Day key, e.g. "isn" */
  hari: HariMinggu;
  /** null = closed */
  nilai: SlotWaktu | null;
  /** Called when the user changes anything in this row */
  onChange: (hari: HariMinggu, nilai: SlotWaktu | null) => void;
  /** Field error key for this day row, if any */
  ralatKunci?: string;
  /** Unique id prefix for this row's inputs */
  idPrefix: string;
  /** Whether the whole form is pending */
  sedang: boolean;
}

export default function MedanWaktu({ hari, nilai, onChange, ralatKunci, idPrefix, sedang }: Props) {
  const t = useTranslations("tetapan");
  const tErr = useTranslations();

  const buka = nilai !== null;
  const bukaId = `${idPrefix}-buka`;
  const dariId = `${idPrefix}-dari`;
  const hinggaId = `${idPrefix}-hingga`;
  const ralatId = `${idPrefix}-ralat`;

  function handleSemak(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.checked) {
      // Restore a default slot when re-opening
      onChange(hari, { buka: "08:00", tutup: "17:00" });
    } else {
      onChange(hari, null);
    }
  }

  function handleMasa(jenis: "buka" | "tutup", e: ChangeEvent<HTMLInputElement>) {
    if (nilai === null) return;
    onChange(hari, { ...nilai, [jenis]: e.target.value });
  }

  return (
    <div className={styles.barisHari}>
      {/* Touch-target wrapper: 44 px minimum */}
      <label
        htmlFor={bukaId}
        style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 44, minWidth: 44 }}
        aria-label={`${t(`hari.${hari}`)} — ${t("label.buka")}`}
      >
        <input
          id={bukaId}
          type="checkbox"
          className={styles["kotak-semak"]}
          checked={buka}
          onChange={handleSemak}
          disabled={sedang}
        />
      </label>

      <span className={styles.labelHari}>{t(`hari.${hari}`)}</span>

      {/* Time inputs — hidden (aria) and visually disabled when closed */}
      <div className={styles.masaHari} aria-live="polite">
        <input
          id={dariId}
          type="text"
          pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
          maxLength={5}
          placeholder="08:00"
          autoComplete="off"
          className={styles.inputMasa}
          value={nilai?.buka ?? ""}
          onChange={(e) => handleMasa("buka", e)}
          disabled={!buka || sedang}
          aria-invalid={ralatKunci ? "true" : undefined}
          aria-describedby={ralatKunci ? ralatId : undefined}
          aria-label={`${t(`hari.${hari}`)} ${t("label.dariJam")}`}
        />
        <span className={styles.labelMasa} aria-hidden="true">
          {t("label.hinggaJam")}
        </span>
        <input
          id={hinggaId}
          type="text"
          pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
          maxLength={5}
          placeholder="08:00"
          autoComplete="off"
          className={styles.inputMasa}
          value={nilai?.tutup ?? ""}
          onChange={(e) => handleMasa("tutup", e)}
          disabled={!buka || sedang}
          aria-invalid={ralatKunci ? "true" : undefined}
          aria-describedby={ralatKunci ? ralatId : undefined}
          aria-label={`${t(`hari.${hari}`)} ${t("label.hinggaJam")}`}
        />
        {ralatKunci && (
          <span id={ralatId} className={styles.inputRalat} role="alert">
            {tErr(ralatKunci)}
          </span>
        )}
      </div>
    </div>
  );
}
