// Service worker de Fulbo: notificaciones push y una pantalla simple si no hay conexión.
// Sin caché de páginas: la app siempre carga la última versión del server.

const OFFLINE_HTML = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Fulbo · Sin conexión</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
background:#04110b;color:#e8f5ee;font-family:system-ui,sans-serif;text-align:center;padding:24px}
.b{font-size:56px;animation:r 1.2s ease-in-out infinite alternate}@keyframes r{to{transform:translateY(-12px)}}
button{margin-top:8px;background:#39ff88;color:#04110b;border:0;border-radius:999px;padding:12px 22px;font-weight:700;font-size:16px}</style>
</head><body><div class="b">⚽</div><h1 style="margin:0">Sin conexión</h1><p style="opacity:.7;margin:0">Revisá tu internet y volvé a intentar.</p>
<button onclick="location.reload()">Reintentar</button></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Fulbo", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Fulbo";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          await c.focus();
          if ("navigate" in c) await c.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});

// Si el navegador renueva la suscripción, la volvemos a registrar en el server.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const res = await fetch("/api/push", { cache: "no-store" });
      const { publicKey } = await res.json();
      if (!publicKey) return;
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      });
      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
        credentials: "include",
      });
    })(),
  );
});
