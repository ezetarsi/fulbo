import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { VoteFlow, type VoteTarget } from "./vote-flow";
import { displayNames } from "@/lib/names";

export default function VotePage({ params, searchParams }: PageProps<"/o/[slug]/votar">) {
  return (
    <Suspense fallback={<LoadingBall label="Preparando las cartas…" />}>
      <VoteContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function VoteContent({
  params,
  searchParams,
}: {
  params: PageProps<"/o/[slug]/votar">["params"];
  searchParams: PageProps<"/o/[slug]/votar">["searchParams"];
}) {
  const { slug } = await params;
  const { p } = await searchParams;
  const { user, org, membership, isOrganizer } = await requireMembership(slug);
  const myOrgCount = await db.membership.count({ where: { personId: user.id } });

  if (!membership) {
    return (
      <>
        <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer={isOrganizer} />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-white/70">Solo los jugadores de {org.name} pueden votar.</p>
          <Link href={`/o/${org.slug}`} className="text-neon underline">
            Volver al plantel
          </Link>
        </main>
      </>
    );
  }

  const [others, myVotes] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: org.id },
      orderBy: { createdAt: "asc" },
      include: { person: { select: { name: true, nickname: true, photoUrl: true, position: true } } },
    }),
    db.vote.findMany({ where: { voterId: membership.id } }),
  ]);
  const byTarget = new Map(myVotes.map((v) => [v.targetId, v]));
  // En orgas con Defensa, un voto viejo sin Defensa cuenta como pendiente.
  const isDone = (v: (typeof myVotes)[number] | undefined) => Boolean(v) && (!org.defenseStat || v!.defensa !== null);
  const names = displayNames(others.map((m) => ({ id: m.id, name: m.person.name, nickname: m.person.nickname })));

  let targets: VoteTarget[] = others.map((m) => {
    const v = byTarget.get(m.id);
    return {
      id: m.id,
      isMe: m.id === membership.id,
      name: m.person.name,
      nickname: names.get(m.id) ?? m.person.name,
      photoUrl: m.person.photoUrl,
      position: m.person.position,
      myVote: v ? { tiro: v.tiro, pase: v.pase, gambeta: v.gambeta, ritmo: v.ritmo, defensa: v.defensa } : null,
      done: isDone(v),
    };
  });

  const only = typeof p === "string" ? targets.find((t) => t.id === p) : undefined;
  // Si viene un jugador puntual, se vota solo ese. Si no, los pendientes primero.
  targets = only ? [only] : [...targets.filter((t) => !t.done), ...targets.filter((t) => t.done)];
  const pendingCount = targets.filter((t) => !t.done).length;

  return (
    <>
      <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer={isOrganizer} />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8">
        <Link href={`/o/${org.slug}`} className="text-sm text-white/50 hover:text-white">
          ← Volver al plantel
        </Link>
        <VoteFlow key={only?.id ?? "todos"} slug={org.slug} targets={targets} pendingCount={only ? (only.done ? 0 : 1) : pendingCount} single={Boolean(only)} withDefense={org.defenseStat} />
      </main>
    </>
  );
}
