# P9-1 — Spec `hadir`, phase 1: requirements (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T13:51:12Z → 2026-11-18T13:53:55Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/c5f4ddcd-fb49-4a87-be16-efebb5838c60` (`scripts/kiro-sesi.sh "Task P9-1"` before `/usage`)
- **Credits:** see P9-2: **11.15** for P9-1, P9-2 and P9-3 together (`/usage` kiroween-26: 420.74 → 431.89 of 4000, read before P9-1 and after P9-3).
- **Kiro features used:** spec workflow (requirements phase, EARS criteria), custom agent `rangka` (steering + specs + REKA as
  resources), MCP tools `@rangka/senarai_modul`, `@rangka/skema_tetapan`, `@rangka/keperluan_spec` (all `Completed`), agent hook `postToolUse`.
- **File written by Kiro:** `.kiro/specs/hadir/requirements.md` (R1–R14, Out of scope, Build phases P9/P10/P11).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `2026-11-18T13:53:32.511Z selepas-tulis .kiro/specs/hadir/requirements.md [kait] no check applies` (a spec file has no i18n or vitest check).

## Assumptions Kiro reported (from its closing message)
- Code length, rotation, grace, wrong-code limit and lockout are copied onto the sesi when it opens; later settings changes affect new sesi only.
- The projector QR encodes only the check-in URL; people still type the code, so the code never appears in a URL.
- The projector page shows no names. A closed sesi cannot be reopened and its stored codes are erased; a sesi also closes when its
  planned length passes (server time). A sesi may open outside `waktuOperasi` (shifts, early assemblies).
- The wrong-code limit triggers a lockout whose length is a setting; only the lockout is audited, never a typed code.

## Checks run by Claude Code (orchestrator)
- `legasi semak --lintas --kandidat .kiro/specs/hadir/requirements.md`: `LULUS (24 perenggan × 19 ciptaan disekat, 0 padanan istilah rahsia)`.
  The prompt fixed the method as plain on purpose (random stored codes per window, optional one-window grace, signed-in members,
  database uniqueness) and listed what stays out (location, device identity, sensors, phone-computed codes, offline).

## Edited by Claude Code (orchestrator)
- Nothing in the spec. Claude wrote the prompt below and read the result.

## Prompt

```text
Task P9-1 (Rangka): write the REQUIREMENTS phase of a new Kiro spec for the second app, Hadir. Create ONE file: `.kiro/specs/hadir/requirements.md`. Do not write design.md or tasks.md yet (later phases). Do not write code.

Before writing, read: `.kiro/specs/tempah/requirements.md` (the format to follow, and how the first app reused the skeleton), `.kiro/specs/rangka-teras/requirements.md` (skeleton requirements R1–R9 that Hadir builds on), `.kiro/steering/product.md`, `.kiro/steering/structure.md`, `.kiro/steering/tech.md`, `docs/REKA.md`, `konsep/k1/index.html` (the approved concept: the Hadir panel with the big code, the countdown bar and the live count), `apps/tempah/konfig.json` and `apps/tempah/src/domain/izin.ts` (how Tempah keeps limits in config and permissions in one table). Call the MCP tools `@rangka/senarai_modul`, `@rangka/skema_tetapan` and `@rangka/keperluan_spec` (spec `rangka-teras`) so the requirements reuse what the skeleton already provides instead of re-specifying it.

Product brief (from the owner's plan): Hadir is plain attendance with a rotating code — app B on the Rangka skeleton (`apps/hadir`, generated with `pnpm rangka baharu hadir`). A pentadbir (admin) or staf (teacher) opens a sesi (attendance session: a class, a meeting, an assembly, a shift) for the organisation. The projector page shows a short numeric code in large type, a countdown until it changes, and the live count "27 / 31 hadir"; the code changes every N seconds (a setting). People sign in on their phones and type the code (or scan a QR on the projector that opens the check-in page for that sesi) to mark themselves hadir (present). A code that has expired is rejected; a person is never counted twice in the same sesi; a sesi that is closed accepts nothing. Later phases (write requirements for them too, so the spec is complete, but mark which build phase each belongs to): roles and permissions (pentadbir manages everything, staf opens and closes sesi and sees the list, pengguna only checks in and sees their own record), phone layout, Hadir-specific settings on the admin settings screen (code length, rotation seconds, grace window, who counts as expected), a percentage report per sesi and per person with CSV export, and empty/error states.

Keep the method PLAIN and conventional — this is deliberate:
- Each code is a random number from a cryptographically secure generator, stored server-side with the sesi and the time window it belongs to. Validity = the current window, plus at most one previous window when a grace setting allows it (to cover typing time). Nothing more clever: no location, no device fingerprinting, no Bluetooth, no camera checks, no signal or sensor data, no codes derived on the phone, no offline check-in.
- Check-in requires a signed-in member of the organisation (skeleton auth). Uniqueness of (sesi, person) is enforced by the database, not only by code.
- Rate-limit wrong codes per person per sesi (limit is a setting).

Rules for the requirements:
- Same format as the Tempah spec: numbered `## R<n> — <title>`, a **User story** line, then EARS acceptance criteria (`WHEN … THEN the system SHALL …`, `IF … THEN …`, `WHILE …`). English text; use the Malay domain words (sesi, kehadiran = attendance record, kod, hadir, pentadbir, staf, pengguna) with the English meaning on first use.
- Every number or list an owner could change (code length, rotation seconds, grace windows, wrong-code limit, default sesi length, sesi types such as kelas/mesyuarat/perhimpunan) is a SETTING with a default, never a fixed number in code — say so in the criteria.
- Expected attendees: a sesi has an expected list (all members with a chosen role, or a chosen subset) so the count reads "x / y" and the report can give a percentage; people outside the list who are members may still check in and are shown separately — state the rule.
- Time: instants stored in UTC; the organisation's `zonMasa` setting decides how times are shown and which day a sesi belongs to. Code windows are computed from server time only.
- Live count: the projector page updates without a full reload (polling at an interval that is a setting is fine; say so). No websockets required.
- Bilingual BM + EN for every user-facing text (skeleton R2); every query scoped to the organisation (skeleton R3); every change (sesi opened/closed, check-in, manual mark by staf, settings changed) recorded in the audit log (skeleton R6). The current code itself is never written to the audit log or to any client except the projector page of a user allowed to show it.
- Demo data is fictional only (no real people, no real schools, no celebrity names).
- End the file with a short "## Out of scope" list (location/geofence, biometrics, offline mode, native apps, payroll/shift pay, WhatsApp, anything beyond the plain method above) and a "## Build phases" table mapping each R to P9 (core model and flow: sesi, rotating code, check-in, expired code rejected, no double count, projector page, property tests), P10 (roles, phone layout, settings screen, e2e) or P11 (report, CSV, empty/error states, polish).

Keep it focused: about 10–14 requirements. List the file you wrote and any assumption you made.
```
