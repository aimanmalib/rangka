# Rangka — multi-stage image, reusable for any app: --build-arg APP=<nama>
# Imej berbilang peringkat; guna semula untuk apl lain dengan ARG APP.

ARG APP=laman

# ---- base: Node + pnpm ----
FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm i -g pnpm@12.9.1

# ---- build: install deps + build the app (context = clean git archive) ----
FROM base AS build
ARG APP
WORKDIR /src
COPY . .
RUN pnpm install --frozen-lockfile
# mkdir keeps the later COPY of public/ valid when the app has none
RUN mkdir -p "apps/${APP}/public" && pnpm --filter "@rangka/${APP}" build
# demo reset tool: bundled script + native libsql / alat set semula demo
RUN node scripts/bina-alat.mjs /src/alat

# ---- runtime: standalone server only, non-root ----
FROM node:22-bookworm-slim AS runtime
ARG APP
ENV APP=${APP} \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    RANGKA_MIGRASI_DIR=/app/migrasi \
    RANGKA_MIGRASI_TEMPAH_DIR=/app/migrasi-tempah \
    RANGKA_MIGRASI_HADIR_DIR=/app/migrasi-hadir \
    RANGKA_DB_URL=file:/data/rangka.db

WORKDIR /app
COPY --from=build --chown=node:node /src/apps/${APP}/.next/standalone/ /app/
COPY --from=build --chown=node:node /src/apps/${APP}/.next/static /app/apps/${APP}/.next/static
COPY --from=build --chown=node:node /src/apps/${APP}/public /app/apps/${APP}/public
COPY --from=build --chown=node:node /src/packages/teras/drizzle /app/migrasi
COPY --from=build --chown=node:node /src/apps/tempah/drizzle /app/migrasi-tempah
COPY --from=build --chown=node:node /src/apps/hadir/drizzle /app/migrasi-hadir
COPY --from=build --chown=node:node /src/alat /app/alat

RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 3000

# Host healthcheck policy for web containers (D121): probe every 120 s, but every 2 s while the container starts, so a deploy
# still turns healthy in seconds. The slim image has no curl/wget; node:http is cheaper per probe than fetch and does not follow
# redirects, so only a direct 200 counts. Tested by scripts/semak-sihat.test.mjs.
HEALTHCHECK --interval=120s --timeout=5s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "require('http').get('http://127.0.0.1:3000/en',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"]

# standalone server lives at /app/apps/<APP>/server.js (not WORKDIR-relative)
CMD ["sh", "-c", "exec node /app/apps/$APP/server.js"]
