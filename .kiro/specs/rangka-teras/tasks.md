# Tasks — rangka-teras

- [x] 1. Workspace scaffold (P2)
  - Root `package.json` (private, `packageManager: pnpm@12.9.1`, engines node ≥ 22, scripts lint/typecheck/test/semak-i18n),
    `pnpm-workspace.yaml`, `tsconfig.base.json` (strict), `biome.json`, `vitest.workspace.ts`, `.nvmrc` (22).
  - `packages/teras`: `package.json`, `tsconfig.json`, `src/i18n.ts` (locales `ms`,`en`, default `ms`, `isLocale`), `src/index.ts`,
    `mesej/{ms,en}.json` (app name, language names, common actions), unit test `src/i18n.test.ts`.
  - `packages/ui`: `package.json`, `tsconfig.json`, `tokens.css` holding the REKA.md tokens, `src/index.ts` exporting token names, test.
  - `apps/laman`: minimal Next.js App Router + next-intl, `/[locale]` home page using messages only, `mesej/{ms,en}.json`, BM/EN switch link.
  - _Requirements: R1, R2, R7_
- [x] 2. `scripts/semak-i18n.mjs` + `scripts/gerbang-ujian.sh` + test fixtures for semak-i18n (P2) — _R1, R2_
- [x] 3. DB + Drizzle schema (organisasi, pengguna, ahli, tetapan, audit) + migrations (P3) — _R3, R4, R5, R6_
- [x] 4. Settings schema + defaults file + service with audit (P3) — _R5, R6_
- [x] 5. better-auth sign-in + role guard (P3) — _R4_
- [x] 6. Admin settings screen (P3) — _R5_
- [x] 7. Seed fictional demo data (P3) — _R9_
- [ ] 8. `packages/ui` components + app shell + PWA (P4) — _R7_
- [ ] 9. Kiro hooks + custom agent (P4) — _R1, R2_
- [x] 10. Generator `pnpm rangka baharu` (P5) — _R8_
- [x] 11. MCP server `packages/mcp-rangka` (P5) — _R8_
- [x] 12. `apps/laman` content: what Rangka is, how to use, links to both demos (P5) — _R7_
- [x] 13. X-ray data (P12b-1): `packages/aplikasi/src/xray/kawasan.json`, `scripts/asal-usul.mjs`, `scripts/peratus-rangka.mjs` (+ shared `scripts/xray-bersama.mjs`), root script `xray:jana`, tests in the `scripts` project, generated `asal-usul.json` and `peratus.json` — _R10_
- [x] 14. X-ray UI (P12b-2): overlay in Tempah and Hadir (key `X` and a toggle, off by default, lines and labels from the generated files, BM/EN messages, no layout shift, no blur) — _R10_
