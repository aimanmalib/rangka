# Design — rangka-teras

Written from `requirements.md` of this folder and from the code as it stands on 2026-12-01. "R<n>" names a requirement of that file.
Where an older draft and the code disagreed, the code was followed.

## Layout
```
package.json  pnpm-workspace.yaml  tsconfig.base.json  biome.json  vitest.config.ts      root tooling (R1)
scripts/      gerbang-ujian.sh, semak-i18n.mjs, asal-usul.mjs, peratus-rangka.mjs, xray-bersama.mjs, kait/   (R1, R2, R10)
packages/teras        core. Browser-safe entry "." (src/index.ts) and server-only entry "./pelayan" (src/pelayan.ts)
  tetapan.lalai.json  defaults of the organisation settings; benih.json = seed data; drizzle/ = migrations (0000 skeleton, 0001_demo)
  src/db/             skema.ts (Drizzle tables), sambung.ts (connection, migrasiDb), kunciTulis.ts (write queue), ujian.ts (test DB, fixtures)
  src/auth/           ciptaAuth.ts (better-auth), pengawal.ts (organisasiIkutSlug, pengawalPeranan), organisasiPengguna.ts
  src/{peranan,akses,audit,i18n}.ts   roles and slugSah, RalatAkses and checks, audit insert/read, locales
  src/tetapan/        skema.ts (schema + defaults), servis.ts (bacaTetapan, simpanTetapan), aplikasi.ts (helpers for app settings)
  src/benih/          benih.ts (idempotent semai), jalan.ts (CLI of `pnpm --filter @rangka/teras seed`)
  src/{hasil,borang,qr,csv,teks,url}.ts, src/waktu/    pure helpers shared by Tempah and Hadir
  src/demo/           demo tenants (spec `demo`)
packages/ui           tokens.css, src/komponen (form, table, states, calendar), src/kerangka (shell, panels, icons, theme)
packages/aplikasi     glue for every app: konfig.ts, navigasi.ts, keputusanLayout.ts, proxy.ts, auth.ts, pelayan.ts, konteksOrg.ts,
                      mesej.ts, kulit/ (layouts, bar, nav, toggle), masuk/ (sign-in form), akaun/, xray/, meta/, demo/
packages/penjana      bin/rangka.mjs, src/penjana.mjs (pure), src/fail.mjs (files), templat/ (*.templat), konfig.json, mesej/
packages/mcp-rangka   src/pelayan.ts (server), src/alat/ (four tools), src/hasil.ts, src/akar.ts
packages/state        empty folder, no code
apps/laman            Rangka site: landing, /masuk, /o/<slug> dashboard, /o/<slug>/tetapan, /komponen, /api/auth
.kiro/                steering, specs, agents/rangka.json, hooks/, settings/mcp.json
```
Source files stay under 600 lines (the steering limit); most are far smaller.

## Which part satisfies which requirement
| Part | Where | Satisfies |
|---|---|---|
| Workspace, strict TypeScript, vitest projects, Biome, gate | root files, `scripts/gerbang-ujian.sh` | R1 |
| Agent and IDE hooks | `.kiro/agents/rangka.json`, `.kiro/hooks/`, `scripts/kait/` | R1 |
| Locales and message merge | `teras/src/i18n.ts`, `aplikasi/src/mesej.ts`, `semak-i18n.mjs`, `kulit/TogolBahasaApp.tsx` | R2 |
| Tenancy tables and lookup | `teras/src/db/skema.ts`, `auth/pengawal.ts`, `aplikasi/src/konteksOrg.ts` | R3 |
| Roles, access errors, sign-in, sign-up lock | `teras/src/akses.ts`, `auth/ciptaAuth.ts`, `aplikasi/src/{auth,pelayan,keputusanLayout,proxy}.ts`, `masuk/` | R3, R4 |
| Settings schema, service, screen | `teras/src/tetapan/`, `apps/laman/.../tetapan/`, `aplikasi/src/konfig.ts` | R5 |
| Audit | `teras/src/audit.ts`, `SenaraiAudit.tsx` in laman | R6 |
| Tokens, components, shell, theme, PWA, navigation | `packages/ui`, `aplikasi/src/{konfig,navigasi}.ts`, `kulit/` | R7 |
| Generator and MCP server | `packages/penjana`, `packages/mcp-rangka` | R8 |
| Seed | `teras/src/benih/`, `teras/benih.json` | R9 |
| X-ray | `aplikasi/src/xray/`, `scripts/{asal-usul,peratus-rangka,xray-bersama}.mjs` | R10 |

