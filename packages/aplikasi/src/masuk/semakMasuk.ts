// packages/aplikasi/src/masuk/semakMasuk.ts
// Semakan borang log masuk. Pulangkan kunci mesej (relatif kepada namespace "masuk"); objek kosong = sah.
// Validation for the sign-in form. Returns message keys (relative to namespace "masuk"); an empty object means valid.

export function semakMasuk(emel: string, kataLaluan: string): { emel?: string; kataLaluan?: string } {
  const ralat: { emel?: string; kataLaluan?: string } = {};

  // E-mel: tidak kosong (selepas trim) dan bentuk asas. / Email: not empty (trimmed) and a basic shape.
  const emelTrimmed = emel.trim();
  if (!emelTrimmed) {
    ralat.emel = "ralatEmelKosong";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emelTrimmed)) {
    ralat.emel = "ralatEmelBentuk";
  }

  // Kata laluan: tidak kosong. / Password: not empty.
  if (!kataLaluan) {
    ralat.kataLaluan = "ralatKataLaluanKosong";
  }

  return ralat;
}
