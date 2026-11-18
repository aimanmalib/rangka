# Design — tempah (App A: facility booking)

Source of truth: `requirements.md` in this folder. "Phase P6/P7/P8" are build phases; "P1…P16" below are correctness properties.
The design reuses the teras DB, `catatAudit`, `bacaTetapan`, `pastikanPeranan`, `organisasiIkutSlug` and the `@rangka/ui` shell unchanged.

## Layout (`apps/tempah`, created by `pnpm rangka baharu tempah`)
```
package.json, tsconfig.json, next.config.ts, next-env.d.ts, public/ikon/   from the template; package.json gains drizzle-orm, @libsql/client, zod, fast-check 4.10.2 (dev), drizzle-kit (dev), tsx (dev)
konfig.json              template config; `tetapan.tempah` = the ONE defaults file for Tempah settings (R3)
benih.json               fictional demo data: sumber + tempahan for one organisation (phase P6)
drizzle.config.ts        drizzle-kit: schema src/db/skema.ts, out ./drizzle
drizzle/                 Tempah migrations: 0000 tables, 0001 overlap triggers (custom SQL)
mesej/{ms,en}.json       namespaces `tempah.*` (screens), `status.*`, `ralat.tempah.*`
src/konfig.ts            template: muatKonfig(konfig.json); also parses `tetapan.tempah` with skemaTetapanTempah (fails loudly)
src/proxy.ts, src/i18n/  template: next-intl routing, request.ts merges teras + app messages
src/app/[locale]/        thin template layout.tsx, page.tsx (landing), not-found.tsx over @rangka/aplikasi/kulit (styles: kulit.module.css); src/kerangka/ template language toggle
src/db/skema.ts          Drizzle tables: sumber, tempahan, tetapanTempah
src/db/sedia.ts          sediaDb(url): sambungDb + teras migrations + Tempah migrations (own journal table)
src/db/ujian.ts          dbUjianTempah(): dbUjian() from teras + Tempah migrations (tests only)
src/domain/              PURE functions, no DB, no Next, no clock reads (time is a parameter)
  waktu.ts               local date/time <-> UTC instant for an IANA zone (Intl only), nonexistent/repeated local times
  slot.ts                janaSlot(), keadaanSlot()
  bertindih.ts           bertindih(), statusMenyekat, cariKonflik()
  had.ts                 semakHad(): length, days-ahead, past, boundary, opening-hours rules
  status.ts              peralihanSah(), perluSemakBertindih()
  izin.ts                permission matrix per role (phase P7)
  penggunaan.ts, csv.ts  utilisation maths, CSV cell guard (phase P8)
src/tetapan/skema.ts     zod skemaTetapanTempah + type + `tetapanTempahLalai` (from konfig.json)
src/servis/              service layer: takes (db, params incl. `sekarang`), returns discriminated results, appends audit
  tetapan.ts             bacaTetapanTempah, simpanTetapanTempah
  sumber.ts              senaraiSumber, ciptaSumber, kemaskiniSumber (rename, type, active flag)
  tempahan.ts            buatTempahan, ubahStatus, senaraiTempahanHari, senaraiTempahanSaya
  laporan.ts             report + CSV export (phase P8)
src/benih/jalan.ts       `pnpm --filter @rangka/tempah seed`; src/benih/benih.ts = idempotent semaiTempah(db, data)
src/ujian/               penjana.ts (shared fast-check generators), fixture.ts (settings, org, users, sumber helpers)
src/lib/pelayan.ts       server-only: dapatDb() singleton (RANGKA_DB_URL, RANGKA_MIGRASI_DIR for teras, RANGKA_MIGRASI_TEMPAH_DIR)
src/komponen/            GridSlot.tsx, JaluTarikh.tsx (date strip), TapisJenis.tsx; CSS modules with tokens only
src/app/[locale]/o/[slug]/page.tsx   day grid (read-only in P6; selection + confirm in P7)
src/app/[locale]/o/[slug]/{tetapan,laporan,sumber/[id]/cetak}/   phases P7 / P8
```
Shared code that must move: `apps/laman/src/lib/tarikh.ts` (`tarikhDiZon`, `tambahHari`) is needed here too, so it moves to
`packages/teras/src/waktu/tarikh.ts` (exported from `@rangka/teras`, browser-safe) and laman imports it from there. No copy.
In phase P7 the session/auth glue now in `apps/laman/src/lib/{pelayan,konteksOrg}.ts` and the sign-in form must also move to a shared
package (see Decisions below). Phase P6 does not need them: the grid page reads no session.

