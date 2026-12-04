import { NextResponse } from "next/server";
import { metricsEnabled } from "@/lib/commercialMetrics";
import { recordCommercialVisit } from "@/lib/commercialTraffic";
import { isPublicCommercialPath } from "@/lib/commercialMetricTypes";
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
  if (!body || body.consent !== true || !["page_view", "presence"].includes(body.kind) || !isPublicCommercialPath(body.path) ||
      !uuid.test(body.visitorId ?? "") || !uuid.test(body.sessionId ?? "") || (body.kind === "page_view" && !uuid.test(body.viewId ?? ""))) {
    return new NextResponse(null, { status: 400, headers });
  }
  try {
    if (await isPublicApiRateLimited(request, "commercial-traffic", 600, 3600) ||
        await isPublicApiRateLimited(request, "commercial-presence", 90, 3600, body.sessionId)) return new NextResponse(null, { status: 429, headers });
    await recordCommercialVisit(body.kind, body.visitorId, body.sessionId, body.path, body.viewId);
    return new NextResponse(null, { status: 204, headers });
  } catch {
    console.error("commercial_traffic_write_failed");
    return new NextResponse(null, { status: 503, headers });
  }
}
