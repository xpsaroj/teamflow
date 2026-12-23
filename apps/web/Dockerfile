# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS toolchain
WORKDIR /workspace
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
RUN npm install --global --no-audit --no-fund pnpm@10.30.3 \
    && chown node:node /workspace
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY --chown=node:node apps/web/package.json apps/web/
COPY --chown=node:node apps/server/package.json apps/server/
USER node

FROM toolchain AS dependencies
RUN --mount=type=cache,id=teamflow-pnpm,target=/pnpm/store,uid=1000,gid=1000,sharing=locked \
    pnpm --filter @teamflow/web... --filter teamflow install --frozen-lockfile --store-dir /pnpm/store
COPY --chown=node:node apps/web apps/web/
WORKDIR /workspace/apps/web

FROM dependencies AS development
ENV NODE_ENV=development
EXPOSE 3000
CMD ["pnpm", "dev"]

FROM dependencies AS build
ARG APP_DOMAIN
ENV NODE_ENV=production
RUN pnpm build

FROM node:24-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /workspace/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /workspace/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /workspace/apps/web/public ./apps/web/public
RUN mkdir -p apps/web/.next/cache && chown node:node apps/web/.next/cache
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
