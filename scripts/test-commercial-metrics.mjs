import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

// Unit tests use isolated module environments, never real credentials or databases.
const require = createRequire(import.meta.url);
let passed = 0;
async function check(name, callback) { await callback(); passed++; console.log(`OK ${name}`); }
function load(file, modules = {}, globals = {}) {
  const output = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    exports: output.exports, module: output,
    require: (name) => { if (name in modules) return modules[name]; if (name === "server-only") return {}; if (name.startsWith("node:")) return require(name); throw new Error(`Unexpected import ${name}`); },
    Buffer, Request, Response, console: { error() {} }, ...globals,
  });
  return output.exports;
}

const types = load("lib/commercialMetricTypes.ts");
await check("solo permite rutas públicas sin parámetros ni datos personales", () => {
  for (const path of ["/", "/servicios/corte-plegado-planchas", "/productos", "/maestranza-santiago"]) assert.ok(types.isPublicCommercialPath(path));
  for (const path of ["/mi-reporte", "/cotizador", "/api/send", "/?email=persona@example.com", "//otro.cl", "/servicios/a#telefono", 12]) assert.equal(types.isPublicCommercialPath(path), false);
});

const secret = randomBytes(32).toString("base64url");
const env = { COMMERCIAL_REPORT_USER: "vicente", COMMERCIAL_REPORT_KEY_SHA256: createHash("sha256").update(secret).digest("hex"), AI_ASSISTANT_DATABASE_URL: "isolated-test-only", COMMERCIAL_METRICS_ENABLED: "1", VERCEL_ENV: "preview" };
const queries = [];
const server = load("lib/commercialMetrics.ts", {
  "@/lib/commercialTraffic": { getCommercialTraffic: async () => ({ visitors: 0, sessions: 0, pageViews: 0, todayVisitors: 0, online: 0, checkedAt: new Date().toISOString(), days: [], pages: [] }) },
  "@neondatabase/serverless": { neon: (url) => {
    assert.equal(url, "isolated-test-only");
    return async (parts, ...values) => { queries.push({ query: parts.join("?"), values }); return []; };
  } },
}, { process: { env } });
const request = (key = secret, user = "vicente") => new Request("https://nproyectos.cl/api/commercial-report", { headers: { Authorization: `Bearer ${key}`, "X-Report-User": user } });
await check("la clave privada se verifica y falla cerrada", () => {
  assert.equal(server.authorizedReport(request()), true);
  assert.equal(server.authorizedReport(request(randomBytes(32).toString("base64url"))), false);
  assert.equal(server.authorizedReport(request("short")), false);
  assert.equal(server.authorizedReport(request(secret, "otro")), false);
  assert.equal(server.authorizedReport(request(secret, "")), false);
  const hash = env.COMMERCIAL_REPORT_KEY_SHA256;
  delete env.COMMERCIAL_REPORT_KEY_SHA256;
  assert.equal(server.authorizedReport(request()), false);
  env.COMMERCIAL_REPORT_KEY_SHA256 = hash;
});
await check("usuarios adicionales tienen claves individuales y no reemplazan al propietario", () => {
  const accounts = ["juancarlos", "nicolas", "marcela"].map((user) => ({ user, secret: randomBytes(32).toString("base64url") }));
  const config = accounts.map(({ user, secret }) => ({ user, keySha256: createHash("sha256").update(secret).digest("hex") }));
  env.COMMERCIAL_REPORT_USERS_JSON = JSON.stringify(config);
  assert.equal(server.authorizedReport(request()), true);
  for (const account of accounts) {
    assert.equal(server.authorizedReport(request(account.secret, account.user)), true);
    assert.equal(server.authorizedReport(request(secret, account.user)), false);
    assert.equal(server.authorizedReport(request(account.secret, "vicente")), false);
    assert.equal(server.authorizedReport(request(account.secret, "desconocido")), false);
  }
  assert.equal(server.authorizedReport(request(accounts[0].secret, accounts[1].user)), false);
  env.COMMERCIAL_REPORT_USERS_JSON = JSON.stringify(config.slice(1));
  assert.equal(server.authorizedReport(request(accounts[0].secret, accounts[0].user)), false);
  assert.equal(server.authorizedReport(request(accounts[1].secret, accounts[1].user)), true);
  for (const invalid of ["not-json", "null", "{}", JSON.stringify([config[0], config[0]]), JSON.stringify([{ user: "vicente", keySha256: config[0].keySha256 }]), JSON.stringify([{ ...config[0], keySha256: "invalid" }]), JSON.stringify([config[0], { user: "INVALID", keySha256: config[1].keySha256 }]), "x".repeat(16_385)]) {
    env.COMMERCIAL_REPORT_USERS_JSON = invalid;
    assert.equal(server.authorizedReport(request(accounts[0].secret, accounts[0].user)), false);
    assert.equal(server.authorizedReport(request()), true);
  }
  delete env.COMMERCIAL_REPORT_USERS_JSON;
});
await check("guarda solo hashes, usa la base aislada y deduplica por evento", async () => {
  const id = randomUUID(), session = randomUUID();
  await server.recordCommercialEvent("whatsapp_click", id, "/", session);
  const insert = queries.find((item) => item.query.includes("INSERT INTO"));
  assert.ok(insert.query.includes("ON CONFLICT (event_id) DO NOTHING"));
  assert.equal(insert.values[1], "whatsapp_click");
  assert.equal(insert.values[3], "/");
  assert.equal(insert.values[4], "preview");
  assert.match(insert.values[0], /^[0-9a-f]{64}$/);
  assert.match(insert.values[2], /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(queries).includes(session));
  assert.ok(!JSON.stringify(queries).includes(id));
  assert.ok(queries.some((item) => item.query.includes("INTERVAL '90 days'")));
});
await check("desactivado no consulta ni escribe en Neon", async () => {
  const size = queries.length;
  env.COMMERCIAL_METRICS_ENABLED = "0";
  await server.recordCommercialEvent("email_click", randomUUID(), "/", randomUUID());
  assert.equal(queries.length, size);
  env.COMMERCIAL_METRICS_ENABLED = "1";
});
await check("nunca usa DATABASE_URL del Cotizador", async () => {
  delete env.AI_ASSISTANT_DATABASE_URL;
  env.DATABASE_URL = "do-not-connect";
  await assert.rejects(() => server.getCommercialReport("2026-12"), /unavailable/);
  env.AI_ASSISTANT_DATABASE_URL = "isolated-test-only";
});
await check("reporte mensual usa zona de Chile, ambiente y sesiones distintas", async () => {
  queries.length = 0;
  await server.getCommercialReport("2026-12");
  assert.ok(queries.some((item) => item.query.includes("COUNT(DISTINCT session_hash)")));
  assert.ok(queries.some((item) => item.query.includes("AT TIME ZONE 'America/Santiago'")));
  assert.ok(queries.filter((item) => item.query.includes("SELECT")).every((item) => item.values.includes("preview")));
  assert.ok(queries.every((item) => item.query.includes("INTERVAL '90 days'")));
});

