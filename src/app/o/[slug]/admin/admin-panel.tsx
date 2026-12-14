"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addMember, removeMember, resetPin, toggleRole, type AdminResult } from "@/app/actions/admin";
import { Avatar } from "@/components/avatar";

type Row = {
  id: string;
  name: string;
  photoUrl: string | null;
  dniTail: string;
  role: "ORGANIZER" | "MEMBER";
  hasPin: boolean;
  isMe: boolean;
};

export function AdminPanel({ slug, rows }: { slug: string; rows: Row[] }) {
  const [toast, setToast] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [, formAction, adding] = useActionState(async (prev: AdminResult | null, form: FormData) => {
    const res = await addMember(slug, prev, form);
    setToast(res);
    if (res.ok) formRef.current?.reset();
    return res;
  }, null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function run(fn: (slug: string, id: string) => Promise<AdminResult>, id: string) {
    startTransition(async () => {
      setToast(await fn(slug, id));
      setConfirmId(null);
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <form ref={formRef} action={formAction} className="glass grid gap-3 rounded-3xl p-5 sm:grid-cols-[1fr_1.4fr_auto_auto]">
        <input
          name="dni"
          inputMode="numeric"
          required
          placeholder="DNI"
          aria-label="DNI"
          className="rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon"
        />
        <input
          name="name"
          required
          placeholder="Nombre y apellido"
          aria-label="Nombre y apellido"
          className="rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon"
        />
        <select
          name="role"
          aria-label="Rol"
          className="rounded-xl bg-black/30 px-3 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon"
          defaultValue="MEMBER"
        >
          <option value="MEMBER">Jugador</option>
          <option value="ORGANIZER">Organizador</option>
        </select>
        <motion.button
          whileTap={{ scale: 0.96 }}
          disabled={adding}
          className="rounded-xl bg-neon px-5 py-3 font-bold text-pitch-950 transition disabled:opacity-50"
        >
          {adding ? "Sumando…" : "Convocar"}
        </motion.button>
      </form>

      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => (
            <motion.li
              key={r.id}
              layout
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }}
              exit={{ opacity: 0, x: 40, height: 0 }}
              className="glass flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
            >
              <Avatar name={r.name} photoUrl={r.photoUrl} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {r.name} {r.isMe && <span className="text-xs text-neon">(vos)</span>}
                </p>
                <p className="text-xs text-white/50">
                  DNI ···{r.dniTail} · {r.role === "ORGANIZER" ? "Organizador" : "Jugador"} ·{" "}
                  {r.hasPin ? "ya entró" : <span className="text-amber-300">todavía no entró</span>}
                </p>
              </div>
              {!r.isMe && (
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <ActionButton disabled={pending} onClick={() => run(toggleRole, r.id)}>
                    {r.role === "ORGANIZER" ? "Hacer jugador" : "Hacer organizador"}
                  </ActionButton>
                  {r.hasPin && (
                    <ActionButton disabled={pending} onClick={() => run(resetPin, r.id)}>
                      Resetear PIN
                    </ActionButton>
                  )}
                  {confirmId === r.id ? (
                    <ActionButton danger disabled={pending} onClick={() => run(removeMember, r.id)}>
                      ¿Seguro? Sacar
                    </ActionButton>
                  ) : (
                    <ActionButton danger disabled={pending} onClick={() => setConfirmId(r.id)}>
                      Sacar
                    </ActionButton>
                  )}
                </div>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-5 py-3 text-sm font-semibold shadow-2xl ${
              toast.ok ? "bg-neon text-pitch-950" : "bg-red-500 text-white"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-3 py-1.5 font-semibold transition disabled:opacity-40 ${
        danger ? "bg-red-500/15 text-red-200 hover:bg-red-500/30" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}
