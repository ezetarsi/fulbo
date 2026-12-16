"use client";

import { useEffect, useState, useTransition } from "react";
import { callAction } from "@/lib/call-action";
import { AnimatePresence, motion } from "motion/react";
import { addMember, removeMember, resetPin, setRole, toggleIgnoreVotes, updatePlayer, type AdminResult } from "@/app/actions/admin";
import { Avatar } from "@/components/avatar";
import { PlayerEditor, type EditablePlayer } from "./player-editor";

const ROLE_LABEL = { ORGANIZER: "Organizador", ASSISTANT: "Ayudante", MEMBER: "Jugador" } as const;

type Row = EditablePlayer & {
  dniTail: string;
  role: "ORGANIZER" | "ASSISTANT" | "MEMBER";
  hasPin: boolean;
  isMe: boolean;
  votesGiven: number;
  votesIgnored: boolean;
  canManage: boolean; // puede editar sus datos y resetear su PIN
};

export function AdminPanel({
  slug,
  orgName,
  rows,
  isMainOrganizer,
}: {
  slug: string;
  orgName: string;
  rows: Row[];
  isMainOrganizer: boolean; // organizador (o super admin): puede designar ayudantes y sacar a cualquiera
}) {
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

      <VotingSummary rows={rows} />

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
                onClick={() => (r.canManage || r.isMe) && setEditing(r)}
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
                    DNI ···{r.dniTail} · <span className={r.role === "MEMBER" ? "" : "font-semibold text-neon"}>{ROLE_LABEL[r.role]}</span> ·{" "}
                    {r.hasPin ? "ya entró" : <span className="text-amber-300">todavía no entró</span>}
                  </p>
                </div>
              </button>
              <div className="flex flex-col gap-1">
                <VoteProgress given={r.votesGiven} total={rows.length} />
                {r.votesIgnored && <span className="text-[11px] font-semibold text-red-300">🚫 Sus votos no cuentan</span>}
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(r.canManage || r.isMe) && <ActionButton onClick={() => setEditing(r)}>Editar</ActionButton>}
                {!r.isMe && (
                  <>
                    {(isMainOrganizer || r.role !== "ORGANIZER") && (
                      <ActionButton disabled={pending} onClick={() => run(toggleIgnoreVotes, r.id)}>
                        {r.votesIgnored ? "Volver a contar sus votos" : "Anular sus votos"}
                      </ActionButton>
                    )}
                    {isMainOrganizer && r.role !== "ORGANIZER" && (
                      <ActionButton
                        disabled={pending}
                        onClick={() => run((s, id) => setRole(s, id, r.role === "ASSISTANT" ? "MEMBER" : "ASSISTANT"), r.id)}
                      >
                        {r.role === "ASSISTANT" ? "Sacar de ayudante" : "Hacer ayudante"}
                      </ActionButton>
                    )}
                    {r.hasPin && r.canManage && isMainOrganizer && (
                      <ActionButton disabled={pending} onClick={() => run(resetPin, r.id)}>
                        Resetear PIN
                      </ActionButton>
                    )}
                    {(isMainOrganizer || r.role !== "ORGANIZER") && (confirmId === r.id ? (
                      <ActionButton danger disabled={pending} onClick={() => run(removeMember, r.id)}>
                        ¿Seguro? Sacar
                      </ActionButton>
                    ) : (
                      <ActionButton danger disabled={pending} onClick={() => setConfirmId(r.id)}>
                        Sacar
                      </ActionButton>
                    ))}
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
            canAssign={isMainOrganizer}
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

function VotingSummary({ rows }: { rows: Row[] }) {
  const total = rows.length;
  if (total === 0) return null;
  const complete = rows.filter((r) => r.votesGiven >= total).length;
  const pendingVotes = rows.reduce((acc, r) => acc + Math.max(0, total - r.votesGiven), 0);
  const pct = (rows.reduce((acc, r) => acc + Math.min(r.votesGiven, total), 0) / (total * total)) * 100;
  const all = complete === total;
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-widest text-white/50">AVANCE DE LA VOTACIÓN</p>
          <p className="font-[family-name:var(--font-display)] text-4xl tracking-wide">
            {all ? "¡Votaron todos! 🏆" : `${complete} de ${total} votaron a todos`}
          </p>
          {!all && (
            <p className="text-sm text-white/60">
              Faltan {pendingVotes} {pendingVotes === 1 ? "voto" : "votos"} en total. Lo que vota cada uno sigue siendo anónimo.
            </p>
          )}
        </div>
        <span className="font-[family-name:var(--font-display)] text-5xl text-neon tabular-nums">{Math.round(pct)}%</span>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-neon"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 18 }}
        />
      </div>
    </motion.section>
  );
}

function VoteProgress({ given, total }: { given: number; total: number }) {
  const missing = Math.max(0, total - given);
  const done = missing === 0;
  return (
    <div className="flex w-full shrink-0 flex-col gap-1 sm:w-36" title={`Votó a ${given} de ${total}`}>
      <span className={`text-xs font-semibold ${done ? "text-neon" : given === 0 ? "text-red-300" : "text-amber-300"}`}>
        {done ? "✓ Votó a todos" : given === 0 ? `No votó (faltan ${missing})` : `Le ${missing === 1 ? "falta 1" : `faltan ${missing}`}`}
      </span>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className={`h-full rounded-full ${done ? "bg-neon" : given === 0 ? "bg-red-400" : "bg-amber-300"}`}
          initial={{ width: 0 }}
          animate={{ width: `${(Math.min(given, total) / total) * 100}%` }}
          transition={{ type: "spring", stiffness: 100, damping: 18 }}
        />
      </div>
    </div>
  );
}
