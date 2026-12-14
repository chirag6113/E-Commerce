import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { orderItems, products, type Product } from "@/db/schema";
import type { ProductInput } from "@/domain/validation";

export class SlugTakenError extends Error {
  constructor() {
    super("Another product already uses this web address (slug)");
    this.name = "SlugTakenError";
  }
}

export class ProductInUseError extends Error {
  constructor() {
    super("This product has orders, so it can't be deleted. Archive it instead.");
    this.name = "ProductInUseError";
  }
}

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" && e !== null && ((e as { code?: string }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505");

export async function listAdminProducts(): Promise<Product[]> {
  return getDb().select().from(products).orderBy(sql`${products.archivedAt} is not null`, asc(products.sortOrder), asc(products.name));
}

export async function getAdminProduct(id: string): Promise<Product | null> {
  const [p] = await getDb().select().from(products).where(eq(products.id, id));
  return p ?? null;
}

export async function createProduct(input: ProductInput, imageId?: string | null): Promise<Product> {
  try {
    const [p] = await getDb()
      .insert(products)
      .values({ ...input, imageId: imageId ?? null })
      .returning();
    return p;
  } catch (e) {
    if (isUniqueViolation(e)) throw new SlugTakenError();
    throw e;
  }
}

export async function updateProduct(id: string, input: ProductInput, imageId?: string | null): Promise<void> {
  try {
    await getDb()
      .update(products)
      .set({ ...input, ...(imageId !== undefined ? { imageId } : {}), updatedAt: new Date() })
      .where(eq(products.id, id));
  } catch (e) {
    if (isUniqueViolation(e)) throw new SlugTakenError();
    throw e;
  }
}

export async function archiveProduct(id: string): Promise<void> {
  await getDb().update(products).set({ archivedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(products.id, id));
}

export async function restoreProduct(id: string): Promise<void> {
  await getDb().update(products).set({ archivedAt: null, active: true, updatedAt: new Date() }).where(eq(products.id, id));
}

export async function deleteProduct(id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [used] = await tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.productId, id)).limit(1);
    if (used) throw new ProductInUseError();
    await tx.delete(products).where(eq(products.id, id));
  });
}
