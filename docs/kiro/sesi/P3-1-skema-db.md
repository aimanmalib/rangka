# P3-1 — DB + skema Drizzle (tugasan 3 spec rangka-teras)

- Alat: `kiro-cli chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik, pelan KIRO FREE)
- Mula: 2026-11-01T06:54:22Z · Tamat: 2026-11-01T06:55:36Z
- Kredit (`/usage` sebelum/selepas): 1.43 (22.25 → 23.68)
- Pembina memasang deps sebelum sesi (`pnpm add` dalam packages/teras): drizzle-orm 0.45.4, @libsql/client 0.18.0, zod 4.6.7,
  better-auth 1.7.14; dev drizzle-kit 0.31.11, tsx 4.23.15 (D7).
- Fail disentuh (Kiro): packages/teras/src/db/{skema,sambung,ujian,skema.test}.ts, src/peranan.ts, src/peranan.test.ts, src/index.ts,
  drizzle.config.ts, package.json (export `./ujian`, skrip `db:jana`)

## Pembaikan kecil pembina (Claude) selepas semakan
- `client.executeSync` tidak wujud dalam @libsql/client → `sambungDb` jadi `async` (`await client.execute("PRAGMA foreign_keys = ON")`),
  `Db = Awaited<…>`, `dbUjian` menunggu. `pnpm db:jana` → `drizzle/0000_*.sql`. `biome check --write`.

## Bukti
- `tsc --noEmit` bersih; vitest packages/teras 24 lulus (skema: cascade, slug pendua ditolak, audit kekal selepas pengguna dipadam).
- Nota: libsql menghidupkan foreign_keys secara lalai (diukur `PRAGMA foreign_keys` = 1 tanpa pragma), jadi pragma = jaminan tambahan.

## Prompt

```text
Implement task 3 of .kiro/specs/rangka-teras/tasks.md (requirements R3, R4, R5, R6; design "DB (P3)" and "Auth (P3)"). Do not run commands; only write the files listed. Keep every file small (< 200 lines). TypeScript strict, no `any`, ESM, extensionless relative imports (moduleResolution bundler). Dependencies already installed in packages/teras: drizzle-orm 0.45, @libsql/client 0.18, zod 4, better-auth 1.7; dev: drizzle-kit 0.31, tsx.

Decision: SQLite through @libsql/client (no native build step) with drizzle-orm/libsql. Column names snake_case in Malay as below; timestamps are integer mode "timestamp_ms".

1. packages/teras/src/db/skema.ts — drizzle sqlite tables:
   - better-auth core tables using the standard better-auth Drizzle schema shape (fields: user: id text pk, name, email unique, emailVerified boolean, image, createdAt, updatedAt; session: id, expiresAt, token unique, createdAt, updatedAt, ipAddress, userAgent, userId fk cascade; account: id, accountId, providerId, userId fk cascade, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password, createdAt, updatedAt; verification: id, identifier, value, expiresAt, createdAt, updatedAt). Export them as `pengguna` (SQL table "pengguna"), `sesi` ("sesi"), `akaun` ("akaun"), `pengesahan` ("pengesahan"). Keep camelCase JS property names exactly as better-auth expects (the adapter maps by property name).
   - `organisasi`: id text pk, slug text unique not null, nama text not null, dicipta_pada.
   - `ahli`: organisasi_id fk cascade, pengguna_id fk cascade, peranan text enum ["pentadbir","staf","pengguna"] not null, dicipta_pada; composite primary key (organisasi_id, pengguna_id).
   - `tetapan`: organisasi_id text pk fk cascade, data text mode json not null (typed as Record<string, unknown>), dikemas_kini_pada.
   - `audit`: id integer pk autoincrement, organisasi_id fk cascade not null, aktor_id text (nullable, no fk so entries survive user deletion), tindakan text not null, sasaran text not null, butiran text mode json (nullable), pada timestamp not null; index on (organisasi_id, pada).
2. packages/teras/src/peranan.ts — `export const peranan = ["pentadbir","staf","pengguna"] as const; export type Peranan`; `isPeranan(x: unknown)`; `slugSah(slug: string): boolean` implementing R3 (lowercase a-z, 0-9, '-', 3–40 chars, must not start or end with '-').
3. packages/teras/src/db/sambung.ts — `sambungDb(url: string)` returns the drizzle instance (with schema) for a libsql URL (`file:...` or `:memory:`); `export type Db`; `migrasiDb(db)` runs drizzle migrations from the folder `packages/teras/drizzle` resolved relative to this source file via `new URL("../../drizzle", import.meta.url)` + fileURLToPath; `dbUjian()` helper = sambungDb(":memory:") + migrasiDb, for tests. Turn on `PRAGMA foreign_keys = ON` after connecting.
4. packages/teras/drizzle.config.ts — drizzle-kit config: dialect "sqlite", schema "./src/db/skema.ts", out "./drizzle".
5. packages/teras/src/db/skema.test.ts — vitest using dbUjian(): inserts an organisasi, a pengguna, an ahli row; checks foreign key cascade (deleting organisasi removes ahli + tetapan); checks a duplicate slug is rejected; checks audit row survives pengguna deletion.
6. packages/teras/src/peranan.test.ts — tests for slugSah (valid, too short, too long, uppercase, leading/trailing dash, invalid chars) and isPeranan.
7. packages/teras/src/index.ts — also export peranan, isPeranan, slugSah, type Peranan, sambungDb, migrasiDb, type Db, and `* as skema` from ./db/skema. Do NOT export dbUjian from index (export it from a separate entry "./ujian" → src/db/ujian.ts instead; move dbUjian there), and add `"./ujian": "./src/db/ujian.ts"` to packages/teras/package.json exports plus scripts "db:jana": "drizzle-kit generate".
Do not touch any other file. I will run drizzle-kit generate myself afterwards.
```

## Ringkasan output Kiro (akhir sesi)

```text
All 9 files written. Here's what was produced:

**New files:**
- `src/db/skema.ts` (131 lines) — all drizzle tables: `pengguna`, `sesi`, `akaun`, `pengesahan` (better-auth core with camelCase JS names), plus `organisasi`, `ahli`, `tetapan`, `audit`.
- `src/peranan.ts` (27 lines) — `peranan` tuple, `Peranan` type, `isPeranan`, `slugSah` implementing R3.
- `src/db/sambung.ts` (44 lines) — `sambungDb`, `migrasiDb`, `Db` type. Uses `client.executeSync("PRAGMA foreign_keys = ON")` right after connecting.
- `src/db/ujian.ts` (14 lines) — `dbUjian()` as the test-only entry point.
- `drizzle.config.ts` (7 lines) — dialect `sqlite`, schema + out paths.
- `src/db/skema.test.ts` (126 lines) — 4 vitest cases: insert round-trip, cascade delete, duplicate slug rejection, audit row surviving user deletion.
- `src/peranan.test.ts` (63 lines) — full coverage of `isPeranan` and `slugSah` (valid, too-short, too-long, uppercase, leading/trailing dash, invalid chars).

**Updated files:**
- `src/index.ts` — adds `peranan`, `isPeranan`, `slugSah`, `Peranan`, `sambungDb`, `migrasiDb`, `Db`, and `* as skema`; `dbUjian` is intentionally absent.
- `package.json` — adds `"./ujian": "./src/db/ujian.ts"` export and `"db:jana": "drizzle-kit generate"` script.

Run `pnpm --filter @rangka/teras db:jana` next to generate the migration SQL into `packages/teras/drizzle/`, then the tests will be runnable.
```
