import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { PlayersGrid } from "./players-grid";
import { ratingsForOrg, votedTargetIds } from "@/lib/stats";
import { displayNames } from "@/lib/names";
import { mvpCountsForOrg, pendingMvpMatches } from "@/lib/mvp";
import { recordsForOrg } from "@/lib/records";
import { formatMatchDate, formatTime, hasStarted, recentCutoff } from "@/lib/datetime";

export default function OrgPage({ params }: PageProps<"/o/[slug]">) {
  return (
    <Suspense fallback={<LoadingBall label="Entrando a la cancha…" />}>
      <OrgContent params={params} />
    </Suspense>
  );
}

async function OrgContent({ params }: { params: PageProps<"/o/[slug]">["params"] }) {
  const { slug } = await params;
  const { user, org, membership, isOrganizer } = await requireMembership(slug);

  const [members, myOrgCount, ratings, voted, nextMatch, mvpCounts, mvpPending, records] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: org.id },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      include: { person: { select: { id: true, name: true, nickname: true, photoUrl: true, position: true } } },
    }),
    db.membership.count({ where: { personId: user.id } }),
    ratingsForOrg(org.id),
    membership ? votedTargetIds(membership.id, org.defenseStat) : Promise.resolve(new Set<string>()),
    db.match.findFirst({
      where: { organizationId: org.id, startsAt: { gte: recentCutoff() } },
      orderBy: { startsAt: "asc" },
      include: { _count: { select: { signups: true } }, signups: { where: { membershipId: membership?.id ?? "-" } } },
    }),
    mvpCountsForOrg(org.id),
    membership ? pendingMvpMatches(membership.id) : Promise.resolve([]),
    recordsForOrg(org.id),
  ]);

  const names = displayNames(members.map((m) => ({ id: m.id, name: m.person.name, nickname: m.person.nickname })));
  const players = members.map((m) => ({
    id: m.id,
    name: m.person.name,
    nickname: names.get(m.id) ?? m.person.name,
    photoUrl: m.person.photoUrl,
    position: m.person.position,
    since: m.createdAt.toLocaleDateString("es-AR", { month: "short", year: "numeric" }),
    isMe: m.person.id === user.id,
    isOrganizer: m.role === "ORGANIZER",
    stats: ratings.get(m.id)?.stats ?? null,
    votes: ratings.get(m.id)?.votes ?? 0,
    canVote: Boolean(membership),
    iVoted: voted.has(m.id),
    mvps: mvpCounts.get(m.id) ?? 0,
    record: records.get(m.id) ?? null,
  }));
  const pending = players.filter((p) => p.canVote && !p.iVoted);

  return (
    <>
      <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer={isOrganizer} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-widest text-white/50">PLANTEL</p>
            <h1 className="font-[family-name:var(--font-display)] text-6xl tracking-wide" style={{ color: org.accentColor }}>
              {org.name}
            </h1>
            <p className="text-white/60">
              {players.length} {players.length === 1 ? "jugador" : "jugadores"} · las cartas son el promedio de los votos · tocá una para darla vuelta
            </p>
          </div>
          {isOrganizer && (
            <Link
              href={`/o/${org.slug}/admin`}
              className="rounded-2xl bg-neon px-4 py-2.5 text-sm font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] transition hover:scale-[1.03]"
            >
              + Sumar jugadores
            </Link>
          )}
        </div>
        {mvpPending.map((m) => (
          <Link
            key={m.id}
            href={`/o/${org.slug}/partidos/${m.id}`}
            className="group mb-4 flex flex-wrap items-center gap-4 rounded-3xl p-4 transition"
            style={{ background: "linear-gradient(135deg, rgba(251,191,36,0.2), rgba(251,191,36,0.05))", boxShadow: "inset 0 0 0 1px rgba(251,191,36,0.4)" }}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400 text-2xl">⭐</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">¿Quién fue la figura? Votá el MVP</p>
              <p className="text-sm text-white/60">
                Partido del {formatMatchDate(m.startsAt).toLowerCase()} · {formatTime(m.startsAt)} hs
              </p>
            </div>
            <span className="rounded-2xl bg-gold-400 px-4 py-2 text-sm font-bold text-pitch-950 transition group-hover:scale-105">Votar MVP →</span>
          </Link>
        ))}
        {nextMatch && mvpPending.every((m) => m.id !== nextMatch.id) && (
          <Link
            href={`/o/${org.slug}/partidos/${nextMatch.id}`}
            className="glass group mb-4 flex flex-wrap items-center gap-4 rounded-3xl p-4 transition hover:border-cyan-300/60"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-400 text-2xl text-pitch-950">📅</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {hasStarted(nextMatch.startsAt) ? "Partido en juego" : "Próximo partido"}: {formatMatchDate(nextMatch.startsAt)} · {formatTime(nextMatch.startsAt)} hs
              </p>
              <p className="text-sm text-white/60">
                {nextMatch._count.signups}/{nextMatch.maxPlayers} anotados
                {nextMatch.signups.length > 0 ? " · ya estás anotado" : ""}
                {nextMatch.drawnAt ? " · equipos listos" : ""}
              </p>
            </div>
            <span className="rounded-2xl bg-cyan-400 px-4 py-2 text-sm font-bold text-pitch-950 transition group-hover:scale-105">
              {nextMatch.signups.length > 0 ? "Ver partido →" : "Anotarme →"}
            </span>
          </Link>
        )}
        {pending.length > 0 && <PendingBanner slug={org.slug} pending={pending} />}
        <PlayersGrid players={players} slug={org.slug} withDefense={org.defenseStat} />
      </main>
    </>
  );
}

function PendingBanner({ slug, pending }: { slug: string; pending: { id: string; name: string; nickname: string; photoUrl: string | null }[] }) {
  return (
    <Link
      href={`/o/${slug}/votar`}
      className="glass group mb-8 flex flex-wrap items-center gap-4 rounded-3xl border-neon/40 p-4 transition hover:border-neon"
    >
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-neon text-2xl text-pitch-950">
        🗳️
        <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">
          {pending.length}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {pending.length === 1 ? "Tenés 1 jugador pendiente de votación" : `Tenés ${pending.length} jugadores pendientes de votación`}
        </p>
        <p className="truncate text-sm text-white/60">{pending.map((p) => p.nickname).join(", ")}</p>
      </div>
      <span className="rounded-2xl bg-neon px-4 py-2 text-sm font-bold text-pitch-950 transition group-hover:scale-105">Votar ahora →</span>
    </Link>
  );
}
