# Multi-stage Dockerfile for mydesktop.club standalone web platform
FROM node:22-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .
RUN npm run build

# Production Runner
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Install runtime dependencies for SQLite and image processing
RUN apk add --no-cache python3 make g++ sqlite

COPY package*.json ./
RUN npm ci --only=production --legacy-peer-deps

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src/data ./src/data
COPY --from=builder /app/public ./public
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/uploads ./uploads
COPY --from=builder /app/data ./data

# Persistent volume directories
RUN mkdir -p /app/data /app/uploads/wallpapers /app/uploads/thumbnails
VOLUME ["/app/data", "/app/uploads"]

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
