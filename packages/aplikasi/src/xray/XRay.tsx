"use client";

// XRay.tsx: mod X-ray. Dipasang sekali oleh LayoutLokaliti. Mati secara lalai; hidup dengan kekunci X, TogolXRay atau ?xray=1,
// dan kekal hidup semasa navigasi (sessionStorage). Hidup: satu lapisan tetap melukis bingkai ukur dan label bagi setiap
// [data-rangka] yang kelihatan, ditambah ringkasan (satu baris di telefon, panel kiri bawah di desktop). Label ialah
// anotasi di luar bingkai yang tidak bertindih sesama sendiri atau ringkasan (letak.ts, susun.ts). Lapisan tetap sahaja.
// X-ray mode. Mounted once by LayoutLokaliti. Off by default; on with the X key, TogolXRay or ?xray=1, and kept on across
// navigation (sessionStorage). When on: one fixed layer draws a measuring frame for every visible [data-rangka] element
// and, where there is free room, a label outside it, plus a summary (one line on a phone, a bottom-left panel on desktop).
// A fixed layer only, so nothing moves.

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { bacaSumber } from "./baca";
import { asalUsul, type NamaAplikasiXRay, peratus } from "./jenis";
import { adalahKekunciXRay } from "./kekunci";
import LapisanXRay from "./LapisanXRay";
import { labelPendek, varianLabel } from "./label";
import RingkasanXRay from "./RingkasanXRay";
import { angkaRingkasan } from "./ringkasan";
import { bacaHidup, langgan, mulaDariPersekitaran, togolHidup } from "./stor";
import { type ItemLapisan, susunLapisan, tandaTangan } from "./susun";
import { bacaWarnaToken, ukurTeks } from "./ukurTeks";
import { pilihGayaLabel } from "./warna";

/** Berapa lama garis "dilukis" selepas dihidupkan (padan dengan 600 ms dalam CSS, ditambah sedikit ruang). */
const MASA_LUKIS_MS = 700;

interface Props {
  /** Tanpa ini tiada jalur ringkasan; label tetap berfungsi. / Without it there is no summary; labels still work. */
  aplikasi?: NamaAplikasiXRay;
}

/** Perubahan pada lapisan kita sendiri tidak mencetuskan pengiraan semula (elak gelung). */
function daripadaKita(sasaran: Node): boolean {
  const el = sasaran instanceof Element ? sasaran : sasaran.parentElement;
  return el?.closest("[data-xray-lapisan], [data-xray-ringkasan]") != null;
}

