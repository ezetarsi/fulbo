"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { checkDni, login, register, setPin } from "@/app/actions/auth";
import { PinInput } from "@/components/pin-input";
import { Logo } from "@/components/logo";

type Step =
  | { kind: "dni" }
  | { kind: "register"; idKind: "dni" | "phone" }
  | { kind: "blocked"; message: string }
  | { kind: "enter_pin"; name: string }
  | { kind: "set_pin"; name: string }
  | { kind: "welcome"; name: string };

const slide = {
  initial: { opacity: 0, x: 40, filter: "blur(6px)" },
  animate: { opacity: 1, x: 0, filter: "blur(0px)" },
  exit: { opacity: 0, x: -40, filter: "blur(6px)" },
  transition: { type: "spring" as const, stiffness: 260, damping: 26 },
};

export function LoginFlow() {
  const [step, setStep] = useState<Step>({ kind: "dni" });
  const [dni, setDni] = useState("");
  const [pin, setPinValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [pending, startTransition] = useTransition();

  function fail(message: string) {
    setError(message);
    setShake((s) => s + 1);
  }

  function submitDni(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await checkDni(dni);
      if (res.status === "invalid") return fail(res.message);
      setPinValue("");
      setConfirm("");
      if (res.status === "blocked") return setStep({ kind: "blocked", message: res.message });
      if (res.status === "register") return setStep({ kind: "register", idKind: res.kind });
      setStep(res.status === "enter_pin" ? { kind: "enter_pin", name: res.name } : { kind: "set_pin", name: res.name });
    });
  }

  function done(name: string) {
    setStep({ kind: "welcome", name });
    // Navegación completa: descarta el estado del login para que al salir arranque de cero.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    setTimeout(() => window.location.assign("/"), 1100);
  }

  function submitLogin(value = pin) {
    if (step.kind !== "enter_pin" || value.length !== 4) return;
    const name = step.name;
    setError(null);
    startTransition(async () => {
      const res = await login(dni, value);
      if (!res.ok) {
        setPinValue("");
        return fail(res.message);
      }
      done(name);
    });
  }

  function submitSetPin(value = confirm) {
    if (step.kind !== "set_pin" || pin.length !== 4 || value.length !== 4) return;
    const name = step.name;
    setError(null);
    startTransition(async () => {
      const res = await setPin(dni, pin, value);
      if (!res.ok) {
        setConfirm("");
        return fail(res.message);
      }
      done(name);
    });
  }

  function submitRegister(value = confirm) {
    if (step.kind !== "register" || name.trim().length < 2 || pin.length !== 4 || value.length !== 4) return;
    setError(null);
    startTransition(async () => {
      const res = await register(dni, name, pin, value);
      if (!res.ok) {
        setConfirm("");
        return fail(res.message);
      }
      done(name.trim().split(/\s+/)[0] ?? name);
    });
  }

  function back() {
    setError(null);
    setStep({ kind: "dni" });
  }

  return (
    <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-between gap-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 14 }}
        className="flex flex-col items-center rounded-3xl bg-pitch-950/40 px-6 py-3 backdrop-blur-sm"
      >
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          className="mb-3 text-5xl"
          aria-hidden
        >
          ⚽
        </motion.div>
        <Logo className="text-6xl" />
        <p className="mt-1 text-sm text-emerald-100/60">Cartas, votos y equipos parejos</p>
      </motion.div>

      <motion.div
        key={shake}
        animate={shake ? { x: [0, -12, 12, -8, 8, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="glass mb-2 w-full overflow-hidden rounded-3xl bg-pitch-950/80 p-6 shadow-2xl sm:mb-6"
      >
        <AnimatePresence mode="wait" initial={false}>
          {step.kind === "dni" && (
            <motion.form key="dni" {...slide} onSubmit={submitDni} className="flex flex-col gap-4">
              <label htmlFor="dni" className="text-sm font-medium text-emerald-100/80">
                Ingresá tu DNI o celular
              </label>
              <input
                id="dni"
                inputMode="numeric"
                autoComplete="username"
                autoFocus
                placeholder="DNI o 11 5555 6666"
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, "").slice(0, 13))}
                className="glass rounded-2xl px-5 py-4 text-center text-2xl font-bold tracking-[0.2em] text-white outline-none transition placeholder:text-white/20 focus:border-neon focus:shadow-[0_0_0_4px_rgba(57,255,136,0.2)]"
              />
              <PrimaryButton pending={pending} disabled={dni.length < 6}>
                Entrar a la cancha
              </PrimaryButton>
              <p className="text-center text-xs text-emerald-100/50">¿Primera vez? Poné tu DNI o celular y creás tu cuenta en un paso.</p>
            </motion.form>
          )}

          {step.kind === "blocked" && (
            <motion.div key="blocked" {...slide} className="flex flex-col items-center gap-4 text-center">
              <span className="text-5xl" aria-hidden>
                🟨
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">Falta un paso</h2>
              <p className="text-sm text-emerald-100/70">{step.message}</p>
              <SecondaryButton onClick={back}>Volver</SecondaryButton>
            </motion.div>
          )}

          {step.kind === "register" && (
            <motion.div key="register" {...slide} className="flex flex-col gap-5 text-center">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">¡Sumate a Fulbo!</h2>
                <p className="mt-1 text-sm text-emerald-100/70">
                  No hay ninguna cuenta con ese {step.idKind === "dni" ? "DNI" : "celular"}. Creala ahora.
                </p>
              </div>
              <input
                aria-label="Nombre y apellido"
                placeholder="Nombre y apellido"
                autoComplete="name"
                autoFocus
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                className="glass rounded-2xl px-5 py-3.5 text-center text-lg font-semibold text-white outline-none transition placeholder:text-white/30 focus:border-neon"
              />
              <AnimatePresence>
                {name.trim().length >= 2 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col gap-2"
                  >
                    <span className="text-sm text-emerald-100/70">Elegí un PIN de 4 números</span>
                    <PinInput label="PIN nuevo" value={pin} onChange={setPinValue} />
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {name.trim().length >= 2 && pin.length === 4 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col gap-2"
                  >
                    <span className="text-sm text-emerald-100/70">Repetilo</span>
                    <PinInput label="Repetir PIN" value={confirm} onChange={setConfirm} onComplete={submitRegister} autoFocus />
                  </motion.div>
                )}
              </AnimatePresence>
              <PrimaryButton
                pending={pending}
                disabled={name.trim().length < 2 || pin.length !== 4 || confirm.length !== 4}
                onClick={() => submitRegister()}
              >
                Crear cuenta y entrar
              </PrimaryButton>
              <SecondaryButton onClick={back}>Volver</SecondaryButton>
            </motion.div>
          )}

          {step.kind === "enter_pin" && (
            <motion.div key="pin" {...slide} className="flex flex-col gap-5 text-center">
              <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">¡Hola, {step.name}!</h2>
              <PinInput label="Tu PIN" value={pin} onChange={setPinValue} onComplete={submitLogin} autoFocus />
              <PrimaryButton pending={pending} disabled={pin.length !== 4} onClick={() => submitLogin()}>
                Ingresar
              </PrimaryButton>
              <SecondaryButton onClick={back}>No soy yo</SecondaryButton>
              <p className="text-xs text-emerald-100/50">¿Te olvidaste el PIN? Pedile al organizador que te dio de alta o al administrador de Fulbo.</p>
            </motion.div>
          )}

          {step.kind === "set_pin" && (
            <motion.div key="set" {...slide} className="flex flex-col gap-5 text-center">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-wide">¡Bienvenido, {step.name}!</h2>
                <p className="mt-1 text-sm text-emerald-100/70">Es tu primera vez. Elegí un PIN de 4 números.</p>
              </div>
              <PinInput label="PIN nuevo" value={pin} onChange={setPinValue} autoFocus />
              <AnimatePresence>
                {pin.length === 4 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col gap-2"
                  >
                    <span className="text-sm text-emerald-100/70">Repetilo</span>
                    <PinInput label="Repetir PIN" value={confirm} onChange={setConfirm} onComplete={submitSetPin} autoFocus />
                  </motion.div>
                )}
              </AnimatePresence>
              <PrimaryButton
                pending={pending}
                disabled={pin.length !== 4 || confirm.length !== 4}
                onClick={() => submitSetPin()}
              >
                Guardar PIN y entrar
              </PrimaryButton>
              <SecondaryButton onClick={back}>Volver</SecondaryButton>
            </motion.div>
          )}

          {step.kind === "welcome" && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 12 }}
              className="flex flex-col items-center gap-3 py-6 text-center"
            >
              <motion.span
                className="text-6xl"
                animate={{ y: [0, -30, 0], rotate: [0, 180, 360] }}
                transition={{ duration: 0.9 }}
                aria-hidden
              >
                ⚽
              </motion.span>
              <h2 className="text-shine font-[family-name:var(--font-display)] text-5xl tracking-wide">¡GOLAZO!</h2>
              <p className="text-emerald-100/70">Entrando, {step.name}…</p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 rounded-xl bg-red-500/15 px-3 py-2 text-center text-sm text-red-200"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

function PrimaryButton({
  children,
  pending,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  pending?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <motion.button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={disabled || pending}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className="relative overflow-hidden rounded-2xl bg-neon px-5 py-4 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] transition disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending ? (
        <motion.span
          className="inline-block"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          aria-label="Cargando"
        >
          ⚽
        </motion.span>
      ) : (
        children
      )}
    </motion.button>
  );
}

function SecondaryButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-sm text-emerald-100/60 underline-offset-4 hover:text-white hover:underline">
      {children}
    </button>
  );
}
