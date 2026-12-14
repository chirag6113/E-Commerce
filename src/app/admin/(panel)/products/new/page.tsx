import Link from "next/link";
import { Suspense } from "react";
import { PageLoading } from "@/components/admin/page-loading";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/server/admin-session";

export const metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="text-sm font-semibold text-ink-soft hover:text-ink">
        ← Products
      </Link>
      <h1 className="text-2xl font-bold">Add product</h1>
      <ProductForm
        initial={{ id: null, name: "", slug: "", description: "", sizeMl: 200, mrpPaise: 0, pricePaise: 0, stock: 0, active: true, accentColor: "#2f6b3a", sortOrder: 100, imageId: null, archived: false }}
      />
    </div>
  );
}
