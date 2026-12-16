import "server-only";
import QRCode from "qrcode";

export const APK_URL = "https://fulbo.ezetarsi.com.ar/descargar/fulbo.apk";

/** QR (SVG) que al escanearlo con el celu baja el APK directo. */
export function apkQrSvg() {
  return QRCode.toString(APK_URL, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#04110b", light: "#ffffff" },
  });
}
