"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { readAnalyticsConsent, ANALYTICS_CONSENT_CHANGED_EVENT } from "@/lib/analytics";
import { isPublicCommercialPath } from "@/lib/commercialMetricTypes";
import { clearCommercialIdentity, recordTraffic } from "@/lib/commercialTrafficClient";

export default function CommercialTrafficTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!isPublicCommercialPath(pathname)) return;
    const viewId = crypto.randomUUID();
    let viewed = false;
    let lastPresence = 0;
    let lastActivity = Date.now();
    const send = () => {
      if (readAnalyticsConsent() !== "granted") { clearCommercialIdentity(); return; }
      if (document.visibilityState !== "visible" || Date.now() - lastActivity > 5 * 60_000) return;
      if (!viewed) { recordTraffic("page_view", pathname, viewId); viewed = true; lastPresence = Date.now(); }
      else if (lastActivity > lastPresence && Date.now() - lastPresence >= 60_000) { recordTraffic("presence", pathname); lastPresence = Date.now(); }
    };
    const active = () => { lastActivity = Date.now(); };
    const visibility = () => { if (document.visibilityState === "visible") { active(); send(); } };
    const consent = () => { if (readAnalyticsConsent() === "granted") active(); send(); };
    const storage = (event: StorageEvent) => { if (event.key === "nproyectos-analytics-consent-v1") consent(); };
    for (const type of ["pointerdown", "keydown", "scroll"]) window.addEventListener(type, active, { passive: true });
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, consent);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);
    const timer = window.setInterval(send, 60_000);
    send();
    return () => {
      window.clearInterval(timer);
      for (const type of ["pointerdown", "keydown", "scroll"]) window.removeEventListener(type, active);
      window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, consent);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [pathname]);
  return null;
}
