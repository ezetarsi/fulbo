"use client";

import { useEffect, useState, useTransition } from "react";
import { callAction } from "@/lib/call-action";
import { AnimatePresence, motion } from "motion/react";
import { addMember, removeMember, resetPin, toggleRole, updatePlayer, type AdminResult } from "@/app/actions/admin";
import { Avatar } from "@/components/avatar";
import { positionLabel } from "@/lib/positions";
import { PlayerEditor, type EditablePlayer } from "./player-editor";

type Row = EditablePlayer & {
  dniTail: string;
  role: "ORGANIZER" | "MEMBER";
  hasPin: boolean;
  isMe: boolean;
};

export function AdminPanel({ slug, orgName, rows }: { slug: string; orgName: string; rows: Row[] }) {
  const [toast, setToast] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | "new" | null>(null);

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

  async function save(form: FormData) {
    const res =
      await callAction(() => (editing === "new" ? addMember(slug, form) : updatePlayer(slug, (editing as Row).id, form)));
    if (res.ok) {
      setEditing(null);
      setToast(res);
    }
    return res;
  }

  const dupes = duplicatedNames(rows);

  return (
    <div className="flex flex-col gap-6">
      {dupes.length > 0 && (
        <p className="rounded-2xl bg-amber-400/15 px-4 py-3 text-sm text-amber-200">
          Hay jugadores con el mismo nombre ({dupes.join(", ")}). Poneles un apodo o el apellido completo para que se distingan en las
          cartas.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/50">
          {rows.length} {rows.length === 1 ? "jugador" : "jugadores"} en {orgName}
        </p>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setEditing("new")}
          className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
        >
          + Convocar jugador
        </motion.button>
      </div>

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
              <button
                type="button"
                onClick={() => setEditing(r)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={`Editar a ${r.name}`}
              >
                <Avatar name={r.name} photoUrl={r.photoUrl} size={44} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {r.name}
                    {r.nickname && <span className="text-white/50"> “{r.nickname}”</span>}{" "}
                    {r.isMe && <span className="text-xs text-neon">(vos)</span>}
                  </p>
                  <p className="text-xs text-white/50">
                    DNI ···{r.dniTail} · {r.role === "ORGANIZER" ? "Organizador" : "Jugador"}
                    {r.position && ` · ${positionLabel(r.position)}`} ·{" "}
                    {r.hasPin ? "ya entró" : <span className="text-amber-300">todavía no entró</span>}
                  </p>
                </div>
              </button>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <ActionButton onClick={() => setEditing(r)}>Editar</ActionButton>
                {!r.isMe && (
                  <>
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
                  </>
                )}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {editing && (
          <PlayerEditor
            key={editing === "new" ? "new" : editing.id}
            player={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSubmit={save}
          />
        )}
      </AnimatePresence>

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

function duplicatedNames(rows: { name: string; nickname: string | null }[]) {
  const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const seen = new Map<string, number>();
  for (const r of rows) {
    const k = norm(r.nickname || r.name);
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return rows.filter((r) => (seen.get(norm(r.nickname || r.name)) ?? 0) > 1).map((r) => r.nickname || r.name).filter((v, i, a) => a.indexOf(v) === i);
}
