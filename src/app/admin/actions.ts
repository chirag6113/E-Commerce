"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { productInputSchema } from "@/domain/validation";
import { rupeesToPaise } from "@/domain/money";
import { getEnv } from "@/lib/env";
import { clientIp, endAdminSession, requireAdmin, startAdminSession } from "@/server/admin-session";
import { verifyPassword } from "@/server/auth";
import { rateLimit } from "@/server/rate-limit";
import { adminTransition, InvalidTransitionError, type AdminAction } from "@/server/orders";
import {
  archiveProduct,
  createProduct,
  deleteProduct,
  ProductInUseError,
  restoreProduct,
  SlugTakenError,
  updateProduct,
} from "@/server/admin-products";
import { ImageUploadError, saveProductImage } from "@/server/images";
import { addPincode, removePincode, setPincodeActive } from "@/server/admin-pincodes";
import { updateStoreSettings } from "@/server/settings";

export type FormState = { ok?: boolean; message?: string; fields?: Record<string, string> };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------- auth ---------- */

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  const limit = rateLimit(`admin-login:${ip}`, 5, 15 * 60_000);
  if (!limit.ok) return { message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterMs / 60_000)} minutes.` };
  const ok = await verifyPassword(str(fd, "password"), getEnv().ADMIN_PASSWORD_HASH);
  if (!ok) return { message: "That password is not correct." };
  await startAdminSession();
  redirect("/admin/orders");
}

export async function logout(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login");
}

/* ---------- orders ---------- */

const orderActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("pack") }),
  z.object({ type: z.literal("ship"), courierName: z.string(), trackingId: z.string().optional(), trackingUrl: z.string().optional() }),
  z.object({ type: z.literal("deliver") }),
  z.object({ type: z.literal("cancel"), reason: z.string().optional() }),
  z.object({ type: z.literal("cod_collected") }),
  z.object({ type: z.literal("refunded"), note: z.string().optional() }),
]);

export async function orderAction(orderId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = orderActionSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Unknown action." };
  try {
    await adminTransition(orderId, parsed.data as AdminAction);
  } catch (e) {
    if (e instanceof InvalidTransitionError) return { message: `${e.message}. Refresh the page to see its latest status.` };
    if (e instanceof Error && /courier|URL|url/.test(e.message)) return { message: e.message };
    console.error("[admin] order action failed", e);
    return { message: "Could not update the order. Please try again." };
  }
  if (parsed.data.type === "cancel") updateTag("catalog");
  refresh();
  return { ok: true, message: "Order updated." };
}

/* ---------- products ---------- */

function productFromForm(fd: FormData) {
  const rupees = (k: string) => {
    const n = Number(str(fd, k));
    return Number.isFinite(n) ? rupeesToPaise(n) : NaN;
  };
  return productInputSchema.safeParse({
    name: str(fd, "name"),
    slug: str(fd, "slug"),
    description: str(fd, "description"),
    sizeMl: Number(str(fd, "sizeMl")),
    mrpPaise: rupees("mrp"),
    pricePaise: rupees("price"),
    stock: Number(str(fd, "stock")),
    active: fd.get("active") === "on",
    accentColor: str(fd, "accentColor"),
    sortOrder: Number(str(fd, "sortOrder") || "0"),
  });
}

const FIELD_ALIAS: Record<string, string> = { mrpPaise: "mrp", pricePaise: "price" };

export async function saveProduct(productId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productFromForm(fd);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) {
      const k = String(i.path[0]);
      fields[FIELD_ALIAS[k] ?? k] ??= i.message.replace(/expected number, received NaN/i, "Enter a number");
    }
    return { message: "Please fix the highlighted fields.", fields };
  }

  let imageId: string | undefined;
  const image = fd.get("image");
  if (image instanceof File && image.size > 0) {
    try {
      imageId = await saveProductImage(image);
    } catch (e) {
      if (e instanceof ImageUploadError) return { message: e.message, fields: { image: e.message } };
      throw e;
    }
  }

  try {
    if (productId) {
      await updateProduct(productId, parsed.data, fd.get("removeImage") === "on" ? null : imageId);
    } else {
      await createProduct(parsed.data, imageId);
    }
  } catch (e) {
    if (e instanceof SlugTakenError) return { message: e.message, fields: { slug: e.message } };
    throw e;
  }
  updateTag("catalog");
  if (!productId) redirect("/admin/products?saved=1");
  return { ok: true, message: "Saved. The shop shows your changes now." };
}

export async function setProductArchived(productId: string, archived: boolean): Promise<void> {
  await requireAdmin();
  await (archived ? archiveProduct(productId) : restoreProduct(productId));
  updateTag("catalog");
}

export async function removeProduct(productId: string, _prev: FormState): Promise<FormState> {
  await requireAdmin();
  try {
    await deleteProduct(productId);
  } catch (e) {
    if (e instanceof ProductInUseError) return { message: e.message };
    throw e;
  }
  updateTag("catalog");
  redirect("/admin/products?deleted=1");
}

/* ---------- pincodes ---------- */

export async function addPincodeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  try {
    await addPincode(str(fd, "pincode"), str(fd, "area"));
  } catch (e) {
    return { message: e instanceof Error ? e.message : "Could not add pincode." };
  }
  refresh();
  return { ok: true, message: `Pincode ${str(fd, "pincode")} added.` };
}

export async function togglePincodeAction(pincode: string, active: boolean): Promise<void> {
  await requireAdmin();
  await setPincodeActive(pincode, active);
  refresh();
}

export async function removePincodeAction(pincode: string): Promise<void> {
  await requireAdmin();
  await removePincode(pincode);
  refresh();
}

/* ---------- settings ---------- */

const settingsSchema = z
  .object({
    min_order: z.coerce.number().min(0).max(100000),
    delivery_fee: z.coerce.number().min(0).max(10000),
    free_delivery_threshold: z.coerce.number().min(0).max(1000000),
    cod_enabled: z.boolean(),
    store_phone: z.union([z.literal(""), z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number")]),
    store_email: z.union([z.literal(""), z.email("Enter a valid email")]),
    fssai_number: z.union([z.literal(""), z.string().regex(/^\d{14}$/, "FSSAI licence numbers have 14 digits")]),
  });

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse({
    min_order: str(fd, "min_order"),
    delivery_fee: str(fd, "delivery_fee"),
    free_delivery_threshold: str(fd, "free_delivery_threshold"),
    cod_enabled: fd.get("cod_enabled") === "on",
    store_phone: str(fd, "store_phone"),
    store_email: str(fd, "store_email"),
    fssai_number: str(fd, "fssai_number").replace(/\s/g, ""),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { message: "Please fix the highlighted fields.", fields };
  }
  const d = parsed.data;
  await updateStoreSettings({
    min_order_paise: String(rupeesToPaise(d.min_order)),
    delivery_fee_paise: String(rupeesToPaise(d.delivery_fee)),
    free_delivery_threshold_paise: String(rupeesToPaise(d.free_delivery_threshold)),
    cod_enabled: String(d.cod_enabled),
    store_phone: d.store_phone,
    store_email: d.store_email,
    fssai_number: d.fssai_number,
  });
  updateTag("settings");
  return { ok: true, message: "Settings saved." };
}
