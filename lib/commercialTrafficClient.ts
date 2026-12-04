import { readAnalyticsConsent } from "@/lib/analytics";
import { isPublicCommercialPath } from "@/lib/commercialMetricTypes";

export const COMMERCIAL_VISITOR_KEY = "nproyectos-commercial-visitor-v1";
const SESSION_KEY = "nproyectos-commercial-session-v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function clearCommercialIdentity() {
  try { localStorage.removeItem(COMMERCIAL_VISITOR_KEY); sessionStorage.removeItem(SESSION_KEY); } catch { /* Storage can be blocked. */ }
}

export function recordTraffic(kind: "page_view" | "presence", path: string, viewId?: string) {
  if (typeof window === "undefined" || readAnalyticsConsent() !== "granted" || !isPublicCommercialPath(path)) return;
  try {
    const now = Date.now();
    let visitor;
    try { visitor = JSON.parse(localStorage.getItem(COMMERCIAL_VISITOR_KEY) ?? "null"); } catch { visitor = null; }
    if (!visitor || !UUID.test(visitor.id ?? "") || !Number.isFinite(visitor.expires) || visitor.expires <= now) {
      visitor = { id: crypto.randomUUID(), expires: now + 90 * 24 * 60 * 60 * 1000 };
      localStorage.setItem(COMMERCIAL_VISITOR_KEY, JSON.stringify(visitor));
    }
    let sessionId = sessionStorage.getItem(SESSION_KEY);
    if (!sessionId || !UUID.test(sessionId)) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, sessionId);
    }
    void fetch("/api/commercial-visit", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, visitorId: visitor.id, sessionId, path, ...(kind === "page_view" ? { viewId } : {}), consent: true }),
      keepalive: true,
    }).catch(() => { /* Measurement never interrupts navigation. */ });
  } catch { /* Skip tracking if private storage is unavailable. */ }
}
