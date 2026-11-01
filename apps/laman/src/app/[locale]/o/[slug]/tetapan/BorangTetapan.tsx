"use client";

// BorangTetapan.tsx — Admin settings form (client component).
// Sections: Identiti, Masa, Teks utama.
// Submit via useTransition → simpanTetapanTindakan server action.
// All text from next-intl messages; no embedded strings.

import type { Tetapan } from "@rangka/teras";
import { hariMinggu } from "@rangka/teras";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useState, useTransition } from "react";
import type { HariMinggu } from "./jenis";
import MedanWaktu, { type SlotWaktu } from "./MedanWaktu";
import styles from "./tetapan.module.css";
import { simpanTetapanTindakan } from "./tindakan";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  slug: string;
  locale: string;
  tetapan: Tetapan;
  /** Time zones from the server: the browser's Intl list differs (e.g. WebKit) and would break hydration. */
  senaraiZon: string[];
}

// ---------------------------------------------------------------------------
// Field error map — keyed by "medan" from the server
// ---------------------------------------------------------------------------

type RalatMap = Record<string, string>;

function buatRalatMap(ralat: Array<{ medan: string; kunci: string }>): RalatMap {
  return Object.fromEntries(ralat.map((r) => [r.medan, r.kunci]));
}

// ---------------------------------------------------------------------------
// BorangTetapan
// ---------------------------------------------------------------------------

