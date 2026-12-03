# J27-1 — demo skeleton: a demo button can name its own template organisation

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22; git worktree branch `j27`.
- **Run (UTC):** 2026-12-03T05:06:06Z → 05:19:17Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/3a862d4c-50ec-4774-9005-eee768b72243` (`scripts/kiro-sesi.sh "Task J27-1 — demo skeleton: a demo button can name"`).
- **Credits:** **29.51** metered in the session file (49 entries); the `/usage` difference (1832.94 → 1862.46 = 29.52; no other
  Kiro session ran at the time) agrees.
- **Kiro features used:** custom agent `rangka`; steering; spec first (`.kiro/specs/demo`: new requirement R12, a J27 design
  section, tasks J27-1 and J27-2); `postToolUse` hook (59 runs) and `stop` hook.
- **Why:** first half of "Try the haunted house". The pre-submission judge (3 Dec, round 4) named it the only way a judge can
  touch the Kiroween theme inside the product, and the Skeleton Crew brief asks for a skeleton "flexible enough to support various
  use cases". The skeleton allowed ONE demo template per app and reused a visitor's live copy whatever button was pressed.
- **Prompt (summary):** a demo button may name a template key; the copy is cloned from that key's template; a live copy is reused
  only for a button of the same template; tenants remember their template in a nullable column added by one `ALTER TABLE ... ADD`
  (no table rebuild); the sweep and the reset handle every template an app owns; tests for each rule. Full prompt:
  `state/kiro/J27-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `.kiro/specs/demo/requirements.md`, `design.md` (also: the shipped `had.permulaan` is 60, see
  J18-1), `tasks.md`; `packages/aplikasi/src/demo/tetapan.ts` (optional `butang[].templat`), `mula.ts` (template key
  `templat ?? aplikasi` for the clone and the reuse lookup; an unowned key redirects to `?demo=mati` and creates nothing),
  `mulaUjian.ts`, `tetapan.test.ts`, `mulaTenan.test.ts`, `mula.property.test.ts` (four buttons over two templates against a
  model); `packages/teras/src/db/skema.ts` (`demo_organisasi.templat`), migration `packages/teras/drizzle/0002_demo_templat.sql`
  (`ALTER TABLE \`demo_organisasi\` ADD \`templat\` text;`) with its journal entry and snapshot, `src/demo/mulaDb.ts`
  (`cariTenanHidup` matches `coalesce(templat, aplikasi)`), `klon.ts`, `bersih.ts` (`ikutTemplat` per template key),
  `setSemula.ts` (refuses before deleting anything when an owned template is missing from its list), their tests and test helpers.
- **Kiro's report, checked:** it ran no command: every shell call it tried was a compound command (`cat … | grep …; ls …`) that the
  agent's allow-list does not accept, and it concluded that the shell was off. It wrote the migration, journal entry and snapshot
  by hand and asked the orchestrator to run `db:jana` and the tests.

## Hook output (KAIT_LOG, first and last lines)

```
2026-12-03T05:07:17.960Z selepas-tulis packages/teras/drizzle/0002_demo_templat.sql [kait] no check applies
2026-12-03T05:27:15.217Z selepas-tulis packages/teras/src/db/demo.test.ts [kait] vitest packages/teras: problems
2026-12-03T05:27:50.196Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

The hook ran 59 times after writes; 49 runs reported problems in `packages/teras`, to the end of the session (one expectation, below).

## Checks run by Claude Code (orchestrator)

- `pnpm --filter @rangka/teras db:jana` on the session's tree: "No schema changes, nothing to migrate": the handwritten migration
  and snapshot match the schema.
- `vitest run packages/teras packages/aplikasi` (in a user systemd scope, 4 CPUs, nice 15): 83 files, 939 of 940 tests passed. The
  one failure: `packages/teras/src/demo/klon.test.ts` line 73 expects the demo marker row without the new `templat` column, while
  the clone now writes `templat: "ujian"`. Fixed by Kiro at the start of J27-2.

## Edited by Claude Code (orchestrator)

- The prompt, this log and the `kredit.tsv` row.
