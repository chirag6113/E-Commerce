import { and, asc, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb } from "@/db/client";
import { orderEvents, orderItems, orders, type Order, type OrderStatus } from "@/db/schema";

export const ADMIN_PAGE_SIZE = 25;

export async function listAdminOrders({ status, q, page = 1 }: { status?: OrderStatus; q?: string; page?: number }) {
  const conds: SQL[] = [];
  if (status) conds.push(eq(orders.status, status));
  const term = q?.trim();
  if (term) {
    const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    conds.push(or(ilike(orders.orderNumber, like), ilike(orders.phone, like), ilike(orders.customerName, like))!);
  }
  const where = conds.length ? and(...conds) : undefined;
  const db = getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(ADMIN_PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * ADMIN_PAGE_SIZE),
    db.select({ total: count() }).from(orders).where(where),
  ]);
  return { rows, total, page, pageSize: ADMIN_PAGE_SIZE };
}

export async function getAdminOrder(id: string) {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return null;
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt)),
  ]);
  return { order, items, events } satisfies { order: Order; items: unknown[]; events: unknown[] };
}

export async function countOrdersNeedingAction(): Promise<number> {
  const [{ n }] = await getDb()
    .select({ n: count() })
    .from(orders)
    .where(or(eq(orders.status, "CONFIRMED"), eq(orders.status, "PACKED")));
  return n;
}