## Database wiring
- Tempah uses the teras `Db` type (`@rangka/teras/pelayan`). Its tables are passed to `db.select/insert/update/run`; `db.query.*` only knows teras tables, so Tempah code does not use it.
- `sediaDb(url)` = `sambungDb` → `migrasiDb(db, <teras drizzle folder>)` → drizzle `migrate(db, { migrationsFolder: <tempah drizzle>, migrationsTable: "__drizzle_migrations_tempah" })`.
  Teras migrations always run first; the two journals never see each other's files. Folders come from `RANGKA_MIGRASI_DIR` (teras, same variable laman uses) and `RANGKA_MIGRASI_TEMPAH_DIR`, with repo-relative defaults like `apps/laman/src/lib/pelayan.ts`.
  Deploy impact: the container image must also copy `apps/tempah/drizzle` (task in phase P6).
- Tests: `dbUjianTempah()` = teras `dbUjian()` + the Tempah migrations on the same in-memory DB. Concurrency tests (P10) use a temp file DB and two `sambungDb` connections, because one connection serialises calls trivially.
- Root `vitest.config.ts` gains an `apps/tempah` project (`@` alias to `apps/tempah/src`, include `src/**/*.test.ts`), like the `laman` project. Root `seed` runs the teras seed, then the Tempah seed.

## Day grid page, phase P6 (`/[locale]/o/[slug]`, server component, no session)
Query params: `tarikh=YYYY-MM-DD` (default: today in the org zone via `tarikhDiZon`; invalid or outside the days-ahead range → today), `jenis=<kunci>` (type filter, R8), `sumber=<id>` (single-sumber view, used by the P8 QR).
Steps: `organisasiIkutSlug` (null → `notFound`) → `bacaTetapan` + `bacaTetapanTempah` → active sumber (filtered) → `janaSlot` once (hours are org-wide) → `senaraiTempahanHari` (blocking rows overlapping the local day, `mula, tamat, sumber_id, tajuk` only, never the booker) → `keadaanSlot` per cell.
Cell states: `bebas`, `diambil` (title, or the translated "booked" label), `tidakBoleh`; each with a text label, never colour alone. Closed day → `KeadaanKosong`. The grid scrolls sideways inside its own container. Selection, confirm and conflict marking are phase P7.

## Data model (`src/db/skema.ts`; timestamps are integer epoch ms, like teras `timestamp_ms`)
`sumber`
| column | type | note |
|---|---|---|
| id | text PK | stable, never reused |
| organisasi_id | text NOT NULL → organisasi.id | ON DELETE RESTRICT |
| nama_ms, nama_en | text NOT NULL | R2 |
| jenis | text NOT NULL | a `kunci` from `jenisSumber` in Tempah settings; not a FK (list is JSON) |
| kapasiti | integer NULL | CHECK null or > 0 |
| aktif | integer boolean NOT NULL | deactivate instead of delete |
| dicipta_pada, dikemas_kini_pada | integer NOT NULL | |
Indexes: UNIQUE (organisasi_id, id) (target of the composite FK below); (organisasi_id, aktif).

