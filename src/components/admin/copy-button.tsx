"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked */
        }
      }}
      className="rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ring-line hover:bg-ice"
      aria-live="polite"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
