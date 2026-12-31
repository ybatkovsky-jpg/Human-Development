FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    SEED_DIR=/app/seed \
    DATABASE_PATH=/app/var/human2.db \
    MIGRATIONS_DIR=/app/migrations \
    WEB_DIST_DIR=/app/dist/web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/dist ./dist
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/data/research-seed.json ./seed/research-seed.json
COPY --from=build /app/data/platform-content.json ./seed/platform-content.json
RUN mkdir -p /app/var
EXPOSE 3000
CMD ["node", "dist/server/server/index.js"]
