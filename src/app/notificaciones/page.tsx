import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notificaciones · Fulbo" };

export default function NotificationsPage() {
  return (
    <Suspense fallback={<LoadingBall />}>
      <NotificationsContent />
    </Suspense>
  );
}

async function NotificationsContent() {
  const user = await requireUser();
  const now = new Date();
  const items = await db.notification.findMany({
    where: { personId: user.id },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { organization: { select: { accentColor: true } } },
  });
  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <Link href="/?elegir=1" className="text-sm text-white/50 hover:text-white">
          ← Volver
        </Link>
        <h1 className="mt-2 mb-6 font-[family-name:var(--font-display)] text-6xl tracking-wide">Notificaciones</h1>
        <NotificationList
          items={items.map((n) => ({
            id: n.id,
            kind: n.kind,
            title: n.title,
            body: n.body,
            url: n.url,
            unread: !n.readAt,
            color: n.organization?.accentColor ?? "#39ff88",
            ago: timeAgo(n.createdAt, now),
          }))}
        />
      </main>
    </>
  );
}

function timeAgo(d: Date, now: Date) {
  const m = Math.round((now.getTime() - d.getTime()) / 60000);
  if (m < 1) return "recién";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const days = Math.round(h / 24);
  return days === 1 ? "ayer" : `hace ${days} días`;
}
