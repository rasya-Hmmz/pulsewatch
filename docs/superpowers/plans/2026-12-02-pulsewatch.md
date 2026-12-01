# PulseWatch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build PulseWatch, a fullstack Website & API Uptime Monitor with a modern iOS Frosted Glass UI, automated periodic health checks, incident tracking, shareable public status pages, and one-click demo mode.

**Architecture:** Single Next.js App Router (TypeScript + Tailwind CSS) repository backed by Node 26's built-in `node:sqlite` (`DatabaseSync`) with a clean repository layer, HTTP-only cookie sessions, an SSRF-guarded HTTP check runner, and an in-process background scheduler started via Next.js `instrumentation.ts` (plus `/api/cron/run` for serverless cron compatibility).

**Tech Stack:** Next.js (App Router), React 19, TypeScript, Tailwind CSS, `node:sqlite`, `node:crypto`, `zod`, `lucide-react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-pulsewatch-design.md`

## Global Constraints

- Runs on Windows with Node.js `v26.13.1` and npm `11.20.0`; zero external DB installation required (`npm install` + `npm run dev` works out of the box).
- Use `node:sqlite` (`DatabaseSync`)—do NOT add native C++ SQLite addons (`better-sqlite3`, `sqlite3`).
- English UI copy throughout, clean and concise.
- Modern iOS / macOS Frosted Glass visual system: light-first soft ambient canvas, translucent frosted glass panels (`backdrop-filter: blur`), crisp `1px` specular top/outer borders, high-contrast readable text, monospace (`Geist Mono` / `JetBrains Mono`) for technical metrics, status-only semantic colors (`UP` emerald, `DEGRADED` amber, `DOWN` rose), zero dark-purple neon AI-slop gradients or emoji-stuffed headings.
- Strict SSRF guard rejecting private/loopback/link-local targets (`localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, non-`http:`/`https:` schemes).
- Demo account (`demo@pulsewatch.dev` / `demo1234`, slug `demo`) seeded on empty DB with 5 monitors (~30 checks each: 4 active public URLs + 1 paused showcase monitor with an open/historical `DOWN` incident) and supports full CRUD + a "Reset Demo" action.

## Review Focus

1. **SSRF bypass via IPv6-mapped IPv4 or DNS / redirect tricks** — `validateMonitorUrl()` must reject `::1`, `::ffff:127.0.0.1`, `0.0.0.0`, `localhost.`, and non-http(s) protocols, and the check runner must validate redirect targets or disable unsafe redirects (tested in Task 3).
2. **Duplicate open incidents on consecutive `DOWN` checks** — When a monitor stays `DOWN` across multiple ticks, the engine must keep a single open incident rather than opening a new incident on every failed check (tested in Task 3).
3. **Cross-user authorization (IDOR) on monitor endpoints** — User B must receive `404` or `403` when reading, updating, deleting, or triggering a check on User A's monitor (tested in Task 4).
4. **Private monitor leakage on `/status/[slug]`** — Monitors with `isPublic = false` must never appear in the public status API response or public status page (tested in Task 4).
5. **Demo reset safety & idempotency** — Resetting the demo workspace must restore the exact 5 default monitors and ~30 checks each for `demo@pulsewatch.dev` without touching other registered users' data (tested in Task 2).

---

## File Structure

- `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs` — Project & test tooling.
- `src/lib/types.ts` — Shared TypeScript domain types (`User`, `Monitor`, `CheckResult`, `Incident`, `MonitorStatus`, `DashboardSummary`).
- `src/lib/db.ts` — SQLite connection singleton (`node:sqlite`), WAL mode, schema auto-migration, test DB override via `PULSEWATCH_DB_PATH`.
- `src/lib/auth.ts` — `scrypt` password hashing, HTTP-only session cookie create/verify/clear, `getCurrentUser()`.
- `src/lib/seed.ts` — `ensureSeeded()` and `resetDemoWorkspace()` for `demo@pulsewatch.dev`.
- `src/lib/ssrf.ts` — `validateMonitorUrl(rawUrl: string)` enforcing http/https and blocking loopback/private/link-local hosts.
- `src/lib/checker.ts` — `runMonitorCheck(monitor, fetchImpl?)`, `recordCheckAndUpdateIncidents()`, check history pruning (cap 500 per monitor).
- `src/lib/scheduler.ts` & `src/instrumentation.ts` — Background interval tick (15s) evaluating due monitors; global singleton guard to avoid duplicate intervals in dev HMR.
- `src/lib/monitors.ts` — Repository & validation functions (`listMonitorsWithHistory`, `getMonitorDetail`, `createMonitor`, `updateMonitor`, `deleteMonitor`, `getPublicStatusBySlug`).
- `src/app/api/auth/{register,login,demo,logout,me,reset-demo}/route.ts` — Auth & demo endpoints.
- `src/app/api/monitors/route.ts`, `src/app/api/monitors/[id]/route.ts`, `src/app/api/monitors/[id]/check/route.ts` — Monitor CRUD + manual check.
- `src/app/api/status/[slug]/route.ts`, `src/app/api/cron/run/route.ts` — Public status & cron trigger APIs.
- `src/app/globals.css`, `src/app/layout.tsx` — iOS Frosted Glass design tokens, typography (`Plus Jakarta Sans` + `JetBrains Mono`), ambient canvas background.
- `src/components/glass/*` — Reusable iOS glass primitives (`GlassPanel`, `StatusPill`, `UptimeStrip`, `LatencyChart`, `Navbar`).
- `src/components/dashboard/*` — `DashboardClient`, `KpiRow`, `MonitorRow`, `MonitorFormModal`, `DemoBanner`, `MonitorDetailClient`.
- `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/monitors/[id]/page.tsx`, `src/app/status/[slug]/page.tsx` — App pages.

---

### Task 1: Project Scaffolding, Domain Types & SQLite Core

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`
- Create: `src/lib/types.ts`
- Create: `src/lib/db.ts`
- Test: `tests/db.test.ts`

**Interfaces:**
- Produces:
  - `src/lib/types.ts`: `MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'PENDING'`, `User`, `Monitor`, `CheckResult`, `Incident`, `MonitorWithChecks`
  - `src/lib/db.ts`: `getDb(): DatabaseSync`, `closeDb(): void`, `initSchema(db: DatabaseSync): void`

- [ ] **Step 1: Initialize Next.js + TypeScript + Tailwind + Vitest project files**
  Create `package.json` with `next`, `react`, `react-dom`, `zod`, `lucide-react`, and devDependencies `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `@vitejs/plugin-react`. Install dependencies with `npm install`.

- [ ] **Step 2: Write the failing DB schema test**
  In `tests/db.test.ts`, assert that `getDb()` (pointed at a temp SQLite file via `PULSEWATCH_DB_PATH`) creates all 5 tables (`users`, `sessions`, `monitors`, `check_results`, `incidents`) with foreign keys enabled and supports idempotent re-initialization.

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/db.test.ts`
  Expected: FAIL (module `src/lib/db` not found).

- [ ] **Step 4: Implement `src/lib/types.ts` and `src/lib/db.ts`**
  Implement `getDb()` using `node:sqlite` (`DatabaseSync`), creating the parent `data/` directory if needed, enabling `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`, and executing `CREATE TABLE IF NOT EXISTS` for all 5 tables + indexes on `check_results(monitor_id, checked_at)` and `incidents(monitor_id, resolved_at)`.

- [ ] **Step 5: Run test to verify it passes and commit**
  Run: `npx vitest run tests/db.test.ts`
  Expected: PASS.
  Init git repo (if not initialized) and commit Task 1.

---

### Task 2: Authentication, Demo Seeding & Auth API Routes

**Files:**
- Create: `src/lib/auth.ts`
- Create: `src/lib/seed.ts`
- Create: `src/app/api/auth/register/route.ts`
- Create: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/auth/demo/route.ts`
- Create: `src/app/api/auth/logout/route.ts`
- Create: `src/app/api/auth/me/route.ts`
- Create: `src/app/api/auth/reset-demo/route.ts`
- Test: `tests/auth-seed.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, types from `src/lib/types.ts`
- Produces:
  - `src/lib/auth.ts`: `hashPassword(password: string): string`, `verifyPassword(password: string, stored: string): boolean`, `createSession(userId: string): { token: string; expiresAt: string }`, `getUserBySessionToken(token: string): User | null`, `deleteSessionByToken(token: string): void`, `getCurrentUser(): Promise<User | null>`, `SESSION_COOKIE_NAME`
  - `src/lib/seed.ts`: `DEMO_EMAIL = 'demo@pulsewatch.dev'`, `DEMO_SLUG = 'demo'`, `ensureSeeded(): void`, `resetDemoWorkspace(): { monitorCount: number }`

- [ ] **Step 1: Write failing tests in `tests/auth-seed.test.ts`**
  Test:
  1. `hashPassword` + `verifyPassword` verifies valid password and rejects wrong password.
  2. `createSession` + `getUserBySessionToken` + `deleteSessionByToken` round-trips cleanly.
  3. `ensureSeeded()` seeds `demo@pulsewatch.dev` (slug `demo`) with 5 monitors (4 active real URLs + 1 paused `DOWN` monitor), ~30 checks each, and at least 1 incident; calling `ensureSeeded()` again does not duplicate rows.
  4. **Review Focus #5**: `resetDemoWorkspace()` restores the 5 default monitors for `demo@pulsewatch.dev` after deletion/mutation while leaving another registered user's monitors untouched.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/auth-seed.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/auth.ts`, `src/lib/seed.ts`, and `/api/auth/*` routes**
  Use `node:crypto` `scryptSync` + `timingSafeEqual` for passwords, `randomBytes(32)` + SHA-256 token hash in `sessions` table, HTTP-only `SameSite=Lax` cookie. In `/api/auth/reset-demo`, verify the logged-in user is `demo@pulsewatch.dev` before calling `resetDemoWorkspace()`.

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `npx vitest run tests/auth-seed.test.ts`
  Expected: PASS. Commit Task 2.

---

### Task 3: SSRF Guard, Health Check Runner, Incident Engine & Scheduler

**Files:**
- Create: `src/lib/ssrf.ts`
- Create: `src/lib/checker.ts`
- Create: `src/lib/scheduler.ts`
- Create: `src/instrumentation.ts`
- Create: `src/app/api/cron/run/route.ts`
- Test: `tests/checker.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `ensureSeeded()` from `src/lib/seed.ts`
- Produces:
  - `src/lib/ssrf.ts`: `validateMonitorUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string }`
  - `src/lib/checker.ts`: `runMonitorCheck(monitorId: string, fetchImpl?: typeof fetch): Promise<CheckResult>`, `runDueChecks(fetchImpl?: typeof fetch): Promise<{ checked: number }>`
  - `src/lib/scheduler.ts`: `startScheduler(): void`

- [ ] **Step 1: Write failing tests in `tests/checker.test.ts`**
  Test:
  1. **Review Focus #1 (SSRF)**: `validateMonitorUrl` accepts `https://example.com` and rejects `http://localhost:3000`, `http://127.0.0.1`, `http://10.0.0.1`, `http://192.168.1.5`, `http://169.254.169.254/latest/meta-data`, `http://[::1]/`, `http://[::ffff:127.0.0.1]/`, `file:///etc/passwd`, `ftp://example.com`.
  2. `runMonitorCheck` classifies `200` fast response as `UP`, slow `200` (> `degradedMs`) as `DEGRADED`, `500` or network error/timeout as `DOWN`.
  3. **Review Focus #2 (Incident lifecycle)**: `UP -> DOWN` opens 1 incident; a second consecutive `DOWN` keeps the same single open incident (no duplicate); `DOWN -> UP` resolves the incident and sets `resolvedAt` and `durationSeconds`.
  4. Check log pruning keeps at most 500 rows per monitor.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/checker.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/ssrf.ts`, `src/lib/checker.ts`, `src/lib/scheduler.ts`, `src/instrumentation.ts`, and `/api/cron/run`**
  Enforce `AbortController` timeout (`monitor.timeoutMs`), `redirect: 'manual'` or re-validate redirect `Location` via `validateMonitorUrl`, record check + incident transition in a SQLite transaction, prune check_results beyond 500 per monitor. In `src/instrumentation.ts`, call `ensureSeeded()` and `startScheduler()` only in the Node.js runtime (`process.env.NEXT_RUNTIME === 'nodejs'`).

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `npx vitest run tests/checker.test.ts`
  Expected: PASS. Commit Task 3.

---

### Task 4: Monitor CRUD & Public Status APIs

**Files:**
- Create: `src/lib/monitors.ts`
- Create: `src/app/api/monitors/route.ts`
- Create: `src/app/api/monitors/[id]/route.ts`
- Create: `src/app/api/monitors/[id]/check/route.ts`
- Create: `src/app/api/status/[slug]/route.ts`
- Test: `tests/monitors.test.ts`

**Interfaces:**
- Consumes: `getDb()`, `getCurrentUser()`, `validateMonitorUrl()`, `runMonitorCheck()`
- Produces:
  - `src/lib/monitors.ts`: `listMonitorsWithHistory(userId: string)`, `getMonitorDetail(userId: string, monitorId: string)`, `createMonitor(userId: string, input)`, `updateMonitor(userId: string, monitorId: string, input)`, `deleteMonitor(userId: string, monitorId: string)`, `getPublicStatusBySlug(slug: string)`

- [ ] **Step 1: Write failing tests in `tests/monitors.test.ts`**
  Test:
  1. Create, list (with last 30 checks + uptime % + summary KPIs), update (including pause/resume & `isPublic`), and delete a monitor.
  2. Creating a monitor with a private/SSRF URL fails with validation error.
  3. **Review Focus #3 (IDOR)**: User B cannot read, update, or delete User A's monitor (returns `null` / `false`).
  4. **Review Focus #4 (Public status privacy)**: `getPublicStatusBySlug(slug)` returns only monitors where `isPublic = true` and omits private monitors and their incidents.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/monitors.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/monitors.ts` and the 4 API route handlers**
  Validate inputs with `zod` + `validateMonitorUrl`. Return proper HTTP status codes (`200`, `201`, `400`, `401`, `404`).

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `npx vitest run tests/monitors.test.ts`
  Expected: PASS. Commit Task 4.

---

### Task 5: iOS Frosted Glass Design System, Landing Page & Auth Pages

**Files:**
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `src/components/glass/GlassPanel.tsx`
- Create: `src/components/glass/StatusPill.tsx`
- Create: `src/components/glass/UptimeStrip.tsx`
- Create: `src/components/glass/Navbar.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/login/page.tsx`
- Create: `src/app/register/page.tsx`

**Interfaces:**
- Consumes: `/api/auth/login`, `/api/auth/register`, `/api/auth/demo`, `/api/auth/logout`, `getCurrentUser()`
- Produces: Reusable iOS Frosted Glass UI components (`GlassPanel`, `StatusPill`, `UptimeStrip`, `Navbar`) used by Dashboard, Monitor Detail, and Public Status pages.

- [ ] **Step 1: Implement iOS Frosted Glass theme in `src/app/globals.css` & `src/app/layout.tsx`**
  Load `Plus Jakarta Sans` + `JetBrains Mono` via `next/font/google`. Define light-first iOS ambient mesh canvas (`#F2F5FA` base with subtle soft sky/slate/ice ambient blooms), `.glass-panel` (`rgba(255, 255, 255, 0.72)`, `backdrop-filter: blur(20px) saturate(180%)`, `1px solid rgba(255, 255, 255, 0.85)`, hairline outer ring `rgba(15, 23, 42, 0.06)`, layered soft Apple-style shadow), and smooth micro-transitions.

- [ ] **Step 2: Build shared glass UI components**
  `GlassPanel`, `StatusPill` (emerald/amber/rose dot + label), `UptimeStrip` (30 interactive hoverable vertical pills showing timestamp, status, and ms latency), and `Navbar` (frosted sticky top bar).

- [ ] **Step 3: Build `/` Landing Page, `/login`, and `/register`**
  - `/` Landing Page: crisp hero with "Try Instant Demo" (calls `POST /api/auth/demo` and routes to `/dashboard`) and "Sign In" / "View Live Status" CTAs, plus a clean frosted-glass live preview card showing realistic uptime bars and latency metrics (no AI-slop neon gradients or emojis).
  - `/login` and `/register`: centered frosted glass auth cards with inline validation errors and a one-click "Try Instant Demo" button.

- [ ] **Step 4: Verify TypeScript compilation and commit**
  Run: `npx tsc --noEmit`
  Expected: 0 errors. Commit Task 5.

---

### Task 6: Dashboard, Monitor Detail, Public Status Page & End-to-End Verification

**Files:**
- Create: `src/components/glass/LatencyChart.tsx`
- Create: `src/components/dashboard/DemoBanner.tsx`
- Create: `src/components/dashboard/MonitorFormModal.tsx`
- Create: `src/components/dashboard/DashboardClient.tsx`
- Create: `src/components/dashboard/MonitorDetailClient.tsx`
- Create: `src/app/dashboard/page.tsx`
- Create: `src/app/monitors/[id]/page.tsx`
- Create: `src/app/status/[slug]/page.tsx`

**Interfaces:**
- Consumes: `src/components/glass/*`, `/api/monitors/*`, `/api/status/[slug]`, `/api/auth/reset-demo`, `getCurrentUser()`, `ensureSeeded()`

- [ ] **Step 1: Build `LatencyChart` (clean responsive SVG area/line chart with hover tooltip & monospace axis labels)**
  Zero heavy chart bloat; crisp Apple-style blue/emerald stroke, subtle gradient fill, threshold line for `degradedMs`, and interactive hover crosshair showing exact timestamp, status, and latency.

- [ ] **Step 2: Build `DemoBanner`, `MonitorFormModal`, `DashboardClient`, and `/dashboard/page.tsx`**
  - KPI summary row (Total, Online, Down, Avg Response Time, Overall Uptime %).
  - Monitor list with `StatusPill`, uptime %, latest latency (monospace), `UptimeStrip` (30 checks), quick actions ("Check Now", Pause/Resume, Edit, Delete), and search/status filter.
  - Auto-refreshes every 15 seconds while the tab is visible.
  - Link button to copy/open the user's Public Status Page (`/status/[slug]`).
  - `DemoBanner` shown when logged in as `demo@pulsewatch.dev` with a working **"Reset Demo"** button.

- [ ] **Step 3: Build `MonitorDetailClient`, `/monitors/[id]/page.tsx`, and `/status/[slug]/page.tsx`**
  - `/monitors/[id]`: back link, live status header, "Check Now" button, KPI strip (Uptime %, Avg/Min/Max Latency, Interval), `LatencyChart`, `UptimeStrip`, Incident History list (ongoing + resolved with duration), and Recent Checks table.
  - `/status/[slug]`: clean public frosted-glass status page with overall system status banner ("All Systems Operational" / "Partial Outage"), public monitors with 30-slot `UptimeStrip`, and recent public incidents.

- [ ] **Step 4: Full Verification (Tests + Production Build + Live Smoke Check)**
  - Run full test suite: `npx vitest run` (Expected: all tests PASS).
  - Run production build: `npm run build` (Expected: 0 errors).
  - Start server and smoke-check `/`, `/api/auth/demo`, `/api/monitors`, `/status/demo` to confirm live end-to-end behavior.
  - Commit Task 6.
