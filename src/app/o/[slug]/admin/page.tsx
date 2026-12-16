import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { completeVoteWhere } from "@/lib/stats";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { AdminPanel } from "./admin-panel";

export default function AdminPage({ params }: PageProps<"/o/[slug]/admin">) {
  return (
    <Suspense fallback={<LoadingBall />}>
      <AdminContent params={params} />
    </Suspense>
  );
}

async function AdminContent({ params }: { params: PageProps<"/o/[slug]/admin">["params"] }) {
  const { slug } = await params;
  const { user, org, isMainOrganizer } = await requireOrganizer(slug);
  const [members, myOrgCount, votesByVoter] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: org.id },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      include: {
        person: {
          select: {
            id: true,
            dni: true,
            name: true,
            nickname: true,
            position: true,
            photoUrl: true,
            pinHash: true,
            isSuperAdmin: true,
            memberships: { select: { organizationId: true, role: true } },
          },
        },
      },
    }),
    db.membership.count({ where: { personId: user.id } }),
    // Solo cuántos votos dio cada uno: a quién y qué votó sigue siendo anónimo.
    db.vote.groupBy({
      by: ["voterId"],
      where: { voter: { organizationId: org.id }, target: { organizationId: org.id }, ...completeVoteWhere(org.defenseStat) },
      _count: { _all: true },
    }),
  ]);
  const given = new Map(votesByVoter.map((v) => [v.voterId, v._count._all]));

  const rows = members.map((m) => ({
    id: m.id,
    name: m.person.name,
    nickname: m.person.nickname,
    position: m.person.position,
    photoUrl: m.person.photoUrl,
    dniTail: m.person.dni.slice(-3),
    role: m.role,
    hasPin: Boolean(m.person.pinHash),
    isMe: m.person.id === user.id,
    votesGiven: Math.min(given.get(m.id) ?? 0, members.length),
    votesIgnored: m.votesIgnored,
    // Mismo criterio que controlsPerson en actions/admin.ts: datos y PIN son globales.
    canManage:
      user.isSuperAdmin ||
      (!m.person.isSuperAdmin && m.person.memberships.every((pm) => pm.organizationId === org.id && pm.role === "MEMBER")),
  }));

  return (
    <>
      <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <Link href={`/o/${org.slug}`} className="text-sm text-white/50 hover:text-white">
          ← Volver al plantel
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-5xl tracking-wide">Panel del organizador</h1>
        <p className="mb-8 text-white/60">
          Convocá jugadores a <strong style={{ color: org.accentColor }}>{org.name}</strong> con su DNI. Entran con el DNI y la
          primera vez eligen su PIN. Tocá un jugador para editar su foto y apodo.
        </p>
        <AdminPanel slug={org.slug} orgName={org.name} rows={rows} isMainOrganizer={isMainOrganizer} />
      </main>
    </>
  );
}
