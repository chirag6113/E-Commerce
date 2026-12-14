"use client";

import { useActionState, useState } from "react";
import { removeProduct, saveProduct, setProductArchived, type FormState } from "@/app/admin/actions";
import { BottleArt } from "@/components/store/bottle-art";
import { FormMessage, Label, SubmitButton, TextArea, TextInput, inputCls, useKeepValuesAction } from "./ui";

export type ProductFormValues = {
  id: string | null;
  name: string;
  slug: string;
  description: string;
  sizeMl: number;
  mrpPaise: number;
  pricePaise: number;
  stock: number;
  active: boolean;
  accentColor: string;
  sortOrder: number;
  imageId: string | null;
  archived: boolean;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const rupees = (p: number) => (p ? String(p / 100) : "");

export function ProductForm({ initial }: { initial: ProductFormValues }) {
  const isNew = !initial.id;
  const [state, onSubmit, saving] = useKeepValuesAction<FormState>(saveProduct.bind(null, initial.id), {});
  const [delState, delAction] = useActionState<FormState>(removeProduct.bind(null, initial.id ?? ""), {});
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [color, setColor] = useState(initial.accentColor);
  const [preview, setPreview] = useState<string | null>(initial.imageId ? `/api/images/${initial.imageId}` : null);
  const [removeImage, setRemoveImage] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const f = state.fields ?? {};

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <form onSubmit={onSubmit} className="space-y-5 rounded-xl bg-white p-5 ring-1 ring-line sm:p-6">
        <FormMessage state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            id="name"
            label="Name"
            required
            value={name}
            error={f.name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
          <TextInput
            id="slug"
            label="Web address"
            hint="(letters, numbers, dashes)"
            required
            value={slug}
            error={f.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
          />
        </div>
        <TextArea id="description" label="Short description" defaultValue={initial.description} maxLength={600} error={f.description} />

        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput id="mrp" label="MRP (₹)" inputMode="decimal" required defaultValue={rupees(initial.mrpPaise)} error={f.mrp} />
          <TextInput id="price" label="Selling price (₹)" hint="≤ MRP" inputMode="decimal" required defaultValue={rupees(initial.pricePaise)} error={f.price} />
          <TextInput id="sizeMl" label="Size (ml)" inputMode="numeric" required defaultValue={initial.sizeMl || ""} error={f.sizeMl} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput id="stock" label="Bottles in stock" inputMode="numeric" required defaultValue={String(initial.stock)} error={f.stock} />
          <TextInput id="sortOrder" label="Position in shop" hint="(lower = first)" inputMode="numeric" defaultValue={String(initial.sortOrder)} error={f.sortOrder} />
          <div>
            <Label htmlFor="accentColor">Colour</Label>
            <div className="flex gap-2">
              <input type="color" aria-label="Pick colour" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-white p-1" />
              <input id="accentColor" name="accentColor" value={color} onChange={(e) => setColor(e.target.value)} className={inputCls} aria-invalid={Boolean(f.accentColor)} />
            </div>
            {f.accentColor && <p className="mt-1 text-sm text-alert">{f.accentColor}</p>}
          </div>
        </div>

        <div>
          <Label htmlFor="image" hint="(JPG, PNG or WebP, up to 5 MB; square photos look best)">
            Product photo
          </Label>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-ice file:px-4 file:font-semibold"
            onChange={(e) => {
              const file = e.target.files?.[0];
              setRemoveImage(false);
              if (file && file.size > 5 * 1024 * 1024) {
                setFileError("This photo is larger than 5 MB. Choose a smaller one or resize it first.");
                e.target.value = "";
                setPreview(initial.imageId ? `/api/images/${initial.imageId}` : null);
                return;
              }
              setFileError(null);
              setPreview(file ? URL.createObjectURL(file) : initial.imageId ? `/api/images/${initial.imageId}` : null);
            }}
          />
          {(fileError ?? f.image) && <p className="mt-1 text-sm text-alert">{fileError ?? f.image}</p>}
          {initial.imageId && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="removeImage"
                checked={removeImage}
                onChange={(e) => {
                  setRemoveImage(e.target.checked);
                  setPreview(e.target.checked ? null : `/api/images/${initial.imageId}`);
                }}
                className="h-4 w-4 accent-leaf"
              />
              Remove current photo
            </label>
          )}
        </div>

        <label className="flex items-center gap-3 rounded-lg bg-ice p-3">
          <input type="checkbox" name="active" defaultChecked={initial.active} className="h-5 w-5 accent-leaf" />
          <span>
            <span className="block font-semibold">Show in shop</span>
            <span className="block text-sm text-ink-soft">Untick to hide it without deleting it.</span>
          </span>
        </label>

        <SubmitButton busy={saving} pending="Saving…">{isNew ? "Add product" : "Save changes"}</SubmitButton>
      </form>

      <aside className="space-y-4">
        <div className="rounded-xl bg-white p-4 ring-1 ring-line">
          <p className="mb-3 text-sm font-semibold">Preview</p>
          <div className="grid aspect-[4/5] place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${color} 22%, white)` }}>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview / own image route
              <img src={preview} alt="" className="h-4/5 w-auto object-contain" />
            ) : (
              <BottleArt color={color} label={name || "New flavour"} className="h-4/5 w-auto" />
            )}
          </div>
          {!preview && <p className="mt-2 text-xs text-ink-soft">No photo yet: the shop shows this drawing instead.</p>}
        </div>

        {!isNew && (
          <div className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-line">
            <p className="text-sm font-semibold">{initial.archived ? "Archived" : "Remove from shop"}</p>
            <form action={setProductArchived.bind(null, initial.id!, !initial.archived)}>
              <SubmitButton variant="secondary" className="w-full" pending="Saving…">
                {initial.archived ? "Restore product" : "Archive product"}
              </SubmitButton>
            </form>
            <p className="text-xs text-ink-soft">Archiving hides it from the shop and keeps it on past orders.</p>
            {confirmDelete ? (
              <form action={delAction} className="space-y-2">
                <p className="text-sm">Delete {initial.name} permanently?</p>
                <div className="flex gap-2">
                  <SubmitButton variant="danger" pending="Deleting…">Delete</SubmitButton>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="h-11 rounded-lg px-3 font-semibold text-ink-soft hover:bg-ice">
                    Keep
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="text-sm font-semibold text-alert underline-offset-4 hover:underline">
                Delete permanently
              </button>
            )}
            <FormMessage state={delState} />
          </div>
        )}
      </aside>
    </div>
  );
}
