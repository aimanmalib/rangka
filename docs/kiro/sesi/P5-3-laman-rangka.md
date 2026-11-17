# P5-3 — The Rangka site: what, why, how to start an app, demo links (Kiro called the MCP tools first)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T09:28:36Z → 2026-11-17T09:31:40Z (the `stop` hook finished at 09:33:19Z)
- **Credits:** counted with P5-2: **8.74** for both sessions (`/usage` kiroween-26: 60.93 → 69.67 of 4000); see `P5-2-mcp-rangka.md`.
- **Kiro features used:** **our own MCP server** (`.kiro/settings/mcp.json` server `rangka`, pulled into the agent by `includeMcpJson`),
  custom agent `rangka`, agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Spec:** `.kiro/specs/rangka-teras` R7 + R8, task 12.
- **Files written by Kiro:** `apps/laman/konfig.json` (new `demo` list), `apps/laman/mesej/ms.json`, `en.json`, `src/lib/konfigLaman.ts`
  (`demo` validation + `demoUntukLaman()`), `src/lib/konfigLaman.test.ts`, `src/app/[locale]/page.tsx`, `laman.module.css`, new
  `rangka.module.css` and `_laman/Rajah.tsx`, `ApaDapat.tsx`, `CaraMula.tsx`, `CubaDemo.tsx`.

## MCP tool calls (quoted from the Kiro output)
```text
[tool] Running: @rangka/senarai_modul
[tool] Running: @rangka/keperluan_spec
[tool] Running: @rangka/keperluan_spec
[tool] Running: @rangka/skema_tetapan
```
Kiro's own account of what it took from each call: `senarai_modul` gave the five shared packages shown in the diagram (only `mcp-rangka`
had a description, so it wrote the other four sentences from steering and the export names); `keperluan_spec` R7 gave the 320 px /
44 px / no `backdrop-filter` rules and R8 the generator step; `skema_tetapan` gave the settings list (name, logo, colour, time zone,
opening hours, page titles). It noted that `senarai_modul` shows no `apps/tempah` or `apps/hadir`, so both demos stay `sedia: false`
("Being built", no link) until P12.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `apps/laman/mesej/ms.json [kait] i18n: OK`, `en.json [kait] i18n: OK`; CSS and component writes print `no check applies`.
- `stop` (09:33:19Z): `i18n: OK` / `typecheck: OK`.

## Edited by Claude Code (orchestrator)
- `_laman/Rajah.tsx`: the diagram wrapper `<div role="group" aria-label>` became `<figure aria-label>` (biome
  `a11y/useSemanticElements`), with `margin: 0` on `.rajah` in `rangka.module.css`.
- `biome check --write` fixed import order in `konfigLaman.test.ts` and one blank line in `page.tsx`.

## Checks run by Claude Code (orchestrator)
`vitest --project laman`: 9 files, 112 tests passed; `pnpm -s typecheck` clean; `biome check .` clean; `semak-i18n` 4 pairs, 0 problems.
WebKit (iPhone 13, 320 px, 1440 px; BM + EN) against `next dev` with a scratch DB: `scrollWidth == clientWidth` everywhere. The review of
these captures led to P5-4.

## Prompt

