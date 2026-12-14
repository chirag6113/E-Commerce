import { describe, expect, it } from "vitest";
import { formatINR } from "@/domain/money";
import { computeQuote, type QuoteProduct, type PricingSettings } from "@/domain/quote";
import { canTransition } from "@/domain/order-status";
import { checkoutSchema, productInputSchema, phoneSchema, pincodeSchema } from "@/domain/validation";

const settings: PricingSettings = {
  minOrderPaise: 29900,
  deliveryFeePaise: 4000,
  freeDeliveryThresholdPaise: 49900,
  maxQtyPerProduct: 24,
};

const p = (id: string, pricePaise: number, stock = 50, active = true): QuoteProduct => ({
  id,
  name: id,
  sizeMl: 200,
  pricePaise,
  stock,
  active,
});

const catalogue = [p("orange", 12900), p("pomegranate", 16900), p("coconut", 8900), p("mango", 11900), p("gone", 10000, 0), p("hidden", 10000, 50, false)];

describe("formatINR", () => {
  it("formats whole rupees without decimals", () => expect(formatINR(12900)).toBe("₹129"));
  it("keeps paise when present", () => expect(formatINR(12950)).toBe("₹129.50"));
  it("groups thousands Indian-style", () => expect(formatINR(12345600)).toBe("₹1,23,456"));
});

describe("computeQuote", () => {
  it("charges ₹40 delivery at exactly the ₹299 minimum", () => {
    // 1 orange 129 + 1 pomegranate 169 = 298 → below; add coconut variant to reach 299 exactly via custom product
    const q = computeQuote([{ productId: "x", qty: 1 }], [p("x", 29900)], settings);
    expect(q).toMatchObject({ ok: true, subtotalPaise: 29900, deliveryFeePaise: 4000, totalPaise: 33900 });
  });

  it("gives free delivery at ₹499 and above", () => {
    const q = computeQuote([{ productId: "x", qty: 1 }], [p("x", 49900)], settings);
    expect(q).toMatchObject({ ok: true, deliveryFeePaise: 0, totalPaise: 49900 });
  });

  it("rejects orders below ₹299", () => {
    const q = computeQuote([{ productId: "orange", qty: 1 }, { productId: "pomegranate", qty: 1 }], catalogue, settings);
    expect(q).toEqual({ ok: false, errors: [{ code: "BELOW_MINIMUM", shortfallPaise: 100 }] });
  });

  it("uses current server prices, ignoring anything the client believed", () => {
    const q = computeQuote([{ productId: "mango", qty: 3 }], catalogue, settings);
    expect(q).toMatchObject({ ok: true, subtotalPaise: 35700, totalPaise: 39700 });
    if (q.ok) expect(q.lines[0]).toMatchObject({ productId: "mango", unitPricePaise: 11900, qty: 3, lineTotalPaise: 35700 });
  });

  it("merges duplicate product lines", () => {
    const q = computeQuote([{ productId: "mango", qty: 2 }, { productId: "mango", qty: 1 }], catalogue, settings);
    expect(q.ok && q.lines).toHaveLength(1);
    expect(q.ok && q.lines[0].qty).toBe(3);
  });

  it("flags hidden and unknown products as UNAVAILABLE", () => {
    const q = computeQuote([{ productId: "hidden", qty: 3 }, { productId: "nope", qty: 1 }], catalogue, settings);
    expect(q.ok).toBe(false);
    if (!q.ok) {
      expect(q.errors).toContainEqual({ code: "UNAVAILABLE", productId: "hidden" });
      expect(q.errors).toContainEqual({ code: "UNAVAILABLE", productId: "nope" });
    }
  });

  it("flags insufficient stock with how many are left", () => {
    const q = computeQuote([{ productId: "gone", qty: 3 }, { productId: "mango", qty: 3 }], catalogue, settings);
    expect(!q.ok && q.errors).toContainEqual({ code: "INSUFFICIENT_STOCK", productId: "gone", available: 0 });
  });

  it("caps quantity at 24 per product", () => {
    const q = computeQuote([{ productId: "mango", qty: 25 }], catalogue, settings);
    expect(!q.ok && q.errors).toContainEqual({ code: "MAX_QTY", productId: "mango", max: 24 });
  });

  it("rejects an empty cart", () => {
    expect(computeQuote([], catalogue, settings)).toEqual({ ok: false, errors: [{ code: "EMPTY" }] });
  });
});

describe("canTransition", () => {
  it.each([
    ["PENDING_PAYMENT", "CONFIRMED", true],
    ["CONFIRMED", "PACKED", true],
    ["PACKED", "SHIPPED", true],
    ["SHIPPED", "DELIVERED", true],
    ["CONFIRMED", "CANCELLED", true],
    ["PACKED", "CANCELLED", true],
    ["SHIPPED", "CANCELLED", false],
    ["DELIVERED", "CANCELLED", false],
    ["CONFIRMED", "SHIPPED", false],
    ["CANCELLED", "CONFIRMED", false],
  ] as const)("%s → %s is %s", (from, to, ok) => {
    expect(canTransition(from, to)).toBe(ok);
  });
});

describe("validation", () => {
  it("accepts Indian mobiles and rejects others", () => {
    expect(phoneSchema.safeParse("9876543210").success).toBe(true);
    expect(phoneSchema.safeParse(" 98765 43210 ").data).toBe("9876543210");
    expect(phoneSchema.safeParse("+91 9876543210").data).toBe("9876543210");
    expect(phoneSchema.safeParse("5876543210").success).toBe(false);
    expect(phoneSchema.safeParse("98765").success).toBe(false);
  });

  it("requires 6-digit pincodes", () => {
    expect(pincodeSchema.safeParse("390007").success).toBe(true);
    expect(pincodeSchema.safeParse("39000").success).toBe(false);
  });

  it("rejects a selling price above MRP", () => {
    const base = { name: "Kokum", slug: "kokum", description: "", sizeMl: 200, mrpPaise: 9900, stock: 10, active: true, accentColor: "#aa3366", sortOrder: 80 };
    expect(productInputSchema.safeParse({ ...base, pricePaise: 9900 }).success).toBe(true);
    const bad = productInputSchema.safeParse({ ...base, pricePaise: 10000 });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].path).toEqual(["pricePaise"]);
  });

  it("validates a checkout payload and trims text", () => {
    const r = checkoutSchema.safeParse({
      items: [{ productId: "8b0a3c1e-6a4b-4b1f-9a59-1d2f6b1c0e11", qty: 2 }],
      customerName: "  Asha Patel ",
      phone: "9876543210",
      addressLine1: "12, Shanti Nagar",
      addressLine2: "",
      landmark: "",
      pincode: "390007",
      paymentMethod: "COD",
    });
    expect(r.success).toBe(true);
    expect(r.data?.customerName).toBe("Asha Patel");
  });
});

import { landmarkPhrase } from "@/domain/address";
describe("landmarkPhrase", () => {
  it("adds 'Near' only when the customer didn't", () => {
    expect(landmarkPhrase("Gotri lake")).toBe("Near Gotri lake");
    expect(landmarkPhrase("near Gotri lake")).toBe("near Gotri lake");
    expect(landmarkPhrase("Opp. SBI bank")).toBe("Opp. SBI bank");
    expect(landmarkPhrase("  ")).toBe("");
  });
});
