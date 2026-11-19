// GET /[locale]/o/[slug]/sesi/[id]/paparan/denyut — the polling endpoint of the projector page (R6, R9).
// The session, organisation and membership are read here on the server; nothing the client sends decides them.
// All rules and headers live in `jawabDenyut`.

import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { balasJson, jawabDenyut } from "@/lib/jawabDenyut";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";

interface Konteks {
  params: Promise<{ locale: string; slug: string; id: string }>;
}

export async function GET(_permintaan: Request, { params }: Konteks): Promise<Response> {
  const { locale, slug, id } = await params;
  if (!hasLocale(routing.locales, locale)) return balasJson({ ralat: "tidakDijumpai" }, 404);
  return jawabDenyut({ muatKonteks: muatKonteksOrg, dapatDb, sekarang: Date.now }, slug, id);
}
