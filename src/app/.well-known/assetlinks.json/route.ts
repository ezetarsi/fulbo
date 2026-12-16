// Digital Asset Links: le dice a Android que la app "ar.com.ezetarsi.fulbo" es dueña de este dominio,
// así la TWA se abre a pantalla completa (sin barra de dirección).
// La huella es la del certificado con que se firma el APK (ver android/README.md).
const PACKAGE = "ar.com.ezetarsi.fulbo";
const FINGERPRINTS = [
  "FB:46:D4:1C:91:9E:A9:82:14:F4:14:ED:87:C0:3A:BD:17:14:45:FB:10:E1:2E:BE:07:22:93:95:31:83:2F:3E",
  // Si se publica en Google Play con firma de Play, agregar acá la huella de "App signing key".
  ...(process.env.ANDROID_EXTRA_SHA256 ?? "").split(",").map((s) => s.trim()).filter(Boolean),
];

export function GET() {
  return Response.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: PACKAGE, sha256_cert_fingerprints: FINGERPRINTS },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
