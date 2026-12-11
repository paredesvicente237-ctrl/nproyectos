import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const baseUrl = new URL(process.env.BASE_URL ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "::1"].includes(baseUrl.hostname), "Las pruebas con formularios solo se permiten contra localhost.");

let passed = 0;
async function check(name, callback) {
  await callback();
  passed += 1;
  console.log(`OK ${name}`);
}

const get = (path) => fetch(new URL(path, baseUrl));
const post = (path, payload, origin = baseUrl.origin) => fetch(new URL(path, baseUrl), {
  method: "POST",
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
  body: JSON.stringify(payload),
});

const sitemapResponse = await get("/sitemap.xml");
assert.equal(sitemapResponse.status, 200, "sitemap.xml debe responder 200.");
const sitemapXml = await sitemapResponse.text();
const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
assert.ok(sitemapUrls.length > 0, "El sitemap debe contener rutas públicas.");

const routes = [...new Set([...sitemapUrls, "/privacidad"])];
const pageAssets = new Map();
const pageHtml = new Map();
for (const path of routes) {
  await check(`ruta pública ${path}`, async () => {
    const response = await get(path);
    assert.equal(response.status, 200, `${path} respondió ${response.status}.`);
    const html = await response.text();
    pageHtml.set(path, html);
    assert.match(html, /<h1\b/i, `${path} no tiene título principal.`);
    for (const match of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) {
      const candidate = new URL(match[1].replaceAll("&amp;", "&"), baseUrl);
      const sourceImage = candidate.searchParams.get("url") ?? candidate.pathname;
      if (candidate.origin === baseUrl.origin && /\.webp$/i.test(sourceImage)) {
        pageAssets.set(candidate.toString(), "webp");
      }
    }
    for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+\.pdf(?:\?[^\"]*)?)"/gi)) {
      const candidate = new URL(match[1].replaceAll("&amp;", "&"), baseUrl);
      if (candidate.origin === baseUrl.origin) pageAssets.set(candidate.toString(), "pdf");
    }
  });
}

for (const [path, expected] of [
  ["/servicios/corte-plegado-planchas", "Servicio de corte y plegado de planchas en Santiago"],
  ["/servicios/fabricacion-metalmecanica", "Fabricación metalmecánica desde una pieza hasta un conjunto"],
  ["/servicios/control-acustico-industrial", "Control de ruido según la fuente, el recinto y la ventilación"],
  ["/servicios/soldadura-mig-tig", "Armado y soldadura industrial de piezas y conjuntos metálicos"],
  ["/servicios/estructuras-metalicas-industriales", "Estructuras y soportes industriales con un alcance definido"],
  ["/maestranza-santiago", "fabricación metalmecánica según plano"],
]) {
  await check(`contenido comercial y canonical ${path}`, async () => {
    const html = pageHtml.get(path);
    assert.ok(html?.includes(expected), `Falta el contenido específico de ${path}.`);
    assert.ok(html.includes(`href="https://www.nproyectos.cl${path}"`), "Falta canonical absoluto.");
    assert.doesNotMatch(html, /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i);
  });
}

await check("corte y plegado comunica procesos y conserva metadatos propios", async () => {
  const html = pageHtml.get("/servicios/corte-plegado-planchas");
  assert.match(html, /<title>Corte y plegado en Santiago \| Corte láser \| N Proyectos<\/title>/);
  assert.match(html, /<h1\b[^>]*>Corte y plegado de planchas en Santiago<\/h1>/);
  assert.ok(html.includes("¿Puedo consultar solo por plegado de planchas?"));
  assert.ok(html.includes("¿Puedo cotizar solo corte láser, sin plegado?"));
});

