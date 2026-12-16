import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Mi perfil · Fulbo" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<LoadingBall label="Abriendo tu perfil…" />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await requireUser();
  const person = await db.person.findUniqueOrThrow({
    where: { id: user.id },
    select: { name: true, nickname: true, dni: true, email: true, phone: true, photoUrl: true },
  });
  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <Link href="/?elegir=1" className="text-sm text-white/50 hover:text-white">
          ← Volver
        </Link>
        <p className="mt-2 text-sm font-semibold tracking-widest text-white/50">MI PERFIL</p>
        <h1 className="font-[family-name:var(--font-display)] text-6xl tracking-wide">{person.nickname || person.name.split(" ")[0]}</h1>
        <p className="mb-8 text-white/60">Tus datos se ven en todas tus organizaciones.</p>
        <ProfileForm person={person} />
      </main>
    </>
  );
}
