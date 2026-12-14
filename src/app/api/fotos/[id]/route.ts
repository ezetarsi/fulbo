import { NextResponse, type NextRequest } from "next/server";
import { getSessionPersonId } from "@/lib/session";
import { readPlayerPhoto } from "@/lib/photos";

// Fotos de jugadores: solo para usuarios logueados. La URL lleva ?v= así que se puede cachear fuerte.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/fotos/[id]">) {
  if (!(await getSessionPersonId())) return new NextResponse(null, { status: 401 });
  const { id } = await ctx.params;
  const data = /^[a-z0-9]+$/i.test(id) ? await readPlayerPhoto(id) : null;
  if (!data) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
