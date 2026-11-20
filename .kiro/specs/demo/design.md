# Design — demo

Source of truth: `requirements.md` in this folder. "D1…D10" below are correctness properties; "P11b-a…d" are build slices.
Reuses teras `catatAudit`, `Db`, `kunciTulis`, the sign-in glue `@rangka/aplikasi/{auth,masuk,pelayan}` and the seeds of teras, Tempah and Hadir.

## Layout
```
packages/teras/src/db/skema.ts        + demo_templat, demo_organisasi, demo_pengguna, demo_had   (migration in the teras journal)
packages/teras/src/demo/              PURE + DB, no Next: bersih.ts (sweep), klon.ts (teras part), anjak.ts (shift), slug.ts, had.ts (rate limit), ip.ts
packages/aplikasi/demo.lalai.json     defaults + bounds of the demo settings (R8)
packages/aplikasi/src/demo/           tetapan.ts (zod, load), mula.ts (the handler), ButangDemo.tsx (post forms, work without JS; tiny client part only for the busy state), index.ts   → "@rangka/aplikasi/demo"
apps/{tempah,hadir}/src/demo/         klon.ts (app rows), padam.ts (app rows to delete first); registered in src/lib/pelayan.ts
apps/{tempah,hadir}/src/app/api/demo/mula/route.ts    one line: POST = pengendaliMula({...}); GET exported and answers 405
scripts/demo-set-semula.ts            root script (tsx); package.json "demo:set-semula"
```
Files stay under 300 lines.

## Data model (teras migration `0001_demo`, same journal as the skeleton)
- `demo_templat` (`aplikasi` text PK, `organisasi_id` → organisasi RESTRICT, `disemai_pada` ms): the template of each app and the instant its relative times were seeded. Written once by the seed (insert if absent).
- `demo_organisasi` (`organisasi_id` PK → organisasi CASCADE, `aplikasi` text, `dicipta_pada`, `tamat_pada`, index on `tamat_pada`): the demo marker and expiry.
- `demo_pengguna` (`pengguna_id` PK → pengguna CASCADE, `organisasi_id` → organisasi CASCADE, `peranan`): lets the sweep delete users, because `ahli` cascades from the user, not to it.
- `demo_had` (`kunci` text = keyed hash of (`aplikasi`, address), `tetingkap` integer = window index, `bil`, PK (`kunci`,`tetingkap`)): rate limit counter (below).
App tables reference `organisasi` with RESTRICT, so the sweep deletes app rows first through the registered `padam` of that app, then the organisation. `tamat_pada` is checked by the layout too (R4).

## Settings (`packages/aplikasi/demo.lalai.json`: key `demo` holds the values, top-level key `had` holds the bounds `{min, maks}` of each number, the longest slug (40) and the shortest secret (32); an app `konfig.json` may override values with `tetapan.tetapanDemo`, which the config parser keeps)
```
hidup: true | umurJam: 24 (bounds had.umurJam: min 1, maks 24) | awalanSlug: "demo-" (a-z0-9-, 1 to 12 characters) | panjangRawakByte: 10 (min 10)
domainEmel: "demo.invalid"   // e-mail domain of demo users, a lowercase host name; a reserved TLD (RFC 2606), so no mail can ever go out
had: { permulaan: 10, tetingkapMinit: 60 } | bilTenanMaks: 200
proksiDipercayai: [Cloudflare IPv4/IPv6 ranges…, "127.0.0.1/32", "::1/128"]   // list is data, edited in config; no 172.16.0.0/12: the peer is the last x-forwarded-for entry, never traefik itself
butang: [ { kunci: "admin", peranan: "pentadbir", label: "demo.cubaAdmin" }, { kunci: "guru", peranan: "staf", label: "demo.cubaGuru" } ]
daftarAwam: false
```
The schema (zod) rejects an `umurJam` above `umurJamMaks`, an `awalanSlug` that makes a slug longer than 40, a button role that is not a skeleton role, and an empty button list while `hidup`.
Numbers are in the file; the code has none. The one secret is the env var `RANGKA_DEMO_RAHSIA` (≥ 32 chars, required while `hidup`); `tetapanDemo` reports the demo as off and logs one line without the value when it is missing or short. Message keys: `demo.{cubaAdmin,cubaGuru,penerangan,sedang}`, `ralat.demo.{mati,had {minit},penuh,gagal}` in `packages/teras/mesej/{ms,en}.json`.

