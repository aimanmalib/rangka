# P3-3 — better-auth log masuk + pengawal peranan (tugasan 5 spec rangka-teras)

| Sesi | Model | Mula–tamat (UTC) | Kredit (/usage) |
|---|---|---|---|
| 3a auth teras + laluan API + halaman masuk | `auto` | 07:06:35–07:09:48 | 5.09 (33.09 → 38.18); terputus `throttled` sebelum CSS + mesej |
| 3b CSS halaman masuk + mesej BM/EN | `claude-haiku-4.5` | 07:10:46–07:11:11 | 0.23 (38.18 → 38.41) |

- Pembina memasang `better-auth@1.7.14` dalam apps/laman sebelum sesi.
- Fail disentuh (Kiro): packages/teras/src/{index,pelayan}.ts (pecahan: `index` selamat pelayar, `./pelayan` = DB/auth/servis),
  src/auth/{ciptaAuth,pengawal,auth.test}.ts, package.json (export `./pelayan`); apps/laman/src/lib/pelayan.ts,
  src/app/api/auth/[...all]/route.ts, src/app/[locale]/masuk/{page.tsx,BorangMasuk.tsx,masuk.module.css}, mesej/{ms,en}.json.

## Pembaikan kecil pembina (Claude)
- `route.ts`: `toNextJsHandler(auth)(request)` → `.GET(request)` / `.POST(request)` (TS2349).
- Next/Turbopack menganalisis `new URL("../../drizzle", import.meta.url)` sebagai modul → `migrasiDb(db, folder)` kini menerima folder;
  `dbUjian` (ujian sahaja) mengira dari fail sendiri; `apps/laman` menghantar `<repo>/packages/teras/drizzle` (override env
  `RANGKA_MIGRASI_DIR`, untuk imej Docker P12). Biome format.

## Bukti
- typecheck 3 pakej bersih; vitest **113 lulus** (sign-up/sign-in, kata laluan salah 401, kata laluan dicincang, empat hasil pengawal).
- Pelayan dev sebenar (DB sementara `/tmp`): `POST /api/auth/sign-up/email` → token; kata laluan salah → **401**
  `INVALID_EMAIL_OR_PASSWORD`; betul → token. `GET /ms/masuk` → 200.

## Prompt 3a

