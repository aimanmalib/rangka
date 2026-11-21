// SERVER-ONLY: import as "@rangka/aplikasi/demo/pelayan". The demo start handler, one for every app (demo task 13).
// Free of next/*: the app route passes the dependencies in and mounts the returned function as its POST handler.
//
// Steps of the design "Start handler":
//   0 method, then Origin/Referer     1 settings and button     2 client address     3 rate limit
//   4 existing demo session (reuse)   5 new tenant, one transaction   6 demo user, session, redirect
// The database work of steps 4 and 5 is in teras (`mulaDb.ts`); this file does the HTTP and the session.

import { randomBytes, randomUUID } from "node:crypto";
import { ipKlien, type Lokaliti, lokalitiLalai } from "@rangka/teras";
import {
  type Auth,
  type BahagianDemoAplikasi,
  cariTemplat,
  cariTenanHidup,
  catatMulaDemo,
  type Db,
  mulaTenanBaharu,
  pilihPenggunaDemo,
  RalatTemplatDemo,
  semakHad,
  type TenanDemo,
} from "@rangka/teras/pelayan";
import { alih, asalSama, bacaBorang, jawab, lokasiRalat } from "./mulaHttp";
import { terbitSesiDemo } from "./sesi";
import { type HasilTetapanDemo, hadDemoLalai } from "./tetapan";

export interface PilihanMula {
  /** Name of the app: the `aplikasi` of its template row and demo markers. Must equal `bahagian.aplikasi`. */
  aplikasi: string;
  dapatAuth: () => Promise<Auth>;
  dapatDb: () => Promise<Db>;
  /** The demo settings, read on every request (`tetapanDemo(...)` from defaults, the app konfig and the environment). */
  tetapan: () => HasilTetapanDemo;
  /** The registered app part (clone and delete of its rows). */
  bahagian: BahagianDemoAplikasi;
  /** The auth base URL of the app (a function when it is read from the environment per request). */
  urlAsas: string | (() => string);
  /** The TCP peer address, as the route knows it (for example `peerDariXff` of `x-forwarded-for`). `null`: unknown. */
  peer: (request: Request) => string | null;
  /** The current instant. Tests inject it. */
  sekarang?: () => Date;
  /** Fills and returns that many cryptographically secure random bytes (the slug). Tests inject it. */
  rawak?: (bait: number) => Uint8Array;
}

const rawakLalai = (bait: number): Uint8Array => new Uint8Array(randomBytes(bait));

interface Borang {
  butang: string | null;
  lokal: Lokaliti;
}

async function mulakan(p: PilihanMula, request: Request, { butang, lokal }: Borang): Promise<Response> {
  const sekarang = (p.sekarang?.() ?? new Date()).getTime();

  // 1. Settings: demo off, no valid secret, or a button the settings do not list.
  const { tetapan, rahsia } = p.tetapan();
  const dipilih = tetapan.butang.find((b) => b.kunci === butang);
  if (!tetapan.hidup || rahsia === null || dipilih === undefined) return alih(lokasiRalat(lokal, "mati"));

  const db = await p.dapatDb();
  const templat = await cariTemplat(db, p.aplikasi);

  // 2 and 3. Client address and rate limit. Every attempt counts, a reuse too.
  const ip = ipKlien({
    peer: p.peer(request) ?? "",
    cfConnectingIp: request.headers.get("cf-connecting-ip"),
    proksi: tetapan.proksiDipercayai,
  });
  const had = await semakHad(db, {
    rahsia,
    rahsiaPanjangMin: hadDemoLalai.rahsiaPanjangMin,
    aplikasi: p.aplikasi,
    ip,
    sekarang,
    had: tetapan.had,
    templatOrgId: templat.organisasiId,
  });
  if (had.jenis === "had") return alih(lokasiRalat(lokal, "had", had.minit));

  // 4. A session of a live demo tenant of THIS app is reused.
  const auth = await p.dapatAuth();
  const sesiAda = await auth.api.getSession({ headers: request.headers });
  const tenanAda =
    sesiAda === null ? null : await cariTenanHidup(db, { aplikasi: p.aplikasi, penggunaId: sesiAda.user.id, sekarang });

  let tenan: TenanDemo;
  let penggunaId: string;
  if (tenanAda !== null) {
    const id = await pilihPenggunaDemo(db, tenanAda.organisasiId, dipilih.peranan);
    if (id === null) throw new Error(`demo tenant has no member with the role "${dipilih.peranan}"`);
    await catatMulaDemo(db, {
      organisasiId: tenanAda.organisasiId,
      penggunaId: id,
      aplikasi: p.aplikasi,
      peranan: dipilih.peranan,
      baharu: false,
    });
    tenan = tenanAda;
    penggunaId = id;
  } else {
    // 5. A new tenant: sweep, cap, clone, user and audit in one transaction.
    const hasil = await mulaTenanBaharu(db, {
      templat,
      bahagian: p.bahagian,
      sekarang,
      rawak: p.rawak ?? rawakLalai,
      baruId: randomUUID,
      tetapan,
      peranan: dipilih.peranan,
    });
    if (hasil.jenis === "penuh") return alih(lokasiRalat(lokal, "penuh"));
    tenan = hasil.tenan;
    penggunaId = hasil.penggunaId;
  }

  // 6. The session ends with the tenant at the latest.
  const sesi = await terbitSesiDemo(auth, { penggunaId, tamatPada: tenan.tamatPada, sekarang });
  return alih(`/${lokal}/o/${tenan.slug}`, [sesi.setCookie, ...sesi.setCookieLain]);
}

/**
 * The handler of `POST /api/demo/mula`. Every response, whatever its status, carries `Cache-Control: no-store` and
 * `X-Robots-Tag: noindex`. Any other method answers 405; a foreign or missing Origin answers 403; in both cases nothing
 * is read or written. Any error rolls back and redirects to `?demo=gagal` with one log line that holds no address,
 * slug or user id.
 */
export function pengendaliMula(p: PilihanMula): (request: Request) => Promise<Response> {
  if (p.aplikasi !== p.bahagian.aplikasi) {
    throw new Error(`pengendaliMula: aplikasi "${p.aplikasi}" differs from the app part "${p.bahagian.aplikasi}"`);
  }
  return async (request) => {
    if (request.method !== "POST") return jawab(405, { allow: "POST" });
    let lokal: Lokaliti = lokalitiLalai;
    try {
      const urlAsas = typeof p.urlAsas === "function" ? p.urlAsas() : p.urlAsas;
      if (!asalSama(request, urlAsas)) return jawab(403);
      const borang = await bacaBorang(request);
      lokal = borang.lokal;
      return await mulakan(p, request, borang);
    } catch (e) {
      console.error(
        e instanceof RalatTemplatDemo
          ? e.message
          : `demo start failed (${p.aplikasi}): ${e instanceof Error ? e.name : "unknown error"}`,
      );
      return alih(lokasiRalat(lokal, "gagal"));
    }
  };
}
