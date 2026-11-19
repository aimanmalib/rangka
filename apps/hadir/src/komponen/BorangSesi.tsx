"use client";

// The open-a-sesi form (R2, R5): title, type, length, and who is expected. The server action checks everything again and
// answers with field errors (message keys), which show here translated under their field, linked with `aria-describedby`.
// The entered values stay on an error; the first invalid field gets focus. On success the form goes to the new sesi's projector page.

import type { Peranan } from "@rangka/teras";
import { Butang, fokusTampak, Input, Medan, Pilih } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";
import { type MedanBuka, medanPertama, type RalatBuka } from "@/domain/borangSesi";
import { Link, useRouter } from "@/i18n/navigation";
import type { AhliRingkas } from "@/servis/ahli";
import s from "./borangSesi.module.css";
import PilihanJangkaan, { type ModJangkaan } from "./PilihanJangkaan";

export interface PilihanJenis {
  kunci: string;
  /** Label in the language of the screen. */
  label: string;
}

interface Props {
  slug: string;
  jenis: readonly PilihanJenis[];
  /** The organisation's default length (settings), as the first value of the length field. */
  panjangAwal: number;
  /** The organisation's default roles (settings), checked at first. */
  peranAwal: readonly string[];
  semuaPeranan: readonly Peranan[];
  ahli: readonly AhliRingkas[];
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  simpan: (
    slug: string,
    locale: string,
    mentah: unknown,
  ) => Promise<{ ok: true; sesiId: string } | { ok: false; ralat: RalatBuka[] }>;
}

const togol = (senarai: readonly string[], nilai: string): string[] =>
  senarai.includes(nilai) ? senarai.filter((x) => x !== nilai) : [...senarai, nilai];

export default function BorangSesi({ slug, jenis, panjangAwal, peranAwal, semuaPeranan, ahli, simpan }: Props) {
  const t = useTranslations("hadir.buka");
  const tMesej = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();

  const [tajuk, setTajuk] = useState("");
  const [kunciJenis, setKunciJenis] = useState(jenis[0]?.kunci ?? "");
  const [panjang, setPanjang] = useState(String(panjangAwal));
  const [mod, setMod] = useState<ModJangkaan>("peranan");
  const [peranan, setPeranan] = useState<string[]>([...peranAwal]);
  const [pengguna, setPengguna] = useState<string[]>([]);
  const [ralat, setRalat] = useState<RalatBuka[]>([]);
  const [sedang, setSedang] = useState(false);

  const fokus = {
    tajuk: useRef<HTMLInputElement>(null),
    jenis: useRef<HTMLSelectElement>(null),
    panjang: useRef<HTMLInputElement>(null),
    jangkaan: useRef<HTMLInputElement>(null),
    umum: useRef<HTMLParagraphElement>(null),
  } satisfies Record<MedanBuka, unknown>;

  const teks = (medan: MedanBuka): string | undefined => {
    const r = ralat.find((x) => x.medan === medan);
    return r === undefined ? undefined : tMesej(r.kunci, r.param ?? {});
  };

  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (sedang) return;
    setSedang(true);
    let baru: RalatBuka[];
    try {
      const hasil = await simpan(slug, locale, { tajuk, jenis: kunciJenis, panjang, mod, peranan, pengguna });
      if (hasil.ok) {
        // Stay busy: the page is about to change, and a second click must not open a second sesi.
        router.push(`/o/${slug}/sesi/${encodeURIComponent(hasil.sesiId)}/paparan`);
        return;
      }
      baru = hasil.ralat;
    } catch {
      baru = [{ medan: "umum", kunci: "hadir.buka.gagalUmum" }];
    }
    setRalat(baru);
    setSedang(false);
    const pertama = medanPertama(baru);
    // After the next paint, so the field already carries its error attributes when it takes focus.
    if (pertama !== null) {
      requestAnimationFrame(() => {
        const kawalan = fokus[pertama].current;
        if (kawalan !== null) fokusTampak(kawalan);
      });
    }
  }

  const ralatUmum = teks("umum");

  return (
    <form className={s.borang} onSubmit={hantar} noValidate>
      <Medan id={`${id}-tajuk`} label={t("tajukMedan")} petunjuk={t("tajukBantuan")} ralat={teks("tajuk")} wajib>
        {(a) => (
          <Input {...a} ref={fokus.tajuk} autoComplete="off" value={tajuk} onChange={(e) => setTajuk(e.target.value)} />
        )}
      </Medan>

      <Medan id={`${id}-jenis`} label={t("jenis")} ralat={teks("jenis")} wajib>
        {(a) => (
          <Pilih {...a} ref={fokus.jenis} value={kunciJenis} onChange={(e) => setKunciJenis(e.target.value)}>
            {jenis.map((j) => (
              <option key={j.kunci} value={j.kunci}>
                {j.label}
              </option>
            ))}
          </Pilih>
        )}
      </Medan>

      <Medan id={`${id}-panjang`} label={t("panjang")} petunjuk={t("panjangBantuan")} ralat={teks("panjang")} wajib>
        {(a) => (
          <Input
            {...a}
            ref={fokus.panjang}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={panjang}
            onChange={(e) => setPanjang(e.target.value)}
          />
        )}
      </Medan>

      <PilihanJangkaan
        id={`${id}-jangkaan`}
        mod={mod}
        onMod={setMod}
        semuaPeranan={semuaPeranan}
        peranan={peranan}
        onPeranan={(r) => setPeranan((p) => togol(p, r))}
        ahli={ahli}
        pengguna={pengguna}
        onPengguna={(a) => setPengguna((p) => togol(p, a))}
        {...(teks("jangkaan") === undefined ? {} : { ralat: teks("jangkaan") as string })}
        refPertama={fokus.jangkaan}
      />

      {/* The live region stays mounted, so a form-level error is announced when it appears. */}
      <div role="alert">
        {ralatUmum !== undefined && (
          <p ref={fokus.umum} tabIndex={-1} className={s.ralat}>
            {ralatUmum}
          </p>
        )}
      </div>

      <div className={s.aksi}>
        <Butang type="submit" sedang={sedang} labelSedang={t("sedang")}>
          {t("hantar")}
        </Butang>
        <Link href={`/o/${slug}`} className={s.pautanBatal}>
          {t("batal")}
        </Link>
      </div>
    </form>
  );
}
