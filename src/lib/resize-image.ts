// Achica la imagen en el navegador antes de subirla (fotos de celular de 5+ MB).
export async function resizeImage(file: File, max = 900): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Elegí una imagen.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file; // formato que el navegador no decodifica (ej. HEIC): lo procesa el servidor
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.85));
  return blob ? new File([blob], "foto.webp", { type: "image/webp" }) : file;
}
