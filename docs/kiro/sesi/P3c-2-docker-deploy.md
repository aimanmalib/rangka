# P3c-2 — Dockerfile, .dockerignore and the deploy script

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`)
- **Start / end (UTC):** 2026-11-16T19:19:56Z → 2026-11-16T19:21:39Z
- **Credits:** sessions P3c-1, P3c-2 and P3c-3 together used **2.42** (`/usage` kiroween-26: 0.00 → 2.42 of 4000). `--no-interactive` prints no per-session figure and `/usage` was read only before session 1 and after session 3, so the split per session is not known.
- **Kiro features used:** steering (`.kiro/steering/*` loaded automatically), file read/write tools in the workspace. No custom agent or hooks yet (those arrive in P4).
- **Files written by Kiro:** `Dockerfile`, `.dockerignore`, `deploy/apl.env`, `deploy/route.traefik.tmpl.yaml`, `deploy/deploy.sh`, `deploy/urls.txt`, `deploy/README.md`.

## Edited by Claude Code (orchestrator)
- `deploy/deploy.sh`: `docker rm -f` → `docker rm -fv` for the app container and the stopped rollback-holder container (the image declares `VOLUME /data`; without `-v` every replaced container leaves an orphan anonymous volume — the named data volume is not affected by `-v`). Deploy log line appended (`>>`) instead of overwritten.
- `deploy/deploy.sh`: first real deploy ended with `tmp: unbound variable` — the EXIT trap referenced variables declared `local` inside
  `do_deploy`, gone by the time the trap ran, so the build folder leaked in `/tmp` (removed by hand). `tmp`/`fail` are now global and the
  trap uses `${tmp:-}`/`${fail:-}`.
- `chmod +x deploy/deploy.sh`; `shellcheck deploy/deploy.sh` clean.

## Kiro's own report (kept)
If DNS does not answer, the route and the public check are skipped and the script exits 0 with a warning; exit 2 = container healthy but public check failed (no rollback, traefik/certificate may need time). After a passing public check the script appends the URL to `deploy/urls.txt`, which then has to be committed.

## Prompt

```text
Task P3c-2 for the Rangka pnpm monorepo (pnpm 12.9.1, Node 22, Next.js 16 app apps/laman built with `output: "standalone"` and `outputFileTracingRoot` = repo root; SQLite via @libsql/client; DB URL from env RANGKA_DB_URL, drizzle migrations folder from env RANGKA_MIGRASI_DIR, BETTER_AUTH_SECRET and BETTER_AUTH_URL from env — see apps/laman/src/lib/pelayan.ts). Do not run any commands; only create the files named below. Bash scripts: `set -euo pipefail`, shellcheck-clean, short BM/EN comments, every tunable value at the top as `${VAR:-default}` or in deploy/apl.env (no magic values buried in the logic).

1. `Dockerfile` (repo root, multi-stage, reusable for future apps via `ARG APP=laman`):
   - base `node:22-bookworm-slim`; `ENV NEXT_TELEMETRY_DISABLED=1`; install pnpm with `npm i -g pnpm@12.9.1`.
   - deps/build stage: copy the whole context (the build context is a clean `git archive` export), `pnpm install --frozen-lockfile`, then `pnpm --filter "@rangka/${APP}" build`.
   - runtime stage `node:22-bookworm-slim`: non-root user `node`, `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 RANGKA_MIGRASI_DIR=/app/migrasi RANGKA_DB_URL=file:/data/rangka.db`; copy `apps/${APP}/.next/standalone/` to /app, `apps/${APP}/.next/static` to `/app/apps/${APP}/.next/static`, `apps/${APP}/public` only if it exists (use a pattern that does not fail when it is missing, e.g. create the folder in the build stage with `mkdir -p apps/${APP}/public` first), and `packages/teras/drizzle` to /app/migrasi. `mkdir /data && chown node:node /data`, `VOLUME /data`, `EXPOSE 3000`, a HEALTHCHECK using node's global fetch against `http://127.0.0.1:3000/en` (no curl/wget in slim), `WORKDIR /app/apps/${APP}` is NOT right for standalone — the server is `/app/apps/${APP}/server.js`; use an ENTRYPOINT/CMD in exec form that works with the build-arg (ARG must be re-declared in the stage and persisted with `ENV APP=${APP}`; use `CMD ["sh","-c","exec node /app/apps/$APP/server.js"]`).
2. `.dockerignore` — must exclude at least: `.env`, `.env.*` (but not `.env.example`), `state/`, `data/`, `**/node_modules`, `**/.next`, `.git`, `*.db`, `*.sqlite`, `docs/`, `e2e/`, `.kiro/`, `.pagar/`, `konsep/`, `test-results/`, `playwright-report/`.
3. `deploy/apl.env` — non-secret deploy settings, one app per block, sourced by deploy.sh:
   APL=laman, HOS=rangka.sasateguh.com, KONTENA=rangka-laman, IMEJ=rangka-laman, VOLUM=rangka-laman-data, RANGKAIAN=coolify, PROKSI=coolify-proxy, DINAMIK=/traefik/dynamic, CPU=1, MEMORI=768m, LALUAN_SEMAK=/en, CAKERA_MIN_GB=20, SAHKAN_CUBA=12, SAHKAN_JEDA=10, RAHSIA_FAIL=$HOME/.config/rangka/laman.env.
   (Write it so deploy.sh can later take `--apl tempah` and read `deploy/apl.<name>.env`; for now deploy/apl.env is laman.)
4. `deploy/route.traefik.tmpl.yaml` — traefik v3 dynamic-config template, ONE file per host name (Let's Encrypt HTTP-01: one failing name must never block another name's certificate). Placeholders `__RID__`, `__HOS__`, `__KONTENA__`. Routers: `__RID__` (entryPoints [https], rule Host(`__HOS__`), middlewares [__RID__-compress], tls.certResolver letsencrypt, priority 100); `__RID__-api` same host && PathPrefix(`/api`) WITHOUT compress (BREACH: auth responses carry tokens), priority 110; `__RID__-http` (entryPoints [http], middleware redirectScheme https permanent). Middlewares `__RID__-compress: compress: {}` and `__RID__-https`. Service `__RID__-svc` loadBalancer url `http://__KONTENA__:3000`.
5. `deploy/deploy.sh` — commands:
   - `deploy/deploy.sh` (default = deploy laman): refuse if `git status --porcelain` is not empty or branch is not main; refuse if free space on / is below CAKERA_MIN_GB (`df -BG --output=avail /`). Create RAHSIA_FAIL (dir 0700, file 0600) with `BETTER_AUTH_SECRET=<openssl rand -hex 32>` if missing; never print it. Build context = `git archive HEAD` extracted into a `mktemp -d` dir removed by `trap … EXIT`. Build with `"$HOME/bin/bina-imej.sh" -t "$IMEJ:$sha" --build-arg "APP=$APL" "$tmp"` (sha = `git rev-parse --short HEAD`). Before replacing, if the container KONTENA exists, tag its current image as `$IMEJ:undur`. Run `python3 "$HOME/ops/rangkaian/semak-alias.py"` only if that file exists (warn, do not fail, if it reports issues). Replace the container: `docker rm -f "$KONTENA"` then `docker run -d --name "$KONTENA" --restart unless-stopped --network "$RANGKAIAN" --cpus "$CPU" --memory "$MEMORI" -v "$VOLUM:/data" --env-file "$RAHSIA_FAIL" -e BETTER_AUTH_URL="https://$HOS" "$IMEJ:$sha"`. Wait for health: up to SAHKAN_CUBA tries, SAHKAN_JEDA seconds apart, `docker exec "$KONTENA" node -e "fetch('http://127.0.0.1:3000'+process.argv[1]).then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))" "$LALUAN_SEMAK"`; never healthy → automatic rollback (same as --rollback) and exit 1. Keep a STOPPED holder container `${KONTENA}-undur` created (`docker create`, not started) from `$IMEJ:undur` so image pruning never deletes the rollback image (replace the old holder each deploy). Write `deploy/CURRENT_TAG`? NO — record state outside the repo in `$HOME/.config/rangka/deploy-$APL.log` (one line: UTC time, sha, previous image id).
   - Route step (after the container is healthy): only if `dig +short "$HOS"` returns something; otherwise print a clear warning "DNS for $HOS not answering — route NOT installed (HTTP-01 would fail)" and skip. Render the template with sed (RID = `$KONTENA`), compare with `docker exec "$PROKSI" cat "$DINAMIK/$KONTENA.yaml"`; copy with `docker cp` only when different. Then public check: up to SAHKAN_CUBA tries, SAHKAN_JEDA apart, `curl -sS -o /dev/null -w '%{http_code}' "https://$HOS$LALUAN_SEMAK"` must be 200 three times in a row (traefik reload/cert issuance can take a while — do NOT roll back on a failing public check; print a warning and exit 2 instead, because the container itself is healthy).
   - `--rollback`: needs image `$IMEJ:undur`; recreate KONTENA from it with the same run flags; health wait; exit 1 if unhealthy.
   - `--status`: image tag of the running container, health, undur image present?, route file present in proxy?, public HTTP code of `https://$HOS$LALUAN_SEMAK`.
   - `--help`.
   Put helpers (health wait, run container, render route) in small functions; the whole script < 200 lines.
6. `deploy/urls.txt` — header comment lines only (`# URLs that are LIVE and answer 200 with X-Robots-Tag: noindex — one per line; the deploy step adds a line only after the public check passes`). Do NOT add a URL yet.
7. `deploy/README.md` — short English doc: what each file does, first-time steps (DNS record must answer `dig +short` before the route is installed), deploy, rollback, where state/secrets live (outside the repo), and that `X-Robots-Tag: noindex` comes from apps/laman/konfig.json `pengepala.noindex` until launch.
```

## First deploy (host, 16 Nov 2026 19:29 UTC)
- `df -h /`: 64 GB free. Image `rangka-laman:553531e` built through Depot from a `git archive HEAD` export; `semak-alias`: 0 new findings.
- Container `rangka-laman` healthy on the first try; inside it: `/` + `Accept-Language: en-GB` → 307 `/en`; `/en` 200 with
  `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-cache, no-transform`; migrations created `/data/rangka.db` in volume
  `rangka-laman-data`.
- Route NOT installed: `dig +short rangka.sasateguh.com` is empty (DNS record not created yet) — the script skipped it as designed.
