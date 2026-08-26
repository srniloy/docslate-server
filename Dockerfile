# ---- Builder ----
FROM node:24-alpine AS builder
WORKDIR /app
# Placeholder so `prisma generate` can validate the schema at build time.
# The real DATABASE_URL is supplied at runtime via env_file and overrides this.
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Runner ----
FROM node:24-alpine AS runner
WORKDIR /app
COPY package*.json ./
RUN npm ci
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma
COPY prisma.config.ts ./prisma.config.ts
EXPOSE 5003
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main"]
