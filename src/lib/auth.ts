import "server-only";
import { redirect, notFound } from "next/navigation";
import { db } from "./db";
import { getSessionPersonId } from "./session";

export type CurrentUser = {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  isSuperAdmin: boolean;
};

/** Devuelve el usuario logueado o null. */
export async function findCurrentUser(): Promise<CurrentUser | null> {
  const personId = await getSessionPersonId();
  if (!personId) return null;
  return db.person.findUnique({
    where: { id: personId },
    select: { id: true, name: true, nickname: true, photoUrl: true, isSuperAdmin: true },
  });
}

/** Devuelve el usuario logueado o redirige al login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await findCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Valida que el usuario pertenezca a la organización. */
export async function requireMembership(slug: string) {
  const user = await requireUser();
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) notFound();
  const membership = await db.membership.findUnique({
    where: { personId_organizationId: { personId: user.id, organizationId: org.id } },
  });
  if (!membership && !user.isSuperAdmin) notFound();
  // isOrganizer = puede gestionar el plantel (organizador, ayudante o super admin).
  const isOrganizer = user.isSuperAdmin || membership?.role === "ORGANIZER" || membership?.role === "ASSISTANT";
  // Solo organizadores (y el super admin) designan ayudantes y pueden sacar a un organizador.
  const isMainOrganizer = user.isSuperAdmin || membership?.role === "ORGANIZER";
  return { user, org, membership, isOrganizer, isMainOrganizer };
}

/** Valida que el usuario sea organizador de la organización. */
export async function requireOrganizer(slug: string) {
  const ctx = await requireMembership(slug);
  if (!ctx.isOrganizer) notFound();
  return ctx;
}