`tempahan`
| column | type | note |
|---|---|---|
| id | text PK | |
| organisasi_id, sumber_id | text NOT NULL | composite FK (organisasi_id, sumber_id) → sumber(organisasi_id, id) RESTRICT: a tempahan cannot point at another organisation's sumber |
| pengguna_id | text NOT NULL → pengguna.id | booker |
| mula, tamat | integer NOT NULL | UTC instants; CHECK tamat > mula (R4). No local date is stored |
| tajuk, catatan | text NULL | |
| status | text NOT NULL | `menunggu` · `diluluskan` · `ditolak` · `dibatalkan`; CHECK in that set |
| sebab_tolak | text NULL | reason, set on reject |
| diputuskan_oleh | text NULL | actor of the last status change |
| dicipta_pada, dikemas_kini_pada | integer NOT NULL | |
Indexes: (organisasi_id, sumber_id, mula) serves the overlap check and the day grid; (organisasi_id, pengguna_id, mula) for "my tempahan"; (organisasi_id, status, mula) for the approval queue and the report.
Blocking statuses are one TS constant `statusMenyekat = ["menunggu","diluluskan"]`; SQL receives it as bound parameters.
Backstop (migration 0001): `BEFORE INSERT` and `BEFORE UPDATE OF status` triggers on `tempahan` call `RAISE(ABORT,'tempah.bertindih')` when the new row blocks and an overlapping blocking row exists for the same sumber. SQLite cannot express an exclusion constraint, so this keeps any writer (seed, scripts, a future bug) from breaking P1.

`tetapan_tempah`: `organisasi_id` text PK → organisasi.id (CASCADE), `data` JSON, `dikemas_kini_pada`.
Audit: reuse teras `audit`. Actions: `sumber.cipta|kemaskini|nyahaktif|aktif`, `tempahan.cipta|lulus|tolak|batal`, `tetapan.tempah.simpan`, `laporan.eksport`.
`sasaran` is `sumber:<id>` / `tempahan:<id>`. `butiran` holds changed values; status changes hold `{ daripada, kepada, sebab? }`.

## Settings schema and defaults (R3)
Storage decision: a separate table `tetapan_tempah`, not a key in teras `tetapan.data`. Reason: teras `simpanTetapan` parses with a
`z.object` that strips unknown keys and rewrites the whole row, and `bacaTetapan` only reads keys of `tetapanLalai`. A `tempah` key
would be deleted the next time any pentadbir saves skeleton settings. `tetapan` has one row per organisation (PK), so a second row is impossible.
```
skemaTetapanTempah = {
  panjangSlotMinit: int > 0, 60 % v === 0 || v % 60 === 0        // ralat.tempah.tetapan.panjangSlot
  panjangMaksMinit: int > 0, multiple of panjangSlotMinit         // ralat.tempah.tetapan.panjangMaks
  hariKeHadapan:    int >= 0                                      // ralat.tempah.tetapan.hariKeHadapan
  perluKelulusan:   boolean                                       // ralat.tempah.tetapan.perluKelulusan
  jenisSumber: [{ kunci: slug a-z0-9-, unique; label: { ms, en } non-empty }], min 1   // ralat.tempah.tetapan.jenis
}
```
Defaults: `konfig.json` → `tetapan.tempah` (initial slot 30, max 120, 30 days ahead, approval on, types bilik, makmal, dewan, peralatan;
all editable). `src/tetapan/skema.ts` parses it at load. `bacaTetapanTempah` parses `{...lalai, ...stored}` and falls back to defaults if the
result is invalid (cross-field rule, so no per-key merge). `simpanTetapanTempah` mirrors teras `simpanTetapan`: `pastikanPeranan(pentadbir)`, validate,
upsert and `catatAudit` in one transaction, no audit when nothing changed. The sumber list (R3 "list of sumber") is the `sumber` table, edited on the same screen (R12).

