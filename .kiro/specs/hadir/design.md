# Design — hadir (App B: attendance with a rotating code)

Source of truth: `requirements.md` in this folder. "P9/P10/P11" are build phases; "P1…P19" in the properties section are correctness properties.
Hadir mirrors `.kiro/specs/tempah/design.md` and reuses the teras DB (`packages/teras/src/db/{skema,sambung,ujian}.ts`), `catatAudit`, `bacaTetapan`,
`pastikanPeranan`, `organisasiIkutSlug`, the sign-in glue `@rangka/aplikasi/{pelayan,masuk,akaun,auth}` and the `@rangka/ui` shell, with no change of meaning.

## Layout (`apps/hadir`, created by `pnpm rangka baharu hadir --tajuk-ms Hadir --tajuk-en Hadir`)
```
package.json, tsconfig.json, next.config.ts, public/ikon/, src/proxy.ts, src/i18n/, src/kerangka/{Pautan,TogolBahasaApp}.tsx   from the template (packages/penjana/templat/)
konfig.json              template config + `tetapan.hadir` (defaults), `tetapan.hadirHad` (min/max of each number), `navigasi`, `demo`, `auth`, `borang`, `senarai`, `qr`, `laporan`
benih.json               fictional demo data for sk-cempaka-biru: sesi, expected list, check-ins
drizzle.config.ts, drizzle/   migrations: 0000 tables, 0001 custom SQL (kehadiran immutability triggers); journal `__drizzle_migrations_hadir`
mesej/{ms,en}.json       namespaces `hadir.*` (screens), `status.hadir.*`, `ralat.hadir.*`
src/konfig.ts            template muatKonfig + parses tetapan.hadir against tetapan.hadirHad (fails loudly), navigasi, qr, senarai, borang
src/db/skema.ts          Drizzle tables (below); src/db/sedia.ts: sediaDb = teras migrations then Hadir migrations; src/db/ujian.ts: dbUjianHadir()
src/tetapan/skema.ts     binaSkemaTetapanHadir(had) (zod factory), skemaTetapanHadir, tetapanHadirLalai
src/domain/              PURE: no DB, no Next, no clock reads (time and the random source are parameters)
  tetingkap.ts           indeksTetingkap, mulaTetingkap, bakiMs, tetingkapDiterima
  kod.ts                 formatKod, janaKod(panjang, acak, elak), padanKod (constant-time compare)
  keadaan.ts             keadaanBerkesan(sesi, sekarang): dibuka | ditutup, with the reason (manual | tamat | belumMula)
  cubaan.ts              keputusanCubaan(bil, kunciHingga, had, sekarang): boleh | terkunci{saat}; langkahCubaan after a wrong code
  status.ts              statusKehadiran(mula, pada, lewatMinit): hadir | lewat
  jangkaan.ts            pilihJangkaan(ahli, mod): expected list from roles or a chosen subset
  kiraan.ts              kiraKehadiran (x, y, extras, hadir, lewat, absent), peratus (null when y = 0)
  urlDaftar.ts           urlDaftarMasuk(urlAsas, slug, sesiId): QR target, no kod
  paparan.ts             projector view model: countdown, "not current" rules (no clock of the browser)
  izin.ts, navigasi.ts   permission table and nav filter (P10)
  laporan*.ts, csvLaporan.ts   report maths and CSV rows (P11)
src/servis/              DB layer: (db, params incl. `sekarang`, `acak?`) → discriminated results; every query filters by organisasi_id
  tetapan.ts             bacaTetapanHadir, simpanTetapanHadir
  sesi.ts                bukaSesi, tutupSesi, tutupLuput (lazy auto-close), senaraiSesi, bacaSesi
  kod.ts                 pastikanKod(tx, sesi, n, acak): the one place a code is created
  denyut.ts              bacaDenyut: payload of the projector endpoint (the only exit of the code)
  daftarMasuk.ts         daftarMasuk: the check-in algorithm below
  kehadiran.ts           senaraiKehadiran, kehadiranSaya, tandaManual, batalManual (P10)
  laporan.ts             report + export (P11); akses.ts: pastikanIzin (P10)
src/benih/{benih,jalan}.ts   idempotent semaiHadir(db, data, sekarang) via the services
src/ujian/{penjana,fixture,servis}.ts   shared fast-check generators, org/users/sesi fixtures
src/lib/pelayan.ts       ciptaPelayan({ namaKuki: "hadir", bukaDb }) with RANGKA_MIGRASI_HADIR_DIR
src/komponen/            PapanKod.tsx (client: poll, countdown), BorangKod.tsx (client), SenaraiSesi.tsx, BorangSesi.tsx, KiraanHadir.tsx; CSS modules, tokens only
src/app/[locale]/        masuk/, api/auth/ (as Tempah); o/[slug]/layout.tsx (session, membership, shell)
  o/[slug]/page.tsx                      sesi list (staf: all; pengguna: open sesi to check in to) + "open a sesi"
  o/[slug]/sesi/baharu/                  open a sesi (title, type, length, expected: roles or chosen members)
  o/[slug]/sesi/[id]/                    attendance list, close, manual mark (P10)
  o/[slug]/sesi/[id]/paparan/            projector page (client polls)  + paparan/denyut/route.ts (GET, no-store)
  o/[slug]/hadir/[id]/                   check-in page (target of the QR) + tindakan.ts (server action)
  o/[slug]/{saya,tetapan,laporan}/       my attendance (P10), settings (P10), report + csv/route.ts (P11)
```
Files stay under 300 lines. Not in `apps/hadir`: anything Tempah already has (see "Shared code to move").

