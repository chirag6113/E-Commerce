import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { landmarkPhrase } from "@/domain/address";
import { formatINR } from "@/domain/money";
import { PAYMENT_STATUS_LABEL } from "@/domain/order-status";
import { getEnv } from "@/lib/env";
import { PayNowButton } from "@/components/store/pay-now-button";
import { verifyOrderAccessToken } from "@/server/order-link";
import { getCustomerOrderView, type CustomerOrderView } from "@/server/orders";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

type Props = { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ t?: string }> };

export default function OrderPage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-ice" aria-busy="true" />}>
        <OrderContent {...props} />
      </Suspense>
    </div>
  );
}

async function OrderContent({ params, searchParams }: Props) {
  const [{ orderNumber }, { t }] = await Promise.all([params, searchParams]);
  const order = verifyOrderAccessToken(orderNumber, t) ? await getCustomerOrderView(orderNumber) : null;
  if (!order) {
    return (
      <div className="py-16 text-center">
        <h1 className="display-wide text-3xl font-black">We couldn&apos;t open this order</h1>
        <p className="mt-3 text-ink-soft">The link may be incomplete. Look it up with your order number and mobile number instead.</p>
        <Link href="/track" className="mt-6 inline-flex h-12 items-center rounded-full bg-leaf px-7 font-semibold text-white hover:bg-leaf-deep">
          Track an order
        </Link>
      </div>
    );
  }
  return <OrderView order={order} />;
}

/** Request-time check; the page is rendered per request. */
function isPast(d: Date | null): boolean {
  return d ? d.getTime() < Date.now() : false;
}

const STEPS = [
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PACKED", label: "Packed" },
  { key: "SHIPPED", label: "With courier" },
  { key: "DELIVERED", label: "Delivered" },
] as const;

function headline(o: CustomerOrderView): { title: string; body: string } {
  switch (o.status) {
    case "PENDING_PAYMENT":
      return { title: "Waiting for your payment", body: "Your bottles are reserved for 30 minutes. Complete the payment to confirm the order." };
    case "CONFIRMED":
      return { title: "Order confirmed", body: "Thank you! We'll pack your bottles and hand them to a courier." };
    case "PACKED":
      return { title: "Packed and ready", body: "Your order is packed and waiting for the courier." };
    case "SHIPPED":
      return { title: "On its way", body: "A courier has picked up your order." };
    case "DELIVERED":
      return { title: "Delivered", body: "Enjoy your juice!" };
    case "CANCELLED":
      return {
        title: "Order cancelled",
        body:
          o.paymentStatus === "PAID"
            ? "Your payment will be refunded to the original payment method."
            : o.paymentStatus === "REFUNDED"
              ? "Your payment has been refunded."
              : "This order was cancelled and nothing was charged.",
      };
  }
}

function OrderView({ order: o }: { order: CustomerOrderView }) {
  const h = headline(o);
  const reached = STEPS.findIndex((s) => s.key === o.status);
  const expired = isPast(o.expiresAt);

  return (
    <article className="space-y-8">
      <header>
        <p className="text-sm text-ink-soft">
          Order <span className="font-semibold text-ink">{o.orderNumber}</span>
        </p>
        <h1 className="display-wide mt-1 text-3xl font-black sm:text-4xl">{h.title}</h1>
        <p className="mt-2 text-ink-soft">{h.body}</p>
        {o.status === "PENDING_PAYMENT" && o.razorpayOrderId && !expired && (
          <div className="mt-5">
            <PayNowButton
              keyId={getEnv().NEXT_PUBLIC_RAZORPAY_KEY_ID}
              orderId={o.razorpayOrderId}
              amountPaise={o.totalPaise}
              orderNumber={o.orderNumber}
              label={`Pay ${formatINR(o.totalPaise)}`}
            />
          </div>
        )}
      </header>

      {o.status !== "CANCELLED" && o.status !== "PENDING_PAYMENT" && (
        <ol className="grid grid-cols-4 gap-2" aria-label="Order progress">
          {STEPS.map((s, i) => {
            const done = i <= reached;
            return (
              <li key={s.key} className="text-center" aria-current={i === reached ? "step" : undefined}>
                <div className={`h-2 rounded-full ${done ? "bg-leaf" : "bg-line"}`} />
                <p className={`mt-2 text-xs sm:text-sm ${done ? "font-semibold text-ink" : "text-ink-soft"}`}>{s.label}</p>
              </li>
            );
          })}
        </ol>
      )}

      {o.courierName && (
        <section className="rounded-[var(--radius-card)] border border-line p-5">
          <h2 className="font-semibold">Courier</h2>
          <p className="mt-1 text-ink-soft">
            {o.courierName}
            {o.trackingId && <> · Tracking ID {o.trackingId}</>}
          </p>
          {o.trackingUrl && (
            <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex h-11 items-center rounded-full bg-leaf px-5 font-semibold text-white hover:bg-leaf-deep">
              Follow your delivery
            </a>
          )}
        </section>
      )}

      <section className="rounded-[var(--radius-card)] bg-ice p-5">
        <h2 className="font-semibold">Items</h2>
        <ul className="mt-3 divide-y divide-line">
          {o.items.map((i) => (
            <li key={i.name} className="tabular flex justify-between py-2">
              <span>
                {i.name} <span className="text-ink-soft">({i.sizeMl} ml) × {i.qty}</span>
              </span>
              <span>{formatINR(i.unitPricePaise * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="tabular mt-3 space-y-1 border-t border-line pt-3">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd>{formatINR(o.subtotalPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Delivery</dt>
            <dd>{o.deliveryFeePaise ? formatINR(o.deliveryFeePaise) : "Free"}</dd>
          </div>
          <div className="flex justify-between text-lg font-bold">
            <dt>Total</dt>
            <dd>{formatINR(o.totalPaise)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-ink-soft">{PAYMENT_STATUS_LABEL[o.paymentStatus]}</p>
      </section>

      <section>
        <h2 className="font-semibold">Delivering to</h2>
        <address className="mt-1 not-italic text-ink-soft">
          {o.customerName}
          <br />
          {o.addressLine1}
          {o.addressLine2 && (
            <>
              <br />
              {o.addressLine2}
            </>
          )}
          {o.landmark && (
            <>
              <br />
              {landmarkPhrase(o.landmark)}
            </>
          )}
          <br />
          Vadodara {o.pincode}
        </address>
      </section>

      <p className="text-sm text-ink-soft">Save this page or note your order number to check on it later.</p>
    </article>
  );
}
