"use client";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  prefill?: { name?: string; contact?: string; method?: "upi" | "card" | "netbanking" | "wallet" };
  theme?: { color: string };
  handler: (r: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void; confirm_close?: boolean };
};
type RazorpayInstance = { open: () => void; on: (event: "payment.failed", cb: () => void) => void };
declare global {
  interface Window {
    Razorpay?: new (o: RazorpayOptions) => RazorpayInstance;
  }
}

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | undefined;

export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = undefined;
      reject(new Error("Could not load the payment window. Check your internet connection and try again."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type PayParams = {
  keyId: string;
  orderId: string;
  amountPaise: number;
  orderNumber: string;
  customerName?: string;
  phone?: string;
  method?: "upi" | "card";
};

/**
 * Opens Razorpay Checkout. Resolves "paid" with the verified order URL, or "dismissed"
 * if the customer closed the window (the order stays payable from its order page).
 */
export async function payWithRazorpay(p: PayParams): Promise<{ outcome: "paid"; orderUrl: string } | { outcome: "dismissed" }> {
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: p.keyId,
      order_id: p.orderId,
      amount: p.amountPaise,
      currency: "INR",
      name: "Rasayana",
      description: `Order ${p.orderNumber}`,
      prefill: { name: p.customerName, contact: p.phone, method: p.method },
      theme: { color: "#1e5631" },
      handler: async (r) => {
        try {
          const res = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(r),
          });
          const json = await res.json();
          if (!res.ok || !json.ok) throw new Error("We could not confirm your payment yet. Your order page will update once it does.");
          resolve({ outcome: "paid", orderUrl: json.data.orderUrl });
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => resolve({ outcome: "dismissed" }), confirm_close: true },
    });
    rzp.open();
  });
}
