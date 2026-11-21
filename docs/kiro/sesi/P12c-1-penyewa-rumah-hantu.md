# P12c-1 — Third demo tenant: an invented haunted house, settings only (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T13:27:20Z → 13:28:57Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/653bd488-cf13-4994-b591-2ed1008aaaf7` (`scripts/kiro-sesi.sh "Task P12c-1"`).
- **Credits:** **0.95** (`/usage` kiroween-26: 1474.39 → 1475.34 of 4000).
- **Kiro features used:** custom agent `rangka`; MCP `rangka` tool `skema_tetapan` (read the settings schema and defaults before
  writing); allow-listed shell `pnpm -s vitest run packages/teras/src/benih` (2 files, 8 tests passed); `postToolUse` hook (no check applies to JSON).
- **Why:** the skeleton's claim is that a new customer is configuration, not code. A third tenant beside the school
  (`sk-cempaka-biru`) and the workshop (`bengkel-seri-jati`) shows it with a Kiroween face.
- **Prompt (summary):** append one organisation to `packages/teras/benih.json`, touch no `.ts` file: an invented haunted-house
  attraction (no real place, brand, film or person), deep purple colour, evening opening hours Thursday–Sunday, BM + EN headline and
  subtitle, three members named "<Role> <Organisation>". Full prompt: `state/kiro/P12c-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/teras/benih.json` (+55 lines): `rumah-hantu-bukit-kabus` "Rumah Hantu Bukit Kabus" /
  "Misty Hill Haunted House", `#4A2C6B`, `Asia/Kuala_Lumpur`, open Thu–Sun 19:00–23:30, three placeholder members.
- **Edited by Claude Code (orchestrator):** none in the product. Checks run by the orchestrator: `vitest packages/teras/src/benih` +
  Hadir `benihSkema.test.ts` 14/14; `pnpm seed` on a copy of the local demo database → "1 organisasi, 3 pengguna, 4 ahli" (the jury
  account joins every organisation), a second run adds nothing.
