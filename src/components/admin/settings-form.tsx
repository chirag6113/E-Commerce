"use client";

import { saveSettings, type FormState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, TextInput, useKeepValuesAction } from "./ui";

export type SettingsValues = {
  minOrderPaise: number;
  deliveryFeePaise: number;
  freeDeliveryThresholdPaise: number;
  codEnabled: boolean;
  storePhone: string;
  storeEmail: string;
  fssaiNumber: string;
};

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const [state, onSubmit, saving] = useKeepValuesAction<FormState>(saveSettings, {});
  const f = state.fields ?? {};
  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-8">
      <section className="space-y-4 rounded-xl bg-white p-5 ring-1 ring-line">
        <h2 className="font-semibold">Delivery and payment</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput id="min_order" label="Minimum order (₹)" inputMode="decimal" defaultValue={initial.minOrderPaise / 100} error={f.min_order} />
          <TextInput id="delivery_fee" label="Delivery fee (₹)" inputMode="decimal" defaultValue={initial.deliveryFeePaise / 100} error={f.delivery_fee} />
          <TextInput id="free_delivery_threshold" label="Free delivery from (₹)" inputMode="decimal" defaultValue={initial.freeDeliveryThresholdPaise / 100} error={f.free_delivery_threshold} />
        </div>
        <label className="flex items-center gap-3 rounded-lg bg-ice p-3">
          <input type="checkbox" name="cod_enabled" defaultChecked={initial.codEnabled} className="h-5 w-5 accent-leaf" />
          <span>
            <span className="block font-semibold">Offer cash on delivery</span>
            <span className="block text-sm text-ink-soft">Turn off if your courier can&apos;t collect payment.</span>
          </span>
        </label>
      </section>
      <section className="space-y-4 rounded-xl bg-white p-5 ring-1 ring-line">
        <h2 className="font-semibold">Shown in the shop footer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="store_phone" label="Customer care mobile" inputMode="numeric" maxLength={10} defaultValue={initial.storePhone} error={f.store_phone} />
          <TextInput id="store_email" label="Customer care email" type="email" defaultValue={initial.storeEmail} error={f.store_email} />
        </div>
        <TextInput id="fssai_number" label="FSSAI licence number" inputMode="numeric" maxLength={17} defaultValue={initial.fssaiNumber} error={f.fssai_number} />
      </section>
      <FormMessage state={state} />
      <SubmitButton busy={saving} pending="Saving…">Save settings</SubmitButton>
    </form>
  );
}
