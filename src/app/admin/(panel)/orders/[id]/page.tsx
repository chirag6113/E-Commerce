import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { landmarkPhrase } from "@/domain/address";
import { formatINR } from "@/domain/money";
import { ORDER_STATUS_LABEL } from "@/domain/order-status";
import { getEnv } from "@/lib/env";
import { CopyButton } from "@/components/admin/copy-button";
import { OrderActions } from "@/components/admin/order-actions";
import { PageLoading } from "@/components/admin/page-loading";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/status-badge";
import { getAdminOrder } from "@/server/admin-orders";
import { requireAdmin } from "@/server/admin-session";
import { orderUrl } from "@/server/order-link";

export const metadata = { title: "Order" };

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const EVENT_LABEL: Record<string, string> = {
  PLACED: "Order placed",
  PAYMENT_RECEIVED: "Payment received",
  PAYMENT_FAILED: "Payment attempt failed",
  PAYMENT_MISMATCH: "Payment amount mismatch",
  REFUND_NEEDED: "Refund needed",
  EXPIRED: "Expired (not paid in time)",
  COD_COLLECTED: "Cash collected",
  REFUNDED: "Refunded",
  ...ORDER_STATUS_LABEL,
};

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <AdminOrder params={params} />
    </Suspense>
  );
}

async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const data = await getAdminOrder(id.data);
  if (!data) notFound();
  const { order: o, items, events } = data;

  const address = [o.addressLine1, o.addressLine2, landmarkPhrase(o.landmark), `Vadodara ${o.pincode}`].filter(Boolean).join(", ");
  const link = `${getEnv().APP_URL}${orderUrl(o.orderNumber)}`;
  const waText =
    o.status === "SHIPPED"
      ? `Hi ${o.customerName}, your Rasayana order ${o.orderNumber} is on its way with ${o.courierName}.${o.trackingUrl ? ` Track it here: ${o.trackingUrl}` : ""}`
      : `Hi ${o.customerName}, this is Rasayana about your order ${o.orderNumber}. You can see its status here: ${link}`;

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-sm font-semibold text-ink-soft hover:text-ink">
        ← All orders
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="tabular text-2xl font-bold tracking-wide">{o.orderNumber}</h1>
        <OrderStatusBadge status={o.status} />
        <PaymentBadge status={o.paymentStatus} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="rounded-xl bg-white p-5 ring-1 ring-line">
            <h2 className="font-semibold">Customer</h2>
            <p className="mt-2 text-lg">{o.customerName}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a href={`tel:+91${o.phone}`} className="rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ring-line hover:bg-ice">
                Call +91 {o.phone}
              </a>
              <a
                href={`https://wa.me/91${o.phone}?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#1f7a4d] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#17603c]"
              >
                WhatsApp customer
              </a>
            </div>
            <div className="mt-4 flex items-start justify-between gap-3">
              <address className="not-italic text-ink-soft">{address}</address>
              <CopyButton text={`${o.customerName}, ${address}. Phone ${o.phone}`} label="Copy address" />
            </div>
          </section>

          <section className="rounded-xl bg-white p-5 ring-1 ring-line">
            <h2 className="font-semibold">Items</h2>
            <ul className="mt-3 divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="tabular flex justify-between py-2">
                  <span>
                    <span className="font-semibold">{i.qty} ×</span> {i.nameSnapshot} <span className="text-ink-soft">({i.sizeMlSnapshot} ml)</span>
                  </span>
                  <span>{formatINR(i.unitPricePaise * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="tabular mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Subtotal</dt>
                <dd>{formatINR(o.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Delivery</dt>
                <dd>{o.deliveryFeePaise ? formatINR(o.deliveryFeePaise) : "Free"}</dd>
              </div>
              <div className="flex justify-between text-base font-bold">
                <dt>Total {o.paymentStatus === "COD_PENDING" ? "to collect" : ""}</dt>
                <dd>{formatINR(o.totalPaise)}</dd>
              </div>
            </dl>
            {o.razorpayPaymentId && <p className="mt-3 text-xs text-ink-soft">Razorpay payment {o.razorpayPaymentId}</p>}
          </section>

          {o.courierName && (
            <section className="rounded-xl bg-white p-5 ring-1 ring-line">
              <h2 className="font-semibold">Courier</h2>
              <p className="mt-1">
                {o.courierName}
                {o.trackingId && <span className="text-ink-soft"> · {o.trackingId}</span>}
              </p>
              {o.trackingUrl && (
                <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-leaf underline-offset-4 hover:underline">
                  Open tracking link
                </a>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl bg-white p-5 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">Next step</h2>
            <OrderActions orderId={o.id} status={o.status} paymentStatus={o.paymentStatus} />
            {o.status === "DELIVERED" && o.paymentStatus !== "COD_PENDING" && <p className="text-sm text-ink-soft">This order is complete.</p>}
          </section>
          <section className="rounded-xl bg-white p-5 ring-1 ring-line">
            <h2 className="font-semibold">History</h2>
            <ol className="mt-3 space-y-3">
              {events.map((e) => (
                <li key={e.id} className="border-l-2 border-line pl-3">
                  <p className="text-sm font-semibold">{EVENT_LABEL[e.type] ?? e.type}</p>
                  {e.note && <p className="text-sm text-ink-soft">{e.note}</p>}
                  <p className="text-xs text-ink-soft">{fmt.format(e.createdAt)}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
