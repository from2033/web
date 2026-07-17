FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY dist ./dist

EXPOSE 3000

CMD ["npx", "--no-install", "wrangler", "dev", "--config", "dist/server/wrangler.json", "--local", "--persist-to", "/data", "--ip", "0.0.0.0", "--port", "3000", "--env-file", "/run/secrets/runtime.env", "--show-interactive-dev-session=false", "--log-level", "info"]
