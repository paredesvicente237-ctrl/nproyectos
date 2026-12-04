import { readAnalyticsConsent } from "@/lib/analytics";
import { isPublicCommercialPath, type CommercialEvent } from "@/lib/commercialMetricTypes";

export function trackCommercialAction(event: Exclude<CommercialEvent, "form_accepted">) {
  if (typeof window === "undefined" || readAnalyticsConsent() !== "granted" || !isPublicCommercialPath(window.location.pathname)) return;
  try {
    let sessionId = sessionStorage.getItem("nproyectos-commercial-session-v1");
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem("nproyectos-commercial-session-v1", sessionId);
    }
    void fetch("/api/commercial-metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, sessionId, eventId: crypto.randomUUID(), path: window.location.pathname, consent: true }),
      keepalive: true,
    }).catch(() => { /* Measurement must never interrupt a commercial action. */ });
  } catch { /* No storage or crypto: preserve the link and do not track. */ }
}
