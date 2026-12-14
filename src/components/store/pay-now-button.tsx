"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { payWithRazorpay } from "@/lib/razorpay-client";

export function PayNowButton(props: { keyId: string; orderId: string; amountPaise: number; orderNumber: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const r = await payWithRazorpay(props);
            if (r.outcome === "paid") router.refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Payment could not be started.");
          } finally {
            setBusy(false);
          }
        }}
        className="h-12 rounded-full bg-leaf px-7 font-semibold text-white transition hover:bg-leaf-deep active:scale-95 disabled:opacity-60"
      >
        {busy ? "Opening payment…" : props.label}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
