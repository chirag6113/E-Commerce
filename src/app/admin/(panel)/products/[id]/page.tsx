import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PageLoading } from "@/components/admin/page-loading";
import { ProductForm } from "@/components/admin/product-form";
import { getAdminProduct } from "@/server/admin-products";
import { requireAdmin } from "@/server/admin-session";

export const metadata = { title: "Edit product" };

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const p = await getAdminProduct(id.data);
  if (!p) notFound();
  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="text-sm font-semibold text-ink-soft hover:text-ink">
        ← Products
      </Link>
      <h1 className="text-2xl font-bold">{p.name}</h1>
      <ProductForm key={p.updatedAt.toISOString()} initial={{ ...p, archived: Boolean(p.archivedAt) }} />
    </div>
  );
}
