"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatINR } from "@/domain/money";
import { describeCheckoutError } from "@/lib/checkout-messages";
import { cart, cartSubtotal, useCart } from "@/lib/cart";
import { payWithRazorpay } from "@/lib/razorpay-client";
import { ProductVisual } from "./bottle-art";
import { DeliveryProgress } from "./delivery-progress";
import { Field } from "./field";
import { QtyStepper } from "./qty-stepper";

type Settings = { minOrderPaise: number; deliveryFeePaise: number; freeDeliveryThresholdPaise: number; codEnabled: boolean };
type Method = "UPI" | "CARD" | "COD";
type Details = { customerName: string; phone: string; addressLine1: string; addressLine2: string; landmark: string; pincode: string };

const DETAILS_KEY = "rasayana.customer.v1";
const emptyDetails: Details = { customerName: "", phone: "", addressLine1: "", addressLine2: "", landmark: "", pincode: "" };

export function CheckoutForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const items = useCart();
  const [details, setDetails] = useState<Details>(emptyDetails);
  const [method, setMethod] = useState<Method>("UPI");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof Details, string>>>({});
  const [problems, setProblems] = useState<string[]>([]);
  const [pincodeOk, setPincodeOk] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quoteErrors, setQuoteErrors] = useState<string[]>([]);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage after hydration
      if (saved && typeof saved === "object") setDetails({ ...emptyDetails, ...saved });
    } catch {
      /* ignore */
    }
  }, []);

  const names = useMemo(() => new Map(items.map((i) => [i.productId, i.name])), [items]);
  const nameOf = (id?: string) => (id && names.get(id)) || "An item";

  // Re-price the cart against live server data whenever it changes.
  const cartKey = items.map((i) => `${i.productId}:${i.qty}`).join(",");
  useEffect(() => {
    if (!cartKey) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/quote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ items: cart.get().map((i) => ({ productId: i.productId, qty: i.qty })) }),
          signal: ctrl.signal,
        });
        const json = await res.json();
        if (!json.ok) return;
        cart.reconcile(json.data.products);
        setQuoteErrors(
          json.data.ok
            ? []
            : json.data.errors
                .filter((e: { code: string }) => e.code !== "BELOW_MINIMUM" && e.code !== "UNAVAILABLE")
                .map((e: { code: string; productId?: string }) => describeCheckoutError(e, nameOf)),
        );
      } catch {
        /* offline or aborted: checkout re-validates anyway */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on cart contents
  }, [cartKey]);

  const subtotal = cartSubtotal(items);
  const fee = subtotal >= settings.freeDeliveryThresholdPaise ? 0 : settings.deliveryFeePaise;
  const belowMin = subtotal < settings.minOrderPaise;

  const set = (k: keyof Details) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setDetails((d) => ({ ...d, [k]: e.target.value }));
    if (fieldErrors[k]) setFieldErrors((f) => ({ ...f, [k]: undefined }));
  };

  async function checkPincode(value: string) {
    if (!/^\d{6}$/.test(value)) return setPincodeOk(null);
    try {
      const res = await fetch(`/api/pincodes/${value}`);
      const json = await res.json();
      setPincodeOk(Boolean(json.data?.serviceable));
    } catch {
      setPincodeOk(null);
    }
  }

  function showProblems(list: string[]) {
    setProblems(list);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setProblems([]);
    setSubmitting(true);
    try {
      localStorage.setItem(DETAILS_KEY, JSON.stringify(details));
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...details,
          paymentMethod: method === "COD" ? "COD" : "ONLINE",
          items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 400 && json.error?.fields) {
        setFieldErrors(json.error.fields);
        showProblems(["Please fix the highlighted details."]);
        return;
      }
      if (res.status === 409) {
        showProblems(json.error.details.map((d: { code: string }) => describeCheckoutError(d, nameOf)));
        return;
      }
      if (res.status === 429) return showProblems(["Too many attempts. Please wait a minute and try again."]);
      if (res.status === 503) return showProblems(["Online payment is unavailable right now. Try again shortly or choose cash on delivery."]);
      if (!res.ok || !json.ok) return showProblems(["We couldn't place your order. Please try again."]);

      const { orderNumber, orderUrl, razorpay } = json.data;
      cart.clear();
      if (!razorpay) {
        router.push(orderUrl);
        return;
      }
      try {
        const result = await payWithRazorpay({
          keyId: razorpay.keyId,
          orderId: razorpay.orderId,
          amountPaise: razorpay.amountPaise,
          orderNumber,
          customerName: details.customerName,
          phone: details.phone,
          method: method === "UPI" ? "upi" : "card",
        });
        router.push(result.outcome === "paid" ? result.orderUrl : orderUrl);
      } catch {
        router.push(orderUrl);
      }
    } catch {
      showProblems(["You seem to be offline. Check your connection and try again."]);
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="display-wide text-3xl font-black">Your cart is empty</h1>
        <p className="mt-3 text-ink-soft">Add a few bottles first. Orders start at {formatINR(settings.minOrderPaise)}.</p>
        <Link href="/#flavours" className="mt-6 inline-flex h-12 items-center rounded-full bg-leaf px-7 font-semibold text-white hover:bg-leaf-deep">
          Browse flavours
        </Link>
      </div>
    );
  }

  const methods: { id: Method; title: string; body: string }[] = [
    { id: "UPI", title: "UPI", body: "GPay, PhonePe, Paytm or any UPI app" },
    { id: "CARD", title: "Card, netbanking or wallet", body: "Secure payment by Razorpay" },
    ...(settings.codEnabled ? [{ id: "COD" as const, title: "Cash on delivery", body: "Pay the delivery person in cash or by UPI" }] : []),
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-10 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-10">
        {problems.length > 0 && (
          <div ref={alertRef} tabIndex={-1} role="alert" className="rounded-2xl border border-alert/30 bg-alert/5 p-4 text-alert outline-none">
            <ul className="list-inside list-disc space-y-1">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        <fieldset className="space-y-4">
          <legend className="display-wide mb-2 text-2xl font-black">Delivery details</legend>
          <Field id="customerName" label="Full name" autoComplete="name" required value={details.customerName} onChange={set("customerName")} error={fieldErrors.customerName} />
          <Field
            id="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            maxLength={14}
            value={details.phone}
            onChange={set("phone")}
            error={fieldErrors.phone}
            hint="The courier will call this number. You'll also need it to track your order."
          />
          <Field id="addressLine1" label="House / flat, building and street" autoComplete="address-line1" required value={details.addressLine1} onChange={set("addressLine1")} error={fieldErrors.addressLine1} />
          <Field id="addressLine2" label="Area / society" autoComplete="address-line2" value={details.addressLine2} onChange={set("addressLine2")} error={fieldErrors.addressLine2} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="landmark" label="Landmark" value={details.landmark} onChange={set("landmark")} error={fieldErrors.landmark} />
            <Field
              id="pincode"
              label="Pincode"
              inputMode="numeric"
              autoComplete="postal-code"
              required
              maxLength={6}
              value={details.pincode}
              onChange={(e) => {
                set("pincode")(e);
                void checkPincode(e.target.value);
              }}
              error={fieldErrors.pincode ?? (pincodeOk === false ? "We don't deliver here yet. We deliver within Vadodara." : undefined)}
              hint={pincodeOk ? "We deliver here." : undefined}
            />
          </div>
          <p className="text-sm text-ink-soft">City: Vadodara, Gujarat</p>
        </fieldset>

        <fieldset>
          <legend className="display-wide mb-4 text-2xl font-black">Payment</legend>
          <div className="grid gap-3">
            {methods.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                  method === m.id ? "border-leaf bg-ice ring-2 ring-leaf/20" : "border-line hover:border-ink/30"
                }`}
              >
                <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="mt-1 h-5 w-5 accent-leaf" />
                <span>
                  <span className="block font-semibold">{m.title}</span>
                  <span className="block text-sm text-ink-soft">{m.body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <aside className="h-fit rounded-[var(--radius-card)] bg-ice p-5 lg:sticky lg:top-24">
        <h2 className="display-wide text-xl font-black">Order summary</h2>
        <ul className="mt-4 divide-y divide-line">
          {items.map((i) => (
            <li key={i.productId} className="flex items-center gap-3 py-3">
              <ProductVisual name={i.name} imageId={i.imageId} accentColor={i.accentColor} sizeMl={i.sizeMl} className="h-14 w-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{i.name}</p>
                <div className="mt-1">
                  <QtyStepper size="sm" qty={i.qty} name={i.name} onChange={(q) => cart.setQty(i, q)} />
                </div>
              </div>
              <p className="tabular font-semibold">{formatINR(i.qty * i.pricePaise)}</p>
            </li>
          ))}
        </ul>
        {quoteErrors.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-alert">
            {quoteErrors.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}
        <dl className="tabular mt-4 space-y-2 border-t border-line pt-4">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd>{formatINR(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Delivery</dt>
            <dd>{fee === 0 ? "Free" : formatINR(fee)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
            <dt>Total</dt>
            <dd>{formatINR(subtotal + fee)}</dd>
          </div>
        </dl>
        <div className="mt-4">
          <DeliveryProgress subtotalPaise={subtotal} pricing={settings} />
        </div>
        <button
          type="submit"
          disabled={submitting || belowMin}
          className="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-leaf py-3.5 text-base font-semibold text-white transition hover:bg-leaf-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink-soft"
        >
          {submitting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          {belowMin
            ? `Minimum order ${formatINR(settings.minOrderPaise)}`
            : method === "COD"
              ? `Place order · ${formatINR(subtotal + fee)}`
              : `Pay ${formatINR(subtotal + fee)}`}
        </button>
        <p className="mt-3 text-center text-xs text-ink-soft">Final price is confirmed when you place the order.</p>
      </aside>
    </form>
  );
}
