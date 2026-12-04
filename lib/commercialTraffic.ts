import "server-only";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { CommercialReport } from "@/lib/commercialMetricTypes";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const environment = () => process.env.VERCEL_ENV ?? "local";
let ready: Promise<void> | undefined;
async function storage() {
  const url = process.env.AI_ASSISTANT_DATABASE_URL;
  if (!url) throw new Error("Traffic storage unavailable");
  const sql = neon(url);
  ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS public_commercial_visits (
      view_hash TEXT PRIMARY KEY, visitor_hash TEXT NOT NULL, session_hash TEXT NOT NULL,
      page_path TEXT NOT NULL, environment TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS public_commercial_visits_period ON public_commercial_visits (environment, created_at)`;
    await sql`CREATE TABLE IF NOT EXISTS public_commercial_presence (
      visitor_hash TEXT NOT NULL, environment TEXT NOT NULL, last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (environment, visitor_hash)
    )`;
    await sql`CREATE INDEX IF NOT EXISTS public_commercial_presence_time ON public_commercial_presence (environment, last_seen)`;
  })().catch((error) => { ready = undefined; throw error; });
  await ready;
  return sql;
}

export async function recordCommercialVisit(kind: "page_view" | "presence", visitorId: string, sessionId: string, path: string, viewId?: string) {
  const sql = await storage();
  const visitor = hash(`traffic:${visitorId}`);
  if (kind === "page_view") {
    await sql`DELETE FROM public_commercial_visits WHERE created_at < NOW() - INTERVAL '90 days'`;
    await sql`INSERT INTO public_commercial_visits (view_hash, visitor_hash, session_hash, page_path, environment)
      VALUES (${hash(`${environment()}:${viewId}`)}, ${visitor}, ${hash(`commercial:${sessionId}`)}, ${path}, ${environment()})
      ON CONFLICT (view_hash) DO NOTHING`;
  }
  await sql`DELETE FROM public_commercial_presence WHERE last_seen < NOW() - INTERVAL '5 minutes'`;
  await sql`INSERT INTO public_commercial_presence (visitor_hash, environment, last_seen) VALUES (${visitor}, ${environment()}, NOW())
    ON CONFLICT (environment, visitor_hash) DO UPDATE SET last_seen = NOW()`;
}

export async function getCommercialTraffic(month: string): Promise<CommercialReport["traffic"]> {
  const sql = await storage();
  await Promise.all([
    sql`DELETE FROM public_commercial_visits WHERE created_at < NOW() - INTERVAL '90 days'`,
    sql`DELETE FROM public_commercial_presence WHERE last_seen < NOW() - INTERVAL '5 minutes'`,
  ]);
  const [totals, today, online, days, pages] = await Promise.all([
    sql`SELECT COUNT(DISTINCT visitor_hash)::int AS visitors, COUNT(DISTINCT session_hash)::int AS sessions, COUNT(*)::int AS views
      FROM public_commercial_visits WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
      AND created_at >= (${month + "-01"}::date::timestamp AT TIME ZONE 'America/Santiago')
      AND created_at < ((${month + "-01"}::date + INTERVAL '1 month')::timestamp AT TIME ZONE 'America/Santiago')`,
    sql`SELECT COUNT(DISTINCT visitor_hash)::int AS visitors FROM public_commercial_visits
      WHERE environment = ${environment()} AND created_at >= (DATE_TRUNC('day', NOW() AT TIME ZONE 'America/Santiago') AT TIME ZONE 'America/Santiago')`,
    sql`SELECT COUNT(*)::int AS visitors FROM public_commercial_presence WHERE environment = ${environment()} AND last_seen >= NOW() - INTERVAL '5 minutes'`,
    sql`SELECT TO_CHAR(created_at AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD') AS day,
      COUNT(DISTINCT visitor_hash)::int AS visitors, COUNT(*)::int AS "pageViews"
      FROM public_commercial_visits WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
      AND created_at >= (${month + "-01"}::date::timestamp AT TIME ZONE 'America/Santiago')
      AND created_at < ((${month + "-01"}::date + INTERVAL '1 month')::timestamp AT TIME ZONE 'America/Santiago')
      GROUP BY day ORDER BY day DESC`,
    sql`SELECT page_path AS path, COUNT(DISTINCT visitor_hash)::int AS visitors, COUNT(*)::int AS "pageViews"
      FROM public_commercial_visits WHERE environment = ${environment()} AND created_at >= NOW() - INTERVAL '90 days'
      AND created_at >= (${month + "-01"}::date::timestamp AT TIME ZONE 'America/Santiago')
      AND created_at < ((${month + "-01"}::date + INTERVAL '1 month')::timestamp AT TIME ZONE 'America/Santiago')
      GROUP BY page_path ORDER BY "pageViews" DESC LIMIT 10`,
  ]);
  return {
    visitors: Number(totals[0]?.visitors ?? 0), sessions: Number(totals[0]?.sessions ?? 0), pageViews: Number(totals[0]?.views ?? 0),
    todayVisitors: Number(today[0]?.visitors ?? 0), online: Number(online[0]?.visitors ?? 0), checkedAt: new Date().toISOString(),
    days: days as CommercialReport["traffic"]["days"], pages: pages as CommercialReport["traffic"]["pages"],
  };
}
