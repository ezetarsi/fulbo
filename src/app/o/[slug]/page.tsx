import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { PlayersGrid } from "./players-grid";

export default function OrgPage({ params }: PageProps<"/o/[slug]">) {
  return (
    <Suspense fallback={<LoadingBall label="Entrando a la cancha…" />}>
      <OrgContent params={params} />
    </Suspense>
  );
}

async function OrgContent({ params }: { params: PageProps<"/o/[slug]">["params"] }) {
  const { slug } = await params;
  const { user, org, isOrganizer } = await requireMembership(slug);

  const [members, myOrgCount] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: org.id },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      include: { person: { select: { id: true, name: true, nickname: true, photoUrl: true, position: true } } },
    }),
    db.membership.count({ where: { personId: user.id } }),
  ]);

  const players = members.map((m) => ({
    id: m.id,
    name: m.person.name,
    nickname: m.person.nickname,
    photoUrl: m.person.photoUrl,
    position: m.person.position,
    since: m.createdAt.toLocaleDateString("es-AR", { month: "short", year: "numeric" }),
    isMe: m.person.id === user.id,
    isOrganizer: m.role === "ORGANIZER",
  }));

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
              {players.length} {players.length === 1 ? "jugador" : "jugadores"} · tocá una carta para darla vuelta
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
        <PlayersGrid players={players} orgName={org.name} />
      </main>
    </>
  );
}
