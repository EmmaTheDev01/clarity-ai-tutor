# =============================================================================
# PureLearn AI — Multi-Stage Production Dockerfile
# Stage 1: Build optimized static bundle with Vite
# Stage 2: Serve via hardened, high-concurrency unprivileged Nginx
# =============================================================================

# ── Stage 1: Builder ─────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies first for optimal Docker layer caching
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# Copy source and build production bundle
COPY . .

# Public client-side build args (NEVER pass private server secrets here)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_GEMINI_MODEL=gemini-3.5-flash-lite

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_GEMINI_MODEL=$VITE_GEMINI_MODEL \
    NODE_ENV=production

RUN npm run build

# ── Stage 2: High-Concurrency Unprivileged Nginx Runner ──────────────────────
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

# Remove default site config and apply tuned high-concurrency Nginx config
COPY docker/nginx.conf /etc/nginx/nginx.conf

# Copy compiled static assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Unprivileged Nginx listens on 8080
EXPOSE 8080

# Built-in container health check for Docker / Kubernetes / Load Balancers
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
