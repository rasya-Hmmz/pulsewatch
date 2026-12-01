export type MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'PENDING';

export interface User {
  id: string;
  email: string;
  name: string;
  statusSlug: string;
  createdAt: string;
}

export interface Monitor {
  id: string;
  userId: string;
  name: string;
  url: string;
  expectedStatus: number;
  intervalSeconds: number;
  timeoutMs: number;
  degradedMs: number;
  isPaused: boolean;
  isPublic: boolean;
  lastStatus: MonitorStatus;
  lastLatencyMs: number | null;
  lastCheckedAt: string | null;
  sslExpiresAt: string | null;
  sslDaysRemaining: number | null;
  sslIssuer: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckResult {
  id: string;
  monitorId: string;
  status: Exclude<MonitorStatus, 'PENDING'>;
  statusCode: number | null;
  latencyMs: number;
  errorMessage: string | null;
  checkedAt: string;
}

export interface Incident {
  id: string;
  monitorId: string;
  monitorName?: string;
  startedAt: string;
  resolvedAt: string | null;
  cause: string;
  durationSeconds: number | null;
}

export interface MonitorWithChecks extends Monitor {
  recentChecks: CheckResult[];
  uptimePercentage: number;
  openIncident: Incident | null;
}

export interface DashboardSummary {
  total: number;
  up: number;
  degraded: number;
  down: number;
  paused: number;
  avgLatencyMs: number | null;
  overallUptime: number;
}
