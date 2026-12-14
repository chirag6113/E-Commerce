import sharp from "sharp";
import { getDb } from "@/db/client";
import { productImages } from "@/db/schema";

export class ImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageUploadError";
  }
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

/** Validates by decoding (not by trusting the browser's type), resizes, stores as WebP. */
export async function saveProductImage(file: File): Promise<string> {
  if (!ALLOWED.has(file.type)) throw new ImageUploadError("Upload a JPG, PNG or WebP image.");
  if (file.size > MAX_BYTES) throw new ImageUploadError("Image must be 5 MB or smaller.");

  const input = Buffer.from(await file.arrayBuffer());
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new ImageUploadError("That file isn't a readable image.");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw new ImageUploadError("Upload a JPG, PNG or WebP image.");

  const { data, info } = await sharp(input, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const [row] = await getDb()
    .insert(productImages)
    .values({ mime: "image/webp", data, width: info.width, height: info.height })
    .returning({ id: productImages.id });
  return row.id;
}
