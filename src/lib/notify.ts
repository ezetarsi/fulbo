import "server-only";
import { db } from "./db";
import { sendPush } from "./push";
import type { NotificationKind } from "@prisma/client";

export type NotifyInput = { kind: NotificationKind; title: string; body: string; url: string; organizationId?: string | null };

/** Deja una notificación en la campanita de cada persona. Nunca hace fallar la acción que la dispara. */
export async function notify(personIds: string[], n: NotifyInput) {
  const ids = [...new Set(personIds)];
  if (ids.length === 0) return;
  try {
    await db.notification.createMany({
      data: ids.map((personId) => ({ personId, organizationId: n.organizationId ?? null, kind: n.kind, title: n.title, body: n.body, url: n.url })),
    });
    // Push al celu/navegador (y a la app de Android). Mismo tag por tipo y URL: si se repite, reemplaza.
    await sendPush(ids, { title: n.title, body: n.body, url: n.url, tag: `${n.kind}:${n.url}` });
  } catch (e) {
    console.error("[notify]", e);
  }
}

/** Organizadores y ayudantes de una organización. */
export async function staffPersonIds(organizationId: string) {
  const staff = await db.membership.findMany({
    where: { organizationId, role: { in: ["ORGANIZER", "ASSISTANT"] } },
    select: { personId: true },
  });
  return staff.map((m) => m.personId);
}

/** Todo 1 o todo 10: candidatos a voto malicioso. */
export function isExtremeVote(values: (number | null | undefined)[]) {
  const v = values.filter((x): x is number => typeof x === "number");
  return v.length >= 4 && (v.every((x) => x === 1) || v.every((x) => x === 10));
}