## Module boundaries
- `domain/*`: pure, deterministic, take `sekarang: Date`/numbers/strings, return values or `{ kunci, param }` errors. Unit and property tested without a DB.
- `servis/*`: only place that touches the DB. Reads org settings through teras `bacaTetapan` (zone, `waktuOperasi`) and `bacaTetapanTempah`.
  Every function takes `organisasiId` and puts it in every WHERE clause. Service errors are values (`{ ok:false, ralat:{kunci,param} }`), except `RalatAkses` from teras.
- `app/**`: resolves `slug` with `organisasiIkutSlug`, calls services, formats times in the org zone, translates keys. No business rule lives in a page.
- Time (`waktu.ts`, `Intl` only, no new library): `ofsetZon(zon, instan)` from `formatToParts` (hourCycle h23); `tempatanKeUtc(tarikh, minitHari, zon)` tries the
  offsets of the day before and after, keeps the candidates whose local reading equals the request: none → `null` (nonexistent, no slot), two → the earlier instant
  (a repeated time is identified by its UTC instant). `janaSlot` steps local wall-clock minutes from `buka` by the slot length, converts start and end, and offers a slot
  only if both exist, `tamat - mula` equals the slot length, and `mula >= previous tamat`. So slots never overlap even on DST days (R4, R5). It returns every slot inside opening hours
  with `boleh=false` for past or beyond days-ahead; `keadaanSlot` maps to `bebas | diambil | tidakBoleh` (R5). A closed weekday (`null`) returns `[]`.
- Weekday comes from the local calendar date, mapped to teras `hariMinggu` (`isn…aha`).

## Atomic booking algorithm (R6, R7)
`buatTempahan(db, { organisasiId, aktorId, sumberId, tarikh, mulaSlot, tamatSlot, tajuk?, catatan?, sekarang })`
1. `pastikanPeranan(pentadbir|staf)` (server check from phase P6; matrix and UI hiding in P7).
2. Read org settings, Tempah settings, and the sumber `WHERE id=? AND organisasi_id=? AND aktif`. None → `ralat.tempah.tidakDijumpai`.
3. Pure checks: `tempatanKeUtc` for both ends (null → `masaTidakSah`); a range whose real length (`tamat - mula`) differs from its wall-clock length (it crosses a clock change, so it holds a slot `janaSlot` never offers) is also `masaTidakSah` (`julatTanpaUbahJam`); then `semakHad` (first violated rule wins). Status = `perluKelulusan ? menunggu : diluluskan`.
4. One write transaction (`db.transaction`, libsql mode `write` = BEGIN IMMEDIATE) containing:
   `INSERT INTO tempahan (...) SELECT :id,:org,:sumber,:user,:mula,:tamat,:tajuk,:catatan,:status,:now,:now WHERE NOT EXISTS (SELECT 1 FROM tempahan WHERE organisasi_id=:org AND sumber_id=:sumber AND status IN (:menunggu,:diluluskan) AND mula < :tamat AND :mula < tamat)`
   then, if `rowsAffected = 1`, `catatAudit` in the same transaction. If `rowsAffected = 0`, select the clashing row's `mula, tamat` (no booker data) and return `ralat.tempah.bertindih`; nothing was written.
5. Why atomic: SQLite allows one writer at a time. BEGIN IMMEDIATE takes the database write lock before any statement, and the NOT EXISTS subquery and the insert run inside one statement under that lock.
   A competing writer, in this connection, another connection, or another Next process on the same file, waits (busy timeout) and then sees the committed row. There is no gap between check and write.
   The audit row commits or rolls back with the booking. The triggers are a second layer. The connection helper sets `PRAGMA busy_timeout`; SQLITE_BUSY after the timeout becomes `ralat.tempah.sibuk`.
`ubahStatus` is the same shape: `UPDATE tempahan SET status=:baru,... WHERE id=:id AND organisasi_id=:org AND status=:lama AND mula > :now` (+ the NOT EXISTS clause when `perluSemakBertindih(lama,baru)`); 0 rows → re-read to return `tidakDijumpai`, `status.sudahBerubah` or `batalSudahMula`.

