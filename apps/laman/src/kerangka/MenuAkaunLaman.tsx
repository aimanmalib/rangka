"use client";

import { MenuAkaun } from "@rangka/ui/kerangka";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

interface Props {
  nama: string;
  emel: string;
  /** null when the user is signed in but not a member of this organisation */
  peranan: string | null;
}

export default function MenuAkaunLaman({ nama, emel, peranan }: Props) {
  const t = useTranslations("akaun");
  const tPeranan = useTranslations("peranan");
  const router = useRouter();

  async function onKeluar(): Promise<boolean> {
    const jawapan = await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!jawapan.ok) return false;
    router.replace("/");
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