let limited = false;
const security = { isSameOriginRequest: (req) => req.headers.get("origin") === new URL(req.url).origin, isPublicApiRateLimited: async () => limited };
const next = { NextResponse: class extends Response { static json(value, options) { return new this(JSON.stringify(value), options); } } };
let enabled = true, recorded = 0;
const metricRoute = load("app/api/commercial-metrics/route.ts", {
  "next/server": next, "@/lib/commercialMetricTypes": types, "@/lib/publicApiSecurity": security,
  "@/lib/commercialMetrics": { metricsEnabled: () => enabled, recordCommercialEvent: async () => { recorded++; } },
});
const payload = { event: "assistant_whatsapp", sessionId: randomUUID(), eventId: randomUUID(), path: "/", consent: true };
const post = (body, origin = "https://nproyectos.cl", key = secret) => new Request("https://nproyectos.cl/api/commercial-metrics", {
  method: "POST", headers: { Origin: origin, Authorization: `Bearer ${key}`, "X-Report-User": "vicente" }, body: typeof body === "string" ? body : JSON.stringify(body),
});
await check("endpoint público impide falsificar formularios y exige consentimiento", async () => {
  for (const data of [{ ...payload, consent: false }, { ...payload, event: "form_accepted" }, { ...payload, path: "/cotizador" }, { ...payload, eventId: "invalid" }]) assert.equal((await metricRoute.POST(post(data))).status, 400);
  assert.equal(recorded, 0);
  assert.equal((await metricRoute.POST(post(payload))).status, 204);
  assert.equal(recorded, 1);
});
await check("origen, tamaño, desactivación y rate limiting", async () => {
  assert.equal((await metricRoute.POST(post(payload, "https://otro.cl"))).status, 403);
  assert.equal((await metricRoute.POST(post("x".repeat(1025)))).status, 413);
  limited = true;
  assert.equal((await metricRoute.POST(post(payload))).status, 429);
  limited = false; enabled = false;
  assert.equal((await metricRoute.POST(post(payload))).status, 204);
  assert.equal(recorded, 1);
  enabled = true;
});
let broken = false;
const reportRoute = load("app/api/commercial-report/route.ts", {
  "next/server": next, "@/lib/publicApiSecurity": security,
  "@/lib/commercialMetrics": { metricsEnabled: () => enabled, reportKeyConfigured: () => true, authorizedReport: server.authorizedReport,
    getCommercialReport: async () => { if (broken) throw new Error("offline"); return { totals: [] }; } },
});
await check("reporte rechaza accesos sin clave correcta y no filtra datos", async () => {
  const result = await reportRoute.POST(post({ month: "2026-12" }, undefined, randomBytes(32).toString("base64url")));
  assert.equal(result.status, 401);
  assert.ok(!(await result.text()).includes("totals"));
  assert.match(result.headers.get("Cache-Control"), /no-store/);
  assert.match(result.headers.get("X-Robots-Tag"), /noindex/);
  assert.equal((await reportRoute.POST(post({ month: "2026-13" }))).status, 400);
  assert.equal((await reportRoute.POST(post({ month: "2026-12" }))).status, 200);
  broken = true;
  const failed = await reportRoute.POST(post({ month: "2026-12" }));
  assert.equal(failed.status, 503);
  assert.ok(!(await failed.text()).includes("totals"));
});

