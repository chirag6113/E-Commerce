import { formatINR } from "@/domain/money";

type Detail = { code: string; productId?: string; available?: number; max?: number; shortfallPaise?: number };

export function describeCheckoutError(d: Detail, nameOf: (id?: string) => string): string {
  switch (d.code) {
    case "EMPTY":
      return "Your cart is empty.";
    case "UNAVAILABLE":
      return `${nameOf(d.productId)} is no longer available. Remove it to continue.`;
    case "INSUFFICIENT_STOCK":
      return d.available
        ? `Only ${d.available} ${nameOf(d.productId)} left. Lower the quantity to continue.`
        : `${nameOf(d.productId)} just sold out. Remove it to continue.`;
    case "MAX_QTY":
      return `You can order up to ${d.max} bottles of ${nameOf(d.productId)} at a time.`;
    case "BELOW_MINIMUM":
      return `Add ${formatINR(d.shortfallPaise ?? 0)} more to reach the minimum order.`;
    case "PINCODE_NOT_SERVICEABLE":
      return "We don't deliver to this pincode yet. We currently deliver within Vadodara.";
    case "COD_DISABLED":
      return "Cash on delivery is not available right now. Please pay online.";
    default:
      return "Something in your order needs attention.";
  }
}
