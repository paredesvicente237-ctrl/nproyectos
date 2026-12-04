// Local-only UI fixture: never connects to Neon or sends real contacts.
// Start the normal built site on localhost:3179 first. Data below is fictitious.
import http from "node:http";

const key = "local-demo-only-not-a-real-access-key";
http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://127.0.0.1:3180");
    if (url.pathname === "/api/commercial-report") {
      response.setHeader("Content-Type", "application/json");
      response.setHeader("Cache-Control", "private, no-store");
      if (request.method !== "POST" || request.headers.authorization !== `Bearer ${key}` || request.headers["x-report-user"] !== "vicente") {
        response.writeHead(401); response.end(JSON.stringify({ error: "Solo demostración local." })); return;
      }
      response.end(JSON.stringify({
        month: "2026-12", environment: "demo — cifras ficticias", firstRecordedAt: "2026-12-01T12:00:00Z",
        totals: [{ event: "form_accepted", actions: 3, sessions: 0 }, { event: "assistant_whatsapp", actions: 6, sessions: 5 }, { event: "whatsapp_click", actions: 9, sessions: 7 }],
        days: [{ day: "2026-12-04", event: "form_accepted", actions: 1 }],
        traffic: { visitors: 128, sessions: 164, pageViews: 352, todayVisitors: 18, online: 2, checkedAt: "2026-12-04T15:00:00Z",
          days: [{ day: "2026-12-04", visitors: 18, pageViews: 47 }, { day: "2026-12-03", visitors: 29, pageViews: 82 }],
          pages: [{ path: "/", visitors: 101, pageViews: 180 }, { path: "/servicios/corte-plegado-planchas", visitors: 29, pageViews: 51 }] },
      })); return;
    }
    if (request.method !== "GET") { response.writeHead(405); response.end(); return; }
    const upstream = await fetch(new URL(url.pathname + url.search, "http://localhost:3179"));
    response.writeHead(upstream.status, { "Content-Type": upstream.headers.get("content-type") ?? "text/plain", "Cache-Control": "no-store" });
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch { response.writeHead(502); response.end("La web local de pruebas no está disponible."); }
}).listen(3180, "127.0.0.1", () => console.log("Demostración local con datos ficticios: http://127.0.0.1:3180/mi-reporte"));