await check("acero inoxidable destacado en portada y servicios", async () => {
  const home = pageHtml.get("/");
  assert.ok(home?.includes("Trabajamos acero inoxidable."));
  assert.ok(home.includes('href="/servicios/fabricacion-metalmecanica"'));
  for (const path of ["/servicios/fabricacion-metalmecanica", "/servicios/corte-plegado-planchas", "/servicios/soldadura-mig-tig"]) {
    assert.ok(pageHtml.get(path)?.toLowerCase().includes("acero inoxidable"), `Falta acero inoxidable en ${path}.`);
  }
  for (const path of ["/servicios/fabricacion-metalmecanica", "/servicios/soldadura-mig-tig"]) {
    const html = pageHtml.get(path);
    assert.match(html, /<title>[^<]*acero inoxidable[^<]*<\/title>/i, `Falta acero inoxidable en el título de ${path}.`);
    assert.match(html, /<meta name="description" content="[^"]*acero inoxidable/i, `Falta acero inoxidable en la descripción de ${path}.`);
  }
});

await check("cobertura industrial enlazada y sin páginas de relleno", async () => {
  const structurePath = "/servicios/estructuras-metalicas-industriales";
  assert.ok(sitemapUrls.includes(structurePath));
  for (const path of ["/", "/maestranza-santiago", "/servicios/fabricacion-metalmecanica"]) {
    assert.ok(pageHtml.get(path)?.includes(`href="${structurePath}"`), `Falta enlace desde ${path}.`);
  }
  for (const [path, topic] of [
    ["/servicios/corte-plegado-planchas", "Corte y plegado de acero inoxidable"],
    ["/servicios/fabricacion-metalmecanica", "Gabinetes, bandejas y ductería metálica"],
    ["/servicios/soldadura-mig-tig", "Conjuntos soldados en acero carbono"],
  ]) assert.ok(pageHtml.get(path)?.includes(topic), `Falta información útil para ${topic}.`);
  const servicePages = [...pageHtml.entries()].filter(([path]) => path.startsWith("/servicios/"));
  assert.equal(servicePages.length, 5);
  const titles = new Set();
  for (const [, html] of servicePages) {
    assert.equal([...html.matchAll(/<h1\b/gi)].length, 1);
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title);
    titles.add(title);
    assert.doesNotMatch(html, /<meta[^>]+name="keywords"/i);
    const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
    assert.ok(graph.some((item) => item["@type"] === "Service"));
  }
  assert.equal(titles.size, 5);
  assert.equal((await get("/servicios/servicio-inexistente-qa")).status, 404);
});

await check("guías industriales enlazadas, únicas y rastreables", async () => {
  const resourcePages = [...pageHtml.entries()].filter(([path]) => path === "/recursos-industriales" || path.startsWith("/recursos-industriales/"));
  assert.equal(resourcePages.length, 10, "Debe estar el índice y las nueve guías prácticas.");
  const titles = new Set();
  for (const [path, html] of resourcePages) {
    assert.ok(sitemapUrls.includes(path), `${path} debe estar en el sitemap.`);
    assert.equal([...html.matchAll(/<h1\b/gi)].length, 1, `${path} debe tener exactamente un H1.`);
    assert.ok(html.includes(`href="https://www.nproyectos.cl${path}"`), `${path} debe tener canonical propio.`);
    assert.doesNotMatch(html, /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i);
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title);
    titles.add(title);
    const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap((match) => {
        const parsed = JSON.parse(match[1]);
        return parsed["@graph"] ?? [parsed];
      });
    if (path === "/recursos-industriales") assert.ok(graph.some((item) => item["@type"] === "CollectionPage"));
    else {
      assert.ok(graph.some((item) => item["@type"] === "Article"));
      assert.ok(graph.some((item) => item["@type"] === "BreadcrumbList"));
      assert.match(html, /Cotizar mi proyecto/);
      assert.match(html, /Servicio: /);
    }
  }
  assert.equal(titles.size, 10, "Los títulos de recursos deben ser únicos.");
  assert.ok(pageHtml.get("/")?.includes("/recursos-industriales"), "El pie global debe enlazar recursos desde todas las páginas.");
  assert.equal((await get("/recursos-industriales/guia-inexistente-qa")).status, 404);
});

