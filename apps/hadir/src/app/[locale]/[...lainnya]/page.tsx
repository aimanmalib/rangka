import { notFound } from "next/navigation";

// An unknown path under a locale renders the localised [locale]/not-found.tsx, not the root one.
export default function Lainnya() {
  notFound();
}
