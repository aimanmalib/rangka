// SERVER-ONLY. The handler of `POST /api/demo/sertai` (demo R11, design J10). Free of next/*.
// Same dependency style as `pengendaliMula` (`@rangka/aplikasi/demo/pelayan`) and the same helpers, so every response
// carries `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
//
// Order: method, Origin/Referer, form, settings, rate limit, scanned sesi, member, audit, session, redirect.
// Only the rate-limit counter is written before the sesi and the member are known; a refusal after it writes nothing else.

import { type HasilTetapanDemo, hadDemoLalai } from "@rangka/aplikasi/demo";
import { alih, asalSama, jawab, lokasiRalat, terbitSesiDemo } from "@rangka/aplikasi/demo/pelayan";
import { ipKlien, isLokaliti, type Lokaliti, lokalitiLalai } from "@rangka/teras";
import { type Auth, cariTemplat, catatMulaDemo, type Db, RalatTemplatDemo, semakHad } from "@rangka/teras/pelayan";
import { aplikasiTemplatHadir } from "./index";
import { cariSertai, pilihAhliSertai } from "./sertai";

export interface PilihanSertai {
  dapatAuth: () => Promise<Auth>;
  dapatDb: () => Promise<Db>;
  /** The demo settings, read on every request. */
  tetapan: () => HasilTetapanDemo;
  /** The auth base URL of the app (a function when it is read from the environment per request). */
  urlAsas: string | (() => string);
  /** The TCP peer address (for example `peerDariXff` of `x-forwarded-for`). `null`: unknown. */
  peer: (request: Request) => string | null;
  /** The current instant. Tests inject it. */
  sekarang?: () => Date;
}

interface Borang {
  lokal: Lokaliti;
  ke: string | null;
}

/** The form fields `lokal` and `ke`. An unreadable body gives the default locale and no `ke`. */
async function bacaBorang(request: Request): Promise<Borang> {
  try {
    const borang = await request.formData();
    const lokal = borang.get("lokal");
    const ke = borang.get("ke");
    return { lokal: isLokaliti(lokal) ? lokal : lokalitiLalai, ke: typeof ke === "string" ? ke : null };
  } catch {
    return { lokal: lokalitiLalai, ke: null };
  }
}

async function sertai(p: PilihanSertai, request: Request, { lokal, ke }: Borang): Promise<Response> {
  const sekarang = (p.sekarang?.() ?? new Date()).getTime();

  const { tetapan, rahsia } = p.tetapan();
  if (!tetapan.hidup || rahsia === null) return alih(lokasiRalat(lokal, "mati"));

  const db = await p.dapatDb();
  const templat = await cariTemplat(db, aplikasiTemplatHadir);

  // The same counter as a start: one budget per address and app. Every attempt counts.
  const ip = ipKlien({
    peer: p.peer(request) ?? "",
    cfConnectingIp: request.headers.get("cf-connecting-ip"),
    proksi: tetapan.proksiDipercayai,
  });
  const had = await semakHad(db, {
    rahsia,
    rahsiaPanjangMin: hadDemoLalai.rahsiaPanjangMin,
    aplikasi: aplikasiTemplatHadir,
    ip,
    sekarang,
    had: tetapan.had,
    templatOrgId: templat.organisasiId,
  });
  if (had.jenis === "had") return alih(lokasiRalat(lokal, "had", had.minit));

  const sasaran = await cariSertai(db, { ke, sekarang });
  if (sasaran === null) return alih(lokasiRalat(lokal, "sertaiTiada"));
  const penggunaId = await pilihAhliSertai(db, sasaran.organisasiId, sasaran.sesiId);
  if (penggunaId === null) return alih(lokasiRalat(lokal, "sertaiTiada"));

  await catatMulaDemo(db, {
    organisasiId: sasaran.organisasiId,
    penggunaId,
    aplikasi: aplikasiTemplatHadir,
    peranan: "pengguna",
    baharu: false,
  });
  const auth = await p.dapatAuth();
  const sesi = await terbitSesiDemo(auth, { penggunaId, tamatPada: sasaran.tamatPada, sekarang });
  return alih(sasaran.laluan, [sesi.setCookie, ...sesi.setCookieLain]);
}

/**
 * The handler of `POST /api/demo/sertai`. Any other method answers 405 (`Allow: POST`), a foreign or missing
 * Origin/Referer answers 403; both before anything is read or written. Any error redirects to `?demo=gagal` with one
 * log line that holds no address, slug or user id.
 */
export function pengendaliSertai(p: PilihanSertai): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method !== "POST") return jawab(405, { allow: "POST" });
    let lokal: Lokaliti = lokalitiLalai;
    try {
      const urlAsas = typeof p.urlAsas === "function" ? p.urlAsas() : p.urlAsas;
      if (!asalSama(request, urlAsas)) return jawab(403);
      const borang = await bacaBorang(request);
      lokal = borang.lokal;
      return await sertai(p, request, borang);
    } catch (e) {
      console.error(
        e instanceof RalatTemplatDemo
          ? e.message
          : `demo join failed (${aplikasiTemplatHadir}): ${e instanceof Error ? e.name : "unknown error"}`,
      );
      return alih(lokasiRalat(lokal, "gagal"));
    }
  };
}
