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
