// Decision branches of LayoutOrganisasiApp. The async server component is called as a function and the returned
// element tree is inspected (no DOM render): enough to check which branch ran and what each slot received.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { KonteksOrg } from "../pelayan";

const m = vi.hoisted(() => ({
  laluan: null as string | null,
  redirect: vi.fn((ke: string) => {
    throw new Error(`REDIRECT:${ke}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NOTFOUND");
  }),
  setRequestLocale: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: async () => ({ get: () => m.laluan }) }));
vi.mock("next/navigation", () => ({ redirect: m.redirect, notFound: m.notFound }));
vi.mock("next-intl", () => ({ hasLocale: (l: readonly string[], x: string) => l.includes(x) }));
vi.mock("next-intl/server", () => ({
  setRequestLocale: m.setRequestLocale,
  getTranslations: async (ruang?: string) => (kunci: string) => `${ruang ?? ""}|${kunci}`,
}));

import { LayoutOrganisasiApp, type PropsLayoutOrganisasiApp } from "./LayoutOrganisasiApp";

const pengguna = { id: "u1", name: "Aini", email: "aini@contoh.test" };
const ok = {
  jenis: "ok",
  pengguna,
  organisasi: { id: "o1", slug: "sk-contoh", nama: "SK Contoh" },
  peranan: "staf",
  tetapan: { warna: "#123456", logo: "/logo.svg" },
} as unknown as KonteksOrg;

const PautanUjian = () => null;

function buat(konteks: KonteksOrg, tambah: Partial<PropsLayoutOrganisasiApp> = {}) {
  const nav = vi.fn(() => "NAV");
  const muatKonteksOrg = vi.fn(async () => konteks);
  const props: PropsLayoutOrganisasiApp = {
    children: "ISI",
    params: Promise.resolve({ locale: "ms", slug: "sk-contoh" }),
    locales: ["ms", "en"],
    muatKonteksOrg,
    ruangAkses: "app.akses",
    Pautan: PautanUjian,
    togol: "TOGOL",
    nav,
    ...tambah,
  };
  return { props, nav, muatKonteksOrg };
}

// biome-ignore lint/suspicious/noExplicitAny: inspecting an element tree
type Pokok = any;

beforeEach(() => {
  vi.clearAllMocks();
  m.laluan = null;
});

describe("LayoutOrganisasiApp", () => {
  it("unknown locale: notFound before loading the context", async () => {
    const { props, muatKonteksOrg } = buat(ok, { params: Promise.resolve({ locale: "xx", slug: "s" }) });
    await expect(LayoutOrganisasiApp(props)).rejects.toThrow("NOTFOUND");
    expect(muatKonteksOrg).not.toHaveBeenCalled();
  });

  it("not signed in: redirects to sign-in with ?ke= of the requested page", async () => {
    m.laluan = "/ms/o/sk-contoh/sesi?x=1";
    const { props } = buat({ jenis: "belum-masuk" });
    await expect(LayoutOrganisasiApp(props)).rejects.toThrow(
      `REDIRECT:/ms/masuk?ke=${encodeURIComponent("/ms/o/sk-contoh/sesi?x=1")}`,
    );
  });

  it("not signed in with a foreign path: returns to the organisation home", async () => {
    m.laluan = "/ms/o/lain/sesi";
    const { props } = buat({ jenis: "belum-masuk" });
    await expect(LayoutOrganisasiApp(props)).rejects.toThrow(
      `REDIRECT:/ms/masuk?ke=${encodeURIComponent("/ms/o/sk-contoh")}`,
    );
  });

  it("unknown slug: notFound", async () => {
    const { props } = buat({ jenis: "tiada-org" });
    await expect(LayoutOrganisasiApp(props)).rejects.toThrow("NOTFOUND");
  });

  it("non-member: refusal panel with the app name only, no nav, no organisation data", async () => {
    const { props, nav } = buat({ jenis: "tiada-akses", pengguna });
    const el = (await LayoutOrganisasiApp(props)) as Pokok;
    expect(nav).not.toHaveBeenCalled();
    expect(el.props.warna).toBeUndefined();
    expect(el.props.nav).toBeUndefined();
    expect(el.props.bar.props.namaOrg).toBe("|aplikasi.nama");
    expect(el.props.bar.props.logo).toBeUndefined();
    expect(el.props.bar.props.peranan).toBeUndefined();
    expect(el.props.bar.props.togol).toBe("TOGOL");
    expect(el.props.bar.props.pengguna).toEqual({ nama: "Aini", emel: "aini@contoh.test" });
    const panel = el.props.children;
    expect(panel.props.garis).toBe("app.akses|garis");
    expect(panel.props.tajuk).toBe("app.akses|tajuk");
    expect(panel.props.teks).toBe("app.akses|teks");
    expect(panel.props.pautan.props.href).toBe("/");
    expect(panel.props.pautan.props.children).toBe("app.akses|pulang");
  });

  it("member: org colour, logo, name, role, the app's nav and the children", async () => {
    const { props, nav } = buat(ok);
    const el = (await LayoutOrganisasiApp(props)) as Pokok;
    expect(nav).toHaveBeenCalledWith(ok, "sk-contoh");
    expect(el.props.warna).toBe("#123456");
    expect(el.props.nav).toBe("NAV");
    expect(el.props.children).toBe("ISI");
    const bar = el.props.bar.props;
    expect(bar.namaOrg).toBe("SK Contoh");
    expect(bar.logo).toBe("/logo.svg");
    expect(bar.peranan).toBe("staf");
    expect(bar.togol).toBe("TOGOL");
  });

  it("member: awaits an async nav callback", async () => {
    const { props } = buat(ok, { nav: async () => "NAV-ASYNC" });
    const el = (await LayoutOrganisasiApp(props)) as Pokok;
    expect(el.props.nav).toBe("NAV-ASYNC");
  });

  it("member: passes lebarPenuh to the shell (undefined by default)", async () => {
    const lalai = (await LayoutOrganisasiApp(buat(ok).props)) as Pokok;
    expect(lalai.props.lebarPenuh).toBeUndefined();
    const penuh = (await LayoutOrganisasiApp(buat(ok, { lebarPenuh: true }).props)) as Pokok;
    expect(penuh.props.lebarPenuh).toBe(true);
  });

  it("non-member: the refusal shell ignores lebarPenuh", async () => {
    const { props } = buat({ jenis: "tiada-akses", pengguna }, { lebarPenuh: true });
    const el = (await LayoutOrganisasiApp(props)) as Pokok;
    expect(el.props.lebarPenuh).toBeUndefined();
  });
});