## Start handler (`pengendaliMula`, one for both apps)
`POST /api/demo/mula` with form fields `butang=<kunci>` and `lokal=<ms|en>`. Any other method answers 405 and creates nothing (no state-creating GET: prefetch, link previews and crawlers would each create a tenant and burn the visitor's budget). The route sends `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
0. Origin check first: `Origin` (or `Referer` when `Origin` is absent) must equal the origin of the auth base URL of the app; otherwise `403`, nothing read or written, no audit. This also closes login CSRF.
1. Settings off (or `RANGKA_DEMO_RAHSIA` missing or shorter than 32), or `butang` not listed → redirect (303) to sign-in with `?demo=mati`.
2. Client address `ipKlien(peer, kepala, proksiDipercayai)` (below) → `kunci = HMAC-SHA256(RANGKA_DEMO_RAHSIA, aplikasi + "\n" + ip)` hex, 16 chars. The app name is part of the input, so each app has its own budget.
3. Rate limit: one write `INSERT … ON CONFLICT (kunci, tetingkap) DO UPDATE SET bil = bil + 1 RETURNING bil`, `tetingkap = floor(now / (M×60000))`. `bil > N` → `?demo=had&minit=<left>`; the first refusal of a window writes `demo.had` audit (under the template org, no address).
4. Existing session? `auth.api.getSession` → if the user is in `demo_pengguna`, its tenant is live (`tamat_pada > now`) and of this app → reuse; go to 6.
5. Otherwise one `db.transaction`: sweep expired demo tenants of this app (R4, audit `demo.tamat`); count live ≥ `bilTenanMaks` → `?demo=penuh`; `klonTenan` (below); insert `demo_organisasi`, `demo_pengguna`; audit `demo.mula` `{ aplikasi, peranan, baharu: true }`.
6. Demo user of the chosen role: the member of the tenant with that role who is the first by creation order (the template's `pentadbir@…` and `staf@…`). Create a session for it (below), set the cookie, `303` to `/<lokal>/o/<slug>`. Reuse writes `demo.mula` with `baharu: false`.
Any thrown error → rollback, `?demo=gagal`, a log line without address or slug of a visitor.

**Session for a server-created user.** The clone inserts `pengguna` rows with email `<new user id>@<domainEmel>` (the setting above) and no `akaun` row, so nobody can password-sign-in as them. The handler calls better-auth's internal context (`(await auth.$context).internalAdapter.createSession(userId)`) and sets the cookie with better-auth's own cookie helper, so the name, signing and attributes match the normal sign-in of that host (`namaKuki` of the app). Session `expiresAt` = min(normal session length, `tamat_pada`). *Assumption to verify in task 11:* these internals exist in the pinned better-auth version. Fallback: give the two button users a random 32-byte password hashed with better-auth's hasher and call `auth.api.signInEmail` with `returnHeaders`, never storing the password in clear.

## Clone algorithm (`klonTenan(tx, {templat, sekarang, rawak, tetapan})`, one transaction)
Order (parents first, so FKs hold; every id new from `randomUUID`; a `Map<oldId,newId>` per table kind):
1. `organisasi` (new slug from `slug.ts`; name copied), `tetapan` row copied with `data` as is.
2. For each template `ahli`: new `pengguna` (name copied, `emailVerified` true, email as above), `ahli` row with the same role. `peta.pengguna` filled.
3. App part, registered per app (`klonAplikasi(tx, ctx)`):
   - Tempah: `tetapan_tempah`; `sumber` (`id`, `organisasi_id` remapped); `tempahan` with `sumber_id`, `pengguna_id`, `diputuskan_oleh` remapped, `mula`/`tamat`/`dicipta_pada`/`dikemas_kini_pada` shifted.
   - Hadir: `tetapan_hadir`; `sesi_hadir` (`pembuka_id` remapped, `mula`, `tamat` shifted); `jangkaan`; `kehadiran` (`sesi_id`, `pengguna_id`, `ditanda_oleh` remapped, `pada` shifted). Not copied: `kod_tetingkap`, `cubaan_kod` (the first projector load creates a code).
4. Never copied: `sesi` (login), `akun`, `audit`, `pengesahan`.
**Shift** (`anjak.ts`): `delta = sekarang − templat.disemai_pada`. Hadir adds `delta` ms. Tempah uses `hariPenuh = round(delta / 86 400 000)` local days in the organisation zone (`tarikhDiZon`, `tempatanKeUtc` from teras) so `mula` keeps its local clock time on a day that exists. The CHECKs of the schema (`tamat >= mula`, status/`tamat` pairing) and the overlap and immutability triggers are satisfied because relative order is preserved; an `INSERT` into `kehadiran` is allowed by the triggers.
A Hadir sesi that is open in the template stays open in the copy only for the rest of its planned length; the lazy close of Hadir then closes it. The lifetime of the demo is not extended for it.

## Expiry (`bersih.ts`)
`bersihLuput(tx, {aplikasi, sekarang})` selects `demo_organisasi` rows of that app with `tamat_pada <= sekarang`, then for each: app `padam` (children first: kehadiran, jangkaan, kod_tetingkap, cubaan_kod, sesi_hadir, tetapan_hadir; or tempahan, sumber, tetapan_tempah), delete the users in `demo_pengguna` (cascades their sessions, accounts, `ahli`), delete the organisation (cascades `tetapan`, `audit`, markers). The `WHERE` is always a join on `demo_organisasi`; nothing selects by slug. One audit `demo.tamat` `{ aplikasi, bil, sebab: "luput" | "setSemula" }` under the template organisation. The sweep of one app never touches rows of another app (it has no code for its tables); the reset script runs both. Hadir's trigger `kehadiran_padam_manual_sahaja` aborts every delete of a non-manual kehadiran, so Hadir migration `0002_pemicu-demo` re-creates it with one exemption: the delete is allowed when the row's sesi belongs to an organisation present in `demo_organisasi`. Every other organisation keeps the old rule.

## Client address and trusted proxy (`ip.ts`)
A route handler cannot read the socket, and in production the container sits behind traefik (and Cloudflare). The TCP peer is therefore taken as the **last entry of `x-forwarded-for`**, which traefik appends from its own socket and a client cannot forge; with no header (local dev) the peer is `127.0.0.1`.
`ipKlien({ peer, cfConnectingIp, proksi })`: if `peer` is inside a CIDR of `proksi` (pure `dalamCidr`, IPv4 and IPv6) and `cfConnectingIp` is a valid IP → it; otherwise `peer`. `cf-connecting-ip` and every other client header are ignored when the peer is not trusted, so a direct hit on the origin cannot choose its bucket. Both traefik and Cloudflare ranges are in the trusted list because traefik's peer is Cloudflare when traffic comes through it. The function is pure and tested with injected values.

## Rate limit storage: database table, not memory
Tempah and Hadir run as separate containers on one SQLite file (see `deploy/README.md`). A memory counter would be per container, would reset on each deploy or crash, and would let a client get N per container. A table `demo_had` is shared, survives restart, costs one small write per start (the start writes anyway), and goes through the existing write queue `kunciTulis`. Old windows are deleted by the sweep. Only a keyed hash is stored. The key is the dedicated `RANGKA_DEMO_RAHSIA`, not `BETTER_AUTH_SECRET`, so rotating or leaking one does not affect the other; the hashed text includes `aplikasi`, so the counters of Tempah and Hadir are separate by design. A leaked file does not list addresses.

## Sign-up off (`ciptaAuth` + `pengendaliAuth`)
`ciptaAuth` gains an option `daftarAwam` (default false) mapped to better-auth `emailAndPassword.disableSignUp`. Because the option does not decide the status code, `pengendaliAuth` also answers 403 (JSON `{ "ralat": "ralat.demo.daftarTutup" }`) for any `POST` whose path starts with `/api/auth/sign-up` while the setting is off, before better-auth runs. The seed and the clone use a separate instance or direct inserts, not the public endpoint.

## UI
`BorangMasuk` (shared) renders `ButangDemo` when demo is on: one `<form method="post" action="/api/demo/mula">` per configured button with hidden `lokal` and a submit button named `butang`, plus the one-line explanation and, from `?demo=<ralat>`, a `role="alert"` message. The block sits above the password form when the URL has `demo=1`, below it otherwise. A small client part sets `aria-busy` and disables the button on submit so it cannot be pressed twice; without JavaScript the form still posts. Laman cards only link to `<app url>/<lokal>/masuk?demo=1`; laman starts nothing. No `→`, no emoji, tokens only, buttons ≥ 44 px.

## Audit actions
`demo.mula` (under the tenant, `{aplikasi, peranan, baharu}`), `demo.tamat` (under the template, `{aplikasi, bil, sebab}`), `demo.had` (under the template, once per window, `{aplikasi}`), `demo.setSemula` (under the template, `{bilTenan}`). `aktor_id` null for system events, the demo user for `demo.mula`. No `butiran` holds an address, hash, slug of a visitor or password. `sasaran` is `demo:<aplikasi>`.

## Reset script
`scripts/demo-set-semula.ts`: open the DB with teras, Tempah and Hadir migrations → `bersihSemua` (all demo tenants of all apps, `sebab: "setSemula"`, plus all `demo_had` rows) → run the existing idempotent seeds (teras, Tempah, Hadir) → write `demo_templat` rows only when absent → audit `demo.setSemula` → print `tenan dipadam: N`, exit 0. Env: `RANGKA_DB_URL` and the migration dirs as for the apps. No other data is deleted.

## Error states
`mati` demo off · `had {minit}` rate limit · `penuh` cap · `gagal` unexpected error · `daftarTutup` sign-up closed · expired tenant → the layout's translated not-found · wrong method → plain 405 · foreign or missing `Origin`/`Referer` → plain 403, nothing created. All keys in both message files (`pnpm semak-i18n`).

## Correctness properties
Generators in `packages/teras/src/demo/ujian/penjana.ts`: `arbTemplat` (small random templates through the real seed shapes), `arbSekarang`, `arbIp` (v4 and v6), `arbProksi` (CIDR lists), `arbKepala` (hostile header values), `arbOperasi` (mula | tindakan-dalam-tenan | maju-masa | bersih).
1. **D1 Isolation.** For two tenants A and B and any service call of Tempah or Hadir made as a user of A, no row of B is read, changed or returned, B's rows are byte-identical afterwards, and an id of B behaves as not found. A demo user has exactly one `ahli` row. Validates R1.
2. **D2 Clone equals template.** For all templates and clock times, the copy equals the template after replacing ids through the map and undoing the shift (rows compared as sets by projection); counts per table are equal; no row of the template changed; no password, kod, counter, session or audit row was copied; all CHECKs and triggers held. Validates R2.
3. **D3 Shift keeps shape.** For all `delta` and zones, relative order and durations of every interval are preserved; Tempah `mula` keeps its local clock time and no tempahan overlap another blocking one. Validates R2.
4. **D4 Expiry scope.** For any mix of demo and non-demo organisations (including a non-demo slug that begins with the prefix, and a demo tenant of the other app) and any clock, the sweep deletes exactly the demo tenants of its app with `tamat_pada <= sekarang` with their users, sessions and app rows, and every other row is byte-identical. Validates R4.
5. **D5 Reuse.** For any sequence of starts with a session and without, the same session always maps to the same live tenant; switching button gives another user of the same tenant; a request without a session creates a new tenant. Validates R1.
6. **D6 Reset idempotent.** Running `setSemula` once or twice from any state gives equal table contents after the first run, no demo tenant, exit 0, and non-demo rows other than the template are untouched. Validates R7.
7. **D7 Sign-up refused.** For all bodies and paths under `/api/auth/sign-up`, the response is 403 and no `pengguna` row is added while the setting is off; sign-in of a seeded account still succeeds. Validates R6.
8. **D8 Rate limit.** For all N, M and sequences of (ip, time) starts, the (N+1)th start of one trusted-resolved address inside a window is refused and creates nothing, another address is not affected, the same address in the other app has its own budget, and a new window allows again. A GET and a POST with a foreign origin create nothing and do not count. Validates R5.
9. **D9 Spoofed header.** For all peers outside `proksi` and any `cf-connecting-ip`, `x-forwarded-for` (other than the last entry) or similar header, the resolved address is the peer; for peers inside `proksi` with a valid `cf-connecting-ip`, it is that value; CIDR membership equals a reference bitwise model. Validates R5.
10. **D10 Cap, lifetime and audit.** The count of live tenants never exceeds the cap under any sequence; `tamat_pada − dicipta_pada` never exceeds the max lifetime; no audit row contains an address, an address hash, a password or the slug of a deleted tenant. Validates R4, R5, R8.

## Decisions the owner should know
1. **Tenant per app host.** Tempah and Hadir each clone only their own data, so a visitor of both hosts has two tenants. Reason: the apps have separate migrations and deploy separately, and RESTRICT FKs make cross-app cleanup an app concern.
2. **Template = the seeded `sk-cempaka-biru`.** Clones read it; the demo juri account `demo@contoh.test` is a member of it, so it must not be shown as the entry point for visitors.
3. **POST-only start route with an Origin check.** A state-creating GET would be fired by link prefetch, chat or social previews and crawlers, each creating a tenant and spending the visitor's budget before any click. So only `POST` works, from a form on the app's own sign-in page, and laman just links to that page (`?demo=1`). Cost: one extra page load for a visitor coming from laman, and a client that sends neither `Origin` nor `Referer` is refused (403).
4. **Peer from the last `x-forwarded-for` entry.** Next route handlers do not expose the socket. This is right only while the app is reachable solely through traefik; the trusted list is data so it can change without code.
5. **Rollback.** Each slice is its own commit set. Drop the migration `0001_demo` by a new migration; set `demo.hidup` to false to switch the feature off at once.