## Error keys (`ralat.tempah.*`, params in braces; teras `ralat.tiadaAkses` is reused for access)
`tidakDijumpai` · `tarikhTidakSah` · `masaTidakSah` (nonexistent local time) · `hariTutup` · `sempadanSlot` · `julatSongsang` · `luarWaktuOperasi` ·
`panjangMaks {had}` · `hariKeHadapan {had}` · `masaLepas` · `bertindih {mula,tamat}` · `sibuk` · `status.tidakSah` · `status.sudahBerubah` · `batalSudahMula` ·
`tetapan.{panjangSlot,panjangMaks,hariKeHadapan,perluKelulusan,jenis,jenisDiguna}` · `sumber.{nama,jenis,kapasiti}`.
`had` values come from settings. UI formats `bertindih` instants in the org zone. Keys exist in both `mesej` files (semak-i18n).

## Correctness properties
Generators live in `src/ujian/penjana.ts` and are shared. Base ones: `arbZon` (Asia/Kuala_Lumpur, UTC, America/New_York, Europe/London, Australia/Lord_Howe),
`arbTarikh` (dates incl. DST-change days), `arbWaktuOperasi` (7 days, each `null` or `buka<tutup`), `arbTetapanTempah` (valid, via the schema rules),
`arbJulat` (start index and length in slots), `arbStatus`, `arbOperasi` (cipta | lulus | tolak | batal over a small pool of sumber and slot indexes so collisions are frequent).
No test asserts a default number; limits come from the generated settings.

