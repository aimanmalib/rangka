# J12-2 — docs/HOW-WE-USED-KIRO.md revised by Kiro from the evidence

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka-dokumen --trust-workspace --trust-tools=fs_read,fs_write,glob,grep`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T22:12:42Z → 22:15:05Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/2bbd7838-6093-47c4-bd43-c1479e4c5b4b` (`scripts/kiro-sesi.sh "Task J12-2 — HOW-WE-USED-KIRO written by Kiro"`).
- **Credits:** **2.60** metered in the session file (12 entries). `/usage`: kiroween-26 1741.97 → **1744.57**/4000.
- **Kiro features used:** custom agent `rangka-dokumen` (D116); `postToolUse` hook; steering.
- **Why:** forum thread 45975: documents should also be written with Kiro where possible. The page was drafted by Claude Code.
- **Prompt (summary):** check every claim section by section against the session logs, `kredit.tsv`, `angka-beku.md`,
  `docs/kiro/crew/`, `.kiro/` and the decisions; keep the frozen tables; "Custom agents" with both agents; the J10 hook example;
  one sentence on sessions after the freeze; one sentence that the `/home/...` paths in the Crew transcripts belong to the build
  machine (transcripts not edited); a true documents sentence in "What Claude Code did"; Kiro on the web not used. Full prompt:
  `state/kiro/J12-2-prompt.txt` (git-ignored).
- **Files written by Kiro:** `docs/HOW-WE-USED-KIRO.md`.
- **Kiro's report (summary):** frozen tables and numbers unchanged; "A second agent, Claude Code" became "A second tool" (two Kiro
  agents now exist); "X-ray X1–X3" became "skeleton X1–X3" (they are in the `rangka-teras` design); "every session from P4" became
  "every product session"; the Crew path sentence, the J10 hook example, the `rangka-dokumen` paragraph and the Kiro-on-the-web line
  added. It could not run `angka.mjs` (the shell tool refused the call in this non-interactive run), so it compared nothing live.

## Hook output (KAIT_LOG)

```
2026-12-01T22:14:35.772Z selepas-tulis docs/HOW-WE-USED-KIRO.md [kait] no check applies
(9 more identical lines between 22:14:35.864Z and 22:14:36.448Z, one per write)
```

## Edited by Claude Code (orchestrator)

- `docs/HOW-WE-USED-KIRO.md`, setup paragraph: Kiro removed `powers/` from the list of folders the build gate guards, because it
  found no gate script in the repository naming it. The gate runs outside the repository and does guard `powers/` (it refuses
  changes under `apps|packages|konsep|powers|.kiro/specs` without a new session log), so the original list was restored.
- `docs/HOW-WE-USED-KIRO.md`, the sentence after the credit-slice table: "`J12-1` so far" removed, because the later J12 sessions
  exist by the time this commit lands.
- This log and one row of `docs/kiro/kredit.tsv`.
