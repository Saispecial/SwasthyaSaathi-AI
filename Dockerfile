FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --no-audit --no-fund && npm --prefix backend ci --no-audit --no-fund

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN VITE_API_BASE_URL=/ VITE_DOCKER_DEMO=true npm run build

COPY backend ./backend
# Configure the browser entry point in the container only.
RUN mv backend/next.config.ts backend/next.config.base.ts \
    && printf '%s\n' "import base from './next.config.base';" \
       "export default { ...base, async rewrites() { return { beforeFiles: [{ source: '/', destination: '/docker-demo.html' }] }; } };" \
       > backend/next.config.ts
RUN mkdir -p backend/public \
    && cp -R dist/assets backend/public/ \
    && cp dist/index.html backend/public/docker-demo.html \
    && NEXT_TELEMETRY_DISABLED=1 npm --prefix backend run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/backend ./backend
USER node
WORKDIR /app/backend
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
