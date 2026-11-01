# P3-2 — Tetapan + akses + audit (tugasan 4 spec rangka-teras)

Dua sesi kiro-cli (akaun pemilik, pelan KIRO FREE):

| Sesi | Model | Mula–tamat (UTC) | Kredit (/usage) |
|---|---|---|---|
| 2a tulis tugasan 4 | `auto` | 06:57:08–07:02:08 | 8.12 (23.81 → 31.93) |
| 2b baiki fixture ujian | `claude-haiku-4.5` | 07:03:15–07:04:47 | 0.96 (32.13 → 33.09); sesi tamat dengan ralat `throttled` SELEPAS semua suntingan |

- Fail disentuh (Kiro): packages/teras/tetapan.lalai.json, src/tetapan/{skema,servis}.ts, src/akses.ts, src/audit.ts, src/ujian/fixture.ts,
  ujian src/{akses,audit}.test.ts, src/tetapan/{skema,skema.ralat,servis,servis.audit}.test.ts, mesej/{ms,en}.json (`ralat.*`),
  src/index.ts, tsconfig.json (`resolveJsonModule`).
- Sesi 2a menghasilkan fixture tanpa baris `pengguna` (FK gagal, 26 ujian merah) dan mengeksport pembantu dari fail ujian (Biome
  `noExportsInTest`, pendua `tetapanSah`) → sesi 2b memindahkan pembantu ke `src/ujian/fixture.ts`.

## Pembaikan kecil pembina (Claude)
- `biome check --write --unsafe` (format + buang dua import tidak dipakai).

## Bukti
- `tsc --noEmit` bersih; vitest packages/teras **91 lulus**; `semak-i18n` 0 masalah; Biome bersih.
- Sabotaj: buang panggilan `pastikanPeranan` dalam `simpanTetapan` → 3 ujian merah (staf/pengguna/bukan ahli); dipulihkan.

## Prompt 2a

```text
Implement task 4 of .kiro/specs/rangka-teras/tasks.md (requirements R4, R5, R6; design "Settings (P3)"). Do not run commands; only write the files listed. TypeScript strict, no `any`, extensionless relative imports, files < 200 lines. Existing: packages/teras/src/db/skema.ts (tables organisasi, ahli, tetapan, audit), src/db/sambung.ts (`Db` type, async sambungDb), src/db/ujian.ts (`dbUjian()` in-memory with migrations), src/peranan.ts. zod 4 is installed.

1. packages/teras/tetapan.lalai.json — owner-editable defaults (fictional, neutral): { "nama": "Organisasi Baharu", "logo": "", "warna": "#1F3A33", "zonMasa": "Asia/Kuala_Lumpur", "waktuOperasi": { "isn": {"buka":"08:00","tutup":"17:00"}, "sel": {...}, "rab": {...}, "kha": {...}, "jum": {"buka":"08:00","tutup":"12:15"}, "sab": null, "aha": null }, "tajuk": { "ms": "Selamat datang", "en": "Welcome" }, "subtajuk": { "ms": "", "en": "" } }. Days: isn sel rab kha jum sab aha; null = closed.
2. packages/teras/src/tetapan/skema.ts — zod schema `skemaTetapan` matching that shape: nama 1–80 chars trimmed; logo = "" or a URL (https) or a path starting with "/"; warna = 6-digit hex `#RRGGBB`; zonMasa = a valid IANA zone (check with `Intl.supportedValuesOf("timeZone")` plus "UTC"); waktuOperasi = record of the 7 day keys, each null or {buka, tutup} as "HH:MM" 24h with buka < tutup; tajuk.ms/tajuk.en 1–120 chars; subtajuk.ms/en 0–200 chars. Every zod issue message must be a translation KEY under `ralat.tetapan.*` (e.g. "ralat.tetapan.nama", "ralat.tetapan.warna", "ralat.tetapan.zonMasa", "ralat.tetapan.waktu", "ralat.tetapan.tajuk", "ralat.tetapan.subtajuk", "ralat.tetapan.logo"). Export `type Tetapan = z.infer<…>`, `hariMinggu` tuple of the day keys, and `tetapanLalai` = the JSON file parsed through the schema (import with `with { type: "json" }`; tsconfig may need `resolveJsonModule` — add it to packages/teras/tsconfig.json compilerOptions if missing).
3. packages/teras/src/akses.ts — `class RalatAkses extends Error` carrying `kunci = "ralat.tiadaAkses"`; `perananAhli(db, organisasiId, penggunaId): Promise<Peranan | null>`; `pastikanPeranan(db, organisasiId, penggunaId, dibenarkan: readonly Peranan[]): Promise<Peranan>` throwing RalatAkses when not a member or role not allowed.
4. packages/teras/src/audit.ts — `catatAudit(db, { organisasiId, aktorId, tindakan, sasaran, butiran? })` (db may also be a drizzle transaction: type the parameter as `Pick<Db, "insert">` or the transaction type); `senaraiAudit(db, organisasiId, had: number)` newest first. No update/delete functions (R6 read-only).
5. packages/teras/src/tetapan/servis.ts — `bacaTetapan(db, organisasiId): Promise<Tetapan>` = defaults deep-merged with the stored row (stored fields that fail validation fall back to defaults field-by-field, never throw); `simpanTetapan(db, { organisasiId, aktorId, data: unknown })` → calls pastikanPeranan(["pentadbir"]), validates with skemaTetapan, returns `{ ok: false, ralat: { medan: string, kunci: string }[] }` on invalid input, otherwise upserts the tetapan row AND appends an audit entry (tindakan "tetapan.simpan", sasaran "tetapan", butiran = list of changed top-level keys) inside one `db.transaction`, returns `{ ok: true, tetapan }`.
6. Tests (vitest, use dbUjian and fixtures defined in the test — never assert the values in tetapan.lalai.json): src/tetapan/skema.test.ts (defaults file parses; bad hex, bad zone, buka >= tutup, bad time format, empty nama rejected with the right `ralat.tetapan.*` key); src/tetapan/servis.test.ts (read without row = defaults; pentadbir saves → persisted + one audit entry with changed keys; staf/pengguna/non-member → RalatAkses and nothing stored; invalid data → ok:false with keys, no audit; corrupt stored field falls back to default); src/akses.test.ts; src/audit.test.ts (newest first, respects had).
7. packages/teras/mesej/ms.json and en.json — add "ralat": { "tiadaAkses": …, "tetapan": { nama, logo, warna, zonMasa, waktu, tajuk, subtajuk } } with clear human messages in Malay / English. Keep existing keys.
8. packages/teras/src/index.ts — export the new public API (skemaTetapan, tetapanLalai, hariMinggu, type Tetapan, bacaTetapan, simpanTetapan, RalatAkses, perananAhli, pastikanPeranan, catatAudit, senaraiAudit).
Do not touch any other file.
```

## Prompt 2b

```text
Fix the packages/teras tests written in the previous session (task 4). Do not run commands; only edit the files listed. Two problems:
(a) FOREIGN KEY failures: `ahli.pengguna_id` references `pengguna.id`, but fixtures insert ahli rows without inserting the pengguna first.
(b) Biome `noExportsInTest` + duplicated fixtures: src/tetapan/servis.test.ts and src/tetapan/skema.test.ts export helpers (and both define `tetapanSah`), imported by servis.audit.test.ts and skema.ralat.test.ts.

