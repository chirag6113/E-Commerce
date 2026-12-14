import { z } from "zod";

export const MAX_QTY_PER_PRODUCT = 24;

export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"));

export const pincodeSchema = z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode");

const text = (max: number) => z.string().trim().max(max);

export const checkoutSchema = z.object({
  items: z
    .array(z.object({ productId: z.uuid(), qty: z.number().int().min(1).max(MAX_QTY_PER_PRODUCT) }))
    .min(1, "Your cart is empty")
    .max(50),
  customerName: text(80).min(2, "Enter your name"),
  phone: phoneSchema,
  addressLine1: text(160).min(5, "Enter your house / flat and street"),
  addressLine2: text(160).default(""),
  landmark: text(120).default(""),
  pincode: pincodeSchema,
  paymentMethod: z.enum(["COD", "ONLINE"]),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const productInputSchema = z
  .object({
    name: text(80).min(2, "Name is too short"),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes"),
    description: text(600).default(""),
    sizeMl: z.number().int().min(1).max(5000),
    mrpPaise: z.number().int().min(100, "MRP must be at least ₹1"),
    pricePaise: z.number().int().min(100, "Price must be at least ₹1"),
    stock: z.number().int().min(0).max(100000),
    active: z.boolean(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #f28c28"),
    sortOrder: z.number().int().min(0).max(100000),
  })
  .refine((p) => p.pricePaise <= p.mrpPaise, {
    path: ["pricePaise"],
    message: "Selling price cannot be more than MRP",
  });
export type ProductInput = z.infer<typeof productInputSchema>;

export const shipSchema = z.object({
  courierName: text(60).min(2, "Enter the courier name"),
  trackingId: text(80).default(""),
  trackingUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).default(""),
});
