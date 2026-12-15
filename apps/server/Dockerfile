# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS toolchain
WORKDIR /workspace
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
RUN npm install --global --no-audit --no-fund pnpm@10.30.3 \
    && chown node:node /workspace
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY --chown=node:node apps/web/package.json apps/web/
COPY --chown=node:node apps/server/package.json apps/server/
USER node

FROM toolchain AS dependencies
RUN --mount=type=cache,id=teamflow-pnpm,target=/pnpm/store,uid=1000,gid=1000,sharing=locked \
    pnpm --filter @teamflow/server... --filter teamflow install --frozen-lockfile --store-dir /pnpm/store
COPY --chown=node:node apps/server apps/server/
WORKDIR /workspace/apps/server

FROM dependencies AS development
ENV NODE_ENV=development
EXPOSE 4000
CMD ["sh", "./scripts/dev.sh"]

FROM dependencies AS build
RUN pnpm build

FROM toolchain AS runtime-dependencies
RUN --mount=type=cache,id=teamflow-pnpm,target=/pnpm/store,uid=1000,gid=1000,sharing=locked \
    pnpm --filter @teamflow/server... install --prod --frozen-lockfile --store-dir /pnpm/store

FROM node:24-bookworm-slim AS production
WORKDIR /app/apps/server
ENV NODE_ENV=production \
    PORT=4000
COPY --from=runtime-dependencies --chown=node:node /workspace/node_modules /app/node_modules
COPY --from=runtime-dependencies --chown=node:node /workspace/apps/server/node_modules ./node_modules
COPY --from=build --chown=node:node /workspace/apps/server/dist ./dist
COPY --from=build --chown=node:node /workspace/apps/server/drizzle ./drizzle
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
