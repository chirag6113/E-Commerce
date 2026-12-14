import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { serviceablePincodes } from "@/db/schema";
import { pincodeSchema } from "@/domain/validation";

export async function listPincodes() {
  return getDb().select().from(serviceablePincodes).orderBy(asc(serviceablePincodes.pincode));
}

export async function addPincode(pincode: string, area: string): Promise<void> {
  const parsed = pincodeSchema.safeParse(pincode);
  if (!parsed.success) throw new Error("Enter a 6-digit pincode");
  await getDb()
    .insert(serviceablePincodes)
    .values({ pincode: parsed.data, area: area.trim().slice(0, 80), active: true })
    .onConflictDoUpdate({ target: serviceablePincodes.pincode, set: { active: true, area: area.trim().slice(0, 80) } });
}

export async function setPincodeActive(pincode: string, active: boolean): Promise<void> {
  await getDb().update(serviceablePincodes).set({ active }).where(eq(serviceablePincodes.pincode, pincode));
}

export async function removePincode(pincode: string): Promise<void> {
  await getDb().delete(serviceablePincodes).where(eq(serviceablePincodes.pincode, pincode));
}
