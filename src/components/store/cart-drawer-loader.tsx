import { connection } from "next/server";
import { getPublicSettings } from "@/server/store-data";
import { CartDrawer } from "./cart-drawer";

export async function CartDrawerLoader() {
  await connection();
  const s = await getPublicSettings();
  return <CartDrawer pricing={s} />;
}
