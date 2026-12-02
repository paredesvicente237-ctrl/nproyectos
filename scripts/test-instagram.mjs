import assert from "node:assert/strict";

const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const response = await fetch(new URL("/", baseUrl));
assert.equal(response.status, 200);
const html = await response.text();
const hero = html.match(/<section id="inicio"[\s\S]*?<\/section>/)?.[0];
assert.ok(hero, "La portada debe conservar su sección principal.");
const link = hero.match(/<a\b[^>]*href="https:\/\/www\.instagram\.com\/nproyectosltda\/"[^>]*>[\s\S]*?<\/a>/)?.[0];
assert.ok(link, "Instagram debe enlazar al perfil oficial desde la portada.");
assert.match(link, /target="_blank"/);
assert.match(link, /rel="noopener noreferrer"/);
assert.match(link, /aria-label="Visitar Instagram/);
assert.ok(link.includes("Síguenos en Instagram"));
assert.ok(link.includes("@nproyectosltda"));
assert.ok(hero.includes("Cotizar mi proyecto"));
assert.ok(hero.includes("Explorar capacidades"));
assert.doesNotMatch(html, /<script[^>]+src="https:\/\/(?:www\.)?instagram\.com/i);
console.log("OK Instagram oficial visible en portada, accesible y sin carga de widgets externos.");
