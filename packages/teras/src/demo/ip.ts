// Client address for the demo rate limit (demo design: "Client address and trusted proxy"). Pure: no node:net, no DB,
// so it is browser-safe and testable with injected values. Strict parsing: anything that is not plainly an address is
// "not an address" and never matches a range.
//
// Decisions:
// - IPv4 is dotted decimal only: four decimal octets 0-255, no leading zeros, no ports, no spaces.
// - IPv6 accepts `::` once, groups of 1-4 hex digits and an optional dotted IPv4 tail. A zone id (`fe80::1%eth0`),
//   brackets (`[::1]`) and ports are NOT accepted: a peer written like that is "not an address".
// - An IPv4-mapped IPv6 address (`::ffff:a.b.c.d`, also `::ffff:0102:0304`) is read as the IPv4 address a.b.c.d. It
//   therefore matches IPv4 ranges. A range written in the mapped form with a prefix of 96 or more is read as the IPv4
//   range with the prefix minus 96. A range with a shorter prefix (for example `::/0`) stays an IPv6 range and never
//   matches a mapped or plain IPv4 address. Dual-stack sockets show IPv4 peers in the mapped form, and the trusted
//   list is written with IPv4 ranges, so this keeps the two spellings of one peer equal.

const MS_ABAD = 0xffffn; // the "::ffff:0:0/96" marker of a mapped address
const LEBAR_V4 = 32;
const LEBAR_V6 = 128;
const PANJANG_V6_MAKS = 45; // the longest textual IPv6 address (full form with a dotted tail)
const LALAI_PEER = "127.0.0.1"; // the peer when no `x-forwarded-for` exists (local development, nothing in front)

interface Alamat {
  versi: 4 | 6;
  nilai: bigint;
}

const BENTUK_OKTET = /^(0|[1-9]\d{0,2})$/;

function uraiV4(teks: string): bigint | null {
  const bahagian = teks.split(".");
  if (bahagian.length !== 4) return null;
  let nilai = 0n;
  for (const b of bahagian) {
    if (!BENTUK_OKTET.test(b)) return null;
    const n = Number(b);
    if (n > 255) return null;
    nilai = (nilai << 8n) | BigInt(n);
  }
  return nilai;
}

/** Groups of a `:`-separated run ("" is an empty run); null when a group is not 1-4 hex digits. */
function kumpulan(bahagian: string): bigint[] | null {
  if (bahagian === "") return [];
  const hasil: bigint[] = [];
  for (const g of bahagian.split(":")) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    hasil.push(BigInt(`0x${g}`));
  }
  return hasil;
}

function uraiV6(teks: string): bigint | null {
  if (teks.length > PANJANG_V6_MAKS || !/^[0-9a-fA-F:.]+$/.test(teks)) return null;
  let badan = teks;
  if (teks.includes(".")) {
    const akhir = teks.lastIndexOf(":");
    const v4 = uraiV4(teks.slice(akhir + 1));
    if (v4 === null) return null;
    badan = `${teks.slice(0, akhir + 1)}${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`;
  }
  const dua = badan.split("::");
  if (dua.length > 2) return null;
  let semua: bigint[];
  if (dua.length === 2) {
    const kiri = kumpulan(dua[0] ?? "");
    const kanan = kumpulan(dua[1] ?? "");
    if (kiri === null || kanan === null || kiri.length + kanan.length > 7) return null;
    const kosong = 8 - kiri.length - kanan.length;
    semua = [...kiri, ...new Array<bigint>(kosong).fill(0n), ...kanan];
  } else {
    const satu = kumpulan(badan);
    if (satu === null || satu.length !== 8) return null;
    semua = satu;
  }
  return semua.reduce((a, g) => (a << 16n) | g, 0n);
}

function uraiIp(teks: string): Alamat | null {
  if (!teks.includes(":")) {
    const v4 = uraiV4(teks);
    return v4 === null ? null : { versi: 4, nilai: v4 };
  }
  const v6 = uraiV6(teks);
  if (v6 === null) return null;
  return v6 >> 32n === MS_ABAD ? { versi: 4, nilai: v6 & 0xffffffffn } : { versi: 6, nilai: v6 };
}

interface Julat extends Alamat {
  awalan: number;
}

function uraiCidr(teks: string): Julat | null {
  const bahagian = teks.split("/");
  if (bahagian.length !== 2) return null;
  const [ip = "", awalanTeks = ""] = bahagian;
  if (!/^(0|[1-9]\d{0,2})$/.test(awalanTeks)) return null;
  const awalan = Number(awalanTeks);
  if (ip.includes(":")) {
    const v6 = uraiV6(ip);
    if (v6 === null || awalan > LEBAR_V6) return null;
    if (v6 >> 32n === MS_ABAD && awalan >= LEBAR_V6 - LEBAR_V4) {
      return { versi: 4, nilai: v6 & 0xffffffffn, awalan: awalan - (LEBAR_V6 - LEBAR_V4) };
    }
    return { versi: 6, nilai: v6, awalan };
  }
  const v4 = uraiV4(ip);
  if (v4 === null || awalan > LEBAR_V4) return null;
  return { versi: 4, nilai: v4, awalan };
}

/** True when `s` is a plain IPv4 or IPv6 address (see the rules at the top of this file). */
export function ipSah(s: string): boolean {
  return uraiIp(s) !== null;
}

/** True when `s` is `<address>/<prefix>` with a prefix that fits the address family. */
export function cidrSah(s: string): boolean {
  return uraiCidr(s) !== null;
}

/** True when `ip` lies inside `cidr`. False (never a throw) when either one is malformed. */
export function dalamCidr(ip: string, cidr: string): boolean {
  const alamat = uraiIp(ip);
  const julat = uraiCidr(cidr);
  if (alamat === null || julat === null || alamat.versi !== julat.versi) return false;
  const lebar = alamat.versi === 4 ? LEBAR_V4 : LEBAR_V6;
  const geser = BigInt(lebar - julat.awalan);
  return alamat.nilai >> geser === julat.nilai >> geser;
}

/**
 * The TCP peer from an `x-forwarded-for` value: the LAST entry, trimmed. Behind traefik that entry is written from
 * traefik's own socket and a client cannot forge it. A missing, empty or blank header means nothing sits in front
 * (local development), so the peer is loopback. A header that exists but ends in a blank entry (`"1.2.3.4,"`) is
 * not loopback: it returns "" (not an address, so it is never trusted and every such request shares one bucket).
 */
export function peerDariXff(nilai: string | null | undefined): string {
  if (nilai === null || nilai === undefined || nilai.trim() === "") return LALAI_PEER;
  const entri = nilai.split(",");
  return (entri[entri.length - 1] ?? "").trim();
}

/**
 * The address a request counts under. `cf-connecting-ip` is used only when the peer is a valid address inside a range
 * of `proksi` AND the header is itself a valid address (no trimming: " 1.2.3.4" is not one). In every other case the
 * peer is returned unchanged, so a direct hit on the origin cannot choose its bucket.
 */
export function ipKlien(masuk: {
  peer: string;
  cfConnectingIp?: string | null | undefined;
  proksi: readonly string[];
}): string {
  const { peer, cfConnectingIp, proksi } = masuk;
  if (cfConnectingIp === null || cfConnectingIp === undefined || !ipSah(cfConnectingIp)) return peer;
  if (!ipSah(peer) || !proksi.some((c) => dalamCidr(peer, c))) return peer;
  return cfConnectingIp;
}
