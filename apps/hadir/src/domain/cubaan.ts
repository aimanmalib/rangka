// Wrong-code counting and lockout (R8). The state lives in the database (`cubaan_kod`); these functions only decide.

/** The stored counter of one person in one sesi. */
export interface KeadaanCubaan {
  bil: number;
  kunciHingga: number | null;
}

export type KeputusanCubaan = { jenis: "boleh"; bil: number } | { jenis: "terkunci"; saat: number };

/**
 * Whether a person may try now. While `kunciHingga > sekarang` the answer is `terkunci` with the seconds left, rounded
 * up so it is never 0 while locked, and the kod is not compared. Once the lockout has ended (`kunciHingga <= sekarang`)
 * the answer is `boleh` with `bil` reset to 0; otherwise `boleh` with the stored `bil`. Serves R8.
 */
export function keputusanCubaan(keadaan: KeadaanCubaan, sekarang: number): KeputusanCubaan {
  const { bil, kunciHingga } = keadaan;
  if (kunciHingga === null) return { jenis: "boleh", bil };
  if (kunciHingga > sekarang) return { jenis: "terkunci", saat: Math.ceil((kunciHingga - sekarang) / 1000) };
  return { jenis: "boleh", bil: 0 };
}

export interface LangkahCubaan {
  /** The new counter. */
  bil: number;
  /** The end of the lockout when this step reached the limit, else `null`. */
  kunciHingga: number | null;
  /** True when this step started a lockout: the service writes the lockout audit entry exactly then. */
  mulaKunci: boolean;
}

/**
 * The counter after one wrong code. `bil` is the effective count from `keputusanCubaan`. The attempt that reaches
 * `hadSalah` is itself answered as a wrong code and starts the lockout `saatKunci` seconds long; the attempts after it
 * are refused as `terkunci`. Serves R8.
 */
export function langkahCubaan(bil: number, hadSalah: number, saatKunci: number, sekarang: number): LangkahCubaan {
  const baru = bil + 1;
  if (baru >= hadSalah) return { bil: baru, kunciHingga: sekarang + saatKunci * 1000, mulaKunci: true };
  return { bil: baru, kunciHingga: null, mulaKunci: false };
}
