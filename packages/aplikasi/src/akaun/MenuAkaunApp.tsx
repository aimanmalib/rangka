"use client";

// packages/aplikasi/src/akaun/MenuAkaunApp.tsx
// Menu akaun dikongsi semua aplikasi: nama, e-mel, peranan dan log keluar. Teks daripada mesej teras (akaun.*, peranan.*).
// Account menu shared by every app: name, e-mail, role and sign-out. Text from the core messages (akaun.*, peranan.*).

import { MenuAkaun } from "@rangka/ui/kerangka";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

interface Props {
  nama: string;
  emel: string;
  /** null bila pengguna sudah masuk tetapi bukan ahli organisasi. / null when signed in but not a member. */
  peranan: string | null;
}

export default function MenuAkaunApp({ nama, emel, peranan }: Props) {
  const t = useTranslations("akaun");
  const tPeranan = useTranslations("peranan");
  const locale = useLocale();
  const router = useRouter();

  async function onKeluar(): Promise<boolean> {
    const jawapan = await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!jawapan.ok) return false;
    router.replace(`/${locale}`);
    router.refresh();
    return true;
  }

  return (
    <MenuAkaun
      nama={nama}
      emel={emel}
      labelPeranan={peranan === null ? undefined : tPeranan(peranan)}
      teks={{
        menu: t("menu"),
        keluar: t("keluar"),
        keluarSedang: t("keluarSedang"),
        ralatKeluar: t("ralatKeluar"),
      }}
      onKeluar={onKeluar}
    />
  );
}
