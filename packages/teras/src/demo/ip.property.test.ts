// Property D9 (spoofed header) and the CIDR model, from the demo design. Validates demo R5.
// The reference model below is written from the rules in the design with BigInt and a bit-by-bit loop, independent of the
// shifts in `ip.ts`. Node's own `net.isIP` is the oracle for "is this an address".

import { isIP } from "node:net";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dalamCidr, ipKlien, ipSah, peerDariXff } from "./ip";
import {
  arbCidrBernilai,
  arbCidrDekat,
  arbIp,
  arbIpBernilai,
  arbIpDalam,
  arbKepala,
  type CidrBernilai,
  type IpBernilai,
} from "./ujian/penjana";

const MASA_HAD = 30_000;
const MASK32 = (1n << 32n) - 1n;
const TANDA_MAPPED = 0xffffn;

/** Reference model: mapped addresses count as IPv4; a mapped range of prefix >= 96 is an IPv4 range; families never mix. */
function modelDalam(ip: IpBernilai, c: CidrBernilai): boolean {
  let aKeluarga = ip.keluarga;
  let aNilai = ip.nilai;
  if (aKeluarga === 6 && aNilai >> 32n === TANDA_MAPPED) {
    aKeluarga = 4;
    aNilai &= MASK32;
  }
  let cKeluarga = c.keluarga;
  let cNilai = c.nilai;
  let cAwalan = c.awalan;
  if (cKeluarga === 6 && cNilai >> 32n === TANDA_MAPPED && cAwalan >= 96) {
    cKeluarga = 4;
    cNilai &= MASK32;
    cAwalan -= 96;
  }
  if (aKeluarga !== cKeluarga) return false;
  const lebar = aKeluarga === 4 ? 32 : 128;
  for (let i = 0; i < cAwalan; i++) {
    const bit = BigInt(lebar - 1 - i);
    if (((aNilai >> bit) & 1n) !== ((cNilai >> bit) & 1n)) return false;
  }
  return true;
}

/** Oracle for "a plain address": Node agrees, and no zone id (Node accepts `%eth0`, we do not). */
const alamatMenurutNode = (s: string): boolean => isIP(s) !== 0 && !s.includes("%");

const pasanganIpCidr = arbIpBernilai.chain((ip) => arbCidrDekat(ip).map((cidr) => ({ ip, cidr })));
const cidrDenganIpDalam = arbCidrBernilai.chain((cidr) => arbIpDalam(cidr).map((ip) => ({ ip, cidr })));

/** A peer with a list of ranges drawn near it (some contain it, some sit just outside). */
const peerDanProksiDekat = arbIpBernilai.chain((peer) =>
  fc.tuple(fc.constant(peer), fc.array(arbCidrDekat(peer), { maxLength: 3 })),
);

describe("D9: dalamCidr equals the bitwise reference model", { timeout: MASA_HAD }, () => {
  it("for addresses and ranges built around them, with both outcomes common", () => {
    let dalam = 0;
    let luar = 0;
    fc.assert(
      fc.property(pasanganIpCidr, ({ ip, cidr }) => {
        const jangka = modelDalam(ip, cidr);
        if (jangka) dalam++;
        else luar++;
        expect(dalamCidr(ip.teks, cidr.teks)).toBe(jangka);
      }),
      { numRuns: 1000 },
    );
    expect(dalam / (dalam + luar)).toBeGreaterThanOrEqual(0.2);
    expect(luar / (dalam + luar)).toBeGreaterThanOrEqual(0.2);
  });

  it("for unrelated addresses and ranges", () => {
    fc.assert(
      fc.property(arbIpBernilai, arbCidrBernilai, (ip, cidr) => {
        expect(dalamCidr(ip.teks, cidr.teks)).toBe(modelDalam(ip, cidr));
      }),
      { numRuns: 500 },
    );
  });

  it("for an address drawn inside a range (the mapped-address rule may still move it to the other family)", () => {
    fc.assert(
      fc.property(cidrDenganIpDalam, ({ ip, cidr }) => {
        expect(dalamCidr(ip.teks, cidr.teks)).toBe(modelDalam(ip, cidr));
      }),
      { numRuns: 500 },
    );
  });
});

