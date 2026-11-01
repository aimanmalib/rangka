import { isLokaliti, lokaliti } from "@rangka/teras";
import "@rangka/ui/tokens.css";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import "./global.css";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return lokaliti.map((locale) => ({ locale }));
}

export default async function LokalLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  // Dayakan penjanaan statik per-laluan
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
