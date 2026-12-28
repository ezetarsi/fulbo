import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-token";

// Chequeo optimista: si no hay cookie de sesión, mandamos al login.
// La validación real (firma y pertenencia) se hace en el servidor en cada página.
export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = request.nextUrl.pathname.startsWith("/login");
  if (!hasSession && !isLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

// api/videos queda afuera para no cargar en memoria cada parte del video: esas rutas validan la sesión ellas mismas.
export const config = {
  matcher: ["/((?!api/version|api/push|api/videos|sw\\.js|manifest\\.webmanifest|\\.well-known|descargar|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
