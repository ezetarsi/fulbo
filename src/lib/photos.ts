import "server-only";
import path from "node:path";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";

const MAX_BYTES = 4 * 1024 * 1024;
const SIZE = 512;

export function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || "./uploads");
}

function photoPath(personId: string) {
  if (!/^[a-z0-9]+$/i.test(personId)) throw new Error("id inválido");
  return path.join(uploadDir(), "fotos", `${personId}.webp`);
}

/** Valida, recorta cuadrado (centrado en la cara/zona de interés) y guarda en webp. Devuelve la URL pública versionada. */
export async function savePlayerPhoto(personId: string, file: File) {
  if (file.size === 0) throw new Error("La foto está vacía.");
  if (file.size > MAX_BYTES) throw new Error("La foto pesa más de 4 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  let output: Buffer;
  try {
    output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(SIZE, SIZE, { fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new Error("No pude leer la imagen. Probá con un JPG o PNG.");
  }
  const target = photoPath(personId);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, output);
  return `/api/fotos/${personId}?v=${Date.now().toString(36)}`;
}

export async function deletePlayerPhoto(personId: string) {
  await rm(photoPath(personId), { force: true });
}

export async function readPlayerPhoto(personId: string) {
  try {
    return await readFile(photoPath(personId));
  } catch {
    return null;
  }
}
