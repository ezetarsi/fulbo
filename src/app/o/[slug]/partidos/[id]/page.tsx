import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { overall, ratingsForOrg } from "@/lib/stats";
import { formatMatchDate, formatTime } from "@/lib/datetime";
import { MatchRoom, type RoomPlayer } from "./match-room";
import { displayNames } from "@/lib/names";
import { mvpResults, mvpWindow } from "@/lib/mvp";

export default function MatchPage({ params }: PageProps<"/o/[slug]/partidos/[id]">) {
  return (
    <Suspense fallback={<LoadingBall label="Abriendo el vestuario…" />}>
      <MatchContent params={params} />
    </Suspense>
  );
}

async function MatchContent({ params }: { params: PageProps<"/o/[slug]/partidos/[id]">["params"] }) {
  const { slug, id } = await params;
  const { user, org, membership, isOrganizer } = await requireMembership(slug);
  const match = await db.match.findFirst({
    where: { id, organizationId: org.id },
    include: {
      signups: { orderBy: { createdAt: "asc" } },
      videos: { where: { readyAt: { not: null } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!match) notFound();

  const [myOrgCount, members, ratings, mvp, myMvp] = await Promise.all([
    db.membership.count({ where: { personId: user.id } }),
    db.membership.findMany({
      where: { organizationId: org.id },
      include: { person: { select: { name: true, nickname: true, photoUrl: true, position: true } } },
      orderBy: { createdAt: "asc" },
    }),
    ratingsForOrg(org.id),
    mvpResults(match.id),
    membership ? db.mvpVote.findUnique({ where: { matchId_voterId: { matchId: match.id, voterId: membership.id } } }) : null,
  ]);

  const names = displayNames(members.map((m) => ({ id: m.id, name: m.person.name, nickname: m.person.nickname })));
  const toPlayer = (m: (typeof members)[number]): RoomPlayer => {
    const r = ratings.get(m.id);
    return {
      membershipId: m.id,
      name: m.person.name,
      nickname: names.get(m.id) ?? m.person.name,
      photoUrl: m.person.photoUrl,
      position: m.person.position,
      score: r?.stats ? overall(r.stats) : null,
      isMe: m.id === membership?.id,
    };
  };
  const byId = new Map(members.map((m) => [m.id, m]));
  const signed = match.signups
    .map((s) => {
      const m = byId.get(s.membershipId);
      return m ? { ...toPlayer(m), team: s.team } : null;
    })
    .filter((p): p is RoomPlayer & { team: number | null } => p !== null);
  const signedIds = new Set(signed.map((p) => p.membershipId));
  const others = members.filter((m) => !signedIds.has(m.id)).map(toPlayer);

  return (
    <>
      <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer={isOrganizer} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Link href={`/o/${org.slug}/partidos`} className="text-sm text-white/50 hover:text-white">
          ← Partidos
        </Link>
        <MatchRoom
          slug={org.slug}
          match={{
            id: match.id,
            dateLabel: formatMatchDate(match.startsAt),
            timeLabel: formatTime(match.startsAt),
            startsAt: match.startsAt.toISOString(),
            location: match.location,
            address: match.address,
            maxPlayers: match.maxPlayers,
            drawn: Boolean(match.drawnAt),
            goalsA: match.goalsA,
            goalsB: match.goalsB,
          }}
          signed={signed}
          others={others}
          canSignUp={Boolean(membership) && mvpWindow(match.startsAt) === "not_started"}
          mvp={{
            window: mvpWindow(match.startsAt),
            myVote: myMvp?.targetId ?? null,
            tally: mvp.tally,
            winners: mvp.winners,
            total: mvp.total,
          }}
          isOrganizer={isOrganizer}
          videos={match.videos.map((v, i) => ({
            id: v.id,
            title: v.title,
            label: v.title ?? `Video ${i + 1}`,
            duration: v.duration,
            hasPoster: v.hasPoster,
            uploadedBy: (v.uploadedById && names.get(v.uploadedById)) || null,
          }))}
        />
      </main>
    </>
  );
}
