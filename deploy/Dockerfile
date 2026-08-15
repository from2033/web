# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS runtime-deps

WORKDIR /app

COPY deploy/runtime/package.json deploy/runtime/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

FROM node:22-bookworm-slim

WORKDIR /app

COPY --from=runtime-deps /app/node_modules ./node_modules
COPY dist ./dist
COPY scripts/upload-backup-to-oss.mjs ./scripts/upload-backup-to-oss.mjs

EXPOSE 3000

ENV VINEXT_TRUST_PROXY=1

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "--env-file=/run/secrets/runtime.env", "./node_modules/vinext/dist/cli.js", "start", "--hostname", "0.0.0.0", "--port", "3000"]
