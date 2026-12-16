"use client";

import { Analytics } from "@vercel/analytics/next";

const privatePaths = ["/mi-reporte", "/acceso"];

export default function PublicVercelAnalytics() {
  return <Analytics beforeSend={(event) => {
    try {
      const path = new URL(event.url).pathname;
      if (privatePaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return null;
    } catch { return null; }
    return event;
  }} />;
}
