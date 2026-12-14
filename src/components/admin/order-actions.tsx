"use client";

import { useState } from "react";
import { orderAction, type FormState } from "@/app/admin/actions";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { FormMessage, SubmitButton, TextInput, useKeepValuesAction } from "./ui";

const COURIERS = ["Porter", "Borzo", "Shiprocket Quick", "Shadowfax", "Own delivery"];

export function OrderActions({ orderId, status, paymentStatus }: { orderId: string; status: OrderStatus; paymentStatus: PaymentStatus }) {
  const [state, onSubmit, busy] = useKeepValuesAction<FormState>(orderAction.bind(null, orderId), {});
  const [confirmCancel, setConfirmCancel] = useState(false);
  const canCancel = ["PENDING_PAYMENT", "CONFIRMED", "PACKED"].includes(status);

  return (
    <div className="space-y-4">
      <FormMessage state={state} />

      {status === "CONFIRMED" && (
        <form onSubmit={onSubmit}>
          <input type="hidden" name="type" value="pack" />
          <SubmitButton busy={busy} className="w-full" pending="Saving…">Mark as packed</SubmitButton>
        </form>
      )}

      {status === "PACKED" && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-xl bg-ice p-4">
          <p className="font-semibold">Hand over to courier</p>
          <p className="text-sm text-ink-soft">Book the pickup in the courier&apos;s app, then enter the details here so the customer can follow it.</p>
          <input type="hidden" name="type" value="ship" />
          <TextInput id="courierName" label="Courier" list="couriers" required placeholder="Porter" />
          <datalist id="couriers">
            {COURIERS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <TextInput id="trackingId" label="Tracking or booking ID" hint="(optional)" />
          <TextInput id="trackingUrl" label="Tracking link" hint="(optional)" type="url" inputMode="url" placeholder="https://" />
          <SubmitButton busy={busy} className="w-full" pending="Saving…">Mark as shipped</SubmitButton>
        </form>
      )}

      {status === "SHIPPED" && (
        <form onSubmit={onSubmit}>
          <input type="hidden" name="type" value="deliver" />
          <SubmitButton busy={busy} className="w-full" pending="Saving…">Mark as delivered</SubmitButton>
        </form>
      )}

      {paymentStatus === "COD_PENDING" && (status === "SHIPPED" || status === "DELIVERED") && (
        <form onSubmit={onSubmit}>
          <input type="hidden" name="type" value="cod_collected" />
          <SubmitButton busy={busy} variant="secondary" className="w-full" pending="Saving…">Mark cash collected</SubmitButton>
        </form>
      )}

      {paymentStatus === "PAID" && status === "CANCELLED" && (
        <form onSubmit={onSubmit} className="space-y-2 rounded-xl bg-sun/20 p-4">
          <p className="text-sm">This order was paid online and then cancelled. Refund it from the Razorpay dashboard, then record it here.</p>
          <input type="hidden" name="type" value="refunded" />
          <TextInput id="note" label="Refund reference" hint="(optional)" />
          <SubmitButton busy={busy} variant="secondary" className="w-full" pending="Saving…">Mark as refunded</SubmitButton>
        </form>
      )}

      {canCancel &&
        (confirmCancel ? (
          <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-alert/30 p-4">
            <input type="hidden" name="type" value="cancel" />
            <TextInput id="reason" label="Reason for cancelling" hint="(optional)" />
            <p className="text-sm text-ink-soft">
              The bottles go back into stock.{paymentStatus === "PAID" ? " You will need to refund the customer in Razorpay." : ""}
            </p>
            <div className="flex gap-2">
              <SubmitButton busy={busy} variant="danger" pending="Cancelling…">Cancel order</SubmitButton>
              <button type="button" onClick={() => setConfirmCancel(false)} className="h-11 rounded-lg px-4 font-semibold text-ink-soft hover:bg-ice">
                Keep order
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setConfirmCancel(true)} className="text-sm font-semibold text-alert underline-offset-4 hover:underline">
            Cancel this order
          </button>
        ))}
    </div>
  );
}
