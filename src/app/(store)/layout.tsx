import { Suspense } from "react";
import { CartDrawerLoader } from "@/components/store/cart-drawer-loader";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <Suspense fallback={<footer className="mt-24 h-64 bg-leaf-deep" />}>
        <SiteFooter />
      </Suspense>
      <Suspense fallback={null}>
        <CartDrawerLoader />
      </Suspense>
    </>
  );
}
