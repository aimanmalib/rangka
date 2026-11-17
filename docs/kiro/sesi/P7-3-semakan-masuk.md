# P7-3 — Review fixes to Tempah task 15: app name on the sign-in and refusal bars, Tempah sign-in label, refusal heading and text

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T17:39:00Z → 2026-11-17T17:44:30Z
- **Kiro session:** `~/.kiro/sessions/cli/5a4988fa-5f2d-4751-a153-e1a2b7967fed` (found with `scripts/kiro-sesi.sh "Task P7-3"` before running `/usage`)
- **Credits:** **1.43** (`/usage` kiroween-26: 228.35 → 229.78 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse`: i18n check after each message-file write, vitest after each code
  write — 6 hook lines, all OK), allow-listed shell.
- **Files written by Kiro:**
  - Changed: `apps/tempah/src/app/[locale]/masuk/page.tsx` (bar shows `aplikasi.nama`, label `tempah.masuk.garis`),
    `apps/tempah/src/app/[locale]/o/[slug]/layout.tsx` (refusal: bar shows the app name, h1 `tempah.akses.tajuk`, panel text
    `tempah.akses.teks`, `aria-labelledby`), `apps/tempah/src/kerangka/BarRangkaTempah.tsx` (doc comment), `apps/tempah/mesej/{ms,en}.json`.
  - New: `apps/tempah/src/mesej-akses.test.ts` (shape of the three new keys in both languages).
- **Edited by Claude Code (orchestrator):** the session id in the P7-1 and P7-2 logs (they pointed at empty `subagent` stubs created by
  later `/usage` calls; corrected to `93c92ccd…` and `64e2f4fd…`, the transcripts whose first prompt is "Task P7-1" / "Task P7-2");
  new helper `scripts/kiro-sesi.sh` (picks the newest non-empty transcript whose first prompt contains a given text); the setup note in
  `docs/KIRO-SETUP.md`; this log and `kredit.tsv`.

## Why
A reviewer of P7-2 found: the Tempah sign-in bar was empty while the home page shows "Tempah"; the sign-in label read "rangka · masuk"
while every other Tempah page reads "tempah · …"; the refusal panel had no heading and used the core text about an *action*
("You do not have permission to perform this action") instead of saying the user is not a member of this organisation.

## Prompt

```text
Task P7-3 (Rangka): small review fixes to task 15 (Tempah sign-in page and the organisation refusal panel). Do not start task 16.

A reviewer found three design problems:
1. `apps/tempah/src/app/[locale]/masuk/page.tsx` renders `<BarRangkaTempah />` with no name, so the bar on the sign-in page is empty, while the home page shows the app name "Tempah" (`aplikasi.nama`). The sign-in page and the refusal panel in `apps/tempah/src/app/[locale]/o/[slug]/layout.tsx` may not show organisation data, but they should show the app name. Pass the app name (`t("aplikasi.nama")`) as `namaOrg` to `BarRangkaTempah` on both pages (keep the component's doc comment true: update it to say these pages show the app name instead of an organisation).
2. The `GarisUkur` label on Tempah's sign-in page uses the core key `masuk.garis` ("rangka · masuk"), while every other Tempah page uses "tempah · …". Add `tempah.masuk.garis` ("tempah · masuk" in BM, "tempah · sign in" in EN) and use it on that page. Do not change the core `masuk.garis` key (laman uses it).
3. The refusal panel has no heading and shows the core text `ralat.tiadaAkses` ("You do not have permission to perform this action"), which is about an action, not about entering an organisation's page. Add an h1 (style it with the existing `a.tajuk` class from `aplikasi.module.css`) with a new key `tempah.akses.tajuk` and replace the paragraph text with a new key `tempah.akses.teks`. BM: tajuk "Bukan ahli organisasi ini", teks "Akaun anda tidak berdaftar dengan organisasi ini, jadi jadual dan tempahannya tidak dipaparkan. Minta pentadbir organisasi menambah anda, atau log masuk dengan akaun lain." EN: tajuk "Not a member of this organisation", teks "Your account is not registered with this organisation, so its schedule and bookings are not shown. Ask the organisation's administrator to add you, or sign in with another account." Keep `role="alert"` on the panel (put the h1 above the panel, and link the panel to the heading with `aria-labelledby`). Still NO organisation name or data on that page.

Messages: identical keys in `apps/tempah/mesej/{ms,en}.json`. Tokens only, no raw hex, no `backdrop-filter`/`filter: blur`. Keep files under 300 lines.

Tests: add a vitest test in `apps/tempah/src` (no React rendering needed) that loads both message files and checks that `tempah.akses.tajuk`, `tempah.akses.teks` and `tempah.masuk.garis` exist and are non-empty in both languages, that the two languages differ for each, and that `tempah.masuk.garis` starts with "tempah ·" (check the shape, not the full sentence).

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. List every file you created or changed.
```

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah`: 237 passed. Kiro's own run of typecheck, lint and `semak-i18n` passed.
- `next dev` Tempah (3106), WebKit through the real form, signed in as a member of the other organisation: iPhone 13 (BM), 320 px (EN),
  1440 px (BM). Sign-in page: bar "Tempah", label "tempah · masuk" / "tempah · sign in". Refusal page: h1 "Bukan ahli organisasi ini" /
  "Not a member of this organisation", bar "Tempah", the word "Cempaka" nowhere on the page. Account menu opened after scrolling.
  `scrollWidth == clientWidth` on all 9 shots (`state/tangkap/P73-*`).
