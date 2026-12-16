import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { apkQrSvg } from "@/lib/qr";

export const metadata: Metadata = { title: "Bajate la app · Fulbo" };

const STEPS = [
  "Tocá «Descargar» y abrí el archivo fulbo.apk cuando termine.",
  "Si Android avisa que es de origen desconocido, tocá «Configuración» y habilitá «Permitir de esta fuente».",
  "Instalá, abrí Fulbo y entrá con tu DNI o celular y tu PIN.",
  "Aceptá las notificaciones para enterarte de cada partido nuevo.",
];

export default async function DescargarPage() {
  const qr = await apkQrSvg();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-4 py-10 text-center">
      <Logo className="text-6xl" />
      <div className="glass w-full rounded-3xl p-6">
        <p className="text-5xl" aria-hidden>
          📲
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl tracking-wider text-white">
          Fulbo para Android
        </h1>
        <p className="mt-1 text-sm text-emerald-100/70">Con notificaciones de partidos nuevos e invitaciones.</p>
        {/* Desde la compu: escanear con el celu y se baja solo */}
        <div className="mt-5 hidden flex-col items-center gap-2 sm:flex">
          <div
            className="w-52 rounded-2xl bg-white p-3 shadow-[0_0_40px_rgba(57,255,136,0.35)]"
            dangerouslySetInnerHTML={{ __html: qr }}
            role="img"
            aria-label="Código QR para bajar la app"
          />
          <p className="text-sm font-semibold text-white">Escaneá con la cámara del celu</p>
          <p className="text-xs text-emerald-100/60">y se baja la app sola.</p>
        </div>
        <a
          href="/descargar/fulbo.apk"
          className="mt-5 inline-block rounded-full bg-neon px-8 py-3 text-lg font-bold text-pitch-950 shadow-[0_0_30px_rgba(57,255,136,0.45)] transition hover:scale-105"
        >
          Descargar
        </a>
        <ol className="mt-6 space-y-3 text-left text-sm text-emerald-50/85">
          {STEPS.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-neon">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-xs text-emerald-100/50">
        ¿iPhone? Abrí esta página en Safari, tocá Compartir y «Agregar a inicio».
      </p>
      <Link href="/" className="text-sm text-emerald-100/70 underline-offset-4 hover:underline">
        Volver a Fulbo
      </Link>
    </main>
  );
}