1. Create packages/teras/src/ujian/fixture.ts (test-only helpers, fictional data): constants ID_ORG, ID_PENTADBIR, ID_STAF, ID_PENGGUNA, ID_LUAR; `tetapanSah` (one copy, valid Tetapan); `mesejRalat(input)` (move from skema.test.ts unchanged); `buatOrg(db, id = ID_ORG, slug = "bengkel-jaya")`; `buatPengguna(db, id)` inserting a pengguna row (name, unique email `${id}@contoh.test`, emailVerified false, createdAt/updatedAt now); `buatAhli(db, penggunaId, peranan, organisasiId = ID_ORG)` which calls buatPengguna first when that pengguna does not exist yet.
2. Edit src/tetapan/servis.test.ts, servis.audit.test.ts, skema.test.ts, skema.ralat.test.ts, src/akses.test.ts and src/audit.test.ts: remove every `export` and every local duplicate of these helpers; import from "../ujian/fixture" (or "./ujian/fixture"). In akses.test.ts use buatOrg/buatAhli from the fixture (keep its own org id/slug by passing arguments if needed). Keep every test case and assertion otherwise unchanged.
Do not touch any other file.
```

## Ringkasan output Kiro 2a (akhir sesi)

```text
| `src/akses.test.ts` | 153 | `perananAhli` + `pastikanPeranan` + `RalatAkses` tests |
| `src/audit.test.ts` | 177 | `catatAudit` + `senaraiAudit` (newest-first, had) tests |
| `mesej/ms.json` & `en.json` | 28 each | `ralat.tiadaAkses` + `ralat.tetapan.*` keys |
| `src/index.ts` | 20 | All new public exports |
| `tsconfig.json` | 8 | Added explicit `resolveJsonModule`, `tetapan.lalai.json` to `include` |

**Key design decisions:**
- `bacaTetapan` merges field-by-field — a corrupt stored field (e.g. bad `warna`) silently falls back to the default while preserving all other valid stored fields
- `simpanTetapan` does authorisation check *before* validation; throws `RalatAkses` (not `ok:false`) for auth failures to distinguish them from input errors
- Upsert + audit happen in one `db.transaction` — they're atomic
- `catatAudit` accepts `Pick<Db, "insert">` which is structurally satisfied by both `Db` and drizzle transaction objects, enabling use inside transactions
- Every zod error message is a translation key (`ralat.tetapan.*`), never a human string embedded in code
```
