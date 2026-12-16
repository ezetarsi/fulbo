import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionPersonId } from "@/lib/session";
import { sendPush, vapidPublicKey } from "@/lib/push";
import { isAllowedPushEndpoint } from "@/lib/push-hosts";

const subSchema = z.object({
  endpoint: z.url().max(2000).refine(isAllowedPushEndpoint, "Servicio de push no permitido"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Clave pública para que el navegador se suscriba, y si hay alguien logueado. */
export async function GET() {
  const personId = await getSessionPersonId();
  return Response.json(
    { publicKey: vapidPublicKey(), loggedIn: Boolean(personId) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Guarda (o reasigna) la suscripción del dispositivo a la persona logueada. */
export async function POST(request: Request) {
  const personId = await getSessionPersonId();
  if (!personId) return Response.json({ error: "Sin sesión" }, { status: 401 });

  const parsed = subSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Suscripción inválida" }, { status: 400 });
  const { endpoint, keys } = parsed.data;
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

  const existing = await db.pushSubscription.findUnique({ where: { endpoint } });
  await db.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, personId, userAgent },
    update: { p256dh: keys.p256dh, auth: keys.auth, personId, userAgent, lastUsedAt: new Date() },
  });

  // La primera vez, una notificación de bienvenida confirma que todo anda.
  if (!existing) {
    await sendPush([personId], {
      title: "¡Notificaciones activadas! ⚽",
      body: "Te vamos a avisar cuando haya un partido nuevo o una invitación.",
      url: "/",
      tag: "bienvenida",
    });
  }
  return Response.json({ ok: true });
}

/** Da de baja la suscripción de este dispositivo. */
export async function DELETE(request: Request) {
  const personId = await getSessionPersonId();
  if (!personId) return Response.json({ error: "Sin sesión" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint === "string") {
    await db.pushSubscription.deleteMany({ where: { endpoint: body.endpoint, personId } });
  }
  return Response.json({ ok: true });
}
