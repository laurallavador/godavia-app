// Guarda la app para abrirla sin conexión: primero la red, y si falla, la copia.
const CACHE = "godavia-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch("./", { cache: "reload" });
  const html = await page.clone().text();
  await cache.put("./", page);
  // Los nombres de los archivos cambian en cada versión, así que se leen de la página.
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  await cache.addAll(files);
  for (const file of files.filter((name) => name.endsWith(".css"))) {
    const url = new URL(file, self.registration.scope);
    const css = await (await cache.match(url, { ignoreVary: true })).text();
    await cache.addAll([...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((match) => new URL(match[1], url)));
  }
  // Las fotos, Davi y los objetos en 3D se nombran en el código de la app.
  for (const file of files.filter((name) => name.endsWith(".js"))) {
    const url = new URL(file, self.registration.scope);
    const code = await (await cache.match(url, { ignoreVary: true })).text();
    await cache.addAll([...new Set(code.match(/[\w-]+\.(?:jpg|webp)/g))].map((name) => new URL(name, url)));
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) (await caches.open(CACHE)).put(request.mode === "navigate" ? "./" : request, response.clone());
        return response;
      })
      .catch(async () => {
        const saved = await caches.match(request.mode === "navigate" ? "./" : request, { ignoreVary: true });
        return saved ?? Response.error();
      }),
  );
});
