import type { NextConfig } from "next";
import { readFileSync } from "node:fs";

// `git archive` reemplaza $Format:%h$ en VERSION por el commit (ver .gitattributes).
// Así cada deploy tiene su id: las pestañas viejas se recargan solas en vez de mandar acciones que ya no existen.
function appVersion() {
  try {
    const v = readFileSync(new URL("./VERSION", import.meta.url), "utf8").trim();
    if (/^[0-9a-f]{7,40}$/.test(v)) return v;
  } catch {}
  return "dev";
}
const version = process.env.NEXT_DEPLOYMENT_ID || appVersion();

const nextConfig: NextConfig = {
  /* config options here */
  deploymentId: version === "dev" ? undefined : version,
  env: { APP_VERSION: version },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Las fotos se achican en el navegador antes de subir, pero dejamos margen.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
