import assert from "node:assert/strict";

const base = new URL(process.env.BASE_URL ?? "http://127.0.0.1:3193");
assert.ok(["localhost", "127.0.0.1", "::1"].includes(base.hostname), "Estas pruebas se ejecutan solo en una vista local.");
const pages = new Map();
for (const path of ["/productos/panel-perforado", "/servicios/fabricacion-metalmecanica", "/servicios/corte-plegado-planchas", "/recursos-industriales/panel-acustico-y-celosia-industrial"]) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200, path);
  const html = await response.text();
  pages.set(path, html);
  assert.equal([...html.matchAll(/<h1\b/gi)].length, 1, `${path}: un único H1`);
  assert.ok(html.includes(`rel="canonical" href="https://www.nproyectos.cl${path}"`), `${path}: canonical conservado`);
  assert.doesNotMatch(html, /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i);
  console.log(`OK HTTP 200, H1, canonical e indexabilidad: ${path}`);
}
const panel = pages.get("/productos/panel-perforado");
assert.ok(panel.includes("<title>Panel metálico perforado acústico en Chile | N Proyectos</title>"));
assert.match(panel, /<meta name="description" content="Cotiza paneles metálicos perforados/);
assert.ok(panel.includes("¿Es lo mismo un panel perforado que un panel acústico para cerramientos?"));
assert.ok(panel.includes("¿Cómo cotizo paneles metálicos perforados en Santiago?"));
const graphs = [...panel.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
assert.ok(graphs.some((item) => item["@type"] === "WebPage"));
assert.ok(!graphs.some((item) => item["@type"] === "Offer" || item.aggregateRating));
assert.match(panel, /href="https:\/\/wa\.me\/56950107432\?text=/);
assert.ok(panel.includes('href="/fichas-tecnicas/panel-perforado-nperfab.pdf"'));
const pdf = await fetch(new URL("/fichas-tecnicas/panel-perforado-nperfab.pdf", base));
assert.equal(pdf.status, 200);
assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString(), "%PDF");
console.log("OK metadatos específicos, preguntas comerciales, datos estructurados, enlace WhatsApp y PDF original");
const fabrication = pages.get("/servicios/fabricacion-metalmecanica");
assert.match(fabrication, /<title>Fabricación metalmecánica y acero inoxidable en Santiago \| N Proyectos<\/title>/);
assert.match(fabrication, /<meta name="description" content="Fabricación metalmecánica a medida en Santiago\./);
assert.match(fabrication, /<h3[^>]*>Cubiertas de acero inoxidable a medida<\/h3>/);
assert.match(fabrication, /<p[^>]*>Si necesitas fabricar un ducto de acero inoxidable/);
const corte = pages.get("/servicios/corte-plegado-planchas");
assert.match(corte, /<title>Corte y plegado en Santiago \| Corte láser \| N Proyectos<\/title>/);
assert.match(corte, /<p[^>]*>[^<]*corte láser de acero inoxidable/);
assert.match(corte, /<p[^>]*>Por ejemplo, para cotizar una bandeja plegada/);
console.log("OK corte y fabricación: títulos conservados y orientación visible para cotizar acero inoxidable");
const guide = pages.get("/recursos-industriales/panel-acustico-y-celosia-industrial");
assert.ok(guide.includes("Panel metálico perforado para muros y cielos"));
assert.ok(guide.includes('href="/productos/panel-perforado"'));
assert.ok(guide.includes('<time dateTime="2026-12-11">11 de diciembre de 2026</time>') || guide.includes('<time datetime="2026-12-11">11 de diciembre de 2026</time>'), "La fecha visible debe coincidir con la actualización real, no ser un texto fijo.");
const originalGuide = await (await fetch(new URL("/recursos-industriales/como-cotizar-corte-y-plegado", base))).text();
assert.match(originalGuide, /<time [^>]*="2026-11-25">25 de noviembre de 2026<\/time>/, "No rejuvenecer guías que no se modificaron.");
const sitemap = await (await fetch(new URL("/sitemap.xml", base))).text();
assert.equal([...sitemap.matchAll(/<loc>/g)].length, 26);
assert.ok(sitemap.includes("2026-12-11"));
console.log("OK guía con contexto y enlace al producto; 26 URL sin páginas duplicadas y fecha actualizada");

assert.ok(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
const photoPages = new Map([["/", 4], ["/servicios/corte-plegado-planchas", 3]]);
for (const [, entry] of sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const path = new URL(entry.match(/<loc>(.*?)<\/loc>/)[1]).pathname;
  const images = [...entry.matchAll(/<image:loc>(.*?)<\/image:loc>/g)].map(([, url]) => new URL(url));
  assert.equal(images.length, photoPages.get(path) ?? 0, path);
  if (!images.length) continue;
  assert.equal(new Set(images.map(url => url.href)).size, images.length);
  const html = await (await fetch(new URL(path, base))).text();
  for (const image of images) {
    assert.equal(image.origin, "https://www.nproyectos.cl");
    assert.ok([...html.matchAll(/<img\b[^>]*>/g)].some(([tag]) => tag.includes(encodeURIComponent(image.pathname)) || tag.includes(image.pathname)), image.pathname);
    const res = await fetch(new URL(image.pathname, base), { method: "HEAD" });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^image\/webp/);
  }
  photoPages.delete(path);
}
assert.equal(photoPages.size, 0);
console.log("OK fotografías reales: sitemap, imágenes presentes en cada página y archivos WebP accesibles");
