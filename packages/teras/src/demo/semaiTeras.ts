// The full teras seed (every organisation and the jury account of `packages/teras/benih.json`) as one call, for the
// reset script. Same work as `src/benih/jalan.ts` does after it has connected, without its process handling.
// The sign-up calls of the seed only hash passwords; the auth secret below is not used to sign anything that outlives
// the call, so a dev value is enough when `BETTER_AUTH_SECRET` is not set. It is not a real secret.

import dataBenih from "../../benih.json";
import { ciptaAuth } from "../auth/ciptaAuth";
import { type HasilSemai, kataLaluanBenih, semai, skemaBenih } from "../benih/benih";
import type { Db } from "../db/sambung";

const RAHSIA_SEMAI = "dev-secret-rangka-2026-demo-00000000000000000000";

/** Run the teras seed on a migrated database. Idempotent. Throws on an unreadable or invalid `benih.json`. */
export async function semaiTerasPenuh(
  db: Db,
  pilihan: { rahsia?: string; urlAsas?: string } = {},
): Promise<HasilSemai> {
  const data = skemaBenih.parse(dataBenih);
  const auth = ciptaAuth(db, {
    rahsia: pilihan.rahsia ?? process.env.BETTER_AUTH_SECRET ?? RAHSIA_SEMAI,
    urlAsas: pilihan.urlAsas ?? process.env.RANGKA_ASAL ?? "http://localhost:3000",
    daftarAwam: true, // private instance of the seed: it creates accounts on the server, never via the HTTP endpoint
  });
  // Production sets RANGKA_KATA_BENIH in the server secrets file; the benih.json password is public and for a
  // developer machine only.
  return semai(db, auth, data, { kataLaluan: kataLaluanBenih(data) });
}
