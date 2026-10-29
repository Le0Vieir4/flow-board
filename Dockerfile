# syntax=docker/dockerfile:1

FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && pnpm config set store-dir /pnpm/store
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY tooling/eslint/package.json ./tooling/eslint/package.json
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    mkdir -p .opencode/skills \
    && pnpm install --frozen-lockfile

FROM deps AS source
COPY . .

FROM source AS shared-build
RUN pnpm --filter @flow/shared build

FROM shared-build AS server-build
RUN pnpm --filter @flow/server build \
    && pnpm --filter @flow/server deploy --prod /out/server

FROM shared-build AS web-build
ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api
ARG NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
RUN pnpm --filter @flow/web build

FROM source AS migrate
CMD ["pnpm", "--filter", "@flow/server", "db:migrate"]

FROM node:22-slim AS server
ENV NODE_ENV=production
ENV PORT=8000
WORKDIR /app
COPY --from=server-build --chown=node:node /out/server/package.json ./package.json
COPY --from=server-build --chown=node:node /out/server/node_modules ./node_modules
COPY --from=server-build --chown=node:node /out/server/dist ./dist
USER node
EXPOSE 8000
CMD ["node", "dist/main.js"]

FROM node:22-slim AS web
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/apps/web/public ./apps/web/public
COPY --from=web-build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
