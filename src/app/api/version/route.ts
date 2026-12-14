// Versión del build que está corriendo: la usa VersionWatcher para detectar deploys nuevos.
export function GET() {
  return Response.json({ version: process.env.APP_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
