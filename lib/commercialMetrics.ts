import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { CommercialEvent, CommercialReport } from "@/lib/commercialMetricTypes";
import { getCommercialTraffic } from "@/lib/commercialTraffic";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const metricsEnabled = () => process.env.COMMERCIAL_METRICS_ENABLED === "1";
const environment = () => process.env.VERCEL_ENV ?? "local";

export function reportKeyConfigured() {
  return /^[a-z0-9_-]{1,64}$/.test(process.env.COMMERCIAL_REPORT_USER ?? "") &&
    /^[a-f0-9]{64}$/i.test(process.env.COMMERCIAL_REPORT_KEY_SHA256 ?? "");
}

export function authorizedReport(request: Request) {
  const supplied = request.headers.get("authorization") ?? "";
  if (!reportKeyConfigured() || !/^Bearer [A-Za-z0-9_-]{32,128}$/.test(supplied)) return false;
  const user = request.headers.get("x-report-user") ?? "";
  const validUser = timingSafeEqual(Buffer.from(hash(user), "hex"), Buffer.from(hash(process.env.COMMERCIAL_REPORT_USER!), "hex"));
  const validKey = timingSafeEqual(Buffer.from(hash(supplied.slice(7)), "hex"), Buffer.from(process.env.COMMERCIAL_REPORT_KEY_SHA256!, "hex"));
  return validUser && validKey;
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
