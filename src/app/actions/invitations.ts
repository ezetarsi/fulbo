"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export type InvitationResult = { ok: boolean; message: string; slug?: string };

async function myPendingInvitation(invitationId: string) {
  const user = await requireUser();
  const inv = await db.invitation.findFirst({
    where: { id: invitationId, personId: user.id, status: "PENDING" },
    include: { organization: { select: { id: true, slug: true, name: true } } },
  });
  return { user, inv };
}

/** Acepta la invitación: recién ahí la persona entra al plantel. */
export async function acceptInvitation(invitationId: string): Promise<InvitationResult> {
  const { user, inv } = await myPendingInvitation(invitationId);
  if (!inv) return { ok: false, message: "Esa invitación ya no está disponible." };
  await db.$transaction([
    db.membership.upsert({
      where: { personId_organizationId: { personId: user.id, organizationId: inv.organizationId } },
      create: { personId: user.id, organizationId: inv.organizationId, role: inv.role },
      update: {},
    }),
    db.invitation.update({ where: { id: inv.id }, data: { status: "ACCEPTED", respondedAt: new Date() } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true, message: `¡Bienvenido a ${inv.organization.name}!`, slug: inv.organization.slug };
}

export async function declineInvitation(invitationId: string): Promise<InvitationResult> {
  const { inv } = await myPendingInvitation(invitationId);
  if (!inv) return { ok: false, message: "Esa invitación ya no está disponible." };
  await db.invitation.update({ where: { id: inv.id }, data: { status: "DECLINED", respondedAt: new Date() } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Rechazaste la invitación a ${inv.organization.name}.` };
}
