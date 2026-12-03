# Requirements — demo (the "10-second demo")

A judge opens a live URL, presses **Try as admin** or **Try as teacher**, and is inside a working Tempah or Hadir in about 10 seconds,
in a private copy of the fictional demo organisation that no other visitor sees. No password is typed and no account is created by the visitor.
It reuses the skeleton requirements of `rangka-teras` (R3 tenancy, R4 roles and sign-in, R5 settings, R6 audit) and the Tempah and Hadir
specs. In this file "skeleton R<n>" means a requirement of `rangka-teras`; plain R<n> means this spec.
Source: owner's brief for P11b. Hosts: laman `rangka.sasateguh.com`, Tempah `tempah-rangka.sasateguh.com`, Hadir `hadir-rangka.sasateguh.com`.

Terms: **tenan demo** a demo organisation owned by one visitor; **templat** the seeded fictional organisation `sk-cempaka-biru` (never edited
by visitors); **pelawat** visitor; **butang demo** one of the two buttons. Roles are the skeleton roles: "Try as admin" = `pentadbir`, "Try as teacher" = `staf`.

## R1 — One private tenant per visitor
**User story:** As a judge, I want my own copy of the demo, so that nothing another judge does changes what I see.
- WHEN a visitor with no live demo session presses a butang demo THEN the system SHALL create one new tenan demo for the app they pressed it in,
  and sign them in as that tenant's demo user for the chosen role.
- The tenant SHALL have its own organisation, whose slug is the settings prefix (R8) plus a random part of at least 80 bits from a
  cryptographically secure generator. The slug SHALL NOT be listed anywhere and SHALL NOT be derived from the IP or the time.
- The demo user of a tenant SHALL be a member of that tenant only (skeleton R3, R4).
- WHEN the same browser already holds a session of a live tenan demo and presses a butang demo THEN the system SHALL reuse that tenant and sign in
  as the demo user of the other role in it. One browser SHALL NOT own two live tenants of one app.
- Two visitors SHALL NEVER share a tenant, a demo user or a session. Every query stays scoped to the organisation (skeleton R3).
- The tenan demo SHALL carry a demo marker in the database (R4). A slug pattern alone SHALL NOT decide whether an organisation is a demo.

