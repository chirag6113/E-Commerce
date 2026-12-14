"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "./field";

export function TrackForm() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const res = await fetch("/api/orders/lookup", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderNumber, phone }),
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok) return router.push(json.data.orderUrl);
          setError(
            res.status === 429
              ? "Too many attempts. Please wait a minute and try again."
              : "No order matches that order number and mobile number. Check both and try again.",
          );
        } catch {
          setError("You seem to be offline. Check your connection and try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field id="orderNumber" label="Order number" required placeholder="RSY-AB12CD" autoCapitalize="characters" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} />
      <Field id="phone" label="Mobile number used for the order" type="tel" inputMode="numeric" autoComplete="tel-national" required value={phone} onChange={(e) => setPhone(e.target.value)} />
      {error && (
        <p role="alert" className="text-sm text-alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-leaf font-semibold text-white transition hover:bg-leaf-deep active:scale-[0.98] disabled:opacity-60">
        {busy ? "Finding your order…" : "Find my order"}
      </button>
    </form>
  );
}
