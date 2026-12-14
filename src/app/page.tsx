import { Suspense } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { OrgPicker } from "./org-picker";
import { destroySession } from "@/lib/session";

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

  if (memberships.length === 0) {
    await destroySession();
    redirect("/login");
  }
  if (memberships.length === 1 && !forcePicker) {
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

  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-12">
        <OrgPicker firstName={user.name.split(" ")[0] ?? user.name} orgs={orgs} />
      </main>
    </>
  );
}