```text
Task P5-3 (Rangka): turn the home page of `apps/laman` into the real Rangka site: what it is, why, how to use it, and the demo links (spec rangka-teras task 12, R7). Do not run shell commands; the agent hooks run the checks.

STEP 1 — use the Rangka MCP server (server "rangka", already configured) BEFORE writing anything:
- call `senarai_modul` to get the real workspace packages and apps;
- call `keperluan_spec` with spec "rangka-teras" and id "R7", then id "R8";
- call `skema_tetapan` to see which organisation settings an administrator can change without code.
Base the module and settings texts on what these tools return (do not invent packages or settings that the tools do not show). At the end of your answer, list each MCP tool you called and what you used from its result.

STEP 2 — content (all text in `apps/laman/mesej/ms.json` and `en.json`, identical keys, BM natural and plain, English plain; no text in .tsx):
Keep the existing top bar, the "Your organisations" panel for signed-in users and the hero (h1 `laman.tajuk`, `laman.pengenalan`, sign-in + components buttons). Below the hero, replace the current "asas" section with these sections, in order:
(a) "Satu rangka, banyak aplikasi" / "One skeleton, many apps" — the signature diagram of the site, built in HTML/CSS (no image): a wide block for the shared skeleton listing the shared packages you found with `senarai_modul` (each: package name in a monospace token + one short sentence of what it gives an app), and above it two app blocks for the apps that run on it (Tempah: book rooms and equipment; Hadir: class attendance with a rotating code). Mark the border between the skeleton and the apps with the existing `GarisUkur` component from `@rangka/ui/kerangka` labelled "rangka · dikongsi" (BM) / "rangka · shared", and each app block with a GarisUkur label "aplikasi · tempah" / "aplikasi · hadir". This is the one bold moment of the page (docs/REKA.md "rangka yang kelihatan"); everything else stays calm.
(b) "Apa setiap aplikasi dapat" / "What every app gets" — keep the three existing items (roles, settings without code, two languages) and add a fourth from `skema_tetapan`: the organisation settings an admin changes on one screen (name, logo, colour, time zone, opening hours, titles) — list them as plain words.
(c) "Cara memulakan aplikasi baharu" / "How to start a new app" — an ordered list of three real steps: 1) `pnpm rangka baharu <nama>` creates `apps/<nama>` with the shell, BM/EN messages and its settings entry (code shown in a `<code>` element, text from messages); 2) write the app's spec in `.kiro/specs/<nama>/` and build it with the Kiro agent `rangka`, which can ask the skeleton through the MCP server (name the four tools); 3) the organisation's admin changes names, hours and colours from the Settings screen, without code. Use a real `<ol>`; no decorative big numbers.
(d) "Cuba demo" / "Try the demos" — one entry per demo app, read from a new `demo` list in `apps/laman/konfig.json`: `[{ "kunci": "tempah", "url": "https://tempah-rangka.sasateguh.com/en", "sedia": false }, { "kunci": "hadir", "url": "https://hadir-rangka.sasateguh.com/en", "sedia": false }]`. Name and one-line description come from messages (`laman.demo.<kunci>.nama`, `.teks`). When `sedia` is true render a link (opens in the same tab) to the url; when false render NO link, just a quiet label `laman.demo.belumSedia` ("Sedang dibina" / "Being built"). Validate the new `demo` field in `apps/laman/src/lib/konfigLaman.ts` the way `navigasi` is validated (kunci = message key pattern, unique; url must start with https://; sedia boolean) and export a typed getter; add tests for valid and invalid entries in `apps/laman/src/lib/konfigLaman.test.ts` using fixture objects, not the real konfig values.
Also update `laman.pengenalan` only if it no longer matches the page.

STEP 3 — design (docs/REKA.md, tokens from packages/ui/tokens.css only): left-aligned, max content width as the existing `.lajur`, 8 px grid, panels with a 1px `var(--garis)` border and 12px radius, no shadows on panels, no gradients, no backdrop-filter, no filter: blur, no ALL CAPS, no emoji, no arrows on every button, 44 px touch targets, monospace tokens with `overflow-wrap: anywhere` so nothing overflows at 320 px. The diagram stacks on phones (apps on top of the skeleton block, full width) and becomes a two-column row of apps over a full-width skeleton block at >= 768 px. Section headings are h2 with an id and `aria-labelledby` on the section. Put new styles in a new `apps/laman/src/app/[locale]/rangka.module.css` (keep laman.module.css for the parts that stay) and move each new section into its own small server component file under `apps/laman/src/app/[locale]/_laman/` so page.tsx stays short.

List every file you changed or created, the MCP tools you called, and anything you could not do.
```
