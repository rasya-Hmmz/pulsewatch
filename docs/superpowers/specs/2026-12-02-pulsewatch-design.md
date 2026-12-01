# PulseWatch — Fullstack Website & API Uptime Monitor Design

Date: 2026-12-02
Status: Approved

## 1. Intent & Why

The user wants a standout **Fullstack web application** to showcase on their developer portfolio. Instead of a generic CRUD app or e-commerce clone, **PulseWatch** demonstrates real-world end-to-end engineering: automated background health checks, time-series metric recording, incident lifecycle tracking, interactive data visualization, authentication, and a shareable public status page.

Equally important is visual craft: the user explicitly wants a **modern iOS / macOS Frosted Glass** aesthetic that feels genuinely designed by a product engineer—avoiding the telltale "AI-generated" look (dark neon purple gradients, glowing cards, emoji-cluttered headers, low-contrast blur).

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Frictionless Portfolio Demo**: Support full email/password authentication (register, login, logout) **plus** a one-click **"Try Demo"** entry that logs into a pre-seeded demo workspace with realistic monitors, response-time history, and sample incidents so recruiters/visitors see a living product immediately.
- **Monitor Management (CRUD)**: Authenticated users can create, edit, pause/resume, and delete HTTP/HTTPS monitors (name, URL, check interval, timeout, expected HTTP status code, and public-status visibility toggle).
- **Automated & On-Demand Health Checks**:
  - Background scheduler runs periodic HTTP checks for active monitors while the server is running.
  - Users can also trigger an immediate **"Check Now"** ping from the dashboard or monitor detail page.
  - Each check records: status (`UP`, `DEGRADED`, `DOWN`), HTTP status code, latency in ms, optional error message, and timestamp.
- **Automatic Incident Tracking**:
  - Automatically opens an incident when a monitor transitions from `UP`/`DEGRADED` to `DOWN`.
  - Automatically resolves the open incident when the monitor recovers to `UP`, recording total downtime duration.
- **Analytics & Detail View**:
  - Overview KPIs: Total Monitors, Online count, Down count, Average Response Time, Overall Uptime %.
  - Each monitor row displays a 30-bar recent check history strip with hover tooltips (timestamp, status, latency).
  - Clicking a monitor opens a detail view with an interactive latency chart, uptime summary, recent checks table, and incident history.
- **Shareable Public Status Page (`/status/[slug]`)**:
  - Each user workspace gets a unique public slug (e.g., `/status/demo-workspace`).
  - Displays overall system health banner, all monitors marked public with their uptime bars, and recent incidents—no login required.
- **Modern iOS Frosted Glass Visual System**:
  - Light-first ambient canvas with soft, subtle cool-neutral mesh tones (no dark purple/cyan neon gradients).
  - Translucent frosted glass panels (`backdrop-filter: blur`) with crisp `1px` specular light borders, soft layered shadows, and high-contrast readable typography.
  - Sans-serif UI typography paired with monospace (`Geist Mono` / `JetBrains Mono`) for all technical metrics (`85ms`, `99.98%`, HTTP codes, timestamps).
  - Strict semantic color discipline: neutral canvas and chrome; saturated color reserved for status (`UP` emerald, `DEGRADED` amber, `DOWN` rose).

### Non-Goals (v1)
- External alerting channels (email, Slack, Discord, SMS, webhooks).
- Multi-region distributed probing or external queue infrastructure (Redis/BullMQ).
- Team invitations, RBAC, or billing/subscriptions.
- Custom domain mapping or deep TLS/SSL certificate inspection.

### Anti-Goals
- **Looking "AI-generated"**: No dark neon purple/blue glow themes, no decorative filler widgets, no emoji-stuffed headings, no illegible low-contrast glassmorphism.
- **Empty first impression**: A visitor opening the app should never have to manually create 5 monitors just to see what the product does.
- **Unsafe or hanging probes**: Never allow unbounded fetch hangs or blind SSRF requests to private/loopback network ranges (e.g., `127.0.0.1`, `169.254.169.254`, `10.x.x.x`, `192.168.x.x`, `localhost`) in monitor URLs.

## 3. Constraints

- **Environment**: Windows, Node.js `v26.13.1`, npm `11.20.0`, Git `2.52.0`.
- **Zero-friction local setup**: Must run locally with `npm install` + `npm run dev` without requiring the user to install or configure an external database server (PostgreSQL/MySQL/Docker).
- **Node 26 compatibility**: Avoid native C++ SQLite bindings that may fail to compile on Windows + Node 26; prefer Node's built-in `node:sqlite` (`DatabaseSync`) or pure-JS/prebuilt driver.

## 4. Approaches Considered