await check("sin consentimiento no crea identificador ni envía peticiones", () => {
  let calls = 0, storageWrites = 0;
  const client = load("lib/commercialMetricsClient.ts", {
    "@/lib/analytics": { readAnalyticsConsent: () => "denied" }, "@/lib/commercialMetricTypes": types,
  }, { window: { location: { pathname: "/" } }, sessionStorage: { setItem() { storageWrites++; } }, fetch() { calls++; } });
  client.trackCommercialAction("whatsapp_click");
  assert.equal(calls, 0); assert.equal(storageWrites, 0);
});
await check("con consentimiento transmite solo campos permitidos y conserva sesión", () => {
  const store = new Map();
  const calls = [];
  const client = load("lib/commercialMetricsClient.ts", {
    "@/lib/analytics": { readAnalyticsConsent: () => "granted" }, "@/lib/commercialMetricTypes": types,
  }, { window: { location: { pathname: "/servicios/corte-plegado-planchas" } }, crypto: { randomUUID },
    sessionStorage: { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value) },
    fetch: (url, options) => { calls.push({ url, options }); return Promise.resolve(); },
  });
  client.trackCommercialAction("whatsapp_click"); client.trackCommercialAction("email_click");
  assert.equal(calls.length, 2);
  const bodies = calls.map((call) => JSON.parse(call.options.body));
  assert.equal(bodies[0].sessionId, bodies[1].sessionId);
  assert.notEqual(bodies[0].eventId, bodies[1].eventId);
  assert.deepEqual(Object.keys(bodies[0]).sort(), ["consent", "event", "eventId", "path", "sessionId"]);
  assert.ok(calls.every((call) => call.url === "/api/commercial-metrics" && call.options.keepalive));
});
await check("visitante estable entre pestañas, vencimiento y retirada de consentimiento", () => {
  const local = new Map(), session = new Map(), requests = [];
  let consent = "granted";
  const storage = (map) => ({ getItem: (key) => map.get(key), setItem: (key, value) => map.set(key, value), removeItem: (key) => map.delete(key) });
  const traffic = load("lib/commercialTrafficClient.ts", {
    "@/lib/analytics": { readAnalyticsConsent: () => consent }, "@/lib/commercialMetricTypes": types,
  }, { window: {}, localStorage: storage(local), sessionStorage: storage(session), crypto: { randomUUID },
    fetch: (url, options) => { requests.push(JSON.parse(options.body)); return Promise.resolve(); } });
  traffic.recordTraffic("page_view", "/", randomUUID());
  session.clear(); // Another tab shares the visitor but not the tab session.
  traffic.recordTraffic("page_view", "/productos", randomUUID());
  assert.equal(requests[0].visitorId, requests[1].visitorId);
  assert.notEqual(requests[0].sessionId, requests[1].sessionId);
  assert.deepEqual(Object.keys(requests[0]).sort(), ["consent", "kind", "path", "sessionId", "viewId", "visitorId"]);
  local.set(traffic.COMMERCIAL_VISITOR_KEY, JSON.stringify({ id: requests[0].visitorId, expires: 1 }));
  traffic.recordTraffic("page_view", "/", randomUUID());
  assert.notEqual(requests[0].visitorId, requests[2].visitorId);
  consent = "denied";
  traffic.recordTraffic("presence", "/");
  assert.equal(requests.length, 3);
  traffic.clearCommercialIdentity();
  assert.equal(local.size, 0); assert.equal(session.size, 0);
});

