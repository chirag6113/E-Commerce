import Link from "next/link";
import { connection } from "next/server";
import { getPublicSettings } from "@/server/store-data";

export async function SiteFooter() {
  await connection();
  const s = await getPublicSettings();
  return (
    <footer className="mt-24 bg-leaf-deep text-white/85">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="display-wide text-2xl font-black text-white">Rasayana</p>
          <p className="mt-2 max-w-xs text-sm">Juice in 200 ml bottles, delivered across Vadodara.</p>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-white">Help</p>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/track" className="underline-offset-4 hover:underline">
                Track your order
              </Link>
            </li>
            {s.storePhone && (
              <li>
                Call or WhatsApp{" "}
                <a href={`tel:+91${s.storePhone}`} className="underline-offset-4 hover:underline">
                  +91 {s.storePhone}
                </a>
              </li>
            )}
            {s.storeEmail && (
              <li>
                <a href={`mailto:${s.storeEmail}`} className="underline-offset-4 hover:underline">
                  {s.storeEmail}
                </a>
              </li>
            )}
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-white">Food safety</p>
          <p className="mt-3">{s.fssaiNumber ? `FSSAI licence no. ${s.fssaiNumber}` : "FSSAI licence number coming soon."}</p>
          <p className="mt-6 text-white/60">© {new Date().getFullYear()} Rasayana</p>
        </div>
      </div>
    </footer>
  );
}
