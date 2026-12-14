import { Suspense } from "react";
import { PageLoading } from "@/components/admin/page-loading";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireAdmin } from "@/server/admin-session";
import { getStoreSettings } from "@/server/settings";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Suspense fallback={<PageLoading />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  await requireAdmin();
  const s = await getStoreSettings();
  return <SettingsForm initial={{ ...s.pricing, codEnabled: s.codEnabled, storePhone: s.storePhone, storeEmail: s.storeEmail, fssaiNumber: s.fssaiNumber }} />;
}