1. **P1** For all organisations, settings and sequences of create, approve, reject and cancel operations, after every step no two blocking tempahan of the same sumber overlap, and the service accepts an operation iff a reference model of intervals accepts it. Validates R6, R7, R9. Generators: `arbTetapanTempah`, `arbOperasi` sequences (`fc.commands`), `arbJulat`.
2. **P2** For all sumber, slot-aligned ranges A and a range B that starts exactly where A ends (or ends where A starts), if A is blocking then B is accepted. Validates R7. Generators: `arbTetapanTempah`, `arbJulat`, `arbTarikh`.
3. **P3** For all pairs of intervals with `mula < tamat`, `bertindih(a,b) === bertindih(b,a)` and equals `a.mula < b.tamat && b.mula < a.tamat`; touching ends do not overlap; an interval overlaps itself. Validates R7. Generators: integer pairs (`fc.tuple` of ordered ints), including shared end points.
4. **P4** For all zones, dates, opening hours and slot lengths, every slot from `janaSlot` lies inside `[buka, tutup]` local, starts at `buka + k·panjang`, has length `panjang`, slots are sorted and pairwise non-overlapping, none starts in a nonexistent local time, and a `null` weekday gives `[]`. Validates R4, R5. Generators: `arbZon`, `arbTarikh`, `arbWaktuOperasi`, `arbTetapanTempah`.
5. **P5** For all tempahan with status `ditolak` or `dibatalkan`, a new tempahan on the same range is accepted; for all ranges with a `menunggu` or `diluluskan` tempahan it is refused; `statusMenyekat` is exactly those two. Validates R7, R9. Generators: `arbStatus`, `arbJulat`.
6. **P6** For all settings and requests that break one limit (length above max, date beyond days ahead, start in the past, off boundary, `tamat <= mula`, outside hours), `buatTempahan` returns `ok:false`, writes no row, the error key is the key of that rule, and `param.had` equals the settings value. Validates R6, R3. Generators: `arbTetapanTempah`, `arbJulat` with out-of-limit offsets, `sekarang` instants.
7. **P7** For all zones and local dates/times, `tempatanKeUtc` then local reading returns the same date and time, or `null` when the time does not exist; for every slot start, UTC → local → UTC returns the same instant; changing zone never changes the stored instants. Validates R4. Generators: `arbZon`, `arbTarikh`, minutes of day (0–1439).
8. **P8** For all pairs of organisations A and B and any service call made as A, no row of B is read, changed or returned, B's rows are byte-identical afterwards, and a sumber or tempahan id of B behaves as `tidakDijumpai` for A. Validates R1, R3. Generators: two org fixtures, `arbOperasi`, ids drawn from the other org.
9. **P9** For all sequences of status changes, only the edges `menunggu→diluluskan|ditolak|dibatalkan` and `diluluskan→dibatalkan` succeed; `ditolak`, `dibatalkan` and tempahan with `mula <= sekarang` never change; each success appends one audit entry with the old and new status; `perluSemakBertindih` is false on every legal edge. Validates R9, R7. Generators: `arbStatus` pairs, `arbOperasi`, `sekarang`.
10. **P10** For all N in 2…8 simultaneous `buatTempahan` calls on two connections to one file DB with pairwise overlapping ranges on the same sumber, exactly one returns `ok`, the others return `bertindih`, and the table holds one blocking row. Validates R6. Generators: `arbJulat` (overlapping set), N (`fc.integer`); few runs, file DB in a temp folder.
11. **P11** For all candidate settings objects, `skemaTetapanTempah` accepts iff the R3 rules hold (checked by an independent predicate in the test); the defaults in `konfig.json` pass. Validates R3. Generators: `fc.record` with boundary integers, strings, empty or duplicate type lists.
12. **P12** For all stored tempahan and all valid settings or `zonMasa` changes, the tempahan rows (`mula`, `tamat`, `status`) are unchanged. Validates R3, R4. Generators: `arbTetapanTempah`, `arbZon`, `arbOperasi`.
13. **P13** (phase P7) For all roles, actions and ownership flags, `izin` allows an action iff the R10 table says so, and each service entry point refuses a disallowed role with `RalatAkses`. Validates R10. Generators: `fc.constantFrom(peranan)`, actions, boolean `pemilik`.
14. **P14** (phase P8) For all strings, the CSV cell never starts with `=`, `+`, `-` or `@`, the original text is still present, and quoting round-trips through a CSV parser. Validates R13. Generators: `fc.string` plus prefixed variants.
15. **P15** (phase P8) For all period ranges, zones and tempahan sets, used minutes equal the sum of intersections of `diluluskan` tempahan with the period cut at local midnight; other statuses add nothing; closed days add no available minutes; utilisation is within 0–100 when tempahan lie inside opening hours. Validates R13. Generators: `arbZon`, `arbWaktuOperasi`, `arbStatus`, date ranges.
16. **P16** (phase P8) For all slugs and sumber ids, the QR URL is the organisation-scoped day-view URL for that sumber and contains no query key other than the sumber. Validates R14. Generators: `fc.stringMatching` slugs and ids.

## Decisions the owner should know
1. Tempah settings live in `tetapan_tempah` (reason above). The sumber list is the `sumber` table, not a JSON list, because tempahan reference sumber by id and sumber are never hard-deleted.
2. DB-level triggers back up the atomic insert. Cost: two custom SQL statements in migration 0001.
3. The phase P6 grid is read-only and shows no booker names. R10 sign-in is P7, so the page must not be deployed publicly before then.
4. `ubahStatus` (core transition) lands in P6 because P1 needs it; approval screens and permissions follow in P7.
5. R12 says the existing settings screen gains a Tempah section, but that screen is in `apps/laman` and Tempah is a separate app. The Tempah section is `apps/tempah/.../o/[slug]/tetapan`, linked from laman, and laman is not changed.
6. Laman signs in with its own better-auth cookie (`namaKuki: "laman"`) on its own origin, so Tempah needs its own auth instance on the same DB and its own `/masuk`. The shared server glue and sign-in form are extracted from laman in P7 (touches laman).
7. Both apps open one SQLite file. Separate migration journals keep them apart. This holds on one host and volume. A network filesystem or two hosts would not be safe.
