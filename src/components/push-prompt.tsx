"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const SNOOZE_KEY = "fulbo-push-snooze";
const SNOOZE_MS = 7 * 24 * 60 * 60_000;

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function saveSubscription(sub: PushSubscription) {
  await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub),
  });
}

async function subscribe(publicKey: string) {
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
  await saveSubscription(sub);
}

/**
 * Registra el service worker y, si la persona está logueada y todavía no decidió,
 * le ofrece activar las notificaciones (partidos nuevos, invitaciones).
 * En la app de Android el permiso lo pide la app y las notificaciones salen como nativas.
 */
export function PushPrompt() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;
    (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        if (!("PushManager" in window) || !("Notification" in window)) return;
        const res = await fetch("/api/push", { cache: "no-store" });
        const { publicKey: key, loggedIn } = (await res.json()) as { publicKey: string | null; loggedIn: boolean };
        if (cancelled || !key || !loggedIn) return;
        setPublicKey(key);
        if (Notification.permission === "granted") {
          // Ya dio permiso: nos aseguramos de que este dispositivo esté registrado a su nombre.
          await subscribe(key);
        } else if (Notification.permission === "default") {
          const snoozed = Number(localStorage.getItem(SNOOZE_KEY) || 0);
          if (Date.now() - snoozed > SNOOZE_MS) setShow(true);
        }
      } catch {
        // sin soporte o sin red: la app anda igual
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function activate() {
    if (!publicKey) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") await subscribe(publicKey);
      setShow(false);
    } finally {
      setBusy(false);
    }
  }

  function later() {
    localStorage.setItem(SNOOZE_KEY, String(Date.now()));
    setShow(false);
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: -140, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -140, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="fixed inset-x-3 top-20 z-[60] mx-auto max-w-md"
          role="dialog"
          aria-label="Activar notificaciones"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-neon/50 bg-pitch-900 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.7),0_0_24px_rgba(57,255,136,0.25)]">
            <motion.span
              className="text-3xl"
              animate={{ rotate: [0, -15, 15, -10, 10, 0] }}
              transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2 }}
              aria-hidden
            >
              🔔
            </motion.span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">¿Te avisamos?</p>
              <p className="text-sm text-emerald-100/70">Partidos nuevos e invitaciones, al toque.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                onClick={activate}
                disabled={busy}
                className="rounded-full bg-neon px-4 py-2 text-sm font-bold text-pitch-950 disabled:opacity-60"
              >
                Activar
              </button>
              <button onClick={later} className="text-xs text-emerald-100/60 hover:text-white">
                Más tarde
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
