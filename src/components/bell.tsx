import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionPersonId } from "@/lib/session";

/** Campanita con la cantidad de notificaciones sin leer. */
export async function Bell() {
  const personId = await getSessionPersonId();
  if (!personId) return null;
  const unread = await db.notification.count({ where: { personId, readAt: null } });
  return (
    <Link
      href="/notificaciones"
      aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
      className="relative rounded-full bg-white/10 px-2.5 py-1.5 text-sm transition hover:bg-white/20"
    >
      <span className={unread ? "inline-block origin-top animate-[bell_2.4s_ease-in-out_infinite]" : "inline-block"} aria-hidden>
        🔔
      </span>
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
