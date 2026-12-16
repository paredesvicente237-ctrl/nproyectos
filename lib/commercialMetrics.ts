import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { CommercialEvent, CommercialReport } from "@/lib/commercialMetricTypes";
import { getCommercialTraffic } from "@/lib/commercialTraffic";
import { builtInUsers, validPassword, type StoredUser } from "@/lib/cotizadorPasswords";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const metricsEnabled = () => process.env.COMMERCIAL_METRICS_ENABLED === "1";
const environment = () => process.env.VERCEL_ENV ?? "local";

type ReportUser = { user: string; keySha256: string };
const validUser = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9_-]{1,64}$/.test(value);
const validHash = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);

function reportUsers(): ReportUser[] {
  const users: ReportUser[] = [];
  // Keep the owner's existing access independent of additional panel accounts.
  const owner = process.env.COMMERCIAL_REPORT_USER;
  const ownerHash = process.env.COMMERCIAL_REPORT_KEY_SHA256;
  if (validUser(owner) && validHash(ownerHash)) users.push({ user: owner, keySha256: ownerHash });
  const raw = process.env.COMMERCIAL_REPORT_USERS_JSON;
  if (!raw || raw.length > 16_384) return users;
  try {
    const extra: unknown = JSON.parse(raw);
    if (!Array.isArray(extra) || extra.length > 50) return users;
    const seen = new Set(users.map((entry) => entry.user));
    const additional: ReportUser[] = [];
    for (const entry of extra) {
      if (!entry || typeof entry !== "object" || !validUser(entry.user) || !validHash(entry.keySha256) || seen.has(entry.user)) return users;
      seen.add(entry.user);
      additional.push({ user: entry.user, keySha256: entry.keySha256 });
    }
    return [...users, ...additional];
  } catch { return users; }
}

export const reportKeyConfigured = () => reportUsers().length > 0;

export function authorizedReport(request: Request) {
  const supplied = request.headers.get("authorization") ?? "";
  const reportUser = (request.headers.get("x-report-user") ?? "").trim().toLowerCase();
  if (["nicolas", "juan carlos"].includes(reportUser) && supplied.startsWith("Bearer ") && supplied.length <= 1031) {
    let accounts: StoredUser[] = builtInUsers;
    try {
      if (process.env.COTIZADOR_USERS_JSON) accounts = [...accounts, ...JSON.parse(process.env.COTIZADOR_USERS_JSON)];
    } catch { return false; }
    const account = accounts.find(user => user.usuario.toLowerCase() === reportUser);
    return !!account && validPassword(supplied.slice(7), account);
  }
  const users = reportUsers();
  if (!users.length || !/^Bearer [A-Za-z0-9_-]{32,128}$/.test(supplied)) return false;
  const suppliedUserHash = Buffer.from(hash(request.headers.get("x-report-user") ?? ""), "hex");
  const suppliedKeyHash = Buffer.from(hash(supplied.slice(7)), "hex");
  let authorized = 0;
  // Evaluate every configured account, without revealing which username matched.
  for (const entry of users) {
    const userMatches = timingSafeEqual(suppliedUserHash, Buffer.from(hash(entry.user), "hex"));
    const keyMatches = timingSafeEqual(suppliedKeyHash, Buffer.from(entry.keySha256, "hex"));
    authorized |= Number(userMatches) & Number(keyMatches);
  }
  return authorized === 1;
}

function database() {
  // Deliberately no fallback to DATABASE_URL: never touch Cotizador VA.
  const url = process.env.AI_ASSISTANT_DATABASE_URL;
  if (!url) throw new Error("Commercial metrics storage unavailable");
  return neon(url);
}

let ready: Promise<void> | undefined;
async function storage() {
  const sql = database();
  ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS public_commercial_events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL CHECK (event_type IN ('quote_click','whatsapp_click','assistant_whatsapp','email_click','form_accepted')),
      session_hash TEXT,
      page_path TEXT NOT NULL,
      environment TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS public_commercial_events_period ON public_commercial_events (environment, created_at)`;
  })().catch((error) => { ready = undefined; throw error; });
  await ready;
  return sql;
}

export async function recordCommercialEvent(event: CommercialEvent, eventId: string, path: string, sessionId?: string) {
  if (!metricsEnabled()) return;
  const sql = await storage();
  await sql`DELETE FROM public_commercial_events WHERE created_at < NOW() - INTERVAL '90 days'`;
  await sql`INSERT INTO public_commercial_events (event_id, event_type, session_hash, page_path, environment)
    VALUES (${hash(`${environment()}:${event}:${eventId}`)}, ${event}, ${sessionId ? hash(`commercial:${sessionId}`) : null}, ${path}, ${environment()})
    ON CONFLICT (event_id) DO NOTHING`;
}

export async function getCommercialReport(month: string): Promise<CommercialReport> {
  const sql = await storage();
  const traffic = await getCommercialTraffic(month);
  await sql`DELETE FROM public_commercial_events WHERE created_at < NOW() - INTERVAL '90 days'`;
  const first = await sql`SELECT MIN(created_at) AS first FROM (
    SELECT created_at FROM public_commercial_events WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
    UNION ALL SELECT created_at FROM public_commercial_visits WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
  ) AS recorded`;
  const totals = await sql`SELECT event_type AS event, COUNT(*)::int AS actions, COUNT(DISTINCT session_hash)::int AS sessions
    FROM public_commercial_events
    WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
      AND created_at >= (${month + "-01"}::date::timestamp AT TIME ZONE 'America/Santiago')
      AND created_at < ((${month + "-01"}::date + INTERVAL '1 month')::timestamp AT TIME ZONE 'America/Santiago')
    GROUP BY event_type`;
  const days = await sql`SELECT TO_CHAR(created_at AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD') AS day, event_type AS event, COUNT(*)::int AS actions
    FROM public_commercial_events
    WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
      AND created_at >= (${month + "-01"}::date::timestamp AT TIME ZONE 'America/Santiago')
      AND created_at < ((${month + "-01"}::date + INTERVAL '1 month')::timestamp AT TIME ZONE 'America/Santiago')
    GROUP BY day, event_type ORDER BY day DESC, event_type`;
  return { month, environment: environment(), firstRecordedAt: first[0]?.first ?? null, totals: totals as CommercialReport["totals"], days: days as CommercialReport["days"], traffic };
}