export default function BorangTetapan({ slug, locale, tetapan: awal, senaraiZon }: Props) {
  const t = useTranslations("tetapan");
  const tErr = useTranslations();
  const [isPending, startTransition] = useTransition();

  // Controlled state — mirrors Tetapan shape
  const [nama, setNama] = useState(awal.nama);
  const [logo, setLogo] = useState(awal.logo);
  const [warna, setWarna] = useState(awal.warna);
  const [zonMasa, setZonMasa] = useState(awal.zonMasa);
  const [waktu, setWaktu] = useState<Tetapan["waktuOperasi"]>(awal.waktuOperasi);
  const [tajukMs, setTajukMs] = useState(awal.tajuk.ms);
  const [tajukEn, setTajukEn] = useState(awal.tajuk.en);
  const [subtajukMs, setSubtajukMs] = useState(awal.subtajuk.ms);
  const [subtajukEn, setSubtajukEn] = useState(awal.subtajuk.en);

  const [berjaya, setBerjaya] = useState(false);
  const [ralatMap, setRalatMap] = useState<RalatMap>({});

  // Saved zone first, then the server's list
  const zonaWaktu = [awal.zonMasa, ...senaraiZon.filter((z) => z !== awal.zonMasa)];

  function handleWaktu(hari: HariMinggu, nilai: SlotWaktu | null) {
    setWaktu((s) => ({ ...s, [hari]: nilai }));
  }

  function handleWarna(e: ChangeEvent<HTMLInputElement>) {
    setWarna(e.target.value);
  }

  function handleHeks(e: ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    // Allow free typing; sync to colour input only when valid hex
    if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
      setWarna(v);
    } else {
      setWarna(v); // keep in state so the text field stays live
    }
  }

  function hantar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBerjaya(false);
    setRalatMap({});

    const data: Tetapan = {
      nama,
      logo,
      warna,
      zonMasa,
      waktuOperasi: waktu,
      tajuk: { ms: tajukMs, en: tajukEn },
      subtajuk: { ms: subtajukMs, en: subtajukEn },
    };

    startTransition(async () => {
      const hasil = await simpanTetapanTindakan(slug, locale, data);
      if (hasil.ok) {
        setBerjaya(true);
      } else if (hasil.ralat) {
        setRalatMap(buatRalatMap(hasil.ralat));
      }
    });
  }

  const umumRalat = ralatMap.umum;

  return (
    <form onSubmit={hantar} noValidate>
      {/* Top-level error (e.g. tiada-akses) */}
      {umumRalat && (
        <p role="alert" className={styles.ralatUmum} style={{ marginBottom: "var(--ruang-3)" }}>
          {tErr(umumRalat)}
        </p>
      )}

      {/* Success status */}
      {berjaya && (
        <p role="status" className={styles.berjaya} style={{ marginBottom: "var(--ruang-3)" }}>
          {t("berjaya")}
        </p>
      )}

      {/* === IDENTITI === */}
      <fieldset className={styles.panel} style={{ marginBottom: "var(--ruang-3)" }}>
        <legend>{t("bahagian.identiti")}</legend>
        <div className={styles.barisBorang}>
          {/* Nama */}
          <div className={styles.medan}>
            <label htmlFor="t-nama" className={styles.label}>
              {t("label.nama")}
            </label>
            <input
              id="t-nama"
              type="text"
              autoComplete="organization"
              className={styles.input}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              disabled={isPending}
              aria-invalid={ralatMap.nama ? "true" : undefined}
              aria-describedby={ralatMap.nama ? "t-nama-ralat" : undefined}
            />
            {ralatMap.nama && (
              <span id="t-nama-ralat" className={styles.inputRalat}>
                {tErr(ralatMap.nama)}
              </span>
            )}
          </div>

          {/* Logo */}
          <div className={styles.medan}>
            <label htmlFor="t-logo" className={styles.label}>
              {t("label.logo")}
            </label>
            <input
              id="t-logo"
              type="url"
              className={styles.input}
              value={logo}
              onChange={(e) => setLogo(e.target.value)}
              disabled={isPending}
              aria-invalid={ralatMap.logo ? "true" : undefined}
              aria-describedby="t-logo-bantuan t-logo-ralat"
              placeholder="https://"
            />
            <span id="t-logo-bantuan" className={styles.bantuan}>
              {t("label.logoBantuan")}
            </span>
            {ralatMap.logo && (
              <span id="t-logo-ralat" className={styles.inputRalat}>
                {tErr(ralatMap.logo)}
              </span>
            )}
          </div>

          {/* Warna — colour picker + hex text kept in sync */}
          <div className={styles.medan}>
            <span className={styles.label} id="t-warna-label">
              {t("label.warna")}
            </span>
            <div className={styles.barisWarna}>
              <input
                id="t-warna-picker"
                type="color"
                className={styles.inputWarna}
                value={/^#[0-9A-Fa-f]{6}$/.test(warna) ? warna : "#000000"}
                onChange={handleWarna}
                disabled={isPending}
                aria-labelledby="t-warna-label"
              />
              <input
                id="t-warna-heks"
                type="text"
                className={`${styles.input} ${styles.inputHeks}`}
                value={warna}
                onChange={handleHeks}
                disabled={isPending}
                maxLength={7}
                placeholder="#1F3A33"
                aria-labelledby="t-warna-label"
                aria-invalid={ralatMap.warna ? "true" : undefined}
                aria-describedby={ralatMap.warna ? "t-warna-ralat" : undefined}
              />
            </div>
            {ralatMap.warna && (
              <span id="t-warna-ralat" className={styles.inputRalat}>
                {tErr(ralatMap.warna)}
              </span>
            )}
          </div>
        </div>
      </fieldset>

      {/* === MASA === */}
      <fieldset className={styles.panel} style={{ marginBottom: "var(--ruang-3)" }}>
        <legend>{t("bahagian.masa")}</legend>
        <div className={styles.barisBorang}>
          {/* Zon masa */}
          <div className={styles.medan}>
            <label htmlFor="t-zon" className={styles.label}>
              {t("label.zonMasa")}
            </label>
            <select
              id="t-zon"
              className={styles.input}
              value={zonMasa}
              onChange={(e) => setZonMasa(e.target.value)}
              disabled={isPending}
              aria-invalid={ralatMap.zonMasa ? "true" : undefined}
              aria-describedby={ralatMap.zonMasa ? "t-zon-ralat" : undefined}
            >
              {zonaWaktu.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
            {ralatMap.zonMasa && (
              <span id="t-zon-ralat" className={styles.inputRalat}>
                {tErr(ralatMap.zonMasa)}
              </span>
            )}
          </div>

          {/* Waktu operasi — one row per day */}
          <div>
            <p className={styles.label} id="t-waktu-label">
              {t("label.waktu")}
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: sub-group inside a styled fieldset panel; a nested fieldset would inherit the panel border */}
            <div role="group" aria-labelledby="t-waktu-label">
              {hariMinggu.map((hari) => (
                <MedanWaktu
                  key={hari}
                  hari={hari}
                  nilai={waktu[hari]}
                  onChange={handleWaktu}
                  ralatKunci={ralatMap[`waktuOperasi.${hari}`]}
                  idPrefix={`t-waktu-${hari}`}
                  sedang={isPending}
                />
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      {/* === TEKS UTAMA === */}
      <fieldset className={styles.panel} style={{ marginBottom: "var(--ruang-3)" }}>
        <legend>{t("bahagian.teks")}</legend>
        <div className={styles.barisBorang}>
          {/* Tajuk */}
          <div>
            <p className={styles.label} id="t-tajuk-label">
              {t("label.tajuk")}
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: sub-group inside a styled fieldset panel; a nested fieldset would inherit the panel border */}
            <div className={styles.barisKembar} role="group" aria-labelledby="t-tajuk-label">
              <div className={styles.medan}>
                <label htmlFor="t-tajuk-ms" className={styles.label}>
                  {t("label.ms")}
                </label>
                <input
                  id="t-tajuk-ms"
                  type="text"
                  className={styles.input}
                  value={tajukMs}
                  onChange={(e) => setTajukMs(e.target.value)}
                  disabled={isPending}
                  aria-invalid={ralatMap["tajuk.ms"] ? "true" : undefined}
                  aria-describedby={ralatMap["tajuk.ms"] ? "t-tajuk-ms-ralat" : undefined}
                />
                {ralatMap["tajuk.ms"] && (
                  <span id="t-tajuk-ms-ralat" className={styles.inputRalat}>
                    {tErr(ralatMap["tajuk.ms"])}
                  </span>
                )}
              </div>
              <div className={styles.medan}>
                <label htmlFor="t-tajuk-en" className={styles.label}>
                  {t("label.en")}
                </label>
                <input
                  id="t-tajuk-en"
                  type="text"
                  className={styles.input}
                  value={tajukEn}
                  onChange={(e) => setTajukEn(e.target.value)}
                  disabled={isPending}
                  aria-invalid={ralatMap["tajuk.en"] ? "true" : undefined}
                  aria-describedby={ralatMap["tajuk.en"] ? "t-tajuk-en-ralat" : undefined}
                />
                {ralatMap["tajuk.en"] && (
                  <span id="t-tajuk-en-ralat" className={styles.inputRalat}>
                    {tErr(ralatMap["tajuk.en"])}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Subtajuk */}
          <div>
            <p className={styles.label} id="t-sub-label">
              {t("label.subtajuk")}
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: sub-group inside a styled fieldset panel; a nested fieldset would inherit the panel border */}
            <div className={styles.barisKembar} role="group" aria-labelledby="t-sub-label">
              <div className={styles.medan}>
                <label htmlFor="t-sub-ms" className={styles.label}>
                  {t("label.ms")}
                </label>
                <input
                  id="t-sub-ms"
                  type="text"
                  className={styles.input}
                  value={subtajukMs}
                  onChange={(e) => setSubtajukMs(e.target.value)}
                  disabled={isPending}
                  aria-invalid={ralatMap["subtajuk.ms"] ? "true" : undefined}
                  aria-describedby={ralatMap["subtajuk.ms"] ? "t-sub-ms-ralat" : undefined}
                />
                {ralatMap["subtajuk.ms"] && (
                  <span id="t-sub-ms-ralat" className={styles.inputRalat}>
                    {tErr(ralatMap["subtajuk.ms"])}
                  </span>
                )}
              </div>
              <div className={styles.medan}>
                <label htmlFor="t-sub-en" className={styles.label}>
                  {t("label.en")}
                </label>
                <input
                  id="t-sub-en"
                  type="text"
                  className={styles.input}
                  value={subtajukEn}
                  onChange={(e) => setSubtajukEn(e.target.value)}
                  disabled={isPending}
                  aria-invalid={ralatMap["subtajuk.en"] ? "true" : undefined}
                  aria-describedby={ralatMap["subtajuk.en"] ? "t-sub-en-ralat" : undefined}
                />
                {ralatMap["subtajuk.en"] && (
                  <span id="t-sub-en-ralat" className={styles.inputRalat}>
                    {tErr(ralatMap["subtajuk.en"])}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </fieldset>

      {/* Sticky submit bar — solid background, no backdrop-filter */}
      <div className={styles.barSimpan}>
        <button type="submit" className={styles.butangSimpan} disabled={isPending} aria-busy={isPending}>
          {isPending ? t("menyimpan") : t("simpan")}
        </button>
      </div>
    </form>
  );
}
