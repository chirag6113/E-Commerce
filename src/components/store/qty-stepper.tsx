"use client";

import { MAX_QTY_PER_PRODUCT } from "@/domain/validation";

export function QtyStepper({
  qty,
  onChange,
  name,
  max = MAX_QTY_PER_PRODUCT,
  size = "md",
}: {
  qty: number;
  onChange: (qty: number) => void;
  name: string;
  max?: number;
  size?: "md" | "sm";
}) {
  const btn =
    size === "md"
      ? "h-11 w-11 text-xl"
      : "h-9 w-9 text-lg";
  return (
    <div className="inline-flex items-center rounded-full bg-white ring-1 ring-ink/15" role="group" aria-label={`${name} quantity`}>
      <button
        type="button"
        className={`${btn} grid place-items-center rounded-full font-semibold text-leaf-deep transition active:scale-90 hover:bg-ice`}
        onClick={() => onChange(qty - 1)}
        aria-label={qty === 1 ? `Remove ${name}` : `One less ${name}`}
      >
        −
      </button>
      <output className="tabular min-w-8 text-center font-semibold" aria-live="polite">
        {qty}
      </output>
      <button
        type="button"
        className={`${btn} grid place-items-center rounded-full font-semibold text-leaf-deep transition active:scale-90 hover:bg-ice disabled:opacity-35 disabled:active:scale-100`}
        onClick={() => onChange(qty + 1)}
        disabled={qty >= max}
        aria-label={`One more ${name}`}
      >
        +
      </button>
    </div>
  );
}
