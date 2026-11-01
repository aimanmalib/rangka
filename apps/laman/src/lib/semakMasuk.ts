// apps/laman/src/lib/semakMasuk.ts
// Validation for sign-in form. Returns error message keys (relative to namespace "masuk").
// Empty object means all fields are valid.

export function semakMasuk(emel: string, kataLaluan: string): { emel?: string; kataLaluan?: string } {
  const ralat: { emel?: string; kataLaluan?: string } = {};

  // Email validation: must not be empty (trimmed), must match basic email pattern
  const emelTrimmed = emel.trim();
  if (!emelTrimmed) {
    ralat.emel = "ralatEmelKosong";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emelTrimmed)) {
    ralat.emel = "ralatEmelBentuk";
  }

  // Password validation: must not be empty
  if (!kataLaluan) {
    ralat.kataLaluan = "ralatKataLaluanKosong";
  }

  return ralat;
}
