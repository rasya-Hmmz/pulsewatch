# PulseWatch

A fullstack **Website & API Uptime Monitor** with a **VisionOS Spatial Glass** interface (Dark Smoke & Warm Sand themes), automated background health checks, HTTPS SSL expiry inspection, automatic incident tracking, Discord/Slack webhook alerts, and shareable public status pages.

Crafted by **Rasya**.

---

## Features

- **Automated & On-Demand Health Checks** — Background scheduler probes active HTTP/HTTPS endpoints on their configured interval (`30s`–`15m`) plus one-click manual **Check Now** probes.
- **HTTPS SSL Certificate Inspection** — Reads TLS certificates via `node:tls` to display days remaining, issuer, and automatic warning badges (`<= 14 days` or expired).
- **Automatic Incident Engine** — Opens a single incident on `UP → DOWN` transitions (no duplicates on consecutive failures) and resolves automatically with exact downtime duration on recovery.
- **Webhook Alerts (Discord, Slack & Custom JSON)** — Workspace-level alert settings with auto-formatted Discord embeds, Slack messages, generic JSON payloads, and a **Send Test Alert** action.
- **Interactive Telemetry & Public Status Pages** — Responsive SVG response-latency chart, 30-slot hoverable uptime strips, incident history, recent probe logs, and shareable read-only `/status/[slug]` pages.
- **VisionOS Spatial Glass UI** — Floating frosted-glass window shell, vertical icon dock, 1-click **Dark Smoke / Warm Sand** theme switcher, smooth GPU motion graphics, glass toast feedback, and mobile/tablet/desktop responsiveness.
- **Instant Demo Mode** — One-click **Try Instant Demo** (`demo@pulsewatch.dev` / `demo1234`) with pre-seeded monitors, history, incidents, and a **Reset Demo** control.

---

## Security Posture

- **DNS-Resolving SSRF Guard** — Blocks private, loopback, link-local, CGNAT, and IPv6-mapped IPv4 ranges both by URL inspection and live DNS `A`/`AAAA` resolution before HTTP probes, TLS checks, or webhook deliveries.
- **Authentication & Sessions** — `scrypt` password hashing with random 16-byte salts (`timingSafeEqual`) and SHA-256 hashed sessions stored in SQLite via `HttpOnly` `SameSite=Lax` cookies.
- **Authorization & Privacy** — Strict per-user ownership checks on all monitor operations; private monitors (`isPublic: false`) are excluded from public status pages.
- **Rate Limiting & DoS Protection** — Sliding-window rate limits (`429 Too Many Requests`) on login, registration, manual probes, and webhook tests; 50-monitor workspace cap; check log pruning (max 500 per monitor).
- **CSRF & HTTP Security Headers** — `Origin` vs `Host` verification on state-changing routes, authenticated `CRON_SECRET` on `/api/cron/run`, and `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and CSP headers.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4 (custom VisionOS Spatial Glass CSS tokens)
- **Database:** SQLite via Node.js built-in `node:sqlite` (`DatabaseSync`, WAL mode, zero external DB setup)
- **Validation & Testing:** Zod, Vitest

---

## Getting Started Locally

### Prerequisites
- **Node.js 22.5+** (tested on Node.js `v26.13.1`)

### Run in Development
```bash
npm install
npm run dev
```

Open **http://localhost:4000** in your browser:
- Click **Try Instant Demo** to enter the pre-seeded workspace immediately.
- Visit **http://localhost:4000/status/demo** to view the public status page.

### Scripts
```bash
npm run dev        # Start development server on port 4000
npm run build      # Create optimized production build
npm run start      # Start production server on port 4000
npm test           # Run unit & security tests (Vitest)
npm run typecheck  # Run TypeScript compiler check
```

---

## Environment Variables

Copy `.env.example` to `.env.local` for production deployments:

| Variable | Description | Default |
|---|---|---|
| `PULSEWATCH_DB_PATH` | Path to the SQLite database file (mount a persistent volume in Docker/Railway/Render) | `./data/pulsewatch.db` |
| `CRON_SECRET` | Bearer secret required to call `POST /api/cron/run` in production | *(required in production)* |

---

## Docker Deployment

```bash
docker build -t pulsewatch .
docker run -p 4000:4000 \
  -e CRON_SECRET=your-long-random-secret \
  -e PULSEWATCH_DB_PATH=/app/data/pulsewatch.db \
  -v pulsewatch-data:/app/data \
  pulsewatch
```
