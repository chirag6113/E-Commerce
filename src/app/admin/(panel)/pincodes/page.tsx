import { Suspense } from "react";
import { PageLoading } from "@/components/admin/page-loading";
import { PincodeManager } from "@/components/admin/pincode-manager";
import { listPincodes } from "@/server/admin-pincodes";
import { requireAdmin } from "@/server/admin-session";

export const metadata = { title: "Pincodes" };

export default function PincodesPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Delivery pincodes</h1>
      <Suspense fallback={<PageLoading />}>
        <Pincodes />
      </Suspense>
    </div>
  );
}

async function Pincodes() {
  await requireAdmin();
  return <PincodeManager pins={await listPincodes()} />;
}
