import { NextResponse } from "next/server";
import { metricsEnabled, recordCommercialEvent } from "@/lib/commercialMetrics";
import { isCommercialEvent, isPublicCommercialPath } from "@/lib/commercialMetricTypes";
import { isPublicApiRateLimited, isSameOriginRequest } from "@/lib/publicApiSecurity";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return new NextResponse(null, { status: 403, headers });
  if (!metricsEnabled()) return new NextResponse(null, { status: 204, headers });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 1024) return new NextResponse(null, { status: 413, headers });
  let body;
  try { body = JSON.parse(raw); } catch { return new NextResponse(null, { status: 400, headers }); }
  if (!body || body.consent !== true || !isCommercialEvent(body.event) || body.event === "form_accepted" ||
      !uuid.test(body.eventId ?? "") || !uuid.test(body.sessionId ?? "") || !isPublicCommercialPath(body.path)) {
    return new NextResponse(null, { status: 400, headers });
  }
  try {
    if (await isPublicApiRateLimited(request, "commercial-metrics", 60, 3600)) return new NextResponse(null, { status: 429, headers });
    await recordCommercialEvent(body.event, body.eventId, body.path, body.sessionId);
    return new NextResponse(null, { status: 204, headers });
  } catch {
    console.error("commercial_metrics_write_failed");
    return new NextResponse(null, { status: 503, headers });
  }
}