export default function XRay({ aplikasi }: Props) {
  const t = useTranslations("xray");
  const locale = useLocale();
  const hidup = useSyncExternalStore(langgan, bacaHidup, () => false);
  const [item, setItem] = useState<ItemLapisan[]>([]);
  const [lukis, setLukis] = useState(false);

  // Keadaan awal dan kekunci. / Initial state and the key.
  useEffect(() => {
    mulaDariPersekitaran(window.location.search);
    function padaKekunci(e: KeyboardEvent) {
      // EventTarget tidak mempunyai tagName; hanya Element yang ada. / EventTarget has no tagName; only an Element does.
      const sasaran = e.target instanceof HTMLElement ? e.target : null;
      if (
        adalahKekunciXRay({
          key: e.key,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          repeat: e.repeat,
          target: sasaran,
        })
      ) {
        togolHidup();
      }
    }
    document.addEventListener("keydown", padaKekunci);
    return () => document.removeEventListener("keydown", padaKekunci);
  }, []);

  useEffect(() => {
    const akar = document.documentElement;
    if (hidup) akar.setAttribute("data-xray", "");
    else akar.removeAttribute("data-xray");
    return () => akar.removeAttribute("data-xray");
  }, [hidup]);

  const hitung = useCallback((): ItemLapisan[] => {
    const warna = bacaWarnaToken();
    const kata = (kunci: string) => ({
      rangka: t("label.rangka"),
      nama: t(`kawasan.${kunci}`),
      sesi: t("label.sesi"),
      kredit: t("label.kredit"),
    });
    const ringkasan = document.querySelector("[data-xray-ringkasan]")?.getBoundingClientRect();
    return susunLapisan({
      sumber: bacaSumber<HTMLElement>(document, (el) => getComputedStyle(el).backgroundColor),
      vp: { lebar: window.innerWidth, tinggi: window.innerHeight },
      varianUntuk: (kunci) => varianLabel(asalUsul.kawasan[kunci], kata(kunci), locale),
      pendekUntuk: (kunci) => labelPendek(kata(kunci)),
      ukurLebar: ukurTeks,
      gayaUntuk: (gelap) => (warna === null ? (gelap ? "gelap" : "terang") : pilihGayaLabel(gelap, warna)),
      ringkasan:
        ringkasan === undefined
          ? null
          : { kiri: ringkasan.left, atas: ringkasan.top, lebar: ringkasan.width, tinggi: ringkasan.height },
    });
  }, [t, locale]);

  // Lapisan: dikira semula bila gulung, saiz, atau DOM berubah; satu kali setiap bingkai animasi. / Recomputed on scroll, resize, DOM change; once per frame.
  useEffect(() => {
    if (!hidup) {
      setItem((sebelum) => (sebelum.length === 0 ? sebelum : []));
      setLukis(false);
      return;
    }
    setLukis(true);
    const hentiLukis = window.setTimeout(() => setLukis(false), MASA_LUKIS_MS);

    let bingkai = 0;
    let terakhir = "";
    const kemaskini = () => {
      bingkai = 0;
      const baharu = hitung();
      const tanda = tandaTangan(baharu);
      if (tanda === terakhir) return;
      terakhir = tanda;
      setItem(baharu);
    };
    const jadual = () => {
      if (bingkai === 0) bingkai = window.requestAnimationFrame(kemaskini);
    };

    jadual();
    window.addEventListener("scroll", jadual, { capture: true, passive: true });
    window.addEventListener("resize", jadual);
    const saiz = new ResizeObserver(jadual);
    saiz.observe(document.documentElement);
    saiz.observe(document.body);
    const ubah = new MutationObserver((rekod) => {
      if (rekod.some((r) => !daripadaKita(r.target))) jadual();
    });
    ubah.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "open", "aria-expanded"],
    });
    // Fon yang lambat dimuat mengubah lebar label. / A late-loading font changes the label widths.
    void document.fonts?.ready.then(jadual);
    document.fonts?.addEventListener?.("loadingdone", jadual);

    return () => {
      window.clearTimeout(hentiLukis);
      if (bingkai !== 0) window.cancelAnimationFrame(bingkai);
      window.removeEventListener("scroll", jadual, { capture: true });
      window.removeEventListener("resize", jadual);
      document.fonts?.removeEventListener?.("loadingdone", jadual);
      saiz.disconnect();
      ubah.disconnect();
    };
  }, [hidup, hitung]);

  if (!hidup) return null;

  const angka = aplikasi === undefined ? null : angkaRingkasan(peratus, aplikasi);
  return (
    <>
      {aplikasi !== undefined && angka !== null && (
        <RingkasanXRay
          ringkas={t("ringkas", { nama: t(`nama.${aplikasi}`).toLocaleLowerCase(locale), ...angka })}
          teks={t("ringkasan", { nama: t(`nama.${aplikasi}`), ...angka })}
          nota={t("nota")}
          baris={t("baris", angka)}
          rangka={{ nilai: t("peratus", { nilai: angka.peratusRangka }), nama: t("label.rangka") }}
          aplikasi={{
            nilai: t("peratus", { nilai: angka.peratusAplikasi }),
            nama: t(`nama.${aplikasi}`).toLocaleLowerCase(locale),
          }}
          peratusRangka={angka.peratusRangka}
        />
      )}
      <LapisanXRay item={item} lukis={lukis} />
    </>
  );
}
