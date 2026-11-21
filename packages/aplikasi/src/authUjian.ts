// Shared setup of the sign-up tests (demo D7). Tests only. Invented data only.
// `persendirian` is the private instance with sign-up on that seeds the account on the server (as the real seed does);
// `aplikasi` is the instance an app builds (`daftarAwam` not given, so public sign-up is off).

import { ciptaAuth, skema } from "@rangka/teras/pelayan";
import { dbUjian } from "@rangka/teras/ujian";

export const urlAsasUjian = "http://localhost";
export const rahsiaUjian = "kunci-rahsia-ujian-aplikasi-32-watak-sah!";

export const akaunSemai = { name: "Siti Ujian", email: "siti@contoh.test", password: "KataLaluan8!" } as const;

export async function sediaAuthUjian() {
  const db = await dbUjian();
  const persendirian = ciptaAuth(db, { rahsia: rahsiaUjian, urlAsas: urlAsasUjian, daftarAwam: true });
  await persendirian.api.signUpEmail({ body: { ...akaunSemai } });
  const aplikasi = ciptaAuth(db, { rahsia: rahsiaUjian, urlAsas: urlAsasUjian });
  return { db, persendirian, aplikasi };
}

/** A POST with a JSON content type and the app's own origin (better-auth checks the origin of a POST). */
export function permintaanPost(jalan: string, badan: string): Request {
  return new Request(`${urlAsasUjian}${jalan}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: urlAsasUjian },
    body: badan,
  });
}

export async function bilPengguna(db: Awaited<ReturnType<typeof dbUjian>>): Promise<number> {
  return (await db.select({ id: skema.pengguna.id }).from(skema.pengguna)).length;
}

let nombor = 0;
/** A valid sign-up body with an e-mail no other call of this process used. */
export function badanDaftarSah(): string {
  nombor += 1;
  return JSON.stringify({
    name: `Pelawat ${nombor}`,
    email: `pelawat-${nombor}@contoh.test`,
    password: "KataLaluan8!",
  });
}
