FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* tsconfig.json ./
COPY packages/ ./packages/

RUN npm install

COPY server.ts ./
RUN npm run build
RUN npm run build:server

FROM node:22-alpine AS runner

WORKDIR /app

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "dist/server.cjs"]