```text
Implement task 5 of .kiro/specs/rangka-teras/tasks.md (requirement R4: better-auth sign-in + role guard). Do not run commands; only write the files listed. TypeScript strict, no `any`, extensionless relative imports, files < 200 lines. better-auth 1.7 is installed in packages/teras and apps/laman. Existing: packages/teras/src/db/{skema,sambung}.ts (tables pengguna, sesi, akaun, pengesahan, organisasi, ahli; `Db`), src/akses.ts (pastikanPeranan, RalatAkses), src/tetapan/servis.ts.

IMPORTANT bundle split: packages/teras/src/index.ts is imported by client components (apps/laman/src/i18n/routing.ts → navigation). It must stay free of node/database code.
1. packages/teras/src/index.ts — keep ONLY browser-safe exports: i18n, peranan (peranan, isPeranan, slugSah, type Peranan), tetapan schema (skemaTetapan, tetapanLalai, hariMinggu, type Tetapan), and `type` re-exports. Move everything that touches the DB (sambungDb, migrasiDb, Db, skema tables, bacaTetapan, simpanTetapan, RalatAkses, perananAhli, pastikanPeranan, catatAudit, senaraiAudit, and the new auth code) to a new entry packages/teras/src/pelayan.ts whose first line is `import "server-only";`? — NO: do not use server-only (vitest runs it); just a comment saying server-only. Add `"./pelayan": "./src/pelayan.ts"` to packages/teras/package.json exports.
2. packages/teras/src/auth/ciptaAuth.ts — `ciptaAuth(db: Db, pilihan: { rahsia: string; urlAsas: string; namaKuki?: string })` returning `betterAuth({ secret, baseURL, database: drizzleAdapter(db, { provider: "sqlite", schema: { user: pengguna, session: sesi, account: akaun, verification: pengesahan } }), emailAndPassword: { enabled: true, autoSignIn: true, minPasswordLength: 8 }, advanced: { cookiePrefix: namaKuki ?? "rangka" } })`. Export `type Auth = ReturnType<typeof ciptaAuth>`. Never log passwords.
3. packages/teras/src/auth/pengawal.ts — `organisasiIkutSlug(db, slug)` returns {id, slug, nama} | null; `pengawalPeranan(db, { penggunaId: string | null, slug: string, dibenarkan: readonly Peranan[] })` returning a discriminated result `{ jenis: "ok", organisasi, peranan } | { jenis: "tiada-org" } | { jenis: "belum-masuk" } | { jenis: "tiada-akses", kunci: "ralat.tiadaAkses" }` (never throws for these cases; uses perananAhli).
4. packages/teras/src/auth/auth.test.ts — vitest with dbUjian() from "../db/ujian": ciptaAuth with a fixed test secret (32+ chars) and urlAsas "http://localhost"; call `auth.api.signUpEmail({ body: { name, email, password } })` then `auth.api.signInEmail(...)` succeeds; wrong password rejected; stored akaun.password is not the plain password. Tests for pengawalPeranan covering all four result kinds (use src/ujian/fixture.ts helpers buatOrg/buatAhli where they fit).
5. apps/laman/src/lib/pelayan.ts — server-only module (comment): lazily-created singletons `dapatDb()` (sambungDb(process.env.RANGKA_DB_URL ?? "file:" + absolute path of <repo>/state/rangka.db computed from process.cwd() when it ends with apps/laman, then migrasiDb once; create the state folder with mkdir recursive) and `dapatAuth()` (ciptaAuth with rahsia = process.env.BETTER_AUTH_SECRET; throw a clear error in production when missing; in development fall back to a dev-only constant and say so in a comment; urlAsas = process.env.BETTER_AUTH_URL ?? "http://localhost:3000"). `sesiSemasa()` = auth.api.getSession({ headers: await headers() }) returning the user or null.
6. apps/laman/src/app/api/auth/[...all]/route.ts — `toNextJsHandler` from "better-auth/next-js" using dapatAuth(); export GET and POST (resolve auth lazily inside the handlers).
7. apps/laman/src/app/[locale]/masuk/page.tsx + apps/laman/src/app/[locale]/masuk/BorangMasuk.tsx ("use client") — sign-in page: heading, email + password fields with labels, submit button, error area with role="alert"; the client posts with `fetch("/api/auth/sign-in/email", { method: "POST", headers: {"content-type":"application/json"}, body })`, on success `router.push` to the `?ke=` query value if it starts with "/" (else to `/${locale}`), on failure shows `masuk.ralat`. All text from messages (next-intl `useTranslations("masuk")`). Use CSS classes from a new apps/laman/src/app/[locale]/masuk/masuk.module.css using only the token variables in packages/ui/tokens.css (--kapur, --papan, --dakwat, --pensel, --semak, --garis, --lembut, --ruang-*, --fon-*); inputs and button min-height 44px; no blur, no backdrop-filter, no shadows with blur radius.
8. apps/laman/mesej/ms.json + en.json — add "masuk": { tajuk, emel, kataLaluan, hantar, sedang, ralat } (Malay / English). Keep existing keys.
9. Update imports in packages/teras test files and src files that used "./index" or "../index" for moved symbols, if any.
Do not touch any other file.
```

## Prompt 3b

```text
Finish task 5 (the previous session was cut off before writing two files). Do not run commands; only write the files listed.
Read docs/REKA.md (visual direction "rangka yang kelihatan", tokens) and packages/ui/tokens.css first.

1. apps/laman/src/app/[locale]/masuk/masuk.module.css — the classes used by page.tsx and BorangMasuk.tsx in that folder: halaman, kotak, tajuk, borang, medan, label, input, ralat, butang. Use ONLY token variables from packages/ui/tokens.css (no raw colours, no raw px except 1px/2px borders and the 44px touch minimum). Design: calm chalk page (--kapur); the card (kotak) is a white-ish panel with a 1px --garis border and --jejari-panel radius, max-width ~26rem, centred, full width minus --ruang-2 gutters on a 320px screen; the card top edge carries the signature measuring line: a 1px --pensel line with small tick ends drawn with ::before/::after (no images); heading in --fon-tajuk; labels above inputs; inputs min-height 44px, 1px --garis border, focus ring = 2px --pensel outline with 2px offset; the primary button (butang) full width, min-height 44px, background --papan, text --kapur, disabled state with reduced opacity and cursor not-allowed; ralat text in --semak with a 2px left border in --semak. No filter, no backdrop-filter, no blur shadows, no transitions on filter. Must not overflow horizontally at 320px (use min-width:0 / width:100% on inputs).
2. apps/laman/mesej/ms.json and apps/laman/mesej/en.json — add a "masuk" object: tajuk ("Log masuk" / "Sign in"), emel ("E-mel" / "Email"), kataLaluan ("Kata laluan" / "Password"), hantar ("Log masuk" / "Sign in"), sedang ("Sedang log masuk…" / "Signing in…"), ralat ("E-mel atau kata laluan salah." / "Wrong email or password."). Keep every existing key.
Do not touch any other file.
```
