import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { products, serviceablePincodes } from "@/db/schema";
import type { QuoteProduct } from "@/domain/quote";

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  sizeMl: number;
  mrpPaise: number;
  pricePaise: number;
  inStock: boolean;
  stock: number;
  imageId: string | null;
  accentColor: string;
};

/** Products visible on the storefront, in admin-defined order. */
export async function listCatalog(): Promise<CatalogProduct[]> {
  const rows = await getDb()
    .select()
    .from(products)
    .where(and(eq(products.active, true), isNull(products.archivedAt)))
    .orderBy(asc(products.sortOrder), asc(products.name));
  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    sizeMl: p.sizeMl,
    mrpPaise: p.mrpPaise,
    pricePaise: p.pricePaise,
    inStock: p.stock > 0,
    stock: p.stock,
    imageId: p.imageId,
    accentColor: p.accentColor,
  }));
}

export async function quoteProducts(ids: string[]): Promise<QuoteProduct[]> {
  if (ids.length === 0) return [];
  const rows = await getDb().select().from(products).where(inArray(products.id, ids));
  return rows.map((p) => ({ ...p, active: p.active && !p.archivedAt }));
}

export async function isPincodeServiceable(pincode: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ pincode: serviceablePincodes.pincode })
    .from(serviceablePincodes)
    .where(and(eq(serviceablePincodes.pincode, pincode), eq(serviceablePincodes.active, true)));
  return Boolean(row);
}
