# deploy/

Single-host Docker deploy of a Rangka app behind traefik (Coolify proxy).

## Files

| File | Purpose |
|---|---|
| `../Dockerfile` | Multi-stage image. `--build-arg APP=<name>` selects the app (default `laman`). |
| `../.dockerignore` | Keeps secrets, state, docs, tests and build output out of the image. |
| `apl.env` | Non-secret settings for `laman` (host, container, volume, limits, health). Another app uses `apl.<name>.env` with `--apl <name>`. |
| `route.traefik.tmpl.yaml` | Traefik v3 dynamic config, one file per host name, so one failing certificate never blocks another. `/api` is served without compression (BREACH). |
| `deploy.sh` | Build, replace, health check, route install, public check, rollback, status. |
| `urls.txt` | Live URLs. A line is added only after the public check passes and `X-Robots-Tag: noindex` is present. |
| `apl.tempah.env`, `apl.hadir.env` | Same keys as `apl.env` for Tempah (`tempah-rangka.sasateguh.com`) and Hadir (`hadir-rangka.sasateguh.com`), each with `DEMO=1`. |
| `demo-set-semula.sh` | Nightly demo reset for every app with `DEMO=1`. Logs to `~/.config/rangka/demo-set-semula.log`, alerts through `notify.sh`. |
| `uptime.sh` | Checks every URL in `urls.txt`. Alerts only on a change of state, after 2 failures in a row. Stops checking after `HINGGA` (default `2027-02-10`, a week after the winners are announced); a 200 page without the app title (`PENANDA`) counts as down. |
| `uji-skrip.sh` | Offline test of the two scripts above (fake `docker`, `curl`, `notify.sh`). Prints `ok N/N`. |

## Apps

One container, volume and traefik file per app (`rangka-<app>`, `rangka-<app>-data`, one router per host).

```
deploy/deploy.sh                 # laman (apl.env)
deploy/deploy.sh --apl tempah    # apl.tempah.env
deploy/deploy.sh --apl hadir     # apl.hadir.env
```

The image carries three migration folders. Each app runs its own migrations when it opens the DB:

| Env name | Folder in image |
|---|---|
| `RANGKA_MIGRASI_DIR` | `/app/migrasi` (teras) |
| `RANGKA_MIGRASI_TEMPAH_DIR` | `/app/migrasi-tempah` |
| `RANGKA_MIGRASI_HADIR_DIR` | `/app/migrasi-hadir` |

`deploy.sh` sets `BETTER_AUTH_URL=https://<HOS>` on the container. Hadir also uses it as the origin inside the QR code, so the host name in `apl.hadir.env` must be the public one.

## Demo (`DEMO=1`)

- `deploy.sh` creates `RANGKA_DEMO_RAHSIA` (64 hex characters) once in the secrets file and never prints it. The demo works only with it set.
- After the container is healthy, every deploy creates the empty DB file if missing (the reset refuses a missing file) and runs `node /app/alat/demo-set-semula.mjs` inside the container. The tool is bundled by `scripts/bina-alat.mjs` during the image build. If the reset fails, the deploy rolls back like an unhealthy container and exits 1.
- `--status` prints `demo: on` or `demo: off`. `laman` has `DEMO=0`.

## Cron

The host cron has no Node and `PATH=/usr/bin:/bin`. Both scripts only need `docker`, `curl` and `date`. Alerts go through `$HOME/bin/notify.sh`.

```
PATH=/usr/bin:/bin
0 19 * * *   /path/to/rangka/deploy/demo-set-semula.sh   # 19:00 UTC = 03:00 Malaysia
*/5 * * * *  /path/to/rangka/deploy/uptime.sh
```

`demo-set-semula.sh` exits 1 if any app failed and does not skip the remaining apps. Alert text names the app and the commands to run: `deploy/deploy.sh --apl <app> --status`, then `docker exec rangka-<app> node /app/alat/demo-set-semula.mjs`.

## Test

```
deploy/uji-skrip.sh   # offline, no Docker or network; prints "ok N/N", non-zero on failure
```

## First time

1. Create the DNS record for `HOS` in `apl.env`. `dig +short <HOS>` must answer. Until it does, the route is not installed, because Let's Encrypt HTTP-01 would fail.
2. Commit everything on `main` (the script refuses a dirty tree or another branch).
3. Make sure `$HOME/bin/bina-imej.sh` exists and the host has at least `CAKERA_MIN_GB` free on `/`.
4. Run `deploy/deploy.sh`. It creates the secrets file on first run (see below).

## Deploy

```
deploy/deploy.sh            # build HEAD, replace container, install route
deploy/deploy.sh --status   # tag, health, rollback image, route, public HTTP code
```

Exit codes: `0` ok (or deployed without route because DNS is missing), `1` failed (an unhealthy container is rolled back automatically), `2` container healthy but the public check failed. Exit 2 does not roll back, since traefik reload or certificate issuance can take a while. Re-run `--status` later.

## Rollback

```
deploy/deploy.sh --rollback
```

Before each deploy the running image is tagged `<IMEJ>:undur`, and a stopped container `<KONTENA>-undur` holds it so image pruning cannot delete it. Rollback recreates the container from that image with the same run flags.

## State and secrets (outside the repo)

- Secrets: `RAHSIA_FAIL` in `apl.env` (`~/.config/rangka/laman.env`, dir `0700`, file `0600`). It holds `BETTER_AUTH_SECRET`, generated once and never printed.
- Deploy log: `~/.config/rangka/deploy-<apl>.log` (UTC time, short sha, previous image id).
- Data: Docker volume `VOLUM`, mounted at `/data` (SQLite file).

## Indexing

`X-Robots-Tag: noindex` comes from `apps/laman/konfig.json` key `pengepala.noindex` and stays on until launch.
