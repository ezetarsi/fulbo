import type { Metadata } from "next";
import Link from "next/link";
import { LoginFlow } from "./login-flow";

export const metadata: Metadata = { title: "Ingresar · Fulbo" };

export default function LoginPage() {
  return (
    <main data-login className="flex flex-1 flex-col items-center px-4 py-8 sm:py-10">
      <LoginFlow />
      <Link href="/descargar" className="mt-8 text-sm text-emerald-100/60 underline-offset-4 transition hover:text-white hover:underline">
        📲 Bajate la app para Android
      </Link>
    </main>
  );
}
