import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { completeVoteWhere } from "@/lib/stats";
import { identifierTail } from "@/lib/format";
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
  const extremeWhere = (v: number) => ({ tiro: v, pase: v, gambeta: v, ritmo: v, OR: [{ defensa: v }, { defensa: null }] });
  const [members, myOrgCount, votesByVoter, invitations, extremeVotes] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: org.id },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      include: {
        person: {
          select: {
            id: true,
            dni: true,
            phone: true,
            name: true,
            nickname: true,
            position: true,
            photoUrl: true,
            pinHash: true,
            isSuperAdmin: true,
            createdByOrgId: true,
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
    db.invitation.findMany({
      where: { organizationId: org.id, status: { in: ["PENDING", "DECLINED"] } },
      orderBy: { createdAt: "desc" },
      include: {
        person: { select: { name: true, nickname: true, photoUrl: true, dni: true, phone: true, pinHash: true, createdByOrgId: true } },
      },
    }),
    // Votos todo 1 o todo 10 sin revisar (cuentan hasta que se anulen).
    db.vote.findMany({
      where: {
        voter: { organizationId: org.id, votesIgnored: false },
        alertReviewed: false,
        ignored: false,
        OR: [extremeWhere(1), extremeWhere(10)],
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        voter: { select: { person: { select: { name: true, nickname: true } } } },
        target: { select: { person: { select: { name: true, nickname: true } } } },
      },
    }),
  ]);
  const nameOf = (p: { name: string; nickname: string | null }) => p.nickname?.trim() || p.name;
  const alerts = extremeVotes.map((v) => ({
    id: v.id,
    voter: nameOf(v.voter.person),
    target: nameOf(v.target.person),
    value: v.tiro,
    when: v.updatedAt.toLocaleDateString("es-AR", { day: "numeric", month: "short" }),
  }));
  // Hasta que acepte, de alguien que ya tenía cuenta solo se ve el final del DNI o celular (no su nombre ni su foto).
  const invites = invitations.map((i) => {
    const own = i.person.createdByOrgId === org.id;
    return {
    id: i.id,
    name: own ? i.person.name : "Cuenta existente",
    nickname: own ? i.person.nickname : null,
    photoUrl: own ? i.person.photoUrl : null,
    idTail: identifierTail(i.person),
    role: i.role,
    status: i.status as "PENDING" | "DECLINED",
    registered: Boolean(i.person.pinHash),
    sentAt: i.createdAt.toLocaleDateString("es-AR", { day: "numeric", month: "short" }),
    };
  });
  const given = new Map(votesByVoter.map((v) => [v.voterId, v._count._all]));

  const rows = members.map((m) => ({
    id: m.id,
    name: m.person.name,
    nickname: m.person.nickname,
    position: m.person.position,
    photoUrl: m.person.photoUrl,
    idTail: identifierTail(m.person),
    role: m.role,
    hasPin: Boolean(m.person.pinHash),
    isMe: m.person.id === user.id,
    votesGiven: Math.min(given.get(m.id) ?? 0, members.length),
    votesIgnored: m.votesIgnored,
    // Mismo criterio que controlsPerson en actions/admin.ts: datos y PIN son globales.
    canManage:
      user.isSuperAdmin ||
      (!m.person.isSuperAdmin &&
        m.person.createdByOrgId === org.id &&
        m.person.memberships.every((pm) => pm.organizationId === org.id && pm.role === "MEMBER")),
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
          Convocá jugadores a <strong style={{ color: org.accentColor }}>{org.name}</strong> con su DNI o celular. Les llega
          una invitación y, cuando la aceptan, aparecen en el plantel.
        </p>
        <AdminPanel slug={org.slug} orgName={org.name} rows={rows} invites={invites} isMainOrganizer={isMainOrganizer} voteAlerts={org.voteAlerts} alerts={alerts} />
      </main>
    </>
  );
}
