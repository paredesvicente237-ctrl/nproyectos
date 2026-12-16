import { NextResponse } from "next/server";
import { authorizedReport, reportKeyConfigured } from "@/lib/commercialMetrics";
import { isPublicApiRateLimited, isSameOriginRequest } from "@/lib/publicApiSecurity";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: privateHeaders });

type Row = Record<string, unknown>;
function data(value: unknown): Row[] {
  if (!value || typeof value !== "object") throw new Error("Respuesta inválida de Vercel.");
  const rows = (value as { data?: unknown }).data;
  if (Array.isArray(rows)) return rows.filter((row): row is Row => !!row && typeof row === "object");
  if (rows && typeof rows === "object") return [rows as Row];
  throw new Error("Vercel no devolvió métricas.");
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return fail("Origen no autorizado.", 403);
  if (!reportKeyConfigured()) return fail("El acceso privado no está configurado.", 503);
  if (await isPublicApiRateLimited(request, "commercial-report", 30, 600)) return fail("Demasiados intentos. Espera unos minutos.", 429);
  if (!authorizedReport(request)) return fail("Usuario o contraseña incorrectos.", 401);
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  const projectId = process.env.VERCEL_ANALYTICS_PROJECT_ID;
  const teamId = process.env.VERCEL_ANALYTICS_TEAM_ID;
  if (!token || !projectId || !teamId) return fail("Falta configurar el acceso a Vercel Analytics en el servidor.", 503);
  let body: { since?: unknown; until?: unknown };
  try { body = await request.json(); } catch { return fail("Período inválido.", 400); }
  const date = (value: unknown) => typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));
  if (!date(body.since) || !date(body.until) || String(body.since) > String(body.until)) return fail("Período inválido.", 400);
  const since = String(body.since), until = String(body.until);
  if (Date.parse(until) - Date.parse(since) > 93 * 86400000) return fail("El período máximo es de 93 días.", 400);
  const base = "https://api.vercel.com/v1/query/web-analytics/";
  const common = { projectId, teamId, since, until, filter: "environment eq 'production'" };
  async function query(resource: "visits" | "events", operation: "count" | "aggregate", by?: string) {
    const url = new URL(`${base}${resource}/${operation}`);
    Object.entries(common).forEach(([key, value]) => url.searchParams.set(key, value));
    if (by) url.searchParams.set("by", by);
    if (operation === "aggregate") url.searchParams.set("limit", "20");
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(response.status === 404 ? "Vercel Analytics no está disponible mediante su API para este proyecto." : `Vercel Analytics respondió ${response.status}.`);
    return data(await response.json());
  }
  try {
    const [days, pages, referrers, countries, devices, browsers, systems] = await Promise.all([
      query("visits", "aggregate", "day"), query("visits", "aggregate", "requestPath"),
      query("visits", "aggregate", "referrerHostname"), query("visits", "aggregate", "country"),
      query("visits", "aggregate", "deviceType"), query("visits", "aggregate", "browserName"),
      query("visits", "aggregate", "osName"),
    ]);
    let events: Row[] = [];
    let eventsAvailable = true;
    try { events = await query("events", "aggregate", "eventName"); }
    catch { eventsAvailable = false; }
    const total = days.reduce<{ visitors: number; pageviews: number }>((sum, row) => ({
      visitors: sum.visitors + Number(row.visitors || 0),
      pageviews: sum.pageviews + Number(row.pageviews || 0),
    }), { visitors: 0, pageviews: 0 });
    return NextResponse.json({ since, until, checkedAt: new Date().toISOString(), total, days, pages, referrers, countries, devices, browsers, systems, events, eventsAvailable }, { headers: privateHeaders });
  } catch (error) {
    console.error("vercel_report_read_failed", error instanceof Error ? error.message : "unknown");
    return fail(error instanceof Error ? error.message : "No se pudo consultar Vercel Analytics.", 503);
  }
}
