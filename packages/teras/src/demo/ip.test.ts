// Edge tests of the client-address helpers (demo R5). Pure; the property tests are in ip.property.test.ts.

import { describe, expect, it } from "vitest";
import { cidrSah, dalamCidr, ipKlien, ipSah, peerDariXff } from "./ip";

const alamatSah = [
  "0.0.0.0",
  "255.255.255.255",
  "10.1.2.3",
  "::",
  "::1",
  "1::",
  "1:2:3:4:5:6:7:8",
  "1:2:3:4:5:6:7::",
  "::1:2:3:4:5:6:7",
  "1:2:3:4:5:6:1.2.3.4",
  "::ffff:1.2.3.4",
  "::ffff:102:304",
  "ABCD::EF01",
  "2606:4700:0:0:0:0:0:1",
];

const alamatTidakSah = [
  "",
  " ",
  " 1.2.3.4",
  "1.2.3.4 ",
  "1.2.3.4:80",
  "[::1]",
  "[::1]:443",
  "fe80::1%eth0",
  "1.2.3",
  "1.2.3.4.5",
  "256.0.0.1",
  "01.2.3.4",
  "1.2.3.-4",
  "1..3.4",
  ":::",
  "1::2::3",
  "1:2:3:4:5:6:7:8:9",
  "1:2:3:4:5:6:7:8::",
  "1:2:3:4:5:6:7",
  "12345::",
  "::g",
  "::ffff:1.2.3.4:80",
  "::1.2.3",
  "1.2.3.4\n",
  "0x7f.0.0.1",
  "2130706433",
  "1".repeat(100_000),
  `${"1:".repeat(40)}1`,
];

describe("ipSah", () => {
  it.each(alamatSah)("accepts %s", (s) => {
    expect(ipSah(s)).toBe(true);
  });

  it.each(alamatTidakSah.map((s) => [s.length > 40 ? `${s.slice(0, 20)}... (${s.length} chars)` : s, s]))(
    "refuses %j",
    (_nama, s) => {
      expect(ipSah(s as string)).toBe(false);
    },
  );
});

describe("cidrSah", () => {
  it.each(["10.0.0.0/8", "0.0.0.0/0", "1.2.3.4/32", "::/0", "::1/128", "2606:4700::/32", "::ffff:0:0/96"])(
    "accepts %s",
    (s) => {
      expect(cidrSah(s)).toBe(true);
    },
  );

  it.each([
    "",
    "/",
    "/8",
    "10.0.0.0",
    "10.0.0.0/",
    "10.0.0.0/33",
    "10.0.0.0/-1",
    "10.0.0.0/08",
    "10.0.0.0/ 8",
    "10.0.0.0/8/8",
    "10.0.0.0/8 ",
    "::/129",
    "::1",
    "fe80::1%eth0/64",
    "x/8",
    "10.0.0.0/1e1",
  ])("refuses %j", (s) => {
    expect(cidrSah(s)).toBe(false);
  });
});

describe("dalamCidr", () => {
  it("matches inside and outside a range on the prefix boundary", () => {
    expect(dalamCidr("173.245.48.1", "173.245.48.0/20")).toBe(true);
    expect(dalamCidr("173.245.63.255", "173.245.48.0/20")).toBe(true);
    expect(dalamCidr("173.245.64.0", "173.245.48.0/20")).toBe(false);
    expect(dalamCidr("173.245.47.255", "173.245.48.0/20")).toBe(false);
  });

  it("treats /0 as everything of that family and /32 or /128 as exactly one address", () => {
    expect(dalamCidr("8.8.8.8", "0.0.0.0/0")).toBe(true);
    expect(dalamCidr("127.0.0.1", "127.0.0.1/32")).toBe(true);
    expect(dalamCidr("127.0.0.2", "127.0.0.1/32")).toBe(false);
    expect(dalamCidr("2001:db8::1", "::/0")).toBe(true);
    expect(dalamCidr("::1", "::1/128")).toBe(true);
    expect(dalamCidr("::2", "::1/128")).toBe(false);
  });

  it("ignores host bits set in the range", () => {
    expect(dalamCidr("10.9.9.9", "10.1.2.3/8")).toBe(true);
  });

  it("compares IPv6 whatever the spelling", () => {
    expect(dalamCidr("2606:4700::1", "2606:4700::/32")).toBe(true);
    expect(dalamCidr("2606:4700:0:0:0:0:0:1", "2606:4700::/32")).toBe(true);
    expect(dalamCidr("2606:4700:ABCD::1", "2606:4700::/32")).toBe(true);
    expect(dalamCidr("2606:4701::1", "2606:4700::/32")).toBe(false);
    expect(dalamCidr("2a06:98c0::1", "2a06:98c0::/29")).toBe(true);
    expect(dalamCidr("2a06:98c8::1", "2a06:98c0::/29")).toBe(false);
  });

  it("never matches across families", () => {
    expect(dalamCidr("1.2.3.4", "::/0")).toBe(false);
    expect(dalamCidr("::1", "0.0.0.0/0")).toBe(false);
  });

  describe("IPv4-mapped IPv6 (decision: read as the IPv4 address)", () => {
    it("matches IPv4 ranges in either spelling", () => {
      expect(dalamCidr("::ffff:10.1.2.3", "10.0.0.0/8")).toBe(true);
      expect(dalamCidr("::ffff:a01:203", "10.0.0.0/8")).toBe(true);
      expect(dalamCidr("::FFFF:10.1.2.3", "10.0.0.0/8")).toBe(true);
      expect(dalamCidr("::ffff:11.1.2.3", "10.0.0.0/8")).toBe(false);
    });

    it("a mapped range with a prefix of 96 or more is the IPv4 range", () => {
      expect(dalamCidr("10.1.2.3", "::ffff:10.0.0.0/104")).toBe(true);
      expect(dalamCidr("::ffff:10.1.2.3", "::ffff:10.0.0.0/104")).toBe(true);
      expect(dalamCidr("11.1.2.3", "::ffff:10.0.0.0/104")).toBe(false);
      expect(dalamCidr("10.1.2.3", "::ffff:0:0/96")).toBe(true);
    });

    it("a shorter IPv6 prefix stays IPv6 and never matches a mapped or plain IPv4 address", () => {
      expect(dalamCidr("::ffff:10.1.2.3", "::/0")).toBe(false);
      expect(dalamCidr("10.1.2.3", "::/0")).toBe(false);
      expect(dalamCidr("::ffff:10.1.2.3", "::ffff:0:0/95")).toBe(false);
    });
  });

  it("returns false and never throws for malformed input", () => {
    for (const s of alamatTidakSah) {
      expect(dalamCidr(s, "0.0.0.0/0")).toBe(false);
      expect(dalamCidr(s, "::/0")).toBe(false);
    }
    for (const c of ["", "10.0.0.0", "10.0.0.0/33", "::/129", "10.0.0.0/8/8", "1".repeat(100_000)]) {
      expect(dalamCidr("10.1.2.3", c)).toBe(false);
    }
  });
});

