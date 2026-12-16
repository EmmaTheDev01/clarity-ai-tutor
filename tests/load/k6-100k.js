/**
 * PureLearn AI — k6 Load & Concurrency Benchmark
 *
 * Usage:
 *   k6 run tests/load/k6-100k.js
 *   TARGET_URL=https://purelearn.vigilance.rw LOAD_PROFILE=stress k6 run tests/load/k6-100k.js
 *
 * Note: Simulating 100,000 true concurrent virtual users requires distributed k6
 * execution (e.g. Grafana Cloud k6 or k6-operator on Kubernetes across multiple
 * load generator nodes). Use `smoke` locally, `stress` on staging, and `distributed`
 * across a k6 cluster.
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const TARGET_URL = __ENV.TARGET_URL || "http://127.0.0.1:8080";
const PROFILE = __ENV.LOAD_PROFILE || "smoke";

const errorRate = new Rate("errors");
const healthLatency = new Trend("healthz_latency_ms");

const PROFILES = {
  smoke: [
    { duration: "15s", target: 25 },
    { duration: "30s", target: 50 },
    { duration: "15s", target: 0 },
  ],
  stress: [
    { duration: "1m", target: 500 },
    { duration: "2m", target: 2000 },
    { duration: "2m", target: 5000 },
    { duration: "1m", target: 0 },
  ],
  spike: [
    { duration: "20s", target: 200 },
    { duration: "30s", target: 5000 },
    { duration: "1m", target: 5000 },
    { duration: "30s", target: 0 },
  ],
};

export const options = {
  stages: PROFILES[PROFILE] || PROFILES.smoke,
  thresholds: {
    http_req_duration: ["p(95)<500", "p(99)<1200"],
    http_req_failed: ["rate<0.01"],
    errors: ["rate<0.01"],
  },
};

const ROUTES = ["/", "/features", "/pricing", "/contact", "/changelog"];

export default function () {
  // 1. Health check probe
  const healthRes = http.get(`${TARGET_URL}/healthz`, { tags: { endpoint: "healthz" } });
  healthLatency.add(healthRes.timings.duration);

  const healthOk = check(healthRes, {
    "healthz status 200": (r) => r.status === 200,
  });

  // 2. SPA route navigation
  const route = ROUTES[Math.floor(Math.random() * ROUTES.length)];
  const pageRes = http.get(`${TARGET_URL}${route}`, { tags: { endpoint: "spa_route" } });

  const pageOk = check(pageRes, {
    "page status 200": (r) => r.status === 200,
    "page returns html": (r) => (r.headers["Content-Type"] || "").includes("text/html"),
  });

  errorRate.add(!(healthOk && pageOk));

  // Realistic learner think-time
  sleep(Math.random() * 2 + 0.5);
}
