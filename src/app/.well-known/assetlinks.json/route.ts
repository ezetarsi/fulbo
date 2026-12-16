// Digital Asset Links: le dice a Android que la app "ar.com.ezetarsi.fulbo" es dueña de este dominio,
// así la TWA se abre a pantalla completa (sin barra de dirección).
// La huella es la del certificado con que se firma el APK (ver android/README.md).
const PACKAGE = "ar.com.ezetarsi.fulbo";
const FINGERPRINTS = [
  "47:99:E4:81:C4:F6:35:4F:D3:3B:7C:DE:5A:27:48:DC:94:2C:AA:C6:F9:62:B7:93:52:C6:EE:36:6F:A3:5B:CD",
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