## Key decisions
- **Browser-safe and server-only entries (R1, R4).** `@rangka/teras` exports only pure code (locales, roles, settings schema, helpers) so client components and
  `next.config.ts` can import it. Everything that opens a database, builds auth or writes audit is in `@rangka/teras/pelayan`. The same split applies to
  `@rangka/aplikasi` (`.` is free of `next/*`; `./pelayan`, `./auth`, `./demo` are server code).
- **Database (R3, R4, R6).** SQLite through libsql and Drizzle, file under `state/` (or `RANGKA_DB_URL`). `sambungDb` turns foreign keys on and gives the client a
  busy timeout (5000 ms by default) so it applies to every pooled connection. For a `file:` URL `db.transaction` is queued per file inside the process
  (`kunciTulis.ts`), because two writers of one Node process otherwise block each other inside the driver. `migrasiDb(db, folder)` takes the folder from the caller,
  since bundlers rewrite `import.meta.url`. Tests use `dbUjian()` (in memory, migrations applied) and fixtures exported as `@rangka/teras/ujian`.
- **Tables.** `pengguna`, `sesi`, `akaun`, `pengesahan` are the better-auth tables (Malay names, the JS property names better-auth expects). `organisasi`, `ahli`
  (primary key on organisation and user, cascade from both), `tetapan` (one JSON row per organisation), `audit` (index on organisation and time, `aktor_id` without a
  foreign key). Demo tables are listed in spec `demo`. Each app adds its own tables and migration journal, and never changes these.
- **Roles and access (R4).** One function reads the role (`perananAhli`); `pastikanDibenarkan(db, org, user, semak)` throws one `RalatAkses` for non-member and refused
  role alike, and `pastikanPeranan` is its list form. `pengawalPeranan` is the non-throwing form for pages. Apps decide which role may do what in their own permission tables.
- **Per-request context (R3, R4).** `ciptaPelayan({ namaKuki, bukaDb, urlAsasLalai, daftarAwam })` returns `dapatDb`, `dapatAuth`, `sesiSemasa`, `muatKonteksOrg` and
  `urlAsasAplikasi`. The database and auth are lazy singletons that are dropped when creation fails. `muatKonteksOrg` is wrapped in React `cache`, so the layout and
  the page share one lookup. In production `BETTER_AUTH_SECRET` is required and creation throws without it; a weak development secret is used only outside production.
  `cariKonteksOrg` holds the rules (unknown slug or expired demo tenant gives `tiada-org`, non-member gives `tiada-akses`, else `ok` with the settings).
- **Layout decision (R4, R7).** `keputusanLayout` is a pure function from the context to `alih`, `tiada`, `tolak` or `tunjuk`. The proxy (`proxyAplikasi`) copies the path and
  query into the request header `x-rangka-laluan` before next-intl runs, overwriting a value the client sent; `pautanMasuk` keeps it only for the same organisation,
  and `sasaranSelamat` re-checks the `ke` value after sign-in. `LayoutOrganisasiApp` performs the decision and receives text, links, toggle and navigation as props.
- **Sign-up lock (R4).** `ciptaAuth` maps `daftarAwam` to better-auth `disableSignUp`, but that answers 400 and the request still reaches the library, so
  `pengendaliAuth` answers 403 first for any `POST` whose normalised path is at or below `api/auth/sign-up` (percent-decoded repeatedly, lower-cased, dot segments
  resolved; an undecodable path counts as sign-up). The seed and test fixtures build a private instance with `daftarAwam: true`.
- **Settings (R5).** `skemaTetapan` and the defaults live in teras; `tetapan.lalai.json` is parsed at import, so a bad file stops the process. `bacaTetapan` tests every
  stored top-level key against the schema on its own and keeps the default for a bad one. `simpanTetapan` checks the role, validates, diffs the top-level keys, and only
  when something changed upserts and writes the audit entry in one transaction. Apps with their own settings table use `gabungDenganLalai`, `ralatDariIsu`, `bezaTetapan`
  (cross-field rules, so the merge is all-or-defaults). Per-app `konfig.json` is validated by `skemaKonfigAplikasi` and reports the first faulty field.
- **Audit (R6).** Only `catatAudit` (insert) and `senaraiAudit` (select, newest first, limited) are exported. `catatAudit` takes a `Db` or a transaction, so callers
  write the entry in the transaction of the change. The limits come from `apps/laman/konfig.json` (`audit.had`, `papan.hadAudit`).
- **Messages (R2).** `gabungMesej(teras, app)` deep-merges and ignores `__proto__`. Each app's `src/i18n/request.ts` loads the teras file and the app file for the locale.
  The toggle only links; the locale list and `Pautan` are props. `semak-i18n.mjs` is dependency-free and also exports `semak(akar)` for tests.
