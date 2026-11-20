"use client";

// The check-in form (R7, R8, R14): one field for the kod, one button, one result. The kod goes to the server action in the
// body of a post, never in a URL, and is not kept after the answer. A wrong kod clears the field and focuses it. A lockout
// disables the button and counts down with `performance.now()` (never the wall clock). After success, "already marked"
// or a closed sesi the form is replaced by the result, so there is no second submit. All text comes from messages.
// The result sits in a polite live region; the lockout seconds tick on screen only, and the region is told once.

import { Butang, fokusTampak, Input, Medan, TeksTersembunyi, tampakkan } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { adaSelesai, bakiKunci, type KeadaanDaftar, mesejKeadaan, tapisDigit } from "@/domain/borangKod";
import { Link } from "@/i18n/navigation";
import s from "./borangKod.module.css";

interface Props {
  slug: string;
  sesiId: string;
  /** Digits of the kod, from the sesi row. */
  panjangKod: number;
  /** The state to show at once (the person is already marked), else null. */
  awal: KeadaanDaftar | null;
  /** Redraw interval of the lockout countdown (config). */
  segarMs: number;
  /** The server action. It reads the session itself and trusts nothing but the sesi id. */
  hantar: (slug: string, locale: string, sesiId: string, kod: string) => Promise<KeadaanDaftar>;
}

export default function BorangKod({ slug, sesiId, panjangKod, awal, segarMs, hantar }: Props) {
  const t = useTranslations("hadir.daftar");
  const tMesej = useTranslations();
  const locale = useLocale();
  const id = useId();
  const medan = useRef<HTMLInputElement>(null);
  const hasil = useRef<HTMLDivElement>(null);

  const [kod, setKod] = useState("");
  const [sedang, setSedang] = useState(false);
  const [keadaan, setKeadaan] = useState<KeadaanDaftar | null>(awal);
  /** `performance.now()` when the current state arrived, and at the last redraw tick. */
  const [diterima, setDiterima] = useState(0);
  const [kini, setKini] = useState(0);

  const terkunci = keadaan?.jenis === "terkunci" ? keadaan : null;
  const baki = terkunci === null ? 0 : bakiKunci(terkunci.saat, kini - diterima);

  // The lockout counts down on screen; when it ends the state clears and the field is ready again.
  useEffect(() => {
    if (terkunci === null) return;
    const pemasa = setInterval(() => {
      const sekarang = performance.now();
      setKini(sekarang);
      if (bakiKunci(terkunci.saat, sekarang - diterima) === 0) {
        setKeadaan(null);
        if (medan.current !== null) fokusTampak(medan.current);
      }
    }, segarMs);
    return () => clearInterval(pemasa);
  }, [terkunci, diterima, segarMs]);

  function terima(baru: KeadaanDaftar) {
    const sekarang = performance.now();
    setDiterima(sekarang);
    setKini(sekarang);
    setKeadaan(baru);
    if (baru.jenis === "kodSalah" || baru.jenis === "terkunci") setKod("");
    // After the next paint, so the field and the result are in place. The wrong kod keeps the field focused and visible
    // together with the message; every other result is scrolled whole between the top bar and the bottom bar.
    requestAnimationFrame(() => {
      const kotakHasil = hasil.current;
      if (baru.jenis === "kodSalah" && medan.current !== null) {
        if (kotakHasil !== null) fokusTampak(medan.current, kotakHasil);
        else fokusTampak(medan.current);
      } else if (kotakHasil !== null) {
        tampakkan(kotakHasil);
      }
    });
  }

  async function hantarBorang(e: FormEvent) {
    e.preventDefault();
    if (sedang || terkunci !== null) return;
    // An incomplete kod is refused here and is not counted as a wrong attempt: nothing was compared.
    if (kod.length !== panjangKod) {
      terima({ jenis: "kodSalah" });
      return;
    }
    setSedang(true);
    let jawapan: KeadaanDaftar;
    try {
      jawapan = await hantar(slug, locale, sesiId, kod);
    } catch {
      jawapan = { jenis: "gagalUmum" };
    }
    setSedang(false);
    terima(jawapan);
  }

  const selesai = keadaan !== null && adaSelesai(keadaan);
  const mesej = keadaan === null ? null : mesejKeadaan(keadaan, baki);
  const teks = mesej === null ? "" : tMesej(mesej.kunci, mesej.param ?? {});

  // The result sits right under the field it is about, before the button: the message is next to the input, and the
  // page is shorter, so the field, the message and the button stay in the room above the bottom bar on a phone.
  return (
    <form className={s.borang} onSubmit={hantarBorang} noValidate data-borang-kod="">
      {!selesai && (
        <Medan id={`${id}-kod`} label={t("kodLabel")} petunjuk={t("kodBantuan", { panjang: panjangKod })}>
          {(a) => (
            <Input
              {...a}
              ref={medan}
              className={s.kod}
              value={kod}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={panjangKod}
              autoCapitalize="off"
              spellCheck={false}
              onChange={(e) => setKod(tapisDigit(e.target.value, panjangKod))}
            />
          )}
        </Medan>
      )}

      <div
        ref={hasil}
        role="status"
        aria-live="polite"
        aria-label={t("hasilLabel")}
        className={s.hasil}
        data-hasil={keadaan?.jenis ?? ""}
      >
        {keadaan !== null && (
          <div className={`${s.isi} ${s[keadaan.jenis] ?? ""}`}>
            {keadaan.jenis === "tidakTersedia" && <p className={s.tajukHasil}>{t("tidakTersedia.tajuk")}</p>}
            {keadaan.jenis === "terkunci" && (
              <TeksTersembunyi>{tMesej("ralat.hadir.terkunci", { saat: keadaan.saat })}</TeksTersembunyi>
            )}
            <p
              className={keadaan.jenis === "berjaya" || keadaan.jenis === "sudahHadir" ? s.tajukHasil : undefined}
              aria-hidden={keadaan.jenis === "terkunci" ? true : undefined}
              data-hasil-teks=""
              {...(keadaan.jenis === "terkunci" ? { "data-baki": baki } : {})}
            >
              {teks}
            </p>
            {keadaan.jenis === "berjaya" && (
              <>
                <p data-pada="">{t("masa", { pada: keadaan.pada })}</p>
                <p data-status-hadir={keadaan.status}>
                  {t("status", {
                    status: tMesej(keadaan.status === "lewat" ? "status.hadir.lewat" : "status.hadir.hadir"),
                  })}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {!selesai && (
        <div className={s.aksi} data-pita-bawah="">
          <Butang type="submit" sedang={sedang} labelSedang={t("sedang")} disabled={terkunci !== null}>
            {t("hantar")}
          </Butang>
        </div>
      )}
      <p>
        <Link href={`/o/${slug}`} className={s.kembali}>
          {t("kembali")}
        </Link>
      </p>
    </form>
  );
}
