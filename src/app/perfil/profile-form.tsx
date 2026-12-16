"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "@/components/avatar";
import { MyPhoto } from "@/components/my-photo";
import { PinInput } from "@/components/pin-input";
import { callAction } from "@/lib/call-action";
import { changePin, updateProfile, type ProfileFields, type ProfileResult } from "@/app/actions/profile";

type Person = { name: string; nickname: string | null; dni: string | null; email: string | null; phone: string | null; photoUrl: string | null };

const input = "w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon";

export function ProfileForm({ person }: { person: Person }) {
  const [fields, setFields] = useState<ProfileFields>({
    name: person.name,
    nickname: person.nickname ?? "",
    dni: person.dni ?? "",
    email: person.email ?? "",
    phone: person.phone ?? "",
  });
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (k: keyof ProfileFields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFields((f) => ({ ...f, [k]: e.target.value }));
    setResult(null);
  };

  function save(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => setResult(await callAction(() => updateProfile(fields))));
  }

  return (
    <div className="flex flex-col gap-6">
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass flex items-center gap-5 rounded-3xl p-5">
        <Avatar name={person.name} photoUrl={person.photoUrl} size={84} className="!ring-4 !ring-neon/40" />
        <div className="flex flex-col items-start gap-1">
          <p className="font-semibold">Tu foto</p>
          <p className="text-sm text-white/50">Se ve en tu carta.</p>
          <MyPhoto name={person.name} photoUrl={person.photoUrl} variant="link" />
        </div>
      </motion.section>

      <motion.form
        onSubmit={save}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass flex flex-col gap-4 rounded-3xl p-6"
      >
        <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">Mis datos</h2>
        <Field label="Nombre y apellido">
          <input value={fields.name} onChange={set("name")} maxLength={60} autoComplete="name" className={input} />
        </Field>
        <Field label="Apodo" hint="Es lo que sale en tu carta. Opcional.">
          <input value={fields.nickname} onChange={set("nickname")} maxLength={16} className={input} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="DNI" hint="Entrás con tu DNI o con tu celular.">
            <input value={fields.dni} onChange={set("dni")} inputMode="numeric" maxLength={10} className={input} />
          </Field>
          <Field label="Celular" hint="Con característica y sin el 15, ej: 11 5555 6666.">
            <input value={fields.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" maxLength={20} className={input} />
          </Field>
        </div>
        <Field label="Correo" hint="Opcional.">
          <input value={fields.email} onChange={set("email")} type="email" autoComplete="email" maxLength={120} className={input} />
        </Field>
        <Feedback result={result} />
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={pending}
          className="rounded-2xl bg-neon px-5 py-3.5 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-50"
        >
          {pending ? "Guardando…" : "Guardar datos"}
        </motion.button>
      </motion.form>

      <PinSection />
    </div>
  );
}

function PinSection() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [pins, setPins] = useState(["", "", ""]);
  const [cur, setCur] = useState("");
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [pending, startTransition] = useTransition();
  const labels = ["Tu PIN actual", "PIN nuevo", "Repetí el PIN nuevo"];

  function reset() {
    setStep(0);
    setPins(["", "", ""]);
    setCur("");
  }

  function onComplete(value: string) {
    const next = [...pins];
    next[step] = value;
    setPins(next);
    setResult(null);
    setCur("");
    if (step < 2) return setStep((s) => (s + 1) as 0 | 1 | 2);
    startTransition(async () => {
      const res = await callAction(() => changePin(next[0]!, next[1]!, next[2]!));
      setResult(res);
      reset();
      if (res.ok) setOpen(false);
    });
  }

  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass rounded-3xl p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">PIN</h2>
          <p className="text-sm text-white/50">Los 4 números con los que entrás.</p>
        </div>
        {!open && (
          <button
            onClick={() => {
              reset();
              setResult(null);
              setOpen(true);
            }}
            className="rounded-2xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15"
          >
            Cambiar PIN
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex flex-col items-center gap-3 pt-5">
              <motion.p key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="font-semibold">
                {pending ? "Guardando…" : labels[step]}
              </motion.p>
              <PinInput key={step} value={cur} onChange={setCur} onComplete={onComplete} autoFocus label={labels[step]!} />
              <button onClick={() => setOpen(false)} className="text-sm text-white/50 hover:text-white">
                Cancelar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-3">
        <Feedback result={result} />
      </div>
    </motion.section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      {children}
      {hint && <span className="text-xs text-white/40">{hint}</span>}
    </label>
  );
}

function Feedback({ result }: { result: ProfileResult | null }) {
  return (
    <AnimatePresence>
      {result && (
        <motion.p
          role={result.ok ? "status" : "alert"}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`rounded-xl px-3 py-2 text-sm ${result.ok ? "bg-neon/15 text-neon" : "bg-red-500/15 text-red-200"}`}
        >
          {result.message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
