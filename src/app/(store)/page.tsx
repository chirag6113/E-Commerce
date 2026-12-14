import { Suspense } from "react";
import { connection } from "next/server";
import { formatINR } from "@/domain/money";
import { BottleArt, ProductVisual } from "@/components/store/bottle-art";
import { FruitArt } from "@/components/store/fruit-art";
import { ProductCard } from "@/components/store/product-card";
import { getCatalog, getPublicSettings } from "@/server/store-data";

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-ice">
        <div className="mx-auto grid max-w-6xl items-end gap-8 px-4 pt-10 sm:px-6 md:grid-cols-[1fr_1.1fr] md:gap-10 md:pt-16">
          <div className="md:pb-20">
            <h1 className="display-wide text-[2.6rem] font-extrabold leading-[0.98] text-leaf-deep sm:text-6xl lg:text-[4.25rem]">
              Fresh juice, delivered across Vadodara.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              Seven flavours in 200 ml bottles. Pay with UPI, card or cash when it arrives.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a
                href="#flavours"
                className="inline-flex h-12 items-center rounded-full bg-leaf px-7 font-semibold text-white transition hover:bg-leaf-deep active:scale-95"
              >
                Choose your flavours
              </a>
              <Suspense fallback={<div className="h-10" />}>
                <DeliveryTerms />
              </Suspense>
            </div>
          </div>
          <Suspense fallback={<Shelf />}>
            <HeroShelf />
          </Suspense>
        </div>
      </section>

      <section id="flavours" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h2 className="display-wide text-3xl font-extrabold sm:text-4xl">Pick your flavours</h2>
          <p className="text-sm text-ink-soft">Mix any flavours. Every bottle is 200 ml.</p>
        </div>
        <Suspense fallback={<GridSkeleton />}>
          <ProductGrid />
        </Suspense>
      </section>

      <section className="mt-20 -mb-24 bg-ice">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <h2 className="display-wide text-3xl font-extrabold sm:text-4xl">How delivery works</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-10">
            {[
              ["Order here", "Choose your bottles and pay online, or pick cash on delivery."],
              ["We pack it", "Your bottles are packed and handed to a local courier."],
              ["It reaches you", "Follow the courier from your order page. Keep your order number handy."],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-4 sm:block">
                <span className="display-wide grid h-11 w-11 shrink-0 place-items-center rounded-full bg-leaf text-lg font-extrabold text-white">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold sm:mt-4">{title}</h3>
                  <p className="mt-1 text-ink-soft">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

async function HeroShelf() {
  await connection();
  const products = await getCatalog();
  return <Shelf products={products.slice(0, 7)} />;
}

function Shelf({ products }: { products?: Awaited<ReturnType<typeof getCatalog>> }) {
  return (
    <div className="relative px-2 pb-3" aria-hidden>
      <div className="pointer-events-none absolute inset-0 -z-0">
        <FruitArt name="orange" color="#f08a24" className="shelf-fruit absolute -top-[6%] left-[2%] w-[34%]" />
        <FruitArt name="watermelon" color="#ee4c5c" className="shelf-fruit absolute top-[4%] right-[-4%] w-[40%] [animation-delay:120ms]" />
        <FruitArt name="pineapple" color="#f5cf3f" className="shelf-fruit absolute top-[30%] left-[32%] w-[30%] [animation-delay:240ms]" />
      </div>
      <div className="relative flex items-end justify-center pt-[18%]">
        {products?.map((p, i) => (
          <div
            key={p.id}
            className="shelf-bottle -mx-[2.4%] w-[19%] shrink-0"
            style={{ animationDelay: `${200 + i * 70}ms`, zIndex: i % 2 ? 1 : 2 }}
          >
            <ProductVisual name={p.name} imageId={p.imageId} accentColor={p.accentColor} sizeMl={p.sizeMl} className="block h-auto w-full drop-shadow-[0_10px_10px_rgba(18,56,32,0.18)]" />
          </div>
        ))}
        {!products && <BottleArt color="#d6dfd4" label="" className="h-48 w-auto opacity-0 sm:h-72" />}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-3 rounded-t-md bg-leaf-deep" />
    </div>
  );
}

async function DeliveryTerms() {
  await connection();
  const s = await getPublicSettings();
  return (
    <p className="max-w-[16rem] text-sm leading-snug text-ink-soft">
      <span className="font-semibold text-ink">{formatINR(s.deliveryFeePaise)} delivery</span>, free above{" "}
      <span className="font-semibold text-ink">{formatINR(s.freeDeliveryThresholdPaise)}</span>. Minimum order{" "}
      <span className="font-semibold text-ink">{formatINR(s.minOrderPaise)}</span>.
    </p>
  );
}

async function ProductGrid() {
  await connection();
  const products = await getCatalog();
  if (products.length === 0) {
    return (
      <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-line p-10 text-center">
        <p className="text-lg font-semibold">No flavours are on sale right now.</p>
        <p className="mt-1 text-ink-soft">Please check back soon.</p>
      </div>
    );
  }
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4" aria-busy="true" aria-label="Loading flavours">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-[var(--radius-card)] bg-ice" />
          <div className="space-y-2 px-1 pt-3">
            <div className="h-5 w-2/3 animate-pulse rounded bg-ice" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-ice" />
          </div>
        </div>
      ))}
    </div>
  );
}
