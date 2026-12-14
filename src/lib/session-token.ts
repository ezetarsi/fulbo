// Firma y verificación del token de sesión. Sin dependencias de Next para poder usarse en proxy.ts.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "sebigol_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error("SESSION_SECRET no está configurado o tiene menos de 32 caracteres");
  }
  return new TextEncoder().encode(s);
}

export async function signSession(personId: string) {
  return new SignJWT({ pid: personId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload.pid === "string" ? payload.pid : null;
  } catch {
    return null;
  }
}