### Approach 1: Next.js Fullstack (App Router + TypeScript + Tailwind CSS + SQLite) — **Chosen**
- Single cohesive Next.js repository containing UI pages, REST/Route Handler APIs, session auth, SQLite database layer, and an in-process background check scheduler (initialized via Next.js `instrumentation.ts` or server singleton).
- **Trade-offs**:
  - *Pros*: Industry-standard Fullstack portfolio stack, single-command dev experience, clean TypeScript types shared across client & server, easy to migrate SQLite -> PostgreSQL later for cloud deployment.
  - *Cons*: In-process background scheduler runs while the Node server is alive (for serverless deployments like Vercel later, a Cron route `/api/cron/check` can trigger the same check runner).

### Approach 2: Separate React (Vite) Frontend + Express/Fastify Backend
- Two projects (`client/` and `server/`) communicating over REST API, with a standalone Node.js worker process for periodic checks.
- **Trade-offs**:
  - *Pros*: Explicit separation of frontend, API, and 24/7 background worker.
  - *Cons*: More boilerplate, two dev servers and two deployment targets to manage.

**Decision**: User selected **Approach 1 (Next.js Fullstack)**.

## 5. Decisions Made

### User Decisions
- **Product**: Website & API Uptime Monitor (**PulseWatch**).
- **Purpose**: Standout Fullstack developer portfolio project.
- **Visual Style**: Modern iOS Frosted Glass aesthetic that looks human-crafted, not AI-generated.
- **Architecture**: Approach 1 — Next.js Fullstack (1 unified project).
- **Entry Experience**: Dedicated showcase Landing Page at `/` (modern iOS glass hero, compact interactive-style preview, prominent **"Try Instant Demo"** and **"Sign In / Register"** CTAs), with the authenticated workspace at `/dashboard`, monitor detail at `/monitors/[id]`, auth screens at `/login` and `/register`, and public status pages at `/status/[slug]`.

### Assistant Calls (Proposals for User Review)
- **Database**: Local SQLite using Node's built-in `node:sqlite` (`DatabaseSync`) with a clean repository layer and auto-migration on startup, so it works out-of-the-box on Windows + Node 26 without native build tools.
- **Authentication**: Cookie-based HTTP-only signed/hashed sessions with `scrypt` password hashing (built-in `node:crypto`, zero heavy auth vendor lock-in) + one-click Demo Login button.
- **Demo Workspace Behavior**: Full CRUD is enabled in the demo workspace (`demo@pulsewatch.dev` / `demo1234`, slug `demo`) so visitors can freely test adding, editing, pausing, and pinging monitors. A subtle **"Reset Demo"** button in the demo banner restores the default seeded monitors and check history on demand.
- **Demo Seeding & Live Scheduler**: On first boot (empty DB), seed 5 monitors with ~30 historical checks each: 4 active real public websites (`https://example.com`, `https://github.com`, `https://cloudflare.com`, `https://vercel.com`) that actively ping on schedule, plus 1 paused showcase monitor retaining a seeded `DOWN` incident so the incident showcase stays visible and never depends on flaky third-party mock endpoints.
- **Degraded Threshold**: Mark a monitor `DEGRADED` when response is `2xx` (or matches expected status) but latency exceeds a configurable threshold (default `1500ms`), and `DOWN` on timeout, network error, or non-matching HTTP status.
- **SSRF Guard**: Reject private/loopback/link-local hosts (`localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`) when creating/updating/checking monitors.
- **Scheduler**: In-process interval runner (ticking every 15s to check any due monitors based on each monitor's `intervalSeconds`, default `60s`) plus a `/api/cron/run` endpoint for external cron compatibility, and automatic pruning/capping of old check logs (keep last 500 checks per monitor) to keep SQLite fast.
- **Language**: English UI copy (standard for Fullstack developer portfolios targeting both local and international recruiters), with clean, concise labels.

## 6. Core Data Model (Conceptual)

- `users`: `id`, `email` (unique), `passwordHash`, `name`, `statusSlug` (unique), `createdAt`
- `sessions`: `id`, `userId`, `tokenHash`, `expiresAt`, `createdAt`
- `monitors`: `id`, `userId`, `name`, `url`, `expectedStatus` (default `200`), `intervalSeconds` (default `60`), `timeoutMs` (default `10000`), `degradedMs` (default `1500`), `isPaused` (boolean), `isPublic` (boolean, default `true`), `lastStatus`, `lastLatencyMs`, `lastCheckedAt`, `createdAt`, `updatedAt`
- `check_results`: `id`, `monitorId`, `status` (`UP` | `DEGRADED` | `DOWN`), `statusCode` (nullable), `latencyMs`, `errorMessage` (nullable), `checkedAt`
- `incidents`: `id`, `monitorId`, `startedAt`, `resolvedAt` (nullable), `cause`, `durationSeconds` (nullable)

## 7. Left to the Builder

- Exact Next.js folder layout, component decomposition, and Tailwind CSS v4 / CSS variables for the iOS frosted glass tokens.
- Charting implementation (e.g., Recharts or clean custom responsive SVG chart with hover tooltip).
- Exact validation library (e.g., `zod`) and HTTP error response shapes.
- Unit & integration test structure covering the check runner, incident state transitions, SSRF validator, and API endpoints.
