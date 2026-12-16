import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { TopBar } from "@/components/top-bar";
import { LoadingBall } from "@/components/loading-ball";
import { NewOrgForm } from "./new-org-form";

export const metadata: Metadata = { title: "Crear organización · Fulbo" };

export default function NewOrgPage() {
  return (
    <Suspense fallback={<LoadingBall />}>
      <NewOrgContent />
    </Suspense>
  );
}

async function NewOrgContent() {
  const user = await requireUser();
  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <Link href="/?elegir=1" className="text-sm text-white/50 hover:text-white">
          ← Volver
        </Link>
        <p className="mt-2 text-sm font-semibold tracking-widest text-white/50">NUEVA ORGANIZACIÓN</p>
        <h1 className="font-[family-name:var(--font-display)] text-6xl tracking-wide">Armá tu grupo</h1>
        <p className="mb-8 text-white/60">
          Vas a ser el organizador: convocás jugadores, armás los partidos y podés nombrar ayudantes.
        </p>
        <NewOrgForm />
      </main>
    </>
  );
}
