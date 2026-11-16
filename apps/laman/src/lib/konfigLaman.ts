import { isLokaliti, type Lokaliti, lokaliti } from "@rangka/teras";
import konfigMentah from "../../konfig.json" with { type: "json" };

// Tiada import next/* di sini supaya next.config.ts boleh guna.
// No next/* imports here so next.config.ts can use this file.

export type KonfigLaman = {
  audit: { had: number };
  lokaliti: { lalai: string };
  pengepala: { noindex: boolean; cacheHtml: string };
};

export type PengepalaRule = {
  source: string;
  headers: { key: string; value: string }[];
};

function ialahObjek(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// Semakan manual: zod tidak boleh diresolve dari apps/laman (pnpm ketat).
// Manual validation: zod is not resolvable from apps/laman under strict pnpm.
export function sahkanKonfigLaman(mentah: unknown): KonfigLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: must be an object");
  const { audit, lokaliti: lok, pengepala } = mentah;
  if (!ialahObjek(audit) || typeof audit.had !== "number" || !Number.isInteger(audit.had) || audit.had <= 0) {
    throw new Error("konfig.json: audit.had must be a positive integer");
  }
  if (!ialahObjek(lok) || typeof lok.lalai !== "string") {
    throw new Error("konfig.json: lokaliti.lalai must be a string");
  }
  if (
    !ialahObjek(pengepala) ||
    typeof pengepala.noindex !== "boolean" ||
    typeof pengepala.cacheHtml !== "string" ||
    pengepala.cacheHtml === ""
  ) {
    throw new Error("konfig.json: pengepala.noindex (boolean) and pengepala.cacheHtml (string) required");
  }
  return {
    audit: { had: audit.had },
    lokaliti: { lalai: lok.lalai },
    pengepala: { noindex: pengepala.noindex, cacheHtml: pengepala.cacheHtml },
  };
}

export const konfigLaman: KonfigLaman = sahkanKonfigLaman(konfigMentah);

export function lokalitiLalaiLaman(konfig: KonfigLaman = konfigLaman): Lokaliti {
  const lalai = konfig.lokaliti.lalai;
  if (!isLokaliti(lalai)) {
    throw new Error(`konfig.json: lokaliti.lalai "${lalai}" must be one of: ${lokaliti.join(", ")}`);
  }
  return lalai;
}

// Laluan HTML sahaja: kecuali /_next/, /api/ dan fail berakhiran sambungan.
// HTML routes only: excludes /_next/, /api/ and paths with a file extension.
const sumberHtml = "/((?!_next/|api/|.*\\.[a-z0-9]+$).*)";

export function pengepalaLaman(konfig: KonfigLaman = konfigLaman): PengepalaRule[] {
  const peraturan: PengepalaRule[] = [];
  if (konfig.pengepala.noindex) {
    peraturan.push({
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    });
  }
  peraturan.push({
    source: sumberHtml,
    headers: [{ key: "Cache-Control", value: konfig.pengepala.cacheHtml }],
  });
  return peraturan;
}