## R2 — Clone of the template, times shifted
**User story:** As a judge, I want the demo to look current and full of data, so that I can judge the app without setting anything up.
- WHEN a tenan demo is created THEN the system SHALL copy, in one database transaction: the organisation name and settings, the members
  (as new demo users, never the template's accounts), and the data of the app: for Tempah the sumber, the Tempah settings and the tempahan; for Hadir the sesi,
  their expected lists, the Hadir settings and the past kehadiran.
- IF any step fails THEN the system SHALL leave nothing behind (no organisation, no user, no session).
- Every copied row SHALL get a new id; every reference inside the copy (booker, opener, marker, expected person, sumber, sesi) SHALL point at the new ids.
- Every instant SHALL be shifted by the time between the template's seed time and now, so that "today", "next few days" and an open sesi that started
  minutes ago look current. Tempah shifts by whole local days of the organisation zone, so slot boundaries and weekdays stay valid; Hadir shifts
  by exact milliseconds so the open sesi keeps its age.
- For Tempah, day 0 of a copy (the template's earliest tempahan) SHALL land on the date the day grid opens on at the copy's creation instant, for a visitor without `?tarikh`: today when it is open and still has a slot that can be booked, otherwise the next open day (J17-2).
- Nothing is copied that is secret or per-run: no password, no stored kod, no wrong-attempt counter, no sessions, no audit rows.
- The template itself SHALL stay unchanged by any clone.

## R3 — Start route and buttons
**User story:** As a judge, I want one press to get in, so that I see the product within 10 seconds.
- The system SHALL show "Try as admin" and "Try as teacher" on the sign-in page of Tempah and of Hadir only, each as a small `<form method="post">`
  that works without JavaScript; while a request runs the button shows a busy state and cannot be pressed twice. When the sign-in URL carries `?demo=1`
  the buttons sit at the top, above the password form; otherwise below it. The labels, the explanation ("a private copy, deleted after the lifetime")
  and every error SHALL come from the message files in BM and EN (skeleton R2).
- Each demo card of laman SHALL link to the sign-in page of that app (`/<lokal>/masuk?demo=1`). Laman SHALL NOT start a demo, SHALL NOT call the start route
  and SHALL NOT share a cookie across domains.
- The start route SHALL be `POST /api/demo/mula` only (form fields `butang`, `lokal`), one shared handler in `@rangka/aplikasi`, mounted by Tempah and by Hadir
  under their own host. It SHALL create the session cookie of that host. A GET (or any other method) SHALL answer 405 and create nothing, so link prefetch,
  link previews and crawlers cannot start a demo or spend a visitor's rate-limit budget.
- The handler SHALL check that `Origin` (or `Referer` when `Origin` is absent) equals the app's own origin, taken from the auth base URL. Otherwise it
  SHALL answer 403 and create nothing. The response SHALL carry `Cache-Control: no-store` and `noindex`.
- WHEN the start succeeds THEN the system SHALL redirect to the organisation home in the visitor's locale (`ms` default).
- IF the start fails (rate limit R5, cap R5, demo off, server error) THEN the system SHALL redirect to the sign-in page with a translated message
  and SHALL create nothing. Raw errors SHALL NOT be shown.
- The route SHALL answer only for the roles listed in settings (R8), and SHALL be disabled when demo is off in settings.
- The phone layout of skeleton R7 applies: buttons ≥ 44 px, no horizontal overflow at 320 px.

## R4 — Lifetime and expiry
**User story:** As the owner, I want demo data to disappear, so that the disk stays small and old visitors' data is not kept.
- Each tenan demo SHALL have an expiry instant = creation + lifetime from settings (default 24 h, never more than the maximum in settings, 24 h).
  A session of a demo user SHALL NOT outlive its tenant.
- WHEN a demo is started THEN the system SHALL first delete every expired tenan demo of that app: its app rows, its organisation (cascade),
  its demo users and their sessions.
- An expired tenant SHALL be refused at once (the layout treats it as not found) even before it is swept.
- The system SHALL delete only organisations carrying the demo marker. The templat and every non-demo organisation SHALL never be changed or deleted,
  whatever their slug looks like.
- The system SHALL NOT keep demo data longer than the lifetime. There is no extension.

## R5 — Rate limit and capacity
**User story:** As the owner, I want a script not to be able to fill the disk, so that the public demo stays up.
- The system SHALL limit starts per client address: at most N in the window of M minutes (settings; N is 60 per hour as shipped since J18-1). Every start attempt counts, including a reuse.
- The client address SHALL be the `cf-connecting-ip` header only when the TCP peer is in the trusted proxy list of settings (Cloudflare ranges and the local reverse proxy).
  Otherwise the system SHALL use the peer address itself and ignore every client-supplied forwarding header.
- Over the limit, the system SHALL refuse with a translated message that names the wait in minutes, and SHALL create nothing.
- The system SHALL cap the number of live tenan demo (settings). At the cap, after sweeping the expired ones, a start SHALL be refused with a translated message.
- The counter SHALL be kept in the database, so that it applies across containers that share the file and survives a restart. It SHALL hold only a keyed hash.
  The hashed value includes the app name (`aplikasi`) as well as the address, so Tempah and Hadir each have their own budget.
- The hash key SHALL be a dedicated environment variable `RANGKA_DEMO_RAHSIA` of at least 32 characters, not `BETTER_AUTH_SECRET`. It is required while demo is on:
  if it is missing or too short the app SHALL refuse to start any demo (the start answers as "demo off", the buttons are hidden) and log one clear line without the value.

## R6 — Public sign-up off
**User story:** As the owner, I want nobody to create accounts on the live hosts, so that the demo is not a free sign-up service.
- WHILE the sign-up setting is off (default off) the endpoint `POST /api/auth/sign-up/*` SHALL answer 403 and create nothing, in every app. The setting is read at request time.
- Demo users SHALL be created on the server only, by the start route (R1) or the seed. They SHALL have no password a person can use: the only way in is the start route.
- Existing sign-in of seeded accounts (`POST /api/auth/sign-in/email`) SHALL keep working.

## R7 — Reset script
**User story:** As the owner, I want one command that returns the demo to a clean state, so that a nightly job can run it.
- `pnpm demo:set-semula` SHALL delete every tenan demo of every app (with the cleanup of R4), then seed the templat if it is missing, and exit 0.
- Running it twice SHALL give the same state: no tenant, the same template rows, exit 0. It SHALL NOT touch non-demo data except the idempotent template seed.
- The script SHALL print counts only, never a slug of a visitor, a kod or an address. It SHALL exit non-zero with a plain message if the database or the migrations are missing.
- The nightly host cron is part of build phase P12. Note for P12: cron runs with `PATH=/usr/bin:/bin`, so it must call Node 22 by an absolute path given in an environment variable, and `tsx` by repo path.

## R8 — Settings and audit
**User story:** As the owner, I want every demo limit to be a setting, so that I can tune it without a deploy.
- These values SHALL live in config with a default and a schema, never in code: demo on/off, lifetime (≤ max), slug prefix, the rate limit (N, M), the cap on live tenants,
  the trusted proxy list, the buttons (key, role, label key) and the sign-up on/off. Defaults are in one file in `packages/aplikasi`; an app may override in its `konfig.json`.
- An invalid config SHALL stop the app at load with a clear message (as Hadir R3 does).
- WHEN a demo is started, a rate limit is hit for the first time in a window, or tenants are cleaned THEN the system SHALL append an audit entry (skeleton R6).
  The entry SHALL NOT contain an IP address, in clear or hashed; the hash lives only in the rate-limit table.
- Audit rows cascade with their organisation, so entries about deleted or refused tenants SHALL be written under the templat organisation.

## Out of scope
- Real accounts, email verification, password reset and payments in the demo.
- Keeping demo data longer than the lifetime, or exporting it.
- Sharing a tenant between visitors, or between the Tempah and Hadir hosts of one visitor (each host has its own tenant).
- A cross-domain session or single sign-on between laman, Tempah and Hadir.
- Captcha or bot detection beyond the rate limit and the cap.
- The nightly cron itself, the image and `deploy/` changes (P12).

## Build phases

| Requirement | Slice | Note |
|---|---|---|
| R1 One private tenant per visitor | P11b-a (data), P11b-c (route) | Marker tables, tenant creation, reuse |
| R2 Clone of the template | P11b-a | One transaction, id remap, shift |
| R3 Start route and buttons | P11b-c | Shared handler, both apps, laman links |
| R4 Lifetime and expiry | P11b-a | Sweep on start; expired tenant refused |
| R5 Rate limit and capacity | P11b-b | Table counter, trusted-proxy check, cap |
| R6 Public sign-up off | P11b-b | 403 wrapper plus better-auth option |
| R7 Reset script | P11b-a | Root script; cron in P12 |
| R8 Settings and audit | P11b-a (schema, audit), P11b-b (limits) | One defaults file |
| e2e of R1, R3, R5, R6 | P11b-d | Playwright WebKit iPhone 13 |

## R9 — Seed password and template restore (J9a)
**User story:** As the owner, I want the live hosts to refuse the seed password that is written in the public repository, and the demo template to return to its file every night, so that nobody can sign in as the template admin or leave an edit in the template that every clone inherits.
- WHEN the seed runs (`pnpm seed`, `pnpm demo:set-semula`) THEN the system SHALL give every seeded user (members and the jury account) the password `RANGKA_KATA_BENIH` when that variable is set and not empty, otherwise the `kataLaluanDemo` of `benih.json`. The `benih.json` value is for a developer machine only; production SHALL set `RANGKA_KATA_BENIH` in the server secrets file.
- IF `RANGKA_KATA_BENIH` is set and is shorter than 24 characters THEN the system SHALL stop with a plain error that does not contain the value.
- WHEN the seed finds a seeded user that already exists THEN the system SHALL make the credential password of that user match the seed password: IF it does not match (or the credential row has no password) THEN the system SHALL replace it with a new hash and SHALL delete every login session of that user. IF it already matches THEN the system SHALL write nothing, so a second run from the same state changes no table.
- The seed SHALL report how many passwords it replaced (`kataDitukar`).
- WHEN the seed finds an existing seeded organisation whose name differs from the file THEN the system SHALL set the name back to the file value, and only then write.
- WHEN the demo reset runs THEN the system SHALL restore the Tempah template organisation to its file at the frozen template instant: delete all its `tempahan`; delete its `sumber` whose Malay name is not in the file; set the English name, type, capacity and active flag of the remaining `sumber` back to the file values (writing only rows that differ); then seed the missing rows.
- The restore SHALL NOT touch demo visitors: their clones have no `akaun` row and never use a password.
- The password, its hash and `RANGKA_KATA_BENIH` SHALL NOT be printed, logged or written to an audit entry.
- WHEN `deploy/deploy.sh` runs with demo on and the secrets file has no `RANGKA_KATA_BENIH` line THEN it SHALL append one random value, with file mode 0600 and without printing it. The deploy already runs the reset, so the new password reaches the database then.

## R10 — An open seeded sesi stays open in every copy (J9)
**User story:** As a judge, I want the Hadir demo to open with a running sesi and a projector view, so that I can try the rotating code at once.
- WHEN a Hadir tenan demo is cloned AND a template sesi is stored `ditutup` with `tamat` equal to `mula + panjang_minit × 60 000` (closed by the lazy close at its planned end) AND its shifted planned end is after the clone instant THEN the system SHALL copy it as `dibuka` with `tamat` null. A template sesi closed by hand, or closed before its planned end, SHALL be copied as `ditutup` with its `tamat` shifted, as before.
- WHILE an organisation is a demo template (it has a row in `demo_templat`) THEN the lazy sweep of a sesi list load (`tutupLuput`) SHALL close nothing and SHALL return 0. Other organisations SHALL keep the sweep unchanged. Check-in, projector and manual-mark paths SHALL keep their own lazy close.
- WHEN the demo reset runs THEN the system SHALL set every template sesi that the seed file lists as not closed back to `dibuka` with `tamat` null, IF it is `ditutup` and its planned end is after the template instant. It SHALL write only that one column pair of `sesi_hadir`, never a `kehadiran` row, and a second run SHALL write nothing.
- The clone SHALL NOT read the seed file.

## R11 — Join the scanned demo sesi (J10)
**User story:** As a judge with a phone, I want the address shown on the Hadir projector to take me into that same demo copy, so that my check-in reaches the sesi I scanned and the count on the projector moves.
**Cause (measured, 30 Nov to 1 Dec 2026):** a phone without cookies that opens the check-in address of a demo copy goes to sign-in with `ke` set. The only passwordless button, "Try as teacher", starts a NEW copy and drops `ke`, so the phone ends in another organisation.
- WHEN the sign-in page of Hadir is opened with a `ke` that is exactly `/<ms|en>/o/<slug>/hadir/<id>` (no query, no fragment, no further segment, slug and id only `A-Z a-z 0-9 -`) AND the demo is on AND the organisation `<slug>` is a Hadir demo tenant with `tamat_pada` after now AND it is not the organisation of the Hadir `demo_templat` row AND `<id>` is a sesi of that organisation (any status) THEN the system SHALL show one block above the demo block and the password form, with one button "Join this session".
- IF `ke` is anything else (another page, an extra segment, a query, `//host`, `/\host`, an encoded slash, an unknown locale, a missing value), OR the organisation is not a demo tenant, is the template, is a tenant of another app, or has expired, OR the sesi belongs to another organisation THEN the system SHALL NOT show the block, and the page SHALL be as before.
- WHEN a visitor presses "Join this session" THEN the system SHALL `POST /api/demo/sertai` with the fields `lokal` and `ke`, and SHALL sign the visitor in, with a session that ends no later than the tenant, as a demo user with the role `pengguna` of THAT tenant, and redirect (303) to `/<lokal>/o/<slug>/hadir/<id>` rebuilt from the parsed parts, never to the raw `ke`.
- The member chosen SHALL be, in this order: a `pengguna` demo user on the sesi's expected list with no kehadiran in that sesi (first by membership creation time, then by user id); otherwise the first `pengguna` demo user of the tenant. The system SHALL NEVER choose a `pentadbir` or `staf`. IF the tenant has no such user THEN the request SHALL end as "session ended".
- The route SHALL check, in this order: method (non-POST answers 405 with `Allow: POST`), Origin or Referer (foreign or missing answers 403), demo off or no valid secret (redirect with `?demo=mati`), the same per-address rate limit counter as the start route (redirect with `?demo=had`), the scanned sesi and tenant (else redirect with `?demo=sertaiTiada`), the member (else the same redirect). A refused request SHALL write nothing: no session, no user, no audit row.
- Every response SHALL carry `Cache-Control: no-store` and `X-Robots-Tag: noindex`. An unexpected error SHALL roll back, log one line with no address, slug or user id, and redirect with `?demo=gagal`.
- WHEN a join succeeds THEN the system SHALL append one `demo.mula` audit entry under the tenant with `peranan` `pengguna` and `baharu` false. It SHALL create no organisation and no user.
- The route SHALL NOT sign anyone in to a non-demo organisation, to the template, or to an expired tenant, whatever `ke` says.
- The new error `sertaiTiada` ("That demo session has ended. Start your own copy below.") SHALL exist in BM and EN. The block SHALL read all text from the root messages `demo.sertai.*`, use only existing tokens and classes, show a busy state against a double press, and work without JavaScript.
- Tempah, the template, the projector view, the seed data and the deploy files SHALL NOT change.

## R12 — A demo button can name its own template (J27)
**User story:** As the owner, I want one app to offer more than one demo organisation, so that the same skeleton visibly runs two different tenants (for example Tempah's school and its haunted house).
- A butang demo MAY name a template key (setting `templat`, characters `a-z`, `0-9` and `-`). The default template key of a button is the app name.
- WHEN a button names a template key THEN the copy SHALL be cloned from the organisation of that key's `demo_templat` row. A button that names none SHALL clone the template of the app, as before.
- A tenan demo SHALL remember the key of the template it was cloned from. A tenant with no recorded key (written before this requirement) SHALL count as a tenant of the app's default template.
- A live tenant SHALL be reused only for a button of the SAME template. WHEN the visitor presses a button of another template THEN the system SHALL create a new tenant for it, and SHALL leave the first tenant untouched until it expires. One browser MAY therefore own one live tenant per template of one app (R1 reads "per template").
- An app SHALL own its default template and every template its buttons name. A button that names a template its app does not own SHALL be treated as demo off for that button (redirect `?demo=mati`), with one log line that holds no visitor data, and SHALL create nothing.
- The rate limit (R5) SHALL stay per app and address, one budget for all buttons of the app. The cap on live tenants SHALL stay per app and count the tenants of all its templates.
- The sweep (R4) SHALL delete the expired tenants of every template the app owns, and SHALL never delete a template organisation. The reset (R7) SHALL delete the tenants of every owned template and SHALL write a `demo_templat` row for each owned template that has none. The reset SHALL refuse to run, before it deletes anything, when an app owns a template that is not in its template list.
- The database change SHALL be one `ALTER TABLE ... ADD` statement (a nullable column). It SHALL NOT rebuild or drop `demo_organisasi`, because other tables reference it with cascading keys.
- The two existing buttons of Tempah and Hadir SHALL behave exactly as before. The settings defaults file SHALL NOT name a template.
- No display text is added in code. Wiring Tempah's third button, its seed and its messages is the next session (J27-2).
