import "server-only";
import { sendNotification, setVapidDetails, type PushSubscription as WebPushSubscription } from "web-push";
import { db } from "./db";
import { isAllowedPushEndpoint } from "./push-hosts";

/**
 * Notificaciones push (Web Push). Llegan al navegador y, dentro de la app de Android (TWA),
 * se muestran como notificaciones nativas de la app.
 *
 * Variables de entorno: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y VAPID_SUBJECT (mailto: o https:).
 * Si faltan, sendPush no hace nada (la app sigue andando sin push).
 */
export type PushPayload = {
  title: string;
  body: string;
  /** Ruta a abrir al tocar la notificación, por ejemplo /o/lospi/partidos/abc. */
  url?: string;
  /** Las notificaciones con el mismo tag se reemplazan en vez de apilarse. */
  tag?: string;
};

let configured: boolean | null = null;
function ensureVapid() {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    configured = false;
    return false;
  }
  setVapidDetails(process.env.VAPID_SUBJECT || "https://fulbo.ezetarsi.com.ar", pub, priv);
  configured = true;
  return true;
}

export function vapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

/** Manda la notificación a todos los dispositivos de esas personas. Nunca tira error. */
export async function sendPush(personIds: string[], payload: PushPayload): Promise<{ sent: number; failed: number }> {
  const ids = [...new Set(personIds)];
  if (ids.length === 0 || !ensureVapid()) return { sent: 0, failed: 0 };

  const subs = (await db.pushSubscription.findMany({ where: { personId: { in: ids } } })).filter((s) =>
    isAllowedPushEndpoint(s.endpoint),
  );
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  const ok: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      const sub: WebPushSubscription = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
      try {
        await sendNotification(sub, body, { TTL: 60 * 60 * 24, urgency: "high" });
        sent++;
        ok.push(s.id);
      } catch (err) {
        failed++;
        const status = (err as { statusCode?: number }).statusCode;
        // 404/410: la suscripción ya no existe (desinstaló la app, borró datos...)
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error("[push] error enviando", status, (err as Error).message);
      }
    }),
  );

  if (gone.length) await db.pushSubscription.deleteMany({ where: { id: { in: gone } } });
  if (ok.length) await db.pushSubscription.updateMany({ where: { id: { in: ok } }, data: { lastUsedAt: new Date() } });
  return { sent, failed };
}
