import { formatINR } from "@/domain/money";

export type PricingInfo = { minOrderPaise: number; deliveryFeePaise: number; freeDeliveryThresholdPaise: number };

/** One line that tells the shopper what their cart needs next. */
export function DeliveryProgress({ subtotalPaise, pricing }: { subtotalPaise: number; pricing: PricingInfo }) {
  const { minOrderPaise, freeDeliveryThresholdPaise, deliveryFeePaise } = pricing;
  const pct = Math.min(100, Math.round((subtotalPaise / freeDeliveryThresholdPaise) * 100));
  let message: string;
  if (subtotalPaise < minOrderPaise) {
    message = `Add ${formatINR(minOrderPaise - subtotalPaise)} more to place your order (minimum ${formatINR(minOrderPaise)}).`;
  } else if (subtotalPaise < freeDeliveryThresholdPaise) {
    message = `Add ${formatINR(freeDeliveryThresholdPaise - subtotalPaise)} more for free delivery. Delivery is ${formatINR(deliveryFeePaise)} until then.`;
  } else {
    message = "Free delivery on this order.";
  }
  return (
    <div>
      <p className="text-sm">{message}</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ice" aria-hidden>
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${subtotalPaise >= freeDeliveryThresholdPaise ? "bg-leaf" : "bg-sun"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
