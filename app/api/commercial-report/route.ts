import { NextResponse } from "next/server";
import { authorizedReport, getCommercialReport, metricsEnabled, reportKeyConfigured } from "@/lib/commercialMetrics";
import { isPublicApiRateLimited, isSameOriginRequest } from "@/lib/publicApiSecurity";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow", Vary: "Authorization, X-Report-User", "Referrer-Policy": "no-referrer" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return reply("Origen no autorizado.", 403);
  if (!metricsEnabled() || !reportKeyConfigured()) return reply("El reporte todavía no está activado.", 503);
  try {
    if (await isPublicApiRateLimited(request, "commercial-report", 30, 600)) return reply("Espera unos minutos antes de volver a intentar.", 429);
    if (!authorizedReport(request)) return reply("Usuario o clave incorrectos.", 401);
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 256) return reply("Solicitud demasiado extensa.", 413);
    let body;
    try { body = JSON.parse(raw); } catch { return reply("Revisa el período.", 400); }
    if (!body || typeof body.month !== "string" || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(body.month)) return reply("Revisa el período.", 400);
    return NextResponse.json(await getCommercialReport(body.month), { headers });
  } catch {
    console.error("commercial_report_read_failed");
    return reply("No pudimos consultar los registros. No se muestran ceros cuando falla la conexión.", 503);
  }
}