- **UI kit (R7).** Components are presentational: text and links are props, styles are CSS modules over `tokens.css`. `KerangkaAplikasi` takes the bar and navigation as slots,
  applies `gayaTema(warna)` and a `lebarPenuh` flag. `gayaTema` accepts only `#rgb` or `#rrggbb` and mixes towards black until both bar text colours reach contrast 4.5, so a stored
  value cannot inject CSS. Navigation items come from `konfig.json` (`muatNavigasiKonfig`) and are filtered by the member's permissions (`saringNavigasi`).
- **HTTP headers (R7).** `pengepalaHttp` returns Next header rules in a fixed order (noindex, HTML cache rule, then `no-store` paths) because Next applies config headers in order
  and they overwrite the ones a route handler sets.
- **Generator (R8).** `penjana.mjs` has pure functions (`semakNama`, `portSeterusnya`, `isiTemplat`, `rancangFail`, `isiMesej`); `fail.mjs` reads templates and writes the plan;
  `bin/rangka.mjs` wires them. The write refuses to run when `apps/<nama>` exists and rejects any path that would leave the app folder. Messages of the CLI follow `LANG` (`ms` or `en`).
- **MCP server (R8).** `pelayan.ts` registers four tools with the official SDK over stdio. Each tool is a plain async function in `src/alat/`; `bungkus` turns a throw into
  `isError: true`. The root is found by walking up to `pnpm-workspace.yaml` or taken from `RANGKA_AKAR`. Only `cipta_skrin` writes, after all checks.
- **Seed (R9).** `semai(db, auth, data)` validates `benih.json` with zod, merges and validates each organisation's settings before writing, and inserts organisation, settings
  (`ON CONFLICT … setWhere data IS NOT excluded.data`, so only a real change moves the timestamp), users (through `auth.api.signUpEmail` on a private instance) and members
  (`ON CONFLICT DO NOTHING`). The jury account becomes a member of every organisation.

## Data flow
```
request /<locale>/o/<slug>/...
  proxy: header x-rangka-laluan = path + query  →  next-intl routing
  layout: muatKonteksOrg(slug)  →  sesiSemasa (better-auth cookie of the app)  →  cariKonteksOrg(db, user, slug, now)
          →  keputusanLayout  →  redirect /<locale>/masuk?ke=…  |  notFound  |  refusal panel  |  member shell
  page / server action: re-check the context or role, call a service with organisationId in every WHERE, return values or translated keys
```

## Error handling
- Expected refusals are values: `pengawalPeranan` and `keputusanLayout` return a kind, `simpanTetapan` returns `{ ok: false, ralat: [{ medan, kunci }] }`. Only a denied
  permission throws, and always the same `RalatAkses` (`ralat.tiadaAkses`), so a non-member and a refused role cannot be told apart.
- Validation returns `ralat.*` keys, never raw strings; the UI translates them. An unknown locale gives 404, an unknown slug or expired demo tenant gives the translated not-found page.
- A bad `konfig.json`, defaults file or `benih.json` fails loudly at load or start with the field or slug named.
- Scripts exit 1 with one clear line: `semak-i18n` (problems, or no pair), the X-ray scripts (stale file, missing region file, unresolved import), the seed, the generator.

## Rollback
- Each task is one commit and is reverted as a commit. Product decisions are recorded in `docs/02-DECISIONS.md` with a rollback note.
- Public sign-up can be reopened without code by `daftarAwam` (spec `demo` settings). The X-ray mode is removed by dropping `<XRay>` from `LayoutLokaliti`; its generated files
  are rebuilt with `pnpm xray:jana`. A generated app is removed by deleting `apps/<nama>`. A settings change is undone by saving the old values (the audit entry keeps the changed keys).

## X-ray (R10)
Data flow, all inputs in the repo and no number typed by hand:
```
packages/aplikasi/src/xray/kawasan.json   hand-kept regions { kunci, fail[], cari[], spec }                        (input)
docs/kiro/sesi/*.md + docs/kiro/kredit.tsv ──► scripts/asal-usul.mjs ──► packages/aplikasi/src/xray/asal-usul.json
apps/{tempah,hadir}/src + import graph     ──► scripts/peratus-rangka.mjs ──► packages/aplikasi/src/xray/peratus.json
pnpm xray:jana runs both; `--semak` recomputes and compares with the committed file and says "run pnpm xray:jana" when different
```
- **Regions.** `kawasan.json` lists the blocks that draw visible UI on a Tempah or Hadir screen (account menu, access panels, language toggle, bar, form field, sign-in demo buttons,
  table, empty states, report head, sign-in form, navigation, period picker). `cari` holds file basenames, matched as whole words with the same case in the part of each
  session log before its `## Prompt` heading (a prompt names files Kiro did not write). The earliest match in order of phase number, phase letters, session number and file name is the
  region's first session. Its credits come from the log text, else from the `kredit.tsv` row whose `potongan` is the session id (an id on two rows gives `null`), else `null`.
  No total is written, because one log can state a figure shared by several sessions.
