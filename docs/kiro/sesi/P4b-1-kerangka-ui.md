# P4b-1 — Shared skeleton shell moved into `packages/ui`

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set so hook output is kept
- **Start / end (UTC):** 2026-11-17T06:27:13Z → 2026-11-17T06:32:48Z
- **Credits:** **8.03** (`/usage` kiroween-26: 18.32 → 26.35 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `packages/ui/src/css.d.ts`, `packages/ui/src/index.ts`, `packages/ui/package.json` (`./kerangka` export),
  `packages/ui/src/kerangka/{index,jenis,namaIkon,tema}.ts`, `packages/ui/src/kerangka/{Ikon,GarisUkur,BarRangka,TogolBahasa,MenuAkaun,NavRangka,KerangkaAplikasi}.tsx`,
  `packages/ui/src/kerangka/{garisUkur,bar,menu,nav,kerangka}.module.css`, seven test files `packages/ui/src/kerangka/*.test.ts(x)`,
  `apps/laman/src/kerangka/{Pautan,TogolBahasaLaman,NavRangkaLaman,MenuAkaunLaman,BarRangkaLaman}.tsx`, `apps/laman/src/lib/konfigLaman.ts`,
  `apps/laman/src/app/[locale]/o/[slug]/tolak.module.css`, and the importers `o/[slug]/{layout,page,tetapan/page}.tsx`, `[locale]/{page,masuk/page,not-found}.tsx`.

Why: Tempah and Hadir (P6, P9) must reuse one shell, not copy it. `packages/ui` now holds the bar, language switch, account menu,
navigation, ruler line, icons and the shell wrapper. It has no `next` or `next-intl` imports and no user-facing text: apps pass
translated strings and their own link component. `apps/laman` keeps thin client adapters in `src/kerangka/`.

## Hooks — what they printed (quoted from `KAIT_LOG`)
47 hook lines: 46 `postToolUse` and 1 `stop`. `agentSpawn` did not run (as recorded in D12).
- 28 writes under `packages/ui/src/` ran the scoped suite, each time `selepas-tulis packages/ui/src/kerangka/TogolBahasa.tsx [kait] vitest packages/ui: OK`.
  None of those runs failed.
- 19 writes outside `packages/*/src` and the message files: `[kait] no check applies`.
- `stop` (06:33:44Z): `i18n: OK`, then `typecheck: problems`:
  `src/app/[locale]/o/[slug]/Ikon.tsx(5,15): error TS2459: Module '"@/lib/konfigLaman"' declares 'NamaIkon' locally, but it is not exported.`
  (same for `NavRangka.tsx`). Those were the old copies Kiro could not delete (below). The hook found them, and they were removed.

## Kiro's own report (kept, shortened)
- `namaIkon` lives in a JSX-free file (`namaIkon.ts`) because `next.config.ts` imports `konfigLaman.ts`, which then must not pull in
  components or CSS modules. `konfigLaman.ts` takes `NamaIkon` from `@rangka/ui`; its own `ikonSah` export is gone.
- `KerangkaAplikasi` without `nav` renders the bar and children directly, so the refusal page looks as before.
- `Pautan.tsx` narrows `locale` with `isLokaliti` because next-intl types it as `"ms" | "en"`; no `as any`.
- The org colour now passes `warnaSah` (plain `#rgb`/`#rrggbb` only) before it reaches the `style` attribute; before, it went through unchecked.
- "I couldn't delete the 11 old files … the one `rm` call I tried was refused in non-interactive mode."
  (`[denied] tool permission approval is not supported in non-interactive mode`)

## Edited by Claude Code (orchestrator)
- Before the session: `packages/ui/package.json` (react/react-dom as peer + dev deps, `@types/react*`), `packages/ui/tsconfig.json`
  (`jsx: react-jsx`, include `*.tsx`), `pnpm install` (lockfile).
- After the session: `git rm` of the 11 replaced files Kiro listed (`o/[slug]/{Ikon,BarRangka,MenuAkaun,NavRangka,TogolBahasa}.tsx`,
  `o/[slug]/{bar,menu,nav,kerangka}.module.css`, `[locale]/GarisUkur.tsx`, `[locale]/garisUkur.module.css`). Then
  `biome check --write packages/ui` (format and import order), and one comment in `BarRangka.tsx` was changed: the `biome-ignore` for a Next-only
  rule became a plain comment, because the rule no longer applies outside the app.

## Checks run by Claude Code (orchestrator)
`pnpm -s typecheck` clean; `vitest run` 29 files and 238 tests passed (193 before); `semak-i18n` 2 pairs, 0 problems; `biome check .` clean.

## Prompt

```text
Task P4b-1 (Rangka): move the shared skeleton shell out of apps/laman into packages/ui, so the coming apps (apps/tempah, apps/hadir) reuse it instead of copying it. Do not run commands yourself; the agent hooks run the checks. packages/ui/package.json and tsconfig.json were already prepared by the orchestrator (react/react-dom peer + dev deps, jsx react-jsx, src/**/*.tsx included) — do not change dependencies.

Rules as always: every user-facing string comes from the apps' message files (apps/laman/mesej/ms.json + en.json, same keys) — packages/ui components NEVER contain user-facing text, they take already-translated strings as props; colours/spacing/radius only via tokens in packages/ui/tokens.css; docs/REKA.md bans (no backdrop-filter, no filter: blur, no ALL CAPS, inline SVG line icons stroke 1.75); touch targets >= 44 px; no horizontal overflow at 320 px; files < 300 lines. The rendered HTML, class behaviour and visual result of apps/laman must stay the same (same data-ujian attributes, same aria labels, same layout at 320/390/1440 px).

1. packages/ui must NOT import next, next-intl or anything from apps/. Where a component needs a link, it takes a `Pautan` prop: `type KomponenPautan = ComponentType<{ href: string; className?: string; children: ReactNode; "aria-current"?: "page"; locale?: string; "data-aktif"?: string }>` (export it from packages/ui/src/kerangka/jenis.ts); apps pass their next-intl Link.

2. New folder packages/ui/src/kerangka/ (CSS modules live next to the components; add packages/ui/src/css.d.ts declaring `*.module.css` as `{ readonly [k: string]: string }`):
   - Ikon.tsx — the icon set from apps/laman/src/app/[locale]/o/[slug]/Ikon.tsx (export `namaIkon` as a const array and `type NamaIkon`; apps/laman/src/lib/konfigLaman.ts must then take NamaIkon/the allowed list from @rangka/ui instead of defining its own).
   - GarisUkur.tsx + garisUkur.module.css — from apps/laman/src/app/[locale]/GarisUkur.tsx (same props: label).
   - BarRangka.tsx + bar.module.css — presentational: props `namaOrg`, `logo`, `children` (the right-hand side slot). No MenuAkaun/TogolBahasa import inside.
   - TogolBahasa.tsx — presentational: props `label` (nav aria-label), `pilihan: { locale: string; href: string; label: string; semasa: boolean }[]`, `Pautan`. Styles stay in bar.module.css.
   - MenuAkaun.tsx ("use client") + menu.module.css — the <details> menu with the same Escape / outside-click behaviour, focus return to summary, data-ujian="menu-buka". Props: `nama`, `emel`, `labelPeranan?: string`, `teks: { menu: string; keluar: string; keluarSedang: string; ralatKeluar: string }`, `onKeluar: () => Promise<boolean>` (true = signed out; false/throw = show the error line). It owns the busy/error state.
   - NavRangka.tsx + nav.module.css — presentational: props `label`, `item: { kunci: string; href: string; label: string; ikon: NamaIkon; semasa: boolean }[]`, `Pautan`. Same phone bottom bar / desktop rail styling.
   - KerangkaAplikasi.tsx + kerangka.module.css — the shell wrapper used by o/[slug]/layout.tsx: props `warna?: string`, `bar: ReactNode`, `nav?: ReactNode`, `children`. It sets `--papan` on the wrapper only when `warna` passes `warnaSah(warna)` (new pure function in packages/ui/src/kerangka/tema.ts: accepts #rgb or #rrggbb hex only; anything else → no override, so an org setting can never inject CSS). Export `gayaTema(warna)` returning the style object (empty object when invalid).
   - packages/ui/src/kerangka/index.ts re-exports all of the above; packages/ui/package.json "exports" gains "./kerangka": "./src/kerangka/index.ts" (this one exports edit is allowed).

3. Unit tests (vitest, node environment, `renderToStaticMarkup` from react-dom/server — no jsdom), files packages/ui/src/kerangka/*.test.tsx and tema.test.ts:
   - tema: valid #abc / #A1B2C3 accepted; "red", "#12", "#1234567", "url(x)", "#fff;background:red", "" rejected; gayaTema returns {} for rejected values.
   - TogolBahasa: renders one link per pilihan, aria-current="page" only on the semasa one, nav has the given aria-label.
   - NavRangka: aria-current only on the semasa item; labels come from props (assert a label you pass in appears, not fixed wording).
   - BarRangka: no <img> when logo is empty; renders children.
   - MenuAkaun: summary has data-ujian="menu-buka" and the menu aria-label; role label shown only when labelPeranan is given.
   - KerangkaAplikasi: style contains --papan for a valid colour and not for an invalid one.
   - Ikon: every name in namaIkon renders an <svg aria-hidden="true">.

4. apps/laman switches to the shared shell, deleting the moved files (Ikon.tsx, BarRangka.tsx, bar.module.css, MenuAkaun.tsx, menu.module.css, NavRangka.tsx, nav.module.css, kerangka.module.css from o/[slug]/, and [locale]/GarisUkur.tsx + garisUkur.module.css) — if a page still needs a class that lived in a deleted CSS file (e.g. the refusal panel in layout.tsx), move just that rule to a small local module next to the page:
   - thin client adapters in apps/laman/src/kerangka/ (new folder): `TogolBahasaLaman.tsx` (useLocale, usePathname, useTranslations("laman") → pilihan with href = current path, passes the next-intl Link), `NavRangkaLaman.tsx` (usePathname + existing `navAktif` → item with semasa, labels from useTranslations("navigasi")), `MenuAkaunLaman.tsx` (useTranslations("akaun") / ("peranan"), the existing sign-out fetch POST /api/auth/sign-out with body {} returning res.ok, then router.replace("/") + router.refresh()), `BarRangkaLaman.tsx` (server-safe: BarRangka + TogolBahasaLaman + optional MenuAkaunLaman, same props as the old BarRangka so callers change only their import).
   - update every importer: o/[slug]/layout.tsx (use KerangkaAplikasi with warna = tetapan.warna), o/[slug]/page.tsx, o/[slug]/tetapan/page.tsx, [locale]/page.tsx, [locale]/masuk/page.tsx, [locale]/not-found.tsx — GarisUkur from "@rangka/ui/kerangka".
   - the Link type from next-intl may not match KomponenPautan exactly; if so, wrap it in a tiny adapter component in apps/laman/src/kerangka/Pautan.tsx rather than using `as any`.

At the end, list every file you created, changed and deleted.
```
