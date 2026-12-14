import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, closeDb } from "@/db/client";
import { productImages, products } from "@/db/schema";
import {
  archiveProduct,
  createProduct,
  deleteProduct,
  listAdminProducts,
  ProductInUseError,
  restoreProduct,
  SlugTakenError,
  updateProduct,
} from "@/server/admin-products";
import { ImageUploadError, saveProductImage } from "@/server/images";
import { listAdminOrders, getAdminOrder } from "@/server/admin-orders";
import { addPincode, listPincodes, removePincode, setPincodeActive } from "@/server/admin-pincodes";
import { createOrder } from "@/server/orders";
import { listCatalog } from "@/server/catalog";
import { resetTestDb } from "../helpers/db";

const kokum = {
  name: "Kokum",
  slug: "kokum",
  description: "Tangy kokum sherbet.",
  sizeMl: 200,
  mrpPaise: 9900,
  pricePaise: 9900,
  stock: 30,
  active: true,
  accentColor: "#7a1f4b",
  sortOrder: 80,
};

const fileOf = async (buf: Buffer, type: string) => new File([new Uint8Array(buf)], "upload", { type });

beforeEach(resetTestDb);
afterAll(closeDb);

describe("admin products", () => {
  it("creates a product that appears on the storefront", async () => {
    const p = await createProduct(kokum);
    expect((await listCatalog()).map((c) => c.slug)).toContain("kokum");
    expect(p.slug).toBe("kokum");
  });

  it("rejects a duplicate slug", async () => {
    await expect(createProduct({ ...kokum, slug: "mango" })).rejects.toBeInstanceOf(SlugTakenError);
  });

  it("rejects a price above MRP even if validation is bypassed", async () => {
    await expect(createProduct({ ...kokum, pricePaise: 10000 })).rejects.toThrow();
  });

  it("updates price and stock", async () => {
    const p = await createProduct(kokum);
    await updateProduct(p.id, { ...kokum, pricePaise: 8900, stock: 5 });
    const [row] = await getDb().select().from(products).where(eq(products.id, p.id));
    expect(row).toMatchObject({ pricePaise: 8900, stock: 5 });
  });

  it("deletes a product with no orders, refuses one that has orders, and archives it instead", async () => {
    const p = await createProduct(kokum);
    await deleteProduct(p.id);
    expect(await getDb().select().from(products).where(eq(products.id, p.id))).toHaveLength(0);

    const [mango] = await getDb().select().from(products).where(eq(products.slug, "mango"));
    await createOrder(
      { customerName: "A B", phone: "9876543210", addressLine1: "12 Some Road", addressLine2: "", landmark: "", pincode: "390007", paymentMethod: "COD", items: [{ productId: mango.id, qty: 3 }] },
      async () => ({ id: "x", amountPaise: 0 }),
    );
    await expect(deleteProduct(mango.id)).rejects.toBeInstanceOf(ProductInUseError);
    await archiveProduct(mango.id);
    expect((await listCatalog()).map((c) => c.slug)).not.toContain("mango");
    expect((await listAdminProducts()).find((x) => x.id === mango.id)?.archivedAt).toBeTruthy();
    await restoreProduct(mango.id);
    expect((await listCatalog()).map((c) => c.slug)).toContain("mango");
  });
});

describe("saveProductImage", () => {
  it("stores a resized WebP and returns its id", async () => {
    const png = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#f28c28" } }).png().toBuffer();
    const id = await saveProductImage(await fileOf(png, "image/png"));
    const [img] = await getDb().select().from(productImages).where(eq(productImages.id, id));
    expect(img.mime).toBe("image/webp");
    expect(img.width).toBeLessThanOrEqual(1000);
    expect(img.height).toBeLessThanOrEqual(1000);
  });

  it("rejects non-images even when the browser claims image/png", async () => {
    await expect(saveProductImage(await fileOf(Buffer.from("<script>alert(1)</script>"), "image/png"))).rejects.toBeInstanceOf(ImageUploadError);
  });

  it("rejects unsupported types and files over 5 MB", async () => {
    await expect(saveProductImage(await fileOf(Buffer.from("GIF89a"), "image/gif"))).rejects.toThrow(/JPG, PNG or WebP/);
    await expect(saveProductImage(await fileOf(Buffer.alloc(5 * 1024 * 1024 + 1), "image/jpeg"))).rejects.toThrow(/5 MB/);
  });
});

describe("admin orders", () => {
  it("lists newest first, filters by status, and searches by phone or order number", async () => {
    const [mango] = await getDb().select().from(products).where(eq(products.slug, "mango"));
    const base = { customerName: "A B", addressLine1: "12 Some Road", addressLine2: "", landmark: "", pincode: "390007", paymentMethod: "COD" as const, items: [{ productId: mango.id, qty: 3 }] };
    const gw = async () => ({ id: "x", amountPaise: 0 });
    const a = await createOrder({ ...base, phone: "9876543210" }, gw);
    const b = await createOrder({ ...base, phone: "9123456780" }, gw);
    const all = await listAdminOrders({});
    expect(all.total).toBe(2);
    expect(all.rows[0].orderNumber).toBe(b.order.orderNumber);
    expect((await listAdminOrders({ q: "91234" })).rows.map((r) => r.orderNumber)).toEqual([b.order.orderNumber]);
    expect((await listAdminOrders({ q: a.order.orderNumber.toLowerCase() })).total).toBe(1);
    expect((await listAdminOrders({ status: "SHIPPED" })).total).toBe(0);
    const detail = await getAdminOrder(a.order.id);
    expect(detail?.items).toHaveLength(1);
    expect(detail?.events[0].type).toBe("PLACED");
  });
});

describe("admin pincodes", () => {
  it("adds, toggles and removes pincodes", async () => {
    await addPincode("391410", "Bajwa");
    expect((await listPincodes()).find((p) => p.pincode === "391410")).toMatchObject({ area: "Bajwa", active: true });
    await setPincodeActive("391410", false);
    expect((await listPincodes()).find((p) => p.pincode === "391410")?.active).toBe(false);
    await removePincode("391410");
    expect((await listPincodes()).find((p) => p.pincode === "391410")).toBeUndefined();
    await expect(addPincode("39141", "")).rejects.toThrow(/6-digit/);
  });
});
