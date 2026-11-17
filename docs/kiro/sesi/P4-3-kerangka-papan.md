# P4-3 — Signed-in skeleton: sticky bar, account menu, bottom nav / left rail, organisation dashboard

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set so hook output is kept
- **Start / end (UTC):** 2026-11-17T04:58:49Z → 2026-11-17T05:05:15Z
- **Credits:** **10.83** (`/usage` kiroween-26: 6.73 → 17.56 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `packages/teras/src/auth/organisasiPengguna{,.test}.ts`, `packages/teras/src/pelayan.ts`, `apps/laman/konfig.json`, `apps/laman/mesej/{ms,en}.json`, `apps/laman/src/lib/{konfigLaman,konfigLaman.test,konteksOrg,hariIni,hariIni.test,navAktif,navAktif.test}.ts`, `apps/laman/src/app/[locale]/{page.tsx,laman.module.css}`, `apps/laman/src/app/[locale]/o/[slug]/{layout,page,BarRangka,MenuAkaun,NavRangka,Ikon}.tsx`, `apps/laman/src/app/[locale]/o/[slug]/{kerangka,bar,menu,nav,papan}.module.css`, `apps/laman/src/app/[locale]/o/[slug]/tetapan/{page,SenaraiAudit}.tsx`

## Hooks — what they printed (quoted from `KAIT_LOG`)
The hooks ran 41 times in this session: 40 `postToolUse` runs and 1 `stop` run. The `agentSpawn` hook never ran (0 `mula` lines), which is recorded in D12.
- Writes to the message files: `selepas-tulis apps/laman/mesej/ms.json [kait] i18n: OK` (×4, after both files had the new keys).
- Writes under `packages/teras/src/` ran the scoped suite `vitest packages/teras` three times at once and reported a failure:
  `FAIL src/auth/auth.test.ts > ciptaAuth > sign-in berjaya selepas sign-up — Error: Test timed out in 5000ms`. This came from three
  parallel runs competing for the CPU, not from a code fault: the full suite run by the orchestrator afterwards passed 193/193.
- `stop` (05:06:47Z): `i18n: OK`, then `typecheck: problems … src/app/[locale]/masuk/page.tsx(31,8): error TS2739: Type '{ namaOrg: string; logo: string; }' is missing the following properties from type 'Props': pengguna, peranan`.
  This is a real bug: the sign-in page would have crashed. It was fixed in P4-4.

## Kiro's own report (kept, shortened)
`peranan.*` labels did not exist in `packages/teras/mesej`, so they were added to the laman messages. `--bayang-terapung` already existed in
`tokens.css`. The hard-coded GarisUkur label on the settings page was flagged (fixed in P4-4).

## Prompt

```text
Task P4-3 (Rangka, apps/laman + packages/teras): the signed-in skeleton — navigation after sign-in and an organisation dashboard at /[locale]/o/<slug> (today that URL is a 404 and there is no navigation after signing in). Do not run commands yourself; the agent hooks run the checks. Rules as always: every user-facing string in BOTH apps/laman/mesej/ms.json and en.json (same keys); colours/spacing/radius only via tokens from packages/ui/tokens.css; docs/REKA.md bans (no backdrop-filter, no filter: blur, no shadows on plain panels, no ALL CAPS, no emoji icons — inline SVG line icons, stroke 1.75); touch targets ≥ 44 px; no horizontal overflow at 320 px; files < 300 lines; tunable values in apps/laman/konfig.json, not in code.

1. packages/teras: add `organisasiPengguna(db, penggunaId)` (new file `src/auth/organisasiPengguna.ts`, exported from `src/pelayan.ts`) returning `{ slug, nama, peranan }[]` for every organisation the user is a member of, ordered by nama. Add a vitest test next to it using the existing fixture helpers in `src/ujian/fixture.ts` (two orgs, user member of one → one row with the right role; non-member → []).

2. apps/laman/konfig.json gains (and `src/lib/konfigLaman.ts` validates, with tests extended in `konfigLaman.test.ts` — assert the validation behaviour, not the current values):
   - "navigasi": [{"kunci": "papan", "laluan": "", "ikon": "rumah", "peranan": ["pentadbir","staf","pengguna"]}, {"kunci": "tetapan", "laluan": "/tetapan", "ikon": "gear", "peranan": ["pentadbir"]}]  (laluan is appended to /o/<slug>; kunci is the message key under `navigasi.`)
   - "papan": {"hadAudit": 5}

3. Shared shell for every page under /[locale]/o/[slug]: new `apps/laman/src/app/[locale]/o/[slug]/layout.tsx` (server). It: checks the session (`sesiSemasa` from `@/lib/pelayan`; no session → redirect to `/<locale>/masuk?ke=<current path>`), looks up the org and the user's role (`organisasiIkutSlug`, `perananAhli` from `@rangka/teras/pelayan`; unknown org → notFound(); not a member → render the existing calm refusal panel style with a link home), reads the org settings (`bacaTetapan`) and sets `--papan` to the org colour on the wrapper (as tetapan/page.tsx does today), then renders:
   - `BarRangka` (update the existing component): sticky top bar (position: sticky; top: 0; z-index above content; solid `--papan`, NO backdrop-filter), logo + org name left; right: TogolBahasa + an account menu `MenuAkaun.tsx` (client): a `<details>`-based menu (summary = 44 px button with a person icon and `aria-label`), panel positioned absolutely under the bar, `--kertas` background, 1 px `--garis` border, radius `--jejari-panel`, the REKA floating-layer shadow `0 12px 32px -12px rgb(20 32 43 / .35)` (put it in tokens.css as `--bayang-terapung` if missing), showing user name, e-mail, role label (`peranan.<role>` messages), and a "Sign out" button: POST `/api/auth/sign-out` (JSON body `{}`), then `router.replace('/')` + `router.refresh()`. Close the menu on Escape and on outside click. Give the summary `data-ujian="menu-buka"`.
   - `NavRangka.tsx` (server or client, using `usePathname` for `aria-current="page"`): items from konfig `navigasi` filtered by the user's role, each with its SVG icon (`Ikon.tsx`: rumah, gear, keluar, orang — 24 px, stroke currentColor 1.75, aria-hidden). Phone (< 1024 px): fixed bottom bar (height 64 px + `env(safe-area-inset-bottom)`, `--kertas` background, top border `--garis`, items equal width, icon above label, active item `--papan` text with a 3 px `--pensel` top marker); the content gets bottom padding so nothing hides behind it. Desktop (≥ 1024 px): left rail 240 px, `--kertas`, right border `--garis`, items as rows (icon + label, 44 px), active item with a 3 px `--pensel` left marker; content area max 960 px, left-aligned.
   - children.
   Then remove the now-duplicated BarRangka/theme wrapper from `tetapan/page.tsx` (the layout provides them; keep its role guard so only pentadbir sees the form).

4. Dashboard `apps/laman/src/app/[locale]/o/[slug]/page.tsx` (server, CSS in `papan.module.css`): GarisUkur label "rangka · papan pemuka" (from messages), h1 = org title from settings in the current locale (`tetapan.tajuk[locale]`), subtitle `tetapan.subtajuk[locale]`; a line "Signed in as <name> · <role>"; a "Today" panel showing today's opening hours in the org's time zone (`tetapan.zonMasa`, `tetapan.waktuOperasi`; closed day → "Closed today"); an "Apps" panel with a calm empty state ("Apps built on this skeleton will appear here.") — no fake app tiles; for pentadbir only, a "Recent changes" panel listing the last `papan.hadAudit` audit rows (`senaraiAudit`, reuse the formatting approach of tetapan/SenaraiAudit.tsx — reuse the component if it fits) and a link to Settings. Plain bordered panels (1 px --garis, radius --jejari-panel, --kertas), one column on phone, two columns ≥ 900 px.

5. Home page `apps/laman/src/app/[locale]/page.tsx`: when a session exists, replace the top-bar "Sign in" link with nothing and show, above the hero intro, a panel "Your organisations" listing `organisasiPengguna` results as links to `/o/<slug>` (name + role label). Signed-out view stays as it is.

Message namespaces to add: `navigasi` (papan, tetapan, utama), `akaun` (menu, keluar, keluarSedang, ralatKeluar), `papan` (garis, masukSebagai, hariIni, tutupHariIni, buka, aplikasi, aplikasiKosong, perubahan, perubahanKosong, keTetapan), `laman.organisasiAnda`, and role labels `peranan.pentadbir|staf|pengguna` (only if not already present in packages/teras/mesej — check first and reuse).

At the end, list every file you changed and every message key you added.
```
