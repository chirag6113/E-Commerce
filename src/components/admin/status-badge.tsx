import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, type OrderStatus } from "@/domain/order-status";
import type { PaymentStatus } from "@/db/schema";

const ORDER_TONE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-sun/30 text-ink",
  CONFIRMED: "bg-leaf text-white",
  PACKED: "bg-leaf/15 text-leaf-deep",
  SHIPPED: "bg-sky-100 text-sky-900",
  DELIVERED: "bg-ice text-ink-soft",
  CANCELLED: "bg-alert/10 text-alert",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${ORDER_TONE[status]}`}>{status === "CONFIRMED" ? "New" : ORDER_STATUS_LABEL[status]}</span>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const tone = status === "PAID" || status === "COD_COLLECTED" ? "text-leaf-deep" : status === "FAILED" ? "text-alert" : "text-ink-soft";
  return <span className={`whitespace-nowrap text-xs font-semibold ${tone}`}>{PAYMENT_STATUS_LABEL[status]}</span>;
}
