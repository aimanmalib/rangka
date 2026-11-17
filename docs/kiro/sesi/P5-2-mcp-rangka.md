# P5-2 — MCP server `packages/mcp-rangka` (four tools for Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T09:22:10Z → 2026-11-17T09:26:08Z (the `stop` hook finished at 09:27:32Z)
- **Credits:** sessions P5-2 and P5-3 together used **8.74** (`/usage` kiroween-26: 60.93 → 69.67 of 4000). `/usage` was read before P5-2
  and after P5-3 only, so the split between the two sessions is not known.
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Spec:** `.kiro/specs/rangka-teras` R8, task 11.
- **Files written by Kiro:** `packages/mcp-rangka/` — package.json, tsconfig.json, vitest.config.ts, README.md, `src/akar.ts`,
  `src/hasil.ts`, `src/pelayan.ts`, `src/alat/senaraiModul.ts`, `skemaTetapan.ts`, `keperluanSpec.ts`, `ciptaSkrin.ts`, `templatSkrin.ts`,
  and the tests `src/akar.test.ts`, `src/hasil.test.ts`, `src/alat/modul.test.ts`, `keperluanSpec.test.ts`, `ciptaSkrin.test.ts`.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 383 lines. The first runs failed while the tool files were half written
  (`packages/mcp-rangka/src/akar.ts [kait] vitest packages/mcp-rangka: problems`); from 09:25:25Z on every write was clean
  (`akar.test.ts [kait] vitest packages/mcp-rangka: OK`). `stop` (09:27:32Z): `i18n: OK` / `typecheck: OK`.
- Kiro's own summary said "The hook output wasn't available to me": as measured in P4b, `postToolUse` output does not reach the model.

## Edited by Claude Code (orchestrator)
- `biome check --write` reformatted one test file (`ciptaSkrin.test.ts`, line wrapping only).
- `.kiro/settings/mcp.json` (new): registers the server `rangka` as `pnpm --silent -C packages/mcp-rangka mula`. The agent may not write
  under `.kiro/settings`.
- `.kiro/agents/rangka.json`: `@rangka` added to `tools` and `allowedTools` so the agent can call the server's tools
  (`kiro-cli agent validate` exit 0).
- `.kiro/steering/structure.md`: lists `aplikasi`, `penjana`, `mcp-rangka`; says `cipta_skrin` is the one write tool (Kiro flagged that
  the old text said "no write operations").
- `pnpm-lock.yaml` updated by `pnpm install` (`@modelcontextprotocol/sdk` 1.32.2, MIT).

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/mcp-rangka`: 5 files, 26 tests passed; `tsc --noEmit` clean; `biome check` clean after the reformat.
- Real stdio handshake: `initialize` → `tools/list` (four tools) → `tools/call keperluan_spec {id: "R8"}` returned the R8 text; the
  server logged `[rangka-mcp] ready` to stderr only. `kiro-cli mcp list` shows the workspace server `rangka`.
- Proof that Kiro calls the tools: session P5-3 (`docs/kiro/sesi/P5-3-laman-rangka.md`).

## Prompt

```text
Task P5-2 (Rangka): a small MCP server `packages/mcp-rangka` (spec rangka-teras R8, task 11) so a Kiro agent can ask the skeleton about itself and scaffold screens from the spec. Do not run commands yourself; the agent hooks run the checks. Write original code.

