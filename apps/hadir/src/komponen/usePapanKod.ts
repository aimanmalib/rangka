"use client";

// Polling of the projector page (R9). The first poll runs on mount, then `perluPoll` decides on every redraw tick:
// when the interval has passed (this also retries a failed poll) or at once when the countdown of the kod reaches 0.
// Time is `performance.now()` only. It is read when the request is SENT, so the time left never includes the trip back:
// the page may show a little less than the server has, never more. The browser's wall clock is not read at all.

import { useCallback, useEffect, useRef, useState } from "react";
import { bacaDenyutKlien, type DenyutKlien, keadaanPapan, type PaparanPapan, perluPoll } from "@/domain/papanKod";

interface Data {
  denyut: DenyutKlien | null;
  gagal: boolean;
  /** `performance.now()` when the request of `denyut` was sent. */
  mulaMs: number;
}

const AWAL: Data = { denyut: null, gagal: false, mulaMs: 0 };

interface Pilihan {
  url: string;
  /** Polling interval, from the organisation settings at page load. */
  selangMs: number;
  /** Redraw interval of the countdown (config). */
  segarMs: number;
}

export interface HasilPapan {
  papan: PaparanPapan;
  /** Poll now (used after the sesi was closed from this page). */
  selaraskan: () => void;
}

export function usePapanKod({ url, selangMs, segarMs }: Pilihan): HasilPapan {
  const [data, setData] = useState<Data>(AWAL);
  const [kini, setKini] = useState(0);
  const r = useRef({ data: AWAL, sedang: false, mulaPoll: Number.NEGATIVE_INFINITY, nombor: 0, hidup: false });
  const kawalan = useRef<AbortController | null>(null);

  const simpan = useCallback((d: Data) => {
    r.current.data = d;
    setData(d);
    setKini(performance.now());
  }, []);

  const poll = useCallback(async () => {
    const s = r.current;
    if (s.sedang || !s.hidup) return;
    s.sedang = true;
    const nombor = ++s.nombor;
    const mula = performance.now();
    s.mulaPoll = mula;
    const kawal = new AbortController();
    kawalan.current = kawal;
    // A hung request must not block the next poll for ever: give up after a few intervals.
    const had = setTimeout(() => kawal.abort(), Math.max(selangMs * 3, 3000));
    let hasil: Data;
    try {
      const res = await fetch(url, { cache: "no-store", credentials: "same-origin", signal: kawal.signal });
      const denyut = res.ok ? bacaDenyutKlien(await res.json()) : null;
      hasil = denyut === null ? { ...s.data, gagal: true } : { denyut, gagal: false, mulaMs: mula };
    } catch {
      hasil = { ...s.data, gagal: true };
    } finally {
      clearTimeout(had);
    }
    // Ignore an answer that is stale (a newer poll started) or arrives after the page went away.
    if (s.hidup && nombor === s.nombor) {
      s.sedang = false;
      simpan(hasil);
    }
  }, [url, selangMs, simpan]);

  useEffect(() => {
    const s = r.current;
    s.hidup = true;
    void poll();
    const id = setInterval(() => {
      const sekarang = performance.now();
      setKini(sekarang);
      if (
        perluPoll({
          denyut: s.data.denyut,
          gagal: s.data.gagal,
          sedangPoll: s.sedang,
          berlaluMs: sekarang - s.data.mulaMs,
          sejakPollMs: sekarang - s.mulaPoll,
          selangMs,
        })
      ) {
        void poll();
      }
    }, segarMs);
    return () => {
      s.hidup = false;
      s.sedang = false;
      s.mulaPoll = Number.NEGATIVE_INFINITY;
      clearInterval(id);
      kawalan.current?.abort();
    };
  }, [poll, selangMs, segarMs]);

  const papan = keadaanPapan({
    denyut: data.denyut,
    gagal: data.gagal,
    berlaluMs: Math.max(0, kini - data.mulaMs),
  });
  const selaraskan = useCallback(() => {
    // A poll already in flight may have been answered before the close: drop it and ask again.
    kawalan.current?.abort();
    r.current.sedang = false;
    void poll();
  }, [poll]);

  return { papan, selaraskan };
}