describe("peerDariXff", () => {
  it("is loopback when there is no header, an empty one or a blank one", () => {
    for (const nilai of [undefined, null, "", " ", "   \t"]) expect(peerDariXff(nilai)).toBe("127.0.0.1");
  });

  it("takes the last entry, trimmed, whatever a client wrote before it", () => {
    expect(peerDariXff("1.2.3.4")).toBe("1.2.3.4");
    expect(peerDariXff("9.9.9.9, 1.2.3.4")).toBe("1.2.3.4");
    expect(peerDariXff("9.9.9.9,1.2.3.4 ")).toBe("1.2.3.4");
    expect(peerDariXff("127.0.0.1, 1.2.3.4")).toBe("1.2.3.4");
    expect(peerDariXff("1.2.3.4, 127.0.0.1")).toBe("127.0.0.1");
    expect(peerDariXff("2606:4700::1")).toBe("2606:4700::1");
  });

  it("a header that ends in a blank entry is not loopback", () => {
    for (const nilai of ["1.2.3.4,", ",", "1.2.3.4, ", " , "]) {
      const peer = peerDariXff(nilai);
      expect(peer).toBe("");
      expect(ipSah(peer)).toBe(false);
    }
  });

  it("returns a very long entry unchanged (it is not an address and is never trusted)", () => {
    const panjang = "x".repeat(100_000);
    expect(peerDariXff(`1.2.3.4, ${panjang}`)).toBe(panjang);
  });
});

describe("ipKlien", () => {
  const proksi = ["173.245.48.0/20", "2606:4700::/32", "127.0.0.1/32", "::1/128"];

  it("uses cf-connecting-ip only for a trusted peer and a valid address", () => {
    expect(ipKlien({ peer: "173.245.48.9", cfConnectingIp: "203.0.113.7", proksi })).toBe("203.0.113.7");
    expect(ipKlien({ peer: "2606:4700::5", cfConnectingIp: "2001:db8::7", proksi })).toBe("2001:db8::7");
    expect(ipKlien({ peer: "127.0.0.1", cfConnectingIp: "203.0.113.7", proksi })).toBe("203.0.113.7");
    expect(ipKlien({ peer: "::1", cfConnectingIp: "203.0.113.7", proksi })).toBe("203.0.113.7");
  });

  it("uses the peer when the peer is not trusted, whatever the header says", () => {
    expect(ipKlien({ peer: "198.51.100.1", cfConnectingIp: "203.0.113.7", proksi })).toBe("198.51.100.1");
    expect(ipKlien({ peer: "198.51.100.1", cfConnectingIp: "127.0.0.1", proksi })).toBe("198.51.100.1");
    expect(ipKlien({ peer: "173.245.64.1", cfConnectingIp: "203.0.113.7", proksi })).toBe("173.245.64.1");
  });

  it("uses the peer when the header is missing or not a plain address", () => {
    for (const cf of [undefined, null, "", " ", " 203.0.113.7", "203.0.113.7 ", "203.0.113.7, 1.1.1.1", "[::1]", "x"]) {
      expect(ipKlien({ peer: "173.245.48.9", cfConnectingIp: cf, proksi })).toBe("173.245.48.9");
    }
  });

  it("uses the peer when the list is empty or the peer is not an address", () => {
    expect(ipKlien({ peer: "173.245.48.9", cfConnectingIp: "203.0.113.7", proksi: [] })).toBe("173.245.48.9");
    expect(ipKlien({ peer: "", cfConnectingIp: "203.0.113.7", proksi: ["0.0.0.0/0", "::/0"] })).toBe("");
    expect(ipKlien({ peer: "garbage", cfConnectingIp: "203.0.113.7", proksi: ["0.0.0.0/0"] })).toBe("garbage");
  });

  it("skips a malformed range in the list without failing", () => {
    expect(ipKlien({ peer: "127.0.0.1", cfConnectingIp: "203.0.113.7", proksi: ["nonsense", "127.0.0.1/32"] })).toBe(
      "203.0.113.7",
    );
  });

  it("a mapped peer of a trusted IPv4 range is trusted", () => {
    expect(ipKlien({ peer: "::ffff:127.0.0.1", cfConnectingIp: "203.0.113.7", proksi })).toBe("203.0.113.7");
  });
});
