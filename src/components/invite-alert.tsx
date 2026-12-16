import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionPersonId } from "@/lib/session";

/** Aviso en la barra cuando hay invitaciones sin responder. */
export async function InviteAlert() {
  const personId = await getSessionPersonId();
  if (!personId) return null;
  const count = await db.invitation.count({ where: { personId, status: "PENDING" } });
  if (count === 0) return null;
  return (
    <Link
      href="/?elegir=1"
      aria-label={count === 1 ? "Tenés 1 invitación" : `Tenés ${count} invitaciones`}
      className="relative animate-pulse rounded-full bg-neon px-3 py-1.5 text-xs font-bold text-pitch-950 shadow-[0_0_20px_rgba(57,255,136,0.6)]"
    >
      📩<span className="hidden sm:inline"> {count === 1 ? "Invitación" : `${count} invitaciones`}</span>
      <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] text-white sm:hidden">
        {count}
      </span>
    </Link>
  );
}
