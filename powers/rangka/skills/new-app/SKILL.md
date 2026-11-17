---
name: new-app
description: Start a new app on the Rangka skeleton with `pnpm rangka baharu <name>`, then fill its konfig.json and BM + EN message files. Use when asked for a new app, a third app, or to scaffold on the skeleton.
---

# New app on Rangka

Run from the repository root. Never copy another app; always generate.

1. Call `senarai_modul` (no input). It returns `[{ nama, jenis, laluan, keterangan, eksport[] }]`.
   Reuse the packages (`@rangka/teras`, `@rangka/ui`, `@rangka/aplikasi`) via their
   `eksport` entries. `keterangan` is often empty; read the package if unsure.
2. Read `packages/penjana/konfig.json`: `corakNama` (name pattern), `namaTerpelihara`
   (reserved names), `portMula`. The name must match, not be reserved, not exist in `apps/`.
3. Run `pnpm rangka baharu <name> --tajuk-ms "<BM title>" --tajuk-en "<EN title>"`.
   Add `--kering` first to list the files without writing. Without the title flags both
   titles become the capitalised name. The port is picked automatically.
4. Run `pnpm install`, then `pnpm --filter @rangka/<name> dev` (the generator prints both).
5. Fill `apps/<name>/konfig.json`. The generator already set these; check them:
   - `nama`: the slug (2 to 40 chars, `a-z 0-9 -`). Do not change it.
   - `lokaliti.lalai`: `ms` or `en`. Keep `ms`.
   - `pengepala.noindex` (boolean) and `pengepala.cacheHtml` (Cache-Control string).
   - `pwa.nama`, `pwa.namaPendek` (short name for the home screen; shorten if long),
     `pwa.keterangan.ms` and `.en` (one sentence each; replace the generic one).
   - `pwa.warnaTema`, `pwa.warnaLatar`: `#RRGGBB` only.
   - `tetapan`: object for app-specific defaults an admin may change (lists, limits).
   No other fields exist; `muatKonfig` throws `konfig.json: <field>: ...` on a bad value.
6. Call `skema_tetapan` (no input). It returns `{ skema, lalai }` for the organisation
   settings (`nama`, `logo`, `warna`, `zonMasa`, `waktuOperasi`, `tajuk`, `subtajuk`).
   Those live in the database and the pentadbir screen, not in `konfig.json`. Read
   them with `@rangka/teras`; do not copy or invent them.
7. BM/EN text. The generator wrote `apps/<name>/mesej/ms.json` and `en.json` with keys
   `aplikasi.{nama,tajuk,pengenalan,garis,bahasa,lokaliti.ms,lokaliti.en}` and
   `tiada.{tajuk,penerangan,utama}`. Rewrite `aplikasi.tajuk` and `aplikasi.pengenalan`
   (they are placeholder text) in both files. Keep the other keys; the template uses them.
   Add new keys to both files with identical structure. No display strings in code.
8. Add screens with the `screen-from-spec` skill, not by hand.
9. Check, and fix everything reported before finishing:
   - `node scripts/semak-i18n.mjs`
   - `pnpm -s typecheck`

## Files the generator writes (apps/<name>/)

The template in `packages/penjana/templat/` holds only `*.templat` files (for example
`package.json.templat`); the generator drops the suffix. Lint and typecheck do not check the
template. They check the generated apps, which are the proof that the template works. Never
edit a generated app and expect the template to change: edit the `.templat` file instead.

`konfig.json`, `package.json`, `tsconfig.json`, `next.config.ts`, `next-env.d.ts`,
`mesej/{ms,en}.json`, `public/ikon/`, `src/konfig.ts`, `src/proxy.ts`,
`src/i18n/{routing,request,navigation}.ts`, `src/kerangka/{Pautan,TogolBahasaApp}.tsx`,
`src/app/manifest.ts`, `src/app/not-found.tsx`, `src/app/[locale]/` (layout and home page).

## Rules

- Colours, spacing and type come from `packages/ui/tokens.css`. No raw hex in components.
- No `backdrop-filter`, no `filter: blur`, no ALL CAPS labels, no emoji icons.
- Seed and demo data must be invented. No real people or organisations.
- Files stay small (under 300 lines). Add a test for each feature.