## Shared code to move first (no copies; the duplicate guard rejects them)
Each move is a task that points Tempah at the new home, with its tests, before Hadir imports it.
| Now in `apps/tempah` | Moves to | Used by Hadir for |
|---|---|---|
| `servis/hasil.ts` (`Gagal`, `gagal`, `ParamRalat`, `adalahRalatSibuk`; `adalahRalatBertindih` stays) | `packages/teras/src/hasil.ts`, exported from `@rangka/teras` | service results, "server busy" |
| `domain/qr.ts` (`arasEcc`, `matriksQr`, `svgQr`; `urlQrSumber` stays); `uqr` dependency moves too | `packages/teras/src/qr.ts` | projector QR |
| `kerangka/PanelTidakTersedia.tsx`, `PanelTiadaAkses.tsx` (+ the `lajur`/`tajuk`/`panel` CSS they borrow) | `packages/ui/src/kerangka/`, link passed as a slot | "not available" page (P9), refusal (P10) |
| `lib/keputusanLayout.ts`, `kerangka/BarRangkaTempah.tsx`, `NavRangkaTempah.tsx` (app name is only a namespace) | `packages/aplikasi` as `keputusanLayout`, `BarRangkaApp`, `NavRangkaApp` | layout and nav, if `pagar semak` flags them |
| `servis/akses.ts` pattern (`pastikanIzin`) | additive `pastikanDibenarkan(db, org, aktor, semak)` in teras `akses.ts` | permission checks (P10) |
| `domain/csv.ts` (`selCsv`, `janaCsv`) | `packages/teras/src/csv.ts` | report export (P11) |
| `domain/waktu.ts` (`tempatanKeUtc`, `bacaanTempatan`, `ofsetZon`) | `packages/teras/src/waktu/zon.ts` | local-midnight period cuts (P11) |
Teras `tarikhDiZon`, `tambahHari` (already shared) give the local date of `mula`.