await check("presencia no suma páginas vistas; 5 minutos, ambiente y hashes", async () => {
  const queries = [];
  const traffic = load("lib/commercialTraffic.ts", { "@neondatabase/serverless": { neon: (url) => {
    assert.equal(url, "traffic-test-only");
    return async (parts, ...values) => { queries.push({ query: parts.join("?"), values }); return []; };
  } } }, { process: { env: { AI_ASSISTANT_DATABASE_URL: "traffic-test-only", VERCEL_ENV: "preview" } } });
  const visitor = randomUUID(), session = randomUUID(), view = randomUUID();
  await traffic.recordCommercialVisit("presence", visitor, session, "/");
  assert.ok(!queries.some((item) => item.query.includes("INSERT INTO public_commercial_visits")));
  await traffic.recordCommercialVisit("page_view", visitor, session, "/", view);
  assert.ok(queries.some((item) => item.query.includes("ON CONFLICT (view_hash) DO NOTHING")));
  assert.ok(!JSON.stringify(queries).includes(visitor)); assert.ok(!JSON.stringify(queries).includes(session));
  queries.length = 0;
  const result = await traffic.getCommercialTraffic("2026-12");
  assert.equal(result.online, 0);
  assert.ok(queries.some((item) => item.query.includes("COUNT(DISTINCT visitor_hash)")));
  assert.ok(queries.some((item) => item.query.includes("last_seen >= NOW() - INTERVAL '5 minutes'")));
  assert.ok(queries.filter((item) => item.query.includes("SELECT")).every((item) => item.values.includes("preview")));
});

