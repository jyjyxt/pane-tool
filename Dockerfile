# syntax=docker/dockerfile:1.7

# Build pure-JS/WASM/SQLite artifacts natively on $BUILDPLATFORM so multi-arch
# builds never execute Vite/Rolldown/Node under slow/flaky QEMU arm64 emulation.
FROM --platform=$BUILDPLATFORM node:22-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10 --activate

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm validate:catalog && pnpm build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts

FROM node:22-alpine AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="PaneTool" \
      org.opencontainers.image.description="Self-hosted local-first browser workbench with 330+ tools, AirPane P2P transfer, BurnDrop secrets, HookBin catcher, AI Privacy Airlock, and batch pipelines." \
      org.opencontainers.image.url="https://panetool.com" \
      org.opencontainers.image.source="https://github.com/jyjyxt/pane-tool" \
      org.opencontainers.image.licenses="LicenseRef-MITNC-1.0"

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5541 \
    SELF_HOSTED=true \
    PANETOOL_DATA_DIR=/data

RUN mkdir -p /data && chown -R node:node /app /data

COPY --chown=node:node package.json server.mjs ./
COPY --chown=node:node --from=prod-deps /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist

USER node

VOLUME ["/data"]
EXPOSE 5541

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5541) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.mjs"]