## Data model (`src/db/skema.ts`; timestamps are integer epoch ms, plain numbers like Tempah)
The attendance session table is `sesi_hadir`, not `sesi`: teras already owns a table named `sesi` (the better-auth login session).
`sesi_hadir`: `id` text PK · `organisasi_id` → organisasi RESTRICT · `tajuk` text · `jenis` text (a `kunci` of `jenisSesi`, not a FK) ·
`pembuka_id` → pengguna · `mula` · `panjang_minit` CHECK > 0 · `status` CHECK in (`dibuka`,`ditutup`) · `tamat` NULL ·
snapshot of settings: `panjang_kod`, `saat_putaran`, `grace` CHECK in (0,1), `had_salah`, `saat_kunci`, `lewat_minit`, each CHECK > 0 (`lewat_minit` ≥ 0).
CHECK `(status='dibuka' AND tamat IS NULL) OR (status='ditutup' AND tamat IS NOT NULL AND tamat >= mula)`. Indexes: UNIQUE (organisasi_id, id) (target of composite FKs),
(organisasi_id, status, mula), (organisasi_id, mula).
`jangkaan` (the expected-list snapshot, R5): PK (sesi_id, pengguna_id), `organisasi_id`, composite FK (organisasi_id, sesi_id) → sesi_hadir, `pengguna_id` → pengguna.
`kehadiran`: `id` PK · `organisasi_id`, `sesi_id` (composite FK) · `pengguna_id` → pengguna · `status` CHECK in (`hadir`,`lewat`) · `pada` (check-in instant) ·
`dijangka` bool (on the list at that moment, so "x" is a plain count) · `manual` bool · `ditanda_oleh` NULL, CHECK `manual = (ditanda_oleh IS NOT NULL)`.
**UNIQUE (sesi_id, pengguna_id)** is the double-count guard (R7). Indexes: (organisasi_id, pengguna_id, pada) for "mine"; (sesi_id, status).
Migration 0001 triggers: `BEFORE UPDATE` on kehadiran aborts (`ralat.hadir.tidakBolehUbah`: first row stays unchanged); `BEFORE DELETE WHEN OLD.manual = 0` aborts (only undo of a manual mark may delete; one exemption, added by migration `0002_pemicu-demo` for the demo sweep: the delete is also allowed when the row's sesi belongs to an organisation present in the teras table `demo_organisasi`).
`kod_tetingkap`: PK (sesi_id, tetingkap) · `organisasi_id` (composite FK) · `tetingkap` integer ≥ 0 · `bermula_pada` (UTC start of the window, R4) · `kod` text, CHECK digits only and non-empty · `dicipta_pada`. The code length of a row is checked by the service and P4.
`cubaan_kod` (R8): PK (sesi_id, pengguna_id) · `organisasi_id` · `bil` ≥ 0 · `kunci_hingga` NULL · `dikemas_kini_pada`. Holds no code.
`tetapan_hadir`: `organisasi_id` PK → organisasi CASCADE, `data` JSON, `dikemas_kini_pada` (a separate table for the reason Tempah gave: teras `simpanTetapan` strips unknown keys).
Audit reuses teras `audit`. Actions: `sesi.buka`, `sesi.tutup` (`{ sebab: "manual"|"tamat" }`), `kehadiran.daftar` (`{ status, dijangka }`), `kehadiran.manual`, `kehadiran.batalManual`,
`hadir.kunci` (lockout, once), `tetapan.hadir.simpan`, `laporan.hadir.eksport`. `sasaran` is `sesi:<id>` / `kehadiran:<id>`. No `butiran` ever holds a kod or a typed value.

## Settings schema and defaults (R3, R12)
`skemaTetapanHadir = { panjangKod, saatPutaran, grace (0|1), hadSalah, saatKunci, lewatMinit (≥ 0), panjangSesiMinit, jenisSesi [{kunci slug unique, label{ms,en}}] (min 1),
peranJangkaan (non-empty subset of the skeleton roles), saatDenyut, hariTandaManual (≥ 0) }`. Every number is a safe integer inside `[min, maks]`.
Defaults live in `konfig.json` → `tetapan.hadir`; the bounds in `tetapan.hadirHad` (`{ panjangKod: {min,maks}, … }`), so no limit is a constant in code.
The schema is built by `binaSkemaTetapanHadir(had)`: the app uses the config bounds, tests pass generated bounds. At load the defaults are parsed against the bounds (fail loudly)
and the bounds must satisfy `10^maks(panjangKod) ≤ 2^48` (the range of `randomInt`). Error keys `ralat.hadir.tetapan.{umum,panjangKod,saatPutaran,grace,hadSalah,saatKunci,lewatMinit,panjangSesi,jenis,jenisDiguna,peranan,saatDenyut,hariTandaManual}`.
`bacaTetapanHadir` parses `{...lalai, ...stored}`, falls back to defaults when invalid; `simpanTetapanHadir` = `pastikanIzin(urusTetapan)`, validate, refuse removing a type some sesi uses, upsert + audit in one transaction, no audit when unchanged.
`bukaSesi` copies `panjangKod, saatPutaran, grace, hadSalah, saatKunci` and also `lewatMinit` onto the sesi (see decision 2). `saatDenyut` is read on each projector page load.

## Time (R4)
Window index `n = floor((sekarang − mula) / (saatPutaran × 1000))` for `sekarang ≥ mula`, else `null` (not started). Window `n` starts at `mula + n × saatPutaran × 1000`.
Pure integer arithmetic on epoch ms: no zone, no `Date` local methods, so a DST change cannot move a window. `zonMasa` only formats times and gives the local date of `mula` (`tarikhDiZon`).
Effective state: `ditutup` if `status = ditutup`, or `sekarang ≥ mula + panjang_minit × 60000`; `belumMula` if `sekarang < mula` (a clock set back). Every request recomputes it from its own `sekarang`.
Lazy auto-close: the first write-path request that sees an expired `dibuka` sesi closes it inside its transaction (`tamat = mula + panjang`, delete its `kod_tetingkap` rows, audit `sesi.tutup` `{sebab:"tamat"}`, actor null).
`tutupLuput(db, org, sekarang)` does the same for all expired sesi of an organisation and runs when the sesi list loads and in the seed. Until swept, no read path can return a code of an expired sesi, because each one checks the effective state first.

## The rotating code (R6)
- **Draw:** `janaKod(panjang, acak, elak)` = `formatKod(acak(10^panjang), panjang)`, zero-padded, with `acak` defaulting to `node:crypto` `randomInt(0, max)`. Tests inject `acak`. It redraws while the value is in `elak`.
- **When created:** lazily, for the current window only, by `pastikanKod(tx, sesi, n, acak)`: from the projector endpoint or from a check-in. Windows in the past are never created, so "no row" for `n−1` means "no valid grace code".
- **Concurrent readers of a new window** get the same code in three layers: (1) the read path first does a plain `SELECT`; a hit returns with no write lock. (2) A miss opens `db.transaction` (libsql write mode = `BEGIN IMMEDIATE`, queued per file in this process by teras `kunciTulis.ts`), reads again, and only then draws.
  (3) The insert is `INSERT … ON CONFLICT (sesi_id, tetingkap) DO NOTHING` followed by a re-select, so even a writer that skipped step 2 (another process, a bug) loses to the primary key and returns the stored row, never its own draw.
- **Differs from neighbours:** the draw excludes the stored codes of `n−1` and `n+1` when they exist (a late request for `n−1` may arrive after `n` was created), so a grace window never has two meanings.
- **Valid set:** `tetingkapDiterima(n, grace)` = `[n]`, plus `n−1` when `grace = 1` and `n ≥ 1`. Nothing else, ever.
- **Exit:** the code leaves the server only in the body of `GET …/sesi/[id]/paparan/denyut` (JSON, `Cache-Control: no-store`, permission `tunjukKod`). The projector page's server render contains no code; the client fetches it. It is never in a URL, audit row, log or error text.
- **Close:** `tutupSesi` and lazy close delete all `kod_tetingkap` rows of the sesi in the same transaction as the status change.
- **Compare:** the typed value must be digits of exactly `panjang_kod`, then `timingSafeEqual` against the stored code(s) of the valid set.

## Check-in algorithm (R7, R8) — `daftarMasuk(db, { organisasiId, aktorId, sesiId, kod, sekarang, acak? })`
One `db.transaction` (write lock first), everything below inside it. Expected failures are returned as values, so the transaction commits what must persist (the wrong-attempt counter, a lazy close); only `RalatAkses` throws and rolls back.
1. `pastikanPeranan(db, org, aktor, all roles)`. Not a member → `RalatAkses`. (P10 swaps this for `pastikanIzin(daftarMasuk)`.)
2. Select the sesi `WHERE id = :id AND organisasi_id = :org`. None → `tidakDijumpai`. Effective state not open → lazy-close if expired, return `sesiDitutup` (or `belumMula`). **Refused before any insert.**
3. Select the person's kehadiran. Found → return `{ ok: true, sudahHadir: true, pada }` with the first row untouched (already-marked is a success, R7).
4. Lockout: read `cubaan_kod`. `kunci_hingga > sekarang` → return `terkunci { saat }` **without comparing**. If a past lockout has ended, reset `bil` to 0 first.
5. Shape: not exactly `panjang_kod` digits → `kodSalah` (counted like any wrong code, so shape probing is limited too).
6. `n = indeksTetingkap`; `pastikanKod` for `n`; load the codes of `tetingkapDiterima`. No match → `bil = bil + 1` by upsert; if `bil ≥ had_salah` set `kunci_hingga = sekarang + saat_kunci × 1000` and append one `hadir.kunci` audit; return `kodSalah` (or `terkunci`).
   The error never says which digits match or whether the code was valid earlier.
7. Match → `INSERT INTO kehadiran … ON CONFLICT (sesi_id, pengguna_id) DO NOTHING RETURNING id`, with `status = statusKehadiran(...)`, `dijangka = EXISTS (jangkaan)`, `pada = sekarang`. One row → delete the counter row, append `kehadiran.daftar` (no kod), return `ok`. Zero rows (another process won) → re-select and return `sudahHadir`.
Safety under retry: a retry after a timeout hits step 3 or the unique index, never a second row (R14). `SQLITE_BUSY` after the timeout → `sibuk` (`adalahRalatSibuk`).
`bukaSesi`: `pastikanIzin(bukaSesi)`, validate title/type (type must be in settings)/length, build the expected list (roles → all `ahli` of the org with a chosen role; or a chosen subset, every id checked to be an `ahli` of this org), insert sesi, jangkaan rows and audit in one transaction.

## Module boundaries
`domain/*` is pure and unit/property tested without a DB. `servis/*` is the only DB layer, takes `organisasiId` in every WHERE and `sekarang` as a parameter. `app/**` resolves the slug, calls services, formats times in the org zone, translates keys; no rule lives in a page.
Routes read the session through `muatKonteksOrg(slug)`: no session → sign-in with `?ke=` (as Tempah), non-member → refusal panel, unknown slug → not found. The check-in page shows one "not available" view for unknown, other-organisation and closed sesi.
The projector client (`PapanKod`) polls every `saatDenyut`, and at once when its countdown hits 0. It counts down with `performance.now()` from the `bakiMs` the server sent, never with the browser's wall clock. At 0, or when a poll fails, it hides the kod and says "waiting for a new code / not current".
Check-in form: `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength = panjangKod`, digits only; result in an `aria-live` region; text for every state.

## Error keys
`ralat.hadir.*`: `tidakDijumpai` · `sesiDitutup` · `belumMula` · `kodSalah` · `terkunci {saat}` · `sibuk` · `tidakBolehUbah` · `sesi.{tajuk,jenis,panjang,jangkaan}` · `manual.{bukanAhli,sudahLepas,tidakWujud}` · `tetapan.*` (above).
Not-a-member and no-permission reuse teras `ralat.tiadaAkses`. `status.hadir.{berjaya,sudahHadir {pada},hadir,lewat,dibuka,ditutup,tidakTerkini,menungguKod}`. All in both `mesej` files (`pnpm semak-i18n`).

## Correctness properties
Generators live in `src/ujian/penjana.ts`, shared. Base: `arbSetelan` (valid settings from `binaSkemaTetapanHadir` with generated bounds: code length, rotation, grace, limits), `arbMula` (epoch ms across years, incl. DST-change instants), `arbSelang` (offset ms from `mula`, including 0, exact window edges and ±1 ms), `arbZon` (as Tempah), `arbAcak` (deterministic `acak` from a seed), `arbAhli` (users with roles), `arbOperasi` (daftar | tutup | tanda | maju-masa over a small pool of people, codes and times so collisions are frequent), `arbKodTaip` (digits, wrong digits, wrong length, non-digits). Tests never assert default numbers; limits come from the generated settings.

1. **P1** For all settings, `mula` and clock times, a kod whose window is older than `n − grace` is never accepted, and a window `> n` is never accepted. Validates R6, R7. Generators: `arbSetelan`, `arbMula`, `arbSelang`, window offsets.
2. **P2** For all settings and clock times while the sesi is open, the stored kod of the current window is accepted, and with `grace = 1` the stored kod of window `n−1` is accepted too (and with `grace = 0` it is not). Validates R6, R7. Generators: `arbSetelan`, `arbMula`, `arbSelang`.
3. **P3** For all `mula`, rotation seconds and times: `indeksTetingkap` is `null` before `mula`, equals the integer formula, is non-decreasing in time, increases by exactly 1 across each window edge, and is identical for every `zonMasa` of the organisation and every DST day; `mulaTetingkap(n) ≤ sekarang < mulaTetingkap(n+1)`; `bakiMs` is in `(0, rotation]`. Validates R4, R6. Generators: `arbMula`, `arbSelang`, `arbSetelan`, `arbZon`.
4. **P4** For all code lengths and `acak` seeds, `janaKod` returns exactly `panjang` characters, all digits (leading zeros kept), never a value in `elak`; and for all sequences of windows created in any order, no two adjacent windows of one sesi hold the same kod. Validates R6. Generators: `arbSetelan`, `arbAcak`, permutations of window indexes.
5. **P5** For all N in 2…8 concurrent readers (projector and check-in mixed, two connections to one file DB) of a window with no code yet, every reader gets the same kod and the table holds one row for (sesi, window). Validates R6. Generators: N (`fc.integer`), `arbAcak`; few runs, file DB in a temp folder.
6. **P6** For all sequences of check-ins, manual marks and closes by any members, the table holds at most one kehadiran per (sesi, pengguna), the first row's `pada` and `status` never change, and the count x equals the number of distinct expected people marked. Validates R7, R5. Generators: `arbOperasi`, `arbAhli`; reference model of a map person → first row.
7. **P7** For all N in 2…8 simultaneous check-ins by one person (two connections to one file DB, valid code), exactly one row exists and every call returns `ok` or `sudahHadir` with the same `pada`. Validates R7. Generators: N, `arbSetelan`; few runs.
8. **P8** For all sesi that are closed (manually or by length) or not yet open, every `daftarMasuk` returns `sesiDitutup` or `belumMula`, creates no kehadiran, and the stored codes of a closed sesi are gone. Validates R2, R6, R7. Generators: `arbSetelan`, `arbSelang` (before `mula`, past the planned length), `arbOperasi`.
9. **P9** For all limits `L` and sequences of wrong codes by one person, once `L` wrong attempts are counted every attempt inside the lockout returns `terkunci` without comparing (a correct code is refused too, and the code source is never read), the lockout audit entry is written exactly once, another person or another sesi is not affected, and after the lockout ends the person may try again. Validates R8. Generators: `arbSetelan`, `arbKodTaip`, `arbSelang`.
10. **P10** For all expected lists, kehadiran sets (with extras) and sizes: `peratus` is `null` iff `y = 0`, otherwise equals `100 × |expected ∩ present| / |expected|` and lies in 0…100; adding extras never changes x, y or the percentage; `hadir + lewat + absent = y`. Validates R5, R13. Generators: `arbAhli`, subsets, extras outside the list.
11. **P11** For all pairs of organisations A and B and any service call made as A, no row of B is read, changed or returned, B's rows are byte-identical afterwards (including `kod_tetingkap` and `cubaan_kod`), and a sesi or kehadiran id of B behaves as `tidakDijumpai`. Validates R1, R3. Generators: two org fixtures, `arbOperasi`, ids drawn from the other org.
12. **P12** For all operations, no audit row contains a kod ever stored for that sesi: no key named `kod`, and no scalar of `butiran` or `sasaran` equal to a code (codes of 8+ digits are also searched as substrings of the serialised row). Validates R6, R7, R8. Generators: `arbOperasi`, `arbKodTaip`, `arbAcak` with long codes.
13. **P13** For all candidate settings and bounds, `binaSkemaTetapanHadir` accepts iff the R3 rules hold (independent predicate in the test); the defaults of `konfig.json` pass; and for all setting changes after `bukaSesi`, the sesi row, its codes and its kehadiran are unchanged and the sesi keeps its copied rotation, grace and limits. Validates R3. Generators: `fc.record` with boundary integers, duplicate or empty type lists, `arbSetelan` pairs.
14. **P14** For all membership or role changes after `bukaSesi`, the expected list is unchanged; a check-in by a member off the list is an extra (`dijangka = false`) counted in neither x nor y; a non-member is refused. Validates R5. Generators: `arbAhli`, role changes, `arbOperasi`.
15. **P15** (P10) For all roles, actions and `pemilik` flags, `boleh` allows an action iff the R10 table says so, and each service entry point refuses a disallowed role with `RalatAkses`. Validates R10. Generators: `fc.constantFrom(peranan)`, actions, booleans.
16. **P16** (P10) For all manual marks: accepted only for an expected person or a member, only while open or within `hariTandaManual` days after `tamat`; follows the uniqueness rule; undo deletes only a manual row. Validates R10, R7. Generators: `arbOperasi`, `arbSelang`, `arbAhli`.
17. **P17** (P11) For all strings the CSV cell never starts with `=`, `+`, `-` or `@`, and rows of titles and names round-trip through a CSV parser (the shared `janaCsv`). Validates R13. Generators: `fc.string` plus prefixed variants.
18. **P18** (P11) For all slugs and sesi ids, `urlDaftarMasuk` is `<origin>/o/<slug>/hadir/<id>` with no query, no fragment and no kod; the QR matrix decodes to that URL. Validates R9. Generators: `fc.stringMatching` slugs and ids, `arbAcak` codes that must not appear.
19. **P19** (P11) For all periods, zones and sesi sets, per-person counts include only sesi they were expected in, exclude `dibuka` sesi from the percentage, and a sesi belongs to the local day of `mula` cut at local midnight. Validates R13, R4. Generators: `arbZon`, `arbOperasi`, date ranges.

## Decisions the owner should know
1. **Table name.** `sesi_hadir`, because teras already has a table `sesi` (login session). The word "sesi" in the UI and specs is unchanged.
   Recorded: D36, D42. Built: `apps/hadir/src/db/skema.ts` (`sesiHadir`, table `sesi_hadir`). Rollback: D36 and D42 revert the spec and the P9-10 commit; the app now holds seeded data, so a rename after that needs a new migration.
2. **Late threshold is copied onto the sesi too.** R3 lists five copied values, but its sentence "a later settings change SHALL apply to new sesi only" would be broken if `lewat` changed mid-sesi. Copying a sixth column is the smallest way to keep it true.
   Recorded: no D record states the reason (D46 only says "the six settings"; to be closed by D76). Built: `lewat_minit` in `db/skema.ts`, copied in `servis/sesi.ts` `bukaSesi`, read by `domain/status.ts` `statusKehadiran`. Rollback: none written; dropping the column needs a new migration and `statusKehadiran` would then read the live setting.
3. **Requirements gap: `hariTandaManual`.** R10 refers to a "manual-mark days" setting in R3, but R3's list omits it. The design adds it (read at mark time, not copied). `requirements.md` R3 lists it since P9-3.
   Recorded: D61 (read at call time, not copied); D43 covers the settings schema in general. Built: `tetapan/skema.ts` (`hariTandaManual`), `servis/kehadiranManual.ts` (reads `bacaTetapanHadir` per call), `domain/manual.ts` `dalamTempohManual`. Rollback: D61 reverts P9-38; the setting key stays in the schema.
4. **Auto-close is lazy.** A sesi past its length is treated as closed on every request and swept on the next write or list load. No timer or cron. The closed-at instant is the planned end, not the sweep time.
   Recorded: D46 (one close routine, `tamat` = planned end), D48 and D47 (check-in and projector close lazily), D63 (read paths such as "my attendance" never close). Built: `servis/sesiTutup.ts` (`tutupLuputSatu`, `tutupLuput`), called by `servis/sesiBaca.ts` `senaraiSesi`, `denyut.ts` and `daftarMasuk.ts`. The seed does not call `tutupLuput`; it closes its sesi with `tutupSesi`. Rollback: D46 reverts P9-15.
5. **Already marked wins over a wrong code.** A person who is already marked and then types a wrong code gets "already marked" (not a wrong-attempt count), since nothing about the code is revealed.
   Recorded: D48 shows the step order but gives no reason; no D record states it as a decision (to be closed by D76). Built: `servis/daftarMasuk.ts` (the already-marked check, line 98, runs before the lockout and compare steps). Rollback: none written; moving the check after the lockout step would make an already-marked person count wrong attempts.
6. **P9 was not deployable publicly** (in P9 any member could open the projector endpoint and read the code; roles were to arrive in P10). Now: roles are built, so that reason is gone. `domain/izin.ts` holds the R10 table and `servis/akses.ts` wraps teras `pastikanDibenarkan`. `bacaDenyut` needs `paparKod` (pentadbir any, staf own, pengguna never) and refuses before reading the sesi. Hadir is still not deployed, for a different reason: the image and deploy files have no Hadir entries yet (task 22, build phase P12).
   Recorded: D36 (original gate), D60 (roles close the gap). Built: `apps/hadir/src/domain/izin.ts`, `servis/akses.ts`, `servis/denyut.ts`. Rollback: D60 reverts P9-36/37 and returns to members-only checks; do not deploy in that state.
7. **Touches Tempah.** Seven moves (table above) edit `apps/tempah`. They are small, tested, and each is its own commit; the first three and the UI/shell ones are needed in P9. All seven are done. Hadir also caused further moves that the table does not list (shell files, auth config, settings and form helpers, report period and CSV response helpers, QR test helper); they are in D37, D42, D43, D44, D45, D54, D55, D57, D65, D71, D72, D73, D75.
   Recorded: D36 (policy), D38 (`hasil`), D39 (`qr`), D40 (panels), D41 (layout, bar, nav), D59 (`pastikanDibenarkan`), D69 (`waktu/zon`), D70 (`csv`). Built: `packages/teras/src/{hasil,qr,csv,akses}.ts` and `waktu/zon.ts`; `packages/ui/src/kerangka/PanelTidakTersedia.tsx`, `PanelTiadaAkses.tsx`; `packages/aplikasi/src/keputusanLayout.ts`, `kulit/BarRangkaApp.tsx`, `kulit/NavRangkaApp.tsx`. Rollback: each record says to revert its own commit.
8. **Projector full width** needed a `lebarPenuh` option on the shared `KerangkaAplikasi` (P10); the 960 px cap in R11 otherwise applies to every page. Now: built in task 28. `KerangkaAplikasi` takes `lebarPenuh`, `LayoutOrganisasiApp` passes it on, and Hadir uses two route groups: `o/[slug]/(biasa)/` (capped) and `o/[slug]/(penuh)/sesi/[id]/paparan/` (full width), because a layout persists across client navigation.
   Recorded: D67. Built: `packages/ui/src/kerangka/KerangkaAplikasi.tsx`, `packages/aplikasi/src/kulit/LayoutOrganisasiApp.tsx`, `apps/hadir/src/kerangka/LayoutHadir.tsx`, `o/[slug]/(penuh)/layout.tsx`. Rollback: D67 reverts P9-48; moving the pages out of the route groups restores one layout and URLs do not change.
9. **Ports and deploy.** Dev port is the next free one after Tempah's 3101 (the generator decides). The image must copy `apps/hadir/drizzle` and set `RANGKA_MIGRASI_HADIR_DIR`; deploy is done in build phase P12, together with Tempah's deploy task 13. Now: the port is 3102 and the app reads `RANGKA_MIGRASI_HADIR_DIR` (default `apps/hadir/drizzle`); the `Dockerfile` and `deploy/` still have no Hadir entries (task 22 open).
   Recorded: D37 (port 3102), D36 (deploy waits for P12). Built: `apps/hadir/package.json` (`next dev -p 3102`), `konfig.json` `auth.urlAsasLalai`, `src/lib/pelayan.ts`. Rollback: D37 reverts P9-4; the deploy part has nothing built to roll back.
10. **Audit time.** Teras `catatAudit` stamps `new Date()` itself, so audit times in the seed are real time, not the injected clock. Sesi and kehadiran times use the injected `sekarang`.
   Recorded: no D record (the note is in the comment of `benih/benih.ts` and the design only; to be closed by D76). Built: `packages/teras/src/audit.ts` (`pada: new Date()`), `apps/hadir/src/benih/benih.ts`. Rollback: none written; making `catatAudit` take a clock would change a teras signature used by both apps.
