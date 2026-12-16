import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";

// El APK no va en el repo: lo genera GitHub Actions y se copia al server (ver android/README.md).
const APK_PATH = process.env.APK_PATH || "/mnt/datos/fulbo/apk/fulbo.apk";

export async function GET() {
  try {
    const info = await stat(APK_PATH);
    const stream = Readable.toWeb(createReadStream(APK_PATH)) as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="fulbo.apk"',
        "Content-Length": String(info.size),
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response("Todavía no hay APK publicado.", { status: 404 });
  }
}