- **Percentage.** For each app in `APLIKASI` (`tempah`, `hadir`), start from every non-test `.ts`, `.tsx` and `.css` file under `apps/<app>/src` (a test is `*.test.*` or any file under `ujian/`
  or `__tests__/`), follow static import specifiers (relative, `@/`, and `@rangka/<package>[/sub]` through the package `exports`), and count non-blank lines of every reached file.
  Skeleton lines are reached files under `packages/`, app lines are those under `apps/<app>/`. `peratusRangka = round(100 × skeleton / (skeleton + app))`. A specifier that cannot be resolved stops the script.
- **Overlay.** `XRay` is mounted once by `LayoutLokaliti`. State lives in a small module store (`stor.ts`) read through `useSyncExternalStore`, set from the URL, `sessionStorage` or the key filter
  `adalahKekunciXRay`. Boxes come from `[data-rangka]` elements (`baca.ts`), label placement from the pure `letak.ts`/`susun.ts` (variants tried from longest, no overlap with other labels or the
  summary), recomputed once per animation frame on scroll, resize and DOM change. The summary strip reads `peratus.json` only for apps whose layout passes `aplikasi`.
- **Shared helper.** `scripts/xray-bersama.mjs` holds the sorted-key JSON writer (`siri`), `jalankanAlat` (write or `--semak`) and `adalahUtama`. The two generated JSON files are excluded from the Biome formatter.
- **Correctness properties.** Tests are in the `scripts` vitest project.
  - **X1** `peratusRangka` equals `round(100 × rangka.baris / (rangka.baris + aplikasi.baris))`, and both line counts can be recomputed by walking the imports again. Checked in `scripts/peratus-rangka.test.mjs` ("states a percentage that follows from its own counts for every app, and the counts can be walked again").
  - **X2** Every file named by a region exists and every region resolves to at least one session log, otherwise the script fails and names the region. Checked in `scripts/asal-usul.test.mjs` ("fails and names the region when a file is missing", "… when no log matches").
  - **X3** Regenerating gives byte-identical output (sorted keys, final newline, no timestamps), and the committed `asal-usul.json` and `peratus.json` equal a fresh run. Checked in `scripts/asal-usul.test.mjs` and `scripts/peratus-rangka.test.mjs` (the "committed … equal to a fresh run" and "identical on a second run" tests).
- Not part of the data task: the overlay components, the key, the toggle and the `xray.*` messages. They are tested next to the code in `packages/aplikasi/src/xray/*.test.ts(x)`.

## Where each area is tested
| Area | Test files | Requirement |
|---|---|---|
| Locales, message merge, i18n check | `teras/src/i18n.test.ts`, `aplikasi/src/mesej.test.ts`, `scripts/semak-i18n.test.mjs`, `aplikasi/src/kulit/laluan.test.ts` | R2 |
| Slug, roles, access | `teras/src/peranan.test.ts`, `teras/src/akses.test.ts`, `teras/src/auth/{auth,organisasiPengguna}.test.ts` | R3, R4 |
| Sign-in glue and sign-up lock | `aplikasi/src/{auth,auth.property,keputusanLayout,proxy,pelayan}.test.ts`, `aplikasi/src/masuk/{sasaran,semakMasuk}.test.ts` | R4 |
| Settings | `teras/src/tetapan/{skema,skema.ralat,servis,servis.audit,aplikasi}.test.ts`, `aplikasi/src/konfig.test.ts` | R5 |
| Audit | `teras/src/audit.test.ts`, `teras/src/tetapan/servis.audit.test.ts` | R6 |
| UI kit and shell | `ui/src/index.test.ts`, `ui/src/kerangka/*.test.ts(x)`, `ui/src/komponen/*.test.ts(x)`, `aplikasi/src/navigasi.test.ts` | R7 |
| Generator and MCP | `penjana/src/{penjana,cli}.test.mjs`, `mcp-rangka/src/**/*.test.ts` | R8 |
| Seed | `teras/src/benih/{benih,benihNama}.test.ts` | R9 |
| X-ray | `aplikasi/src/xray/*.test.ts(x)`, `scripts/{asal-usul,peratus-rangka}.test.mjs` | R10 |
| Hooks | `scripts/kait/kait.test.mjs` | R1 |
