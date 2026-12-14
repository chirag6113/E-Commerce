import { Suspense } from "react";
import { connection } from "next/server";
import { formatINR } from "@/domain/money";
import { BottleArt, ProductVisual } from "@/components/store/bottle-art";
import { ProductCard } from "@/components/store/product-card";
import { getCatalog, getPublicSettings } from "@/server/store-data";

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-ice">
        <div className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-12 sm:px-6 md:grid-cols-[1fr_1.15fr] md:pt-16">
          <div className="md:pb-24">
            <h1 className="display-wide text-[2.5rem] font-black leading-[0.95] text-leaf-deep sm:text-6xl lg:text-[3.9rem]">
              Fresh juice, delivered across Vadodara.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
              Seven flavours in 200 ml bottles. Pay with UPI, card or cash when it arrives.
            </p>
            <a
              href="#flavours"
              className="mt-8 inline-flex h-12 items-center rounded-full bg-leaf px-7 font-semibold text-white transition hover:bg-leaf-deep active:scale-95"
            >
              Choose your flavours
            </a>
          </div>
          <Suspense fallback={<Shelf />}>
            <HeroShelf />
          </Suspense>
        </div>
      </section>

      <section id="flavours" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="display-wide text-3xl font-black sm:text-4xl">Pick your flavours</h2>
          <Suspense fallback={null}>
            <DeliveryTerms />
          </Suspense>
        </div>
        <Suspense fallback={<GridSkeleton />}>
          <ProductGrid />
        </Suspense>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <h2 className="display-wide text-3xl font-black sm:text-4xl">How delivery works</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3">
          {[
            ["Order here", "Choose your bottles and pay online, or pick cash on delivery."],
            ["We pack it", "Your bottles are packed and handed to a local courier."],
            ["It reaches you", "Follow the courier from your order page. Keep your order number handy."],
          ].map(([title, body], i) => (
            <li key={title} className="rounded-[var(--radius-card)] border border-line p-6">
              <span className="display-wide grid h-10 w-10 place-items-center rounded-full bg-sun text-lg font-black text-ink">{i + 1}</span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>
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
      <div className="flex items-end justify-center">
        {products?.map((p, i) => (
          <div
            key={p.id}
            className="shelf-bottle -mx-[2.6%] w-[19.5%] shrink-0"
            style={{ animationDelay: `${i * 70}ms`, zIndex: i % 2 ? 1 : 2 }}
          >
            <ProductVisual name={p.name} imageId={p.imageId} accentColor={p.accentColor} sizeMl={p.sizeMl} className="block h-auto w-full" />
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
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
      <div className="flex gap-1.5">
        <dt>Minimum order</dt>
        <dd className="font-semibold text-ink">{formatINR(s.minOrderPaise)}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt>Delivery</dt>
        <dd className="font-semibold text-ink">{formatINR(s.deliveryFeePaise)}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt>Free delivery from</dt>
        <dd className="font-semibold text-ink">{formatINR(s.freeDeliveryThresholdPaise)}</dd>
      </div>
    </dl>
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
    <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" aria-busy="true" aria-label="Loading flavours">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[var(--radius-card)] ring-1 ring-line">
          <div className="aspect-[4/5] animate-pulse bg-ice" />
          <div className="space-y-2 p-4">
            <div className="h-5 w-2/3 animate-pulse rounded bg-ice" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-ice" />
          </div>
        </div>
      ))}
    </div>
  );
}
