import type { Metadata } from "next";
import { TrackForm } from "@/components/store/track-form";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="display-wide text-3xl font-black">Track your order</h1>
      <p className="mt-2 text-ink-soft">Enter the order number from your confirmation page and the mobile number you ordered with.</p>
      <div className="mt-8">
        <TrackForm />
      </div>
    </div>
  );
}