Package `packages/mcp-rangka` (`@rangka/mcp-rangka`), TypeScript, run with tsx (no build step):
- `package.json`: name `@rangka/mcp-rangka`, private, "type": "module", "description" (one English line), scripts `"typecheck": "tsc --noEmit"`, `"mula": "tsx src/pelayan.ts"`; dependencies `@modelcontextprotocol/sdk` "1.32.2", `@rangka/teras` "workspace:*", `zod` "4.6.7"; devDependencies `tsx` "4.23.15", `typescript` "5.9.3", `vitest` "4.1.12", `@types/node` "22.18.0". `tsconfig.json` extending ../../tsconfig.base.json (include src). `vitest.config.ts` (environment node).
- `src/akar.ts`: `cariAkar(mula: string)` walks up from a folder until it finds `pnpm-workspace.yaml` and returns that folder (throws if none). The server uses env `RANGKA_AKAR` when set, else `cariAkar` from its own file location.
- Pure tool logic in separate files, each taking the repo root as an argument so tests can point at a temporary folder:
  1. `src/alat/senaraiModul.ts` -> `senaraiModul(akar)`: every workspace package under `packages/*` and `apps/*` that has a package.json: `{ nama, jenis: "pakej" | "aplikasi", laluan, keterangan (package.json "description" or ""), eksport: string[] (keys of "exports", or []) }`, sorted by laluan. Folders without package.json are skipped (`packages/penjana/templat` is NOT a workspace package and must not appear: only direct children of packages/ and apps/).
  2. `src/alat/skemaTetapan.ts` -> `skemaTetapan()`: `{ skema: z.toJSONSchema(skemaTetapan from @rangka/teras), lalai: tetapanLalai from @rangka/teras }` (check how packages/teras/src/index.ts exports them; import from the package entry that exposes them without pulling in the database).
  3. `src/alat/keperluanSpec.ts` -> `keperluanSpec(akar, spec, id?)`: reads `.kiro/specs/<spec>/requirements.md`, splits it on `## R<n> — <title>` headings and returns `[{ id: "R8", tajuk, teks }]` (teks = the body until the next heading, trimmed); with `id` only that one; unknown spec or id -> a clear error. `spec` must match `^[a-z0-9-]+$` (no path traversal).
  4. `src/alat/ciptaSkrin.ts` -> `ciptaSkrin(akar, { aplikasi, skrin, keperluan, tajuk: { ms, en }, keterangan: { ms, en } })`: scaffolds one screen in a generated app. Validates `aplikasi` and `skrin` against `^[a-z][a-z0-9-]{1,29}$`, the app folder `apps/<aplikasi>` must exist with `mesej/ms.json` and `mesej/en.json`, and the screen page must not exist yet. Writes `apps/<aplikasi>/src/app/[locale]/<skrin>/page.tsx` (a server component: `setRequestLocale`, `getTranslations`, an `<main>` with `GarisUkur` from `@rangka/ui/kerangka` labelled from messages, an h1 and a paragraph; a first-line comment `// Screen for <keperluan ids joined by ", "> (spec rangka)`), and adds message keys under `skrin.<skrinCamelCase>`: `garis` ("rangka · <skrin>"), `tajuk`, `keterangan` to BOTH ms.json (ms texts) and en.json (en texts), keeping the files' existing keys and 2-space JSON formatting with a trailing newline. Returns `{ fail: string[] }` (repo-relative paths written or changed). Refuses (error, nothing written) on an existing page or an existing `skrin.<key>`.
- `src/pelayan.ts`: an MCP stdio server (`McpServer` + `StdioServerTransport` from `@modelcontextprotocol/sdk`) named "rangka" that registers four tools with zod input schemas and English descriptions written for an AI agent (say what the tool returns and when to use it): `senarai_modul` (no input), `skema_tetapan` (no input), `keperluan_spec` ({ spec: string default "rangka-teras", id?: string }), `cipta_skrin` (the ciptaSkrin input). Each returns its result as JSON text content; errors return `isError: true` with the message. Nothing is printed to stdout except the protocol (log to stderr only).
- Tests (`src/**/*.test.ts`, vitest): senaraiModul on the real repo root contains `@rangka/teras` (jenis pakej) and `@rangka/laman` (jenis aplikasi) and no entry whose laluan contains "templat"; skemaTetapan returns a JSON schema object whose `properties` include `nama`, `warna`, `waktuOperasi` and `lalai.nama` is a string; keperluanSpec on the real repo returns R8 whose teks mentions "MCP", and rejects spec "../x" and an unknown id; ciptaSkrin in a temporary folder (fs.mkdtemp, removed in afterEach) with a minimal `apps/demo/mesej/{ms,en}.json`: writes the page, adds the keys to both files with the right language, the page file contains the requirement ids comment, a second call for the same screen throws and changes nothing, an invalid name throws. Do not lock real message texts of apps/laman in tests.
- `README.md` in the package (English, short): what the four tools do, how Kiro starts it (`.kiro/settings/mcp.json`), and an example call.

List every file you created or changed, and anything you could not do.
```
