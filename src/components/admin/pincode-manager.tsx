"use client";

import { useOptimistic, useTransition } from "react";
import { addPincodeAction, removePincodeAction, togglePincodeAction, type FormState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, TextInput, useKeepValuesAction } from "./ui";

type Pin = { pincode: string; area: string; active: boolean };

export function PincodeManager({ pins }: { pins: Pin[] }) {
  const [state, onSubmit, adding] = useKeepValuesAction<FormState>(addPincodeAction, {});
  const [, start] = useTransition();
  const [list, update] = useOptimistic(pins, (cur: Pin[], op: { type: "toggle" | "remove"; pincode: string }) =>
    op.type === "remove" ? cur.filter((p) => p.pincode !== op.pincode) : cur.map((p) => (p.pincode === op.pincode ? { ...p, active: !p.active } : p)),
  );
  const activeCount = list.filter((p) => p.active).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="rounded-xl bg-white ring-1 ring-line">
        <p className="border-b border-line px-4 py-3 text-sm text-ink-soft">
          Delivering to {activeCount} of {list.length} pincodes. Customers outside these can&apos;t place orders.
        </p>
        {list.length === 0 ? (
          <p className="p-8 text-center text-ink-soft">No pincodes yet. Add the areas you deliver to.</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.pincode} className="flex items-center gap-3 px-4 py-2.5">
                <span className={`font-mono font-semibold ${p.active ? "" : "text-ink-soft line-through"}`}>{p.pincode}</span>
                <span className="flex-1 truncate text-sm text-ink-soft">{p.area}</span>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={p.active}
                    className="h-5 w-5 accent-leaf"
                    onChange={() =>
                      start(async () => {
                        update({ type: "toggle", pincode: p.pincode });
                        await togglePincodeAction(p.pincode, !p.active);
                      })
                    }
                  />
                  Delivering
                </label>
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-sm font-semibold text-alert hover:bg-alert/5"
                  aria-label={`Remove pincode ${p.pincode}`}
                  onClick={() =>
                    start(async () => {
                      update({ type: "remove", pincode: p.pincode });
                      await removePincodeAction(p.pincode);
                    })
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <form onSubmit={onSubmit} className="h-fit space-y-4 rounded-xl bg-white p-5 ring-1 ring-line">
        <h2 className="font-semibold">Add a pincode</h2>
        <TextInput id="pincode" label="Pincode" inputMode="numeric" maxLength={6} required />
        <TextInput id="area" label="Area name" hint="(optional)" placeholder="Alkapuri" />
        <FormMessage state={state} />
        <SubmitButton busy={adding} className="w-full" pending="Adding…">Add pincode</SubmitButton>
      </form>
    </div>
  );
}
