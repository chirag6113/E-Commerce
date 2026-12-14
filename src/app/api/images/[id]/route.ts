import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { productImages } from "@/db/schema";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return new Response("Not found", { status: 404 });
  const [img] = await getDb().select().from(productImages).where(eq(productImages.id, id.data));
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.mime,
      "Content-Length": String(img.data.length),
      // Image ids are immutable: a new upload gets a new id.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
