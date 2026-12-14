import Link from "next/link";
import { Suspense } from "react";
import { formatINR } from "@/domain/money";
import { ORDER_STATUSES, type OrderStatus } from "@/domain/order-status";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/status-badge";
import { PageLoading } from "@/components/admin/page-loading";
import { requireAdmin } from "@/server/admin-session";
import { listAdminOrders } from "@/server/admin-orders";
import { expireStaleOrders } from "@/server/orders";

export const metadata = { title: "Orders" };

type SP = Promise<{ status?: string; q?: string; page?: string }>;

const TABS: { status?: OrderStatus; label: string }[] = [
  { label: "All" },
  { status: "CONFIRMED", label: "New" },
  { status: "PACKED", label: "Packed" },
  { status: "SHIPPED", label: "With courier" },
  { status: "DELIVERED", label: "Delivered" },
  { status: "PENDING_PAYMENT", label: "Awaiting payment" },
  { status: "CANCELLED", label: "Cancelled" },
];

const fmtDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function OrdersPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  await expireStaleOrders();
  const { rows, total, pageSize } = await listAdminOrders({ status, q: sp.q, page });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status, q: sp.q, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">Orders</h1>
        <form className="flex w-full gap-2 sm:w-auto" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <input
            name="q"
            defaultValue={sp.q}
            placeholder="Order no., phone or name"
            aria-label="Search orders"
            className="h-11 w-full rounded-lg border border-line bg-white px-3 sm:w-72"
          />
          <button className="h-11 rounded-lg bg-white px-4 font-semibold ring-1 ring-line hover:bg-ice">Search</button>
        </form>
      </div>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Filter by status">
        {TABS.map((t) => {
          const active = t.status === status;
          return (
            <Link
              key={t.label}
              href={href({ status: t.status, page: undefined })}
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold ${active ? "bg-ink text-white" : "bg-white text-ink-soft ring-1 ring-line hover:text-ink"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-semibold">{sp.q ? "No orders match your search." : status ? "No orders with this status." : "No orders yet."}</p>
          <p className="mt-1 text-sm text-ink-soft">{sp.q || status ? "Try another filter." : "New orders will appear here as soon as customers check out."}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
          {rows.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-ice sm:grid-cols-[9rem_1fr_8rem_7rem_6rem]">
                <span className="tabular text-sm font-semibold tracking-wide">{o.orderNumber}</span>
                <span className="order-3 col-span-2 truncate text-sm sm:order-none sm:col-span-1">
                  {o.customerName} <span className="text-ink-soft">· {o.phone} · {o.pincode}</span>
                </span>
                <span className="order-2 justify-self-end sm:order-none sm:justify-self-start">
                  <OrderStatusBadge status={o.status} />
                </span>
                <span className="order-4 text-xs text-ink-soft sm:order-none">
                  <PaymentBadge status={o.paymentStatus} />
                  <br />
                  {fmtDate.format(o.createdAt)}
                </span>
                <span className="tabular order-5 justify-self-end font-semibold sm:order-none">{formatINR(o.totalPaise)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? <Link className="rounded-lg px-3 py-2 font-semibold ring-1 ring-line" href={href({ page: String(page - 1) })}>Previous</Link> : <span />}
          <span className="text-ink-soft">
            Page {page} of {pages} · {total} orders
          </span>
          {page < pages ? <Link className="rounded-lg px-3 py-2 font-semibold ring-1 ring-line" href={href({ page: String(page + 1) })}>Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
