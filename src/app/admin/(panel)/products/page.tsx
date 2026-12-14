import Link from "next/link";
import { Suspense } from "react";
import { formatINR } from "@/domain/money";
import { ProductVisual } from "@/components/store/bottle-art";
import { PageLoading } from "@/components/admin/page-loading";
import { listAdminProducts } from "@/server/admin-products";
import { requireAdmin } from "@/server/admin-session";

export const metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Products searchParams={searchParams} />
    </Suspense>
  );
}

async function Products({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  await requireAdmin();
  const [list, sp] = await Promise.all([listAdminProducts(), searchParams]);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Products</h1>
        <Link href="/admin/products/new" className="inline-flex h-11 items-center rounded-lg bg-leaf px-4 font-semibold text-white hover:bg-leaf-deep">
          Add product
        </Link>
      </div>
      {(sp.saved || sp.deleted) && (
        <p role="status" className="rounded-lg bg-leaf/10 px-3 py-2 text-sm text-leaf-deep">
          {sp.saved ? "Product added. It's live in the shop if “Show in shop” was ticked." : "Product deleted."}
        </p>
      )}
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-semibold">No products yet.</p>
          <p className="mt-1 text-sm text-ink-soft">Add your first flavour to start selling.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
          {list.map((p) => {
            const state = p.archivedAt ? "Archived" : p.active ? "In shop" : "Hidden";
            return (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className={`flex items-center gap-4 px-4 py-3 hover:bg-ice ${p.archivedAt ? "opacity-60" : ""}`}>
                  <div className="grid h-14 w-12 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${p.accentColor} 22%, white)` }}>
                    <ProductVisual name={p.name} imageId={p.imageId} accentColor={p.accentColor} sizeMl={p.sizeMl} className="h-12 w-auto" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="text-sm text-ink-soft">
                      {p.sizeMl} ml · {state}
                    </p>
                  </div>
                  <div className="tabular text-right">
                    <p className="font-semibold">{formatINR(p.pricePaise)}</p>
                    <p className={`text-sm ${p.stock === 0 ? "font-semibold text-alert" : p.stock < 10 ? "text-ink" : "text-ink-soft"}`}>
                      {p.stock === 0 ? "Sold out" : `${p.stock} in stock`}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
