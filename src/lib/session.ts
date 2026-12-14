import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session-token";

export async function createSession(personId: string) {
  const token = await signSession(personId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE !== "false",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}

export async function getSessionPersonId() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
