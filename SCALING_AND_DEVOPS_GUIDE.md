# PureLearn AI — Docker, CI/CD, 100k-User Scaling & Testing Guide

## 1. Architecture for 100,000 Concurrent Users

Handling **100,000 simultaneous learners** requires eliminating single points of failure across every layer:

| Layer | Bottleneck at 100k Users | Solution Implemented / Recommended |
| :--- | :--- | :--- |
| **Static Assets & SPA** | Origin server bandwidth saturation | Multi-stage unprivileged Nginx (`Dockerfile`, `docker/nginx.conf`) with `reuseport`, `open_file_cache`, `gzip`, and 1-year `immutable` `/assets/` caching behind a global CDN (Cloudflare / CloudFront / Vercel Edge). |
| **Horizontal Compute** | Single container CPU/socket exhaustion | `docker-compose.yml` (3+ replicas behind `least_conn` LB) + Kubernetes `Deployment`, `HorizontalPodAutoscaler` (`minReplicas: 3` → `maxReplicas: 50`), and `PodDisruptionBudget` (`deploy/k8s/`). |
| **Database (Supabase / Postgres)** | Connection exhaustion & sequential scans | Composite B-tree indexes on hot paths (`supabase/migrations/20261216000000_scale_indexes.sql`) + enable **Supavisor / PgBouncer transaction pooling** (port `6543`) and read replicas for analytics. |
| **AI Upstream (Gemini)** | Thundering-herd retries & quota bursts | Client-side **Circuit Breaker**, **Token-Bucket Rate Limiter**, **In-Flight Request Deduplicator**, and **Exponential Backoff with Full Jitter** (`src/lib/resilience.ts`). Move Gemini calls behind an Edge/API proxy with Redis response caching for shared materials. |
| **Client Offline & Caching** | Redundant DB reads on navigation | `CacheManager` (`src/lib/cache.ts`) with TTL + offline stale-while-revalidate backup. |

---

## 2. Running with Docker Locally

Install Docker Desktop (or Colima/OrbStack on macOS), then run:

```bash
# Build & launch 3 web replicas behind the Nginx load balancer + Redis
docker compose up --build

# Scale web replicas dynamically
docker compose up -d --scale web=5

# Verify health endpoint
curl http://localhost:8080/healthz
```

Build a standalone production image:

```bash
docker build \
  --build-arg VITE_SUPABASE_URL="$VITE_SUPABASE_URL" \
  --build-arg VITE_SUPABASE_PUBLISHABLE_KEY="$VITE_SUPABASE_PUBLISHABLE_KEY" \
  -t purelearn-web:latest .

docker run -p 8080:8080 purelearn-web:latest
```

---

## 3. CI/CD Pipelines (GitHub Actions)

- **CI (`.github/workflows/ci.yml`)**: Runs on every push/PR to `main` & `develop` — TypeScript check, Vitest unit tests + coverage artifact, Vite production build, `npm audit`, and Docker image build + `/healthz` smoke test.
- **CD (`.github/workflows/cd.yml`)**: Runs on push to `main` or `v*` tags — gates on tests, builds multi-arch (`linux/amd64`, `linux/arm64`) images, pushes to `ghcr.io`, and scans for `CRITICAL`/`HIGH` CVEs with Trivy.
- **Load Test (`.github/workflows/load-test.yml`)**: Manual `workflow_dispatch` trigger to run `k6` (`smoke`, `stress`, or `spike`) against any URL.

### Required GitHub Repository Secrets (for CD)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

---

## 4. Kubernetes Deployment

```bash
kubectl apply -f deploy/k8s/deployment.yaml
kubectl apply -f deploy/k8s/hpa.yaml
kubectl get hpa purelearn-web-hpa
```

---

## 5. Unit Tests & Load Benchmarks

```bash
# Run unit tests once
npm test

# Watch mode during development
npm run test:watch

# Run unit tests with V8 coverage report
npm run test:coverage

# Run TypeScript type check
npm run typecheck

# Run k6 load test locally (install via: brew install k6)
k6 run tests/load/k6-100k.js
TARGET_URL=https://purelearn.vigilance.rw LOAD_PROFILE=stress k6 run tests/load/k6-100k.js
```
