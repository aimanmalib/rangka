# P3-5 — Data demo rekaan `pnpm seed` (tugasan 7 spec rangka-teras)

| Sesi | Model | Mula–tamat (UTC) | Kredit (/usage) |
|---|---|---|---|
| 5a benih.json + semai + CLI + ujian | `claude-haiku-4.5` | 07:36:00–07:36:50 | ~0.56 (45.06 → 45.62; bacaan /usage lewat) |
| 5b tulis semula `benih.ts` (pendua juri, salah bentuk `signUpEmail`, tiada pengesahan tetapan) | `auto` | 07:38:09–07:38:48 | ~0.81 (45.62 → 46.43) |

- Fail disentuh (Kiro): packages/teras/benih.json, src/benih/{benih,jalan,benih.test}.ts, package.json (`seed`), package.json akar (`seed`).
- Data: 2 organisasi rekaan (sekolah + bengkel kayu), 3 ahli setiap satu, akaun juri `demo@contoh.test` pentadbir dalam kedua-duanya;
  semua e-mel domain simpanan `.test`. Kata laluan demo dalam `benih.json` (rekaan, untuk juri — README P13).

## Pembaikan kecil pembina (Claude)
- `randomUUID` diimport dari `node:crypto` (Haiku memanggil `crypto.randomUUID` atas import dinamik yang salah).
- `jalan.ts`: akar repo = empat aras di atas `src/benih` (Haiku mengira tiga → `packages/packages/…`); `let dataBenih: unknown`.
- `benih.test.ts`: jenis `Db`/`Auth` eksplisit; laluan `benih.json` dari `import.meta.url` (bukan `process.cwd()` — berbeza antara
  vitest akar dan pakej); ujian tetapan tidak sah kini juga memastikan TIADA organisasi ditulis; semakan e-mel = akhiran `.test`.

## Bukti
- typecheck bersih; vitest seluruh repo **117 lulus**; Biome bersih.
- `RANGKA_DB_URL=file:/tmp/… pnpm seed` → `Benih ditanam: 2 organisasi, 7 pengguna, 8 ahli.`; kali kedua → `0 organisasi, 0 pengguna, 0 ahli.`

## Prompt 5a

```text
Implement task 7 of .kiro/specs/rangka-teras/tasks.md (requirement R9: `pnpm seed` creates fictional demo data only). Do not run commands; only write the files listed. TypeScript strict, no `any`, extensionless relative imports, files < 150 lines.
Existing in packages/teras/src: db/sambung.ts (`sambungDb(url)` async, `migrasiDb(db, folder)` — folder REQUIRED), db/skema.ts (organisasi, ahli, tetapan, pengguna), auth/ciptaAuth.ts (`ciptaAuth(db, {rahsia, urlAsas})`, use `auth.api.signUpEmail({ body: { name, email, password } })` to create users so passwords are hashed by better-auth), tetapan/skema.ts (`skemaTetapan`, `tetapanLalai`), tetapan/servis.ts.

1. packages/teras/benih.json — owner-editable fictional demo data: { "kataLaluanDemo": "demo-rangka-2026", "organisasi": [ two organisations: a fictional primary school "SK Taman Cempaka Biru" (slug "sk-cempaka-biru") and a fictional small business "Bengkel Kayu Seri Jati" (slug "bengkel-seri-jati"), each with "tetapan" overrides (nama, warna — a calm dark colour, tajuk {ms,en}, subtajuk {ms,en}) and "ahli": [ {nama, emel, peranan} ] with one pentadbir, one staf and one pengguna each. Emails use the reserved domain "contoh.test" (e.g. "pentadbir@sk-cempaka-biru.contoh.test"), and add one shared juri account "demo@contoh.test" as pentadbir in BOTH organisations. Names are clearly fictional Malaysian-style names.
2. packages/teras/src/benih/benih.ts — `export async function semai(db, auth, data)` that is idempotent: creates each organisasi when the slug does not exist (id = crypto.randomUUID()), validates each tetapan override by merging over tetapanLalai and parsing with skemaTetapan (throw a clear Malay error naming the slug when invalid), upserts the tetapan row, creates each pengguna through auth.api.signUpEmail only when the email is not yet in the pengguna table, and inserts ahli rows with onConflictDoNothing. Returns counts { organisasi, pengguna, ahli } of rows newly created. Also export a zod schema `skemaBenih` for the JSON file and validate `data` with it first.
3. packages/teras/src/benih/jalan.ts — CLI entry: DB url = process.env.RANGKA_DB_URL ?? "file:" + <repo>/state/rangka.db (repo root = two levels above packages/teras, computed from import.meta.url with fileURLToPath; mkdir the state folder), migrations folder = packages/teras/drizzle (same way), secret = process.env.BETTER_AUTH_SECRET ?? a dev-only constant (comment it), loads benih.json, calls semai, prints one Malay summary line, exits 1 with the error message on failure. Never print passwords.
4. packages/teras/src/benih/benih.test.ts — vitest with dbUjian() from "../db/ujian" and ciptaAuth with a 32+ char test secret: uses a small FIXTURE object defined in the test (not benih.json) with one org and two users; running semai twice creates rows only the first time; invalid tetapan (bad colour) throws; also a test that benih.json itself passes skemaBenih and that every email in it ends with ".test" (shape check, not values).
5. packages/teras/package.json — add script "seed": "tsx src/benih/jalan.ts". Root package.json — add script "seed": "pnpm --filter @rangka/teras seed".
Do not touch any other file.
```

## Prompt 5b

```text
Rewrite packages/teras/src/benih/benih.ts (task 7, requirement R9). The current file fails typecheck and duplicates logic. Do not run commands; only edit packages/teras/src/benih/benih.ts and, if its shape must change, packages/teras/benih.json and packages/teras/src/benih/benih.test.ts. Keep the exported names `semai`, `skemaBenih`, `type Benih` and the test expectations.
Requirements:
- `auth.api.signUpEmail({ body })` returns `{ token, user }` directly (NOT `{ data }`); use `result.user.id`.
- `noUncheckedIndexedAccess` is on: `rows[0]?.id` is `string | undefined` — handle with an explicit check, no non-null assertions.
- One small helper `pastikanOrganisasi(db, org)` → { id, baharu }, one helper `pastikanPengguna(db, auth, { nama, emel }, kataLaluan)` → { id, baharu }, one helper `pastikanAhli(db, orgId, penggunaId, peranan)` → boolean newly inserted (use `.onConflictDoNothing().returning()` and count returned rows). The juri accounts reuse pastikanPengguna + pastikanAhli for every organisation — no duplicated blocks.
- Tetapan override: merge over tetapanLalai (nested objects tajuk/subtajuk/waktuOperasi merged one level deep), parse with skemaTetapan; on failure throw `new Error(\`Tetapan benih tidak sah untuk "${slug}": ${issues joined}\`)` BEFORE writing anything for that organisation; upsert the validated value.
- Validate `data` with skemaBenih at the start (parse, throw on invalid). Return counts { organisasi, pengguna, ahli } of rows newly created. Under 150 lines.
```