await check("video industrial no se descarga hasta entrar en la galería", async () => {
  const html = pageHtml.get("/");
  assert.ok(html?.includes('data-src="/videos/corte-laser-0524.mp4"'));
  assert.ok(!html?.includes('<source src="/videos/corte-laser-0524.mp4"'));
});

await check("siete fichas con metadatos y datos estructurados", async () => {
  const productPages = [...pageHtml.entries()].filter(([path]) => path.startsWith("/productos/"));
  assert.equal(productPages.length, 7);
  const titles = new Set();
  for (const [path, html] of productPages) {
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title);
    titles.add(title);
    assert.ok(html.includes(`<link rel="canonical" href="https://www.nproyectos.cl${path}"`));
    assert.doesNotMatch(html, /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i);
    const graphs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
    const webpage = graphs.find((item) => item["@type"] === "WebPage");
    assert.ok(webpage?.about?.identifier, "La ficha debe identificar el producto sin ofertas ficticias.");
    assert.ok(!graphs.some((item) => item["@type"] === "Product" || item["@type"] === "Offer"));
    assert.ok(graphs.some((item) => item["@type"] === "BreadcrumbList"));
    if (!path.endsWith("pantalla-movil-soldadura")) assert.ok(html.includes('href="/servicios/control-acustico-industrial"'));
  }
  assert.equal(titles.size, 7, "Los títulos deben ser únicos.");
});

for (const route of ["/robots.txt", "/favicon.ico"]) {
  await check(`${route} accesible`, async () => {
    const response = await get(route);
    assert.equal(response.status, 200, `${route} respondió ${response.status}.`);
  });
}

for (const [assetUrl, expectedType] of pageAssets) {
  await check(`${expectedType.toUpperCase()} ${new URL(assetUrl).pathname}`, async () => {
    const response = await fetch(assetUrl, { headers: { Accept: expectedType === "webp" ? "image/webp,*/*" : "application/pdf,*/*" } });
    assert.equal(response.status, 200, `${assetUrl} respondió ${response.status}.`);
    const contentType = response.headers.get("content-type") ?? "";
    assert.match(contentType, expectedType === "webp" ? /image\/(webp|avif)/i : /application\/pdf/i, `Tipo inesperado: ${contentType}`);
  });
}

await check("chat rechaza origen externo sin llamar al modelo", async () => {
  const response = await post("/api/assistant/chat", {}, "https://sitio-ajeno.example");
  assert.equal(response.status, 403);
});

await check("formulario de contacto rechaza origen externo", async () => {
  const response = await post("/api/send", {}, "https://sitio-ajeno.example");
  assert.equal(response.status, 403);
});

await check("formulario de contacto exige autorización", async () => {
  const response = await post("/api/send", { name: "Prueba QA", email: "qa@example.com", message: "Mensaje ficticio de prueba", submissionId: randomUUID() });
  assert.equal(response.status, 400);
});

const fakeContact = {
  name: "Prueba QA",
  company: "Empresa ficticia QA",
  email: "qa@example.com",
  phone: "+56 9 1111 1111",
  service: "Fabricación metalmecánica",
  message: "Solicitud de prueba ficticia, no contactar a ventas.",
  privacyConsent: true,
  submissionId: randomUUID(),
  website: "",
};

await check("contacto local simula entrega sin enviar correo", async () => {
  const response = await post("/api/send", fakeContact);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.sent, true);
  assert.equal(result.simulated, true);
});

await check("campo trampa detiene bots sin correo", async () => {
  const response = await post("/api/send", { website: "bot-test" });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.simulated, true);
});

await check("endpoint anterior de cotización no envía correos", async () => {
  const response = await post("/api/assistant/lead", {
    name: "Prueba QA",
    projectSummary: "Solicitud ficticia; no enviar.",
    privacyConsent: true,
  });
  assert.equal(response.status, 410);
  const result = await response.json();
  assert.match(result.error, /WhatsApp/);
});

console.log(`\n${passed} verificaciones superadas. Solo se usaron datos ficticios en localhost; no se enviaron correos ni mensajes a OpenAI.`);
