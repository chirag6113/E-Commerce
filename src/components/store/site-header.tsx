import Link from "next/link";
import { CartButton } from "./cart-button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="display-wide text-2xl font-black tracking-tight text-leaf-deep" aria-label="Rasayana home">
          Rasayana
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3">
          <Link href="/track" className="whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-ice hover:text-ink">
            Track order
          </Link>
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
