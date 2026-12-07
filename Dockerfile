# syntax=docker/dockerfile:1

# Multi-stage build pod Raspberry Pi 5 (ARM64).
# node:22-bookworm-slim jest obrazem multi-arch, więc ten sam Dockerfile
# zbuduje się natywnie na Pi i na amd64. Nie potrzeba kompilatora ani pythona:
# `pg` to czysty JS, a `@node-rs/argon2` ma gotowe binarki dla linux-arm64 i x64.

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# --------------------------------- deps ------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# -------------------------------- builder ----------------------------------
# Build nie łączy się z bazą: pula `pg` otwiera połączenie dopiero przy
# pierwszym zapytaniu, a migracje robi src/instrumentation.ts przy starcie serwera.
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NODE_ENV=production
RUN npm run build

# --------------------------------- runner ----------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# output: 'standalone' zbiera server.js + tylko potrzebne node_modules.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
# Migracje stosują się same przy starcie — muszą być w obrazie.
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
# Awaryjny reset hasła: `docker exec -it mymind npm run reset-password`.
# Skrypt korzysta z `pg` i `@node-rs/argon2`, które standalone już zawiera
# (aplikacja ich używa), a package.json daje mu wpis w `npm run`.
COPY --from=builder --chown=node:node /app/scripts/reset-password.mjs ./scripts/reset-password.mjs
COPY --from=builder --chown=node:node /app/package.json ./package.json

USER node
EXPOSE 3000
CMD ["node", "server.js"]
