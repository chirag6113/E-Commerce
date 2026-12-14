"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/admin/actions";

const LINKS = [
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/pincodes", label: "Pincodes" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/admin/orders" className="display-wide shrink-0 py-3 text-lg font-black text-leaf-deep">
          Rasayana <span className="font-sans text-sm font-medium text-ink-soft">admin</span>
        </Link>
        <nav className="-mb-px flex flex-1 gap-1 overflow-x-auto" aria-label="Admin">
          {LINKS.map((l) => {
            const active = path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap border-b-2 px-3 py-4 text-sm font-semibold transition ${
                  active ? "border-leaf text-leaf-deep" : "border-transparent text-ink-soft hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/" target="_blank" className="hidden text-sm text-ink-soft hover:text-ink sm:inline">
            View shop
          </Link>
          <form action={logout}>
            <button className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-ice hover:text-ink">Log out</button>
          </form>
        </div>
      </div>
    </header>
  );
}