describe("D9: what counts as an address", { timeout: MASA_HAD }, () => {
  it("ipSah agrees with Node on generated and hostile values (zone ids excluded)", () => {
    fc.assert(
      fc.property(fc.oneof(arbIp, arbKepala), (s) => {
        fc.pre(!s.includes("%"));
        expect(ipSah(s)).toBe(alamatMenurutNode(s));
      }),
      { numRuns: 1000 },
    );
  });

  it("no helper throws on any string", () => {
    fc.assert(
      fc.property(arbKepala, arbKepala, (a, b) => {
        expect(() => {
          ipSah(a);
          dalamCidr(a, b);
          peerDariXff(a);
          ipKlien({ peer: a, cfConnectingIp: b, proksi: [b, a] });
        }).not.toThrow();
      }),
      { numRuns: 300 },
    );
  });
});

describe("D9: ipKlien", { timeout: MASA_HAD }, () => {
  it("a peer outside every trusted range resolves to the peer, whatever the headers", () => {
    fc.assert(
      fc.property(peerDanProksiDekat, fc.oneof(arbKepala, arbIp), ([peer, proksi], cf) => {
        fc.pre(!proksi.some((c) => modelDalam(peer, c)));
        expect(ipKlien({ peer: peer.teks, cfConnectingIp: cf, proksi: proksi.map((c) => c.teks) })).toBe(peer.teks);
      }),
      { numRuns: 500 },
    );
  });

  it("a peer inside a trusted range with a valid cf-connecting-ip resolves to that address", () => {
    fc.assert(
      fc.property(
        cidrDenganIpDalam,
        fc.array(arbCidrBernilai, { maxLength: 3 }),
        arbIp,
        ({ ip: peer, cidr }, lain, cf) => {
          fc.pre(modelDalam(peer, cidr));
          const proksi = [...lain, cidr].map((c) => c.teks);
          expect(ipKlien({ peer: peer.teks, cfConnectingIp: cf, proksi })).toBe(cf);
        },
      ),
      { numRuns: 500 },
    );
  });

  it("a peer inside a trusted range with an invalid cf-connecting-ip resolves to the peer", () => {
    fc.assert(
      fc.property(cidrDenganIpDalam, arbKepala, ({ ip: peer, cidr }, cf) => {
        fc.pre(modelDalam(peer, cidr));
        fc.pre(!alamatMenurutNode(cf) && !cf.includes("%"));
        expect(ipKlien({ peer: peer.teks, cfConnectingIp: cf, proksi: [cidr.teks] })).toBe(peer.teks);
      }),
      { numRuns: 500 },
    );
  });

  it("a missing cf-connecting-ip resolves to the peer", () => {
    fc.assert(
      fc.property(cidrDenganIpDalam, ({ ip: peer, cidr }) => {
        expect(ipKlien({ peer: peer.teks, cfConnectingIp: undefined, proksi: [cidr.teks] })).toBe(peer.teks);
        expect(ipKlien({ peer: peer.teks, cfConnectingIp: null, proksi: [cidr.teks] })).toBe(peer.teks);
      }),
      { numRuns: 200 },
    );
  });
});

describe("D9: x-forwarded-for", { timeout: MASA_HAD }, () => {
  it("is the last entry, trimmed, however many entries a client put before it", () => {
    fc.assert(
      fc.property(
        fc.array(arbKepala, { maxLength: 4 }),
        arbIp,
        fc.constantFrom("", " ", "  "),
        (depan, peer, ruang) => {
          const kepala = [...depan, `${ruang}${peer}${ruang}`].join(",");
          expect(peerDariXff(kepala)).toBe(peer);
        },
      ),
      { numRuns: 300 },
    );
  });

  it("agrees with a plain reference on any header", () => {
    fc.assert(
      fc.property(arbKepala, (kepala) => {
        const jangka = kepala.trim() === "" ? "127.0.0.1" : kepala.slice(kepala.lastIndexOf(",") + 1).trim();
        expect(peerDariXff(kepala)).toBe(jangka);
      }),
      { numRuns: 500 },
    );
  });

  it("an untrusted real peer is the answer even when the client forged the rest of the chain", () => {
    fc.assert(
      fc.property(peerDanProksiDekat, fc.array(arbKepala, { maxLength: 3 }), arbIp, ([peer, proksi], palsu, cf) => {
        fc.pre(!proksi.some((c) => modelDalam(peer, c)));
        const kepala = [...palsu, peer.teks].join(", ");
        const hasil = ipKlien({
          peer: peerDariXff(kepala),
          cfConnectingIp: cf,
          proksi: proksi.map((c) => c.teks),
        });
        expect(hasil).toBe(peer.teks);
      }),
      { numRuns: 300 },
    );
  });
});