await check("tracker: no heartbeat en segundo plano/inactivo; exclusión del Cotizador y panel", () => {
  let pathname = "/", consent = "granted", now = 1000, timer, cleanup;
  const sent = [], listeners = new Map();
  const win = { addEventListener: (event, fn) => listeners.set(event, fn), removeEventListener: (event) => listeners.delete(event), setInterval: (fn, ms) => { assert.equal(ms, 60000); timer = fn; return 1; }, clearInterval() { timer = undefined; } };
  const doc = { visibilityState: "visible", addEventListener: (event, fn) => listeners.set(event, fn), removeEventListener: (event) => listeners.delete(event) };
  const tracker = load("components/CommercialTrafficTracker.tsx", {
    react: { useEffect: (effect) => { cleanup = effect(); } }, "next/navigation": { usePathname: () => pathname },
    "@/lib/analytics": { readAnalyticsConsent: () => consent, ANALYTICS_CONSENT_CHANGED_EVENT: "consent" },
    "@/lib/commercialMetricTypes": types,
    "@/lib/commercialTrafficClient": { clearCommercialIdentity() {}, recordTraffic: (...args) => sent.push(args) },
  }, { window: win, document: doc, crypto: { randomUUID }, Date: { now: () => now } });
  tracker.default(); assert.equal(sent.length, 1); assert.equal(sent[0][0], "page_view");
  now += 60000; timer(); assert.equal(sent.length, 1); // idle
  listeners.get("scroll")(); now += 1000; timer(); assert.equal(sent[1][0], "presence");
  doc.visibilityState = "hidden"; now += 60000; listeners.get("scroll")(); timer(); assert.equal(sent.length, 2);
  doc.visibilityState = "visible"; consent = "denied"; listeners.get("consent")(); timer(); assert.equal(sent.length, 2);
  cleanup(); assert.equal(listeners.size, 0); assert.equal(timer, undefined);
  for (pathname of ["/mi-reporte", "/cotizador", "/acceso"]) { tracker.default(); assert.equal(cleanup, undefined); assert.equal(sent.length, 2); }
});

await check("endpoint visitas exige consentimiento, IDs válidos y rutas públicas", async () => {
  let writes = 0;
  const route = load("app/api/commercial-visit/route.ts", {
    "next/server": next, "@/lib/commercialMetrics": { metricsEnabled: () => true },
    "@/lib/commercialTraffic": { recordCommercialVisit: async () => { writes++; } },
    "@/lib/commercialMetricTypes": types, "@/lib/publicApiSecurity": security,
  });
  const valid = { consent: true, kind: "page_view", visitorId: randomUUID(), sessionId: randomUUID(), viewId: randomUUID(), path: "/" };
  for (const invalid of [{ ...valid, consent: false }, { ...valid, path: "/mi-reporte" }, { ...valid, viewId: null }, { ...valid, kind: "form_accepted" }]) assert.equal((await route.POST(post(invalid))).status, 400);
  assert.equal(writes, 0);
  assert.equal((await route.POST(post(valid, "https://otro.cl"))).status, 403);
  assert.equal((await route.POST(post(valid))).status, 204);
  assert.equal(writes, 1);
});

if (process.env.BASE_URL) {
  const base = new URL(process.env.BASE_URL);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  await check("HTTP local: acceso sin datos, noindex y fuera del sitemap", async () => {
    const page = await fetch(new URL("/mi-reporte", base));
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.ok(!html.includes("firstRecordedAt"));
    assert.ok(!(await (await fetch(new URL("/sitemap.xml", base))).text()).includes("/mi-reporte"));
    const data = await fetch(new URL("/api/commercial-report", base), { method: "POST", headers: { Origin: base.origin }, body: JSON.stringify({ month: "2026-12" }) });
    assert.ok([401, 503].includes(data.status));
    assert.match(data.headers.get("Cache-Control"), /no-store/);
    assert.ok(!(await data.text()).includes("totals"));
  });
}
console.log(`\n${passed} pruebas unitarias superadas. Se usaron dobles de prueba; persistencia en Neon real pendiente de validar en Preview.`);
