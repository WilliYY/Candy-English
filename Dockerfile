FROM node:24-bookworm-slim AS base
WORKDIR /app

RUN apt-get update -y && \
  apt-get install -y --no-install-recommends ca-certificates ghostscript openssl && \
  rm -rf /var/lib/apt/lists/*

FROM base AS deps

COPY package.json package-lock.json* ./
RUN npm ci

FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM deps AS tools
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

# The audit service runs as 1001. Preserve private file modes from the host.
COPY --chown=1001:1001 . .
RUN npm run prisma:generate

CMD ["npm", "run", "prisma:deploy"]

FROM base AS runner
ENV HOSTNAME=0.0.0.0
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

RUN groupadd --system --gid 1001 nodejs && \
  useradd --system --uid 1001 --gid nodejs nextjs && \
  mkdir -p /app/storage && \
  chown -R nextjs:nodejs /app/storage

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=deps --chown=nextjs:nodejs /app/node_modules/@img ./node_modules/@img

EXPOSE 3000

CMD ["sh", "-c", "mkdir -p /app/storage && chown -R nextjs:nodejs /app/storage && exec runuser -u nextjs -- node server.js"]
