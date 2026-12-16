import { Suspense } from "react";
import { redirect } from "next/navigation";
import { firstName } from "@/lib/format";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { OrgPicker } from "./org-picker";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<LoadingBall />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const user = await requireUser();
  const forcePicker = (await searchParams).elegir === "1";

  const memberships = await db.membership.findMany({
    where: { personId: user.id },
    orderBy: { organization: { name: "asc" } },
    include: {
      // Votos completos: en orgas con Defensa, un voto sin Defensa sigue pendiente.
      _count: {
        select: {
          votesGiven: { where: { OR: [{ defensa: { not: null } }, { voter: { organization: { defenseStat: false } } }] } },
        },
      },
      organization: {
        include: {
          _count: { select: { memberships: true } },
          memberships: {
            take: 6,
            orderBy: { createdAt: "asc" },
            include: { person: { select: { name: true, photoUrl: true } } },
          },
        },
      },
    },
  });

  const pendingInvites = await db.invitation.findMany({
    where: { personId: user.id, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { name: true, accentColor: true, tagline: true, _count: { select: { memberships: true } } } },
      invitedBy: { select: { name: true, nickname: true } },
    },
  });
  const invitations = pendingInvites.map((i) => ({
    id: i.id,
    orgName: i.organization.name,
    accentColor: i.organization.accentColor,
    tagline: i.organization.tagline,
    invitedBy: i.invitedBy ? i.invitedBy.nickname?.trim() || firstName(i.invitedBy.name) : null,
    role: i.role,
    memberCount: i.organization._count.memberships,
  }));

  if (memberships.length === 1 && !forcePicker && !user.isSuperAdmin && invitations.length === 0) {
    redirect(`/o/${memberships[0]!.organization.slug}`);
  }

  const orgs = memberships.map((m) => ({
    slug: m.organization.slug,
    name: m.organization.name,
    tagline: m.organization.tagline,
    accentColor: m.organization.accentColor,
    role: m.role,
    memberCount: m.organization._count.memberships,
    preview: m.organization.memberships.map((pm) => ({ name: pm.person.name, photoUrl: pm.person.photoUrl })),
    pending: Math.max(0, m.organization._count.memberships - m._count.votesGiven),
  }));

  // Solo el super admin ve las organizaciones de otros (en un apartado propio).
  const others = user.isSuperAdmin
    ? (
        await db.organization.findMany({
          where: { memberships: { none: { personId: user.id } } },
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { memberships: true, matches: true } },
            memberships: { where: { role: "ORGANIZER" }, take: 1, include: { person: { select: { name: true } } } },
          },
        })
      ).map((o) => ({
        slug: o.slug,
        name: o.name,
        accentColor: o.accentColor,
        memberCount: o._count.memberships,
        matchCount: o._count.matches,
        organizer: o.memberships[0]?.person.name ?? null,
        createdAt: o.createdAt.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" }),
      }))
    : [];

  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-12">
        <OrgPicker invitations={invitations} greetingName={user.nickname?.trim() || firstName(user.name)} orgs={orgs} others={others} />
      </main>
    </>
  );
}
