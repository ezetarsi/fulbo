import { Suspense } from "react";
import Link from "next/link";
import { InviteAlert } from "./invite-alert";
import { Bell } from "./bell";
import { logout } from "@/app/actions/auth";
import { Avatar } from "./avatar";
import { Logo } from "./logo";

export function TopBar({
  user,
  org,
  canSwitch,
  isOrganizer,
}: {
  user: { name: string; photoUrl: string | null };
  org?: { slug: string; name: string; accentColor: string };
  canSwitch?: boolean;
  isOrganizer?: boolean;
}) {
  return (
    <header style={{ background: "linear-gradient(160deg, rgba(10,32,22,0.92), rgba(4,17,11,0.88))" }} className="glass sticky top-3 z-30 mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-6xl items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Link href={org ? `/o/${org.slug}` : "/"} className="text-2xl leading-none sm:text-3xl">
          <Logo orgSlug={org?.slug} />
        </Link>
        {org && (
          <>
            <span className="hidden text-white/20 sm:inline">/</span>
            {/* Siempre se puede ir al selector: ahí están las otras orgas y "Crear organización". */}
            <Link
              href="/?elegir=1"
              className="truncate rounded-full px-1.5 py-1 text-sm font-semibold sm:px-3 transition hover:bg-white/10"
              style={{ color: org.accentColor }}
            >
              {org.name} {canSwitch ? "⇄" : "▾"}
            </Link>
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Link
          href="/descargar"
          title="Bajate la app para Android"
          className="hidden rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/20 sm:inline-block"
        >
          📲 App
        </Link>
        <Suspense fallback={null}>
          <InviteAlert />
        </Suspense>
        <Suspense fallback={null}>
          <Bell />
        </Suspense>
        {org && (
          <Link
            href={`/o/${org.slug}/partidos`}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/20"
          >
            📅<span className="hidden sm:inline"> Partidos</span>
          </Link>
        )}
        {org && isOrganizer && (
          <Link
            href={`/o/${org.slug}/admin`}
            aria-label="Panel del organizador"
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/20"
          >
            ⚙️<span className="hidden sm:inline"> Panel organizador</span>
          </Link>
        )}
        <Link href="/perfil" aria-label="Mi perfil" title="Mi perfil" className="rounded-full transition hover:scale-105">
          <Avatar name={user.name} photoUrl={user.photoUrl} size={34} />
        </Link>
        <form action={logout}>
          <button className="rounded-full px-2 py-1 text-xs text-white/60 transition hover:bg-white/10 hover:text-white">
            Salir
          </button>
        </form>
      </div>
    </header>
  );
}
