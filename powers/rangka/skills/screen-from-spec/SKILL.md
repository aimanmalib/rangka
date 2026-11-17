---
name: screen-from-spec
description: Turn one requirement of a spec under .kiro/specs/ into a screen in a generated Rangka app, with BM and EN messages and a test. Use when asked to build, add or scaffold a screen from a requirement such as R7.
---

# Screen from a spec requirement

Run from the repository root. The app must already exist in `apps/` (made with
`pnpm rangka baharu`, see the `new-app` skill) and `pnpm install` must have run.

1. Call `keperluan_spec` with `spec` (folder under `.kiro/specs/`; default
   `rangka-teras`) and `id` (for example `R7`). It returns `[{ id, tajuk, teks }]`;
   `teks` holds the user story and the acceptance criteria. Without `id` you get every
   requirement, which is how to find valid ids. Some requirements describe shared
   packages (R7 is the UI kit in `packages/ui`); then the screen must import them, not
   rebuild them. Call `senarai_modul` to see their `eksport` entries.
2. Call `skema_tetapan` (no input). It returns `{ skema, lalai }` for organisation
   settings only: `nama`, `logo`, `warna`, `zonMasa`, `waktuOperasi` (keys `isn sel rab
   kha jum sab aha`, each `{ buka, tutup }` or null), `tajuk`, `subtajuk`. List which the
   screen reads. A value that is not there goes in the app's `konfig.json` `tetapan`; say
   so, never hard-code it.
3. Call `cipta_skrin` with:
   - `aplikasi`: existing folder name in `apps/`
   - `skrin`: new route segment, for example `jadual-minggu` (pattern `^[a-z][a-z0-9-]{1,29}$`)
   - `keperluan`: requirement ids, for example `["R7"]` (each like `R8`)
   - `tajuk` and `keterangan`: each `{ ms, en }`; both languages are required
   It writes `apps/<aplikasi>/src/app/[locale]/<skrin>/page.tsx` and the keys
   `skrin.<key>.{garis,tajuk,keterangan}` in both message files (`<key>` is the route in
   camelCase, so `jadual-minggu` gives `jadualMinggu`). It returns `{ fail: [...] }` and
   refuses, writing nothing, when the page or those keys already exist.
4. Open the generated `page.tsx` and build the real content. Read text with next-intl
   from the message files; never write display strings in code.
5. Add the other keys the screen needs to both `apps/<app>/mesej/ms.json` and `en.json`,
   with identical key structure and no empty values.
6. Read values from settings or `konfig.json`. Use tokens from `packages/ui/tokens.css`
   and components from `@rangka/ui` (`./kerangka`, `./komponen`). No raw hex.
7. Add a vitest test with fixtures. Do not assert owner-editable values.
8. Go through `references/checklist.md`, then run:
   - `node scripts/semak-i18n.mjs`
   - `pnpm -s typecheck`

## Rules from `.kiro/steering/`

- Every user-facing string lives in the BM and EN message files.
- Nothing an administrator may change is hard-coded.
- No `backdrop-filter`, no `filter: blur`, no ALL CAPS labels, no emoji icons.
- Touch targets at least 44 px; no horizontal overflow at 320 px.
