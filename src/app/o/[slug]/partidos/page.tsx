import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { formatMatchDate, formatTime, recentCutoff } from "@/lib/datetime";
import { NewMatch } from "./new-match";
import { mvpResults } from "@/lib/mvp";
import { displayNames } from "@/lib/names";

export default function MatchesPage({ params }: PageProps<"/o/[slug]/partidos">) {
  return (
    <Suspense fallback={<LoadingBall label="Buscando partidos…" />}>
      <MatchesContent params={params} />
    </Suspense>
  );
}

async function MatchesContent({ params }: { params: PageProps<"/o/[slug]/partidos">["params"] }) {
  const { slug } = await params;
  const { user, org, membership, isOrganizer } = await requireMembership(slug);
  const since = recentCutoff();
  const [myOrgCount, upcoming, past] = await Promise.all([
    db.membership.count({ where: { personId: user.id } }),
    db.match.findMany({
      where: { organizationId: org.id, startsAt: { gte: since } },
      orderBy: { startsAt: "asc" },
      include: { _count: { select: { signups: true } }, signups: { where: { membershipId: membership?.id ?? "-" } } },
    }),
    db.match.findMany({
      where: { organizationId: org.id, startsAt: { lt: since } },
      orderBy: { startsAt: "desc" },
      take: 10,
      include: { _count: { select: { signups: true } } },
    }),
  ]);

  const pastMvps = await Promise.all(past.map((m) => mvpResults(m.id)));
  const winnerIds = [...new Set(pastMvps.flatMap((r) => r.winners))];
  const winnerMembers = winnerIds.length
    ? await db.membership.findMany({ where: { id: { in: winnerIds } }, include: { person: { select: { name: true, nickname: true } } } })
    : [];
  const allMembers = await db.membership.findMany({ where: { organizationId: org.id }, include: { person: { select: { name: true, nickname: true } } } });
  const names = displayNames(allMembers.map((m) => ({ id: m.id, name: m.person.name, nickname: m.person.nickname })));
  const mvpLabel = (i: number) =>
    pastMvps[i]!.winners
      .map((id) => names.get(id) ?? winnerMembers.find((w) => w.id === id)?.person.name)
      .filter(Boolean)
      .join(" y ");

  return (
    <>
      <TopBar user={user} org={org} canSwitch={myOrgCount > 1} isOrganizer={isOrganizer} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-widest text-white/50">PARTIDOS</p>
            <h1 className="font-[family-name:var(--font-display)] text-6xl tracking-wide" style={{ color: org.accentColor }}>
              {org.name}
            </h1>
          </div>
          {isOrganizer && <NewMatch slug={org.slug} />}
        </div>

        {upcoming.length === 0 ? (
          <div className="glass rounded-3xl p-10 text-center text-white/60">
            <p className="text-4xl" aria-hidden>
              📅
            </p>
            <p className="mt-2">No hay partidos programados.</p>
            {isOrganizer ? <p className="text-sm">Creá uno con “Nuevo partido”.</p> : <p className="text-sm">Cuando el organizador arme uno, aparece acá.</p>}
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((m) => {
              const full = m._count.signups >= m.maxPlayers;
              const inIt = m.signups.length > 0;
              return (
                <li key={m.id}>
                  <Link
                    href={`/o/${org.slug}/partidos/${m.id}`}
                    className="glass group flex flex-wrap items-center gap-4 rounded-3xl p-5 transition hover:border-white/30"
                  >
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-neon/15 text-neon">
                      <span className="font-[family-name:var(--font-display)] text-3xl leading-none">{formatTime(m.startsAt)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{formatMatchDate(m.startsAt)}</p>
                      <p className="truncate text-sm text-white/60">{m.location ?? "Lugar a definir"}</p>
                      {m.address && <p className="truncate text-xs text-white/40">📍 {m.address}</p>}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      {m.drawnAt && <span className="rounded-full bg-cyan-400/15 px-2.5 py-1 text-xs font-bold text-cyan-300">EQUIPOS LISTOS</span>}
                      {inIt && <span className="rounded-full bg-neon/15 px-2.5 py-1 text-xs font-bold text-neon">ANOTADO</span>}
                      <span className={`font-bold tabular-nums ${full ? "text-amber-300" : "text-white"}`}>
                        {m._count.signups}/{m.maxPlayers}
                      </span>
                      <span className="text-white/40 transition group-hover:translate-x-1">→</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {past.length > 0 && (
          <>
            <h2 className="mb-3 mt-12 text-sm font-semibold tracking-widest text-white/40">JUGADOS</h2>
            <ul className="flex flex-col gap-2">
              {past.map((m, i) => (
                <li key={m.id}>
                  <Link
                    href={`/o/${org.slug}/partidos/${m.id}`}
                    className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm text-white/60 transition hover:bg-white/5"
                  >
                    <span>
                      {formatMatchDate(m.startsAt)} · {formatTime(m.startsAt)}
                    </span>
                    <span className="flex items-center gap-3">
                      {mvpLabel(i) && <span className="font-semibold text-gold-300">⭐ {mvpLabel(i)}</span>}
                      {m._count.signups} jugadores
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
