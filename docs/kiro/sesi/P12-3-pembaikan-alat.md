# P12-3 — Fix the native-package lookup and the shellcheck findings (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (`kiroween-26`).
- **Run (UTC):** 2026-11-21T07:58:02Z → 07:59:25Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/e17bcf13-1e8a-4377-8da9-27e0dc184d8c` (`scripts/kiro-sesi.sh "Task P12-3"`).
- **Credits:** **0.79** (`/usage` kiroween-26: 1385.18 → 1385.97 of 4000).
- **Prompt (summary):** the measured `ERR_PACKAGE_PATH_NOT_EXPORTED` from P12-1 and the exports of `@libsql/client` / `libsql`; resolve
  each package's main entry and walk up to the `package.json` with the matching name; rewrite the 4 SC2319 checks in `uji-skrip.sh`.
- **Files written by Kiro:** `scripts/bina-alat.mjs`, `deploy/uji-skrip.sh`.
- **Checks run by the orchestrator:** `node scripts/bina-alat.mjs /tmp/…/alat2` → `demo-set-semula.mjs 2953 KB, native linux-x64-gnu`,
  rc 0. The bundle in a plain `node:22-bookworm-slim` container (`--network none`, uid 1000, fresh empty DB, the three migration
  folders): run 1 `tenan dipadam: 0` rc 0, run 2 rc 0 (idempotent); DB then has 2 organisations, templates `hadir,tempah`, 16 users.
  `shellcheck deploy/*.sh` clean; `uji-skrip.sh` `ok 12/12`; vitest `packages/teras/src/demo apps/{tempah,hadir}/src/demo scripts/`
  28 files, **231/231** (load 38); biome clean; pagar LULUS.
