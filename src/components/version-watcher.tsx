"use client";

import { useEffect } from "react";

const MINE = process.env.APP_VERSION;
const EVERY = 5 * 60_000;

/**
 * Si se despliega una versión nueva mientras alguien tiene la página abierta, sus botones
 * apuntan a acciones que el server ya no conoce. Al volver a la pestaña (o cada 5 min)
 * se compara la versión y, si cambió, se recarga.
 */
export function VersionWatcher() {
  useEffect(() => {
    if (!MINE || MINE === "dev") return;
    let busy = false;
    let last = Date.now();
    async function check() {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      last = Date.now();
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        const { version } = (await res.json()) as { version?: string };
        if (version && version !== MINE) window.location.reload();
      } catch {
        // sin red: se reintenta en el próximo chequeo
      } finally {
        busy = false;
      }
    }
    const onShow = () => Date.now() - last > 10_000 && check();
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, []);
  return null;
}
