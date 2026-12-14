# Rasayana Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-first juice store for Vadodara with COD + Razorpay payments, manual courier tracking, and an admin panel that manages all products, orders, pincodes and settings.

**Architecture:** One Next.js App Router app. Pure domain logic (`src/domain`) has no I/O and is unit-tested. Services (`src/server`) wrap Drizzle/Postgres in transactions and are integration-tested against a real test DB. Route handlers and server actions are thin: validate with Zod, call a service, map errors to HTTP.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind CSS 4, Drizzle ORM 0.45 + `pg`, Zod 4, Razorpay Node SDK 2.9, `jose` (session JWT), `bcryptjs`, `sharp`, Vitest, Playwright 1.63 (matches preinstalled Chromium).

**Spec:** `docs/superpowers/specs/2026-12-14-rasayana-store-design.md`

## Global Constraints

- All money is integer paise. `pricePaise <= mrpPaise` always (DB check + Zod).
- Minimum order 29900 paise; delivery fee 4000 paise; free delivery when subtotal >= 49900. Stored in `settings`, seeded with these values.
- Max 24 units per product per order.
- Phone: 10-digit Indian mobile, `^[6-9]\d{9}$`. Pincode: `^\d{6}$` and present + active in `serviceable_pincodes`.
- Client sends only `{productId, qty}[]`; server computes every amount.
- Order marked PAID only after HMAC-verified Razorpay signature or webhook; processing is idempotent.
- Unpaid online orders expire after 30 minutes and release stock.
- Products with orders are archived, never hard-deleted.
- Secrets only in server env; `.env` git-ignored; `.env.example` committed.
- UI copy in English; prices shown as `₹129` (no decimals when whole).
- Respect `prefers-reduced-motion`.

## Review Focus

1. Two customers buying the last bottle at once → exactly one succeeds, the other gets "Only N left" (Task 5 concurrency test).
2. Razorpay webhook delivered twice, or after the browser already verified → one PAID transition, no double events (Task 5).
3. Admin edits a price while a cart is open → checkout charges the new server price and the cart shows the update (Task 3/5 quote test).
4. Customer looks up an order with the right number but wrong phone → same "not found" as a non-existent order (Task 5).
5. Archived/hidden product still in a localStorage cart → removed at checkout with a clear message, not a crash (Task 3).

---

### Task 1: Scaffold, env, tooling

**Files:** Create `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/env.ts`, `.env.example`, `.gitignore`, `tests/unit/env.test.ts`.

**Interfaces:** Produces `env` (`DATABASE_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` (>=32 chars), `APP_URL`), parsed lazily via `getEnv()`.

- [ ] Test `getEnv` rejects a SESSION_SECRET shorter than 32 chars and accepts a full valid set.
- [ ] Implement; `npm run lint`, `npm run typecheck`, `npm test` pass. Commit.

### Task 2: Database schema, migrations, seed

**Files:** `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`, `drizzle/*` (generated), `scripts/seed.ts`, `tests/helpers/db.ts`.

**Interfaces:** Tables `products`, `product_images`, `orders`, `order_items`, `order_events`, `serviceable_pincodes`, `settings` per spec §8.4. Enums `order_status` (PENDING_PAYMENT, CONFIRMED, PACKED, SHIPPED, DELIVERED, CANCELLED), `payment_status` (PENDING, PAID, FAILED, COD_PENDING, COD_COLLECTED, REFUNDED), `payment_method` (COD, ONLINE). `db` export; `resetTestDb()` truncates all tables and reseeds.

- [ ] Seed: 7 products (slugs orange, pineapple, pomegranate, coconut-water, mango, guava, watermelon; sizeMl 200; MRPs 12900, 12900, 16900, 8900, 11900, 11900, 10900; stock 50), Vadodara pincodes 390001–390025, settings (min_order_paise 29900, delivery_fee_paise 4000, free_delivery_threshold_paise 49900, cod_enabled true, store_phone "", fssai_number "").
- [ ] `npm run db:migrate && npm run db:seed` succeeds twice (seed is idempotent). Commit.

### Task 3: Domain logic (pure)

**Files:** `src/domain/money.ts`, `src/domain/quote.ts`, `src/domain/order-status.ts`, `src/domain/validation.ts`, tests in `tests/unit/`.

**Interfaces:**
- `formatINR(paise: number): string` → `"₹129"`, `"₹129.50"`.
- `computeQuote(lines: {productId: string; qty: number}[], products: QuoteProduct[], s: PricingSettings): QuoteResult` where `QuoteResult = {ok: true; lines; subtotalPaise; deliveryFeePaise; totalPaise} | {ok: false; errors: QuoteError[]}` and `QuoteError` = `{code: "UNAVAILABLE"|"INSUFFICIENT_STOCK"|"MAX_QTY"|"BELOW_MINIMUM"|"EMPTY", productId?, available?}`.
- `canTransition(from: OrderStatus, to: OrderStatus): boolean`.
- Zod: `checkoutSchema`, `productInputSchema`, `phoneSchema`, `pincodeSchema`.

- [ ] Tests: ₹299 exact → fee 4000, total 33900; ₹499 → fee 0; ₹298 → BELOW_MINIMUM; inactive product → UNAVAILABLE; qty 25 → MAX_QTY; duplicate productId lines merged; SHIPPED→CANCELLED false; price > MRP rejected by `productInputSchema`.
- [ ] Implement, pass, commit.

### Task 4: Payment gateway module

**Files:** `src/server/payments/razorpay.ts`, `tests/unit/razorpay.test.ts`.

**Interfaces:** `createGatewayOrder(amountPaise: number, receipt: string): Promise<{id: string}>`; `verifyCheckoutSignature(orderId, paymentId, signature, secret): boolean` (HMAC-SHA256 of `${orderId}|${paymentId}`, timing-safe); `verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean`.

- [ ] Tests with known HMAC vectors: valid → true, tampered/length-mismatch → false (no throw).
- [ ] Implement, pass, commit.

### Task 5: Order service (integration)

**Files:** `src/server/orders.ts`, `src/server/settings.ts`, `src/server/products.ts`, `tests/integration/orders.test.ts`.

**Interfaces:**
- `createOrder(input: CheckoutInput): Promise<{order: OrderSummary; gateway?: {razorpayOrderId; amountPaise; keyId}}>` — one transaction; stock decremented with `UPDATE ... WHERE stock >= qty`; throws `CheckoutError(errors: QuoteError[])`.
- `markOnlinePaid(razorpayOrderId, paymentId): Promise<"updated"|"already">`, `markOnlineFailed(razorpayOrderId)`.
- `expireStaleOrders(now: Date): Promise<number>`.
- `adminTransition(orderId, action: {type:"pack"}|{type:"ship"; courierName; trackingId?; trackingUrl?}|{type:"deliver"}|{type:"cancel"; reason?}|{type:"cod_collected"}|{type:"refunded"}): Promise<void>`; cancel restocks.
- `findOrderForCustomer(orderNumber, phone): Promise<CustomerOrderView|null>`.
- Order number format `RSY-` + 6 uppercase base32 chars, unique.

- [ ] Tests: COD order → CONFIRMED/COD_PENDING, stock down; concurrent last-bottle race (Review 1); `markOnlinePaid` twice → "already", one event (Review 2); stale price (Review 3); wrong phone → null (Review 4); expire releases stock; cancel restocks; ship without courier rejected.
- [ ] Implement, pass, commit.

### Task 6: Admin auth + rate limiting

**Files:** `src/server/auth.ts`, `src/server/rate-limit.ts`, `src/proxy.ts` (Next 16 middleware) , `tests/unit/auth.test.ts`, `tests/unit/rate-limit.test.ts`.

**Interfaces:** `verifyAdminPassword(pw): Promise<boolean>`; `createSession(): Promise<string>`; `requireAdmin(): Promise<void>` (redirects to /admin/login); `rateLimit(key, limit, windowMs): {ok: boolean; retryAfterMs}` (in-memory fixed window; documented as per-instance).

- [ ] Tests: correct/incorrect password; expired/tampered token rejected; 6th login attempt in window blocked.
- [ ] Implement, pass, commit.

### Task 7: API routes

**Files:** `src/app/api/checkout/route.ts`, `api/payments/verify/route.ts`, `api/webhooks/razorpay/route.ts`, `api/pincodes/[code]/route.ts`, `api/products/route.ts` (public catalogue for cart refresh), `api/images/[id]/route.ts`, `api/orders/lookup/route.ts`.

- [ ] Each: Zod parse → service → JSON `{ok, data|error}`; 400 validation, 409 checkout errors, 404 lookup, 429 rate limit; webhook reads raw body, 401 on bad signature, 200 on duplicates. Image route: `Cache-Control: public, max-age=31536000, immutable`.
- [ ] Route tests for webhook signature + checkout 409. Commit.

### Task 8: Storefront UI

**Files:** `src/app/(store)/page.tsx`, `cart/page.tsx`, `checkout/page.tsx`, `order/[orderNumber]/page.tsx`, `track/page.tsx`, `src/components/store/*`, `src/lib/cart.ts` (localStorage store via `useSyncExternalStore`), `public/products/*.svg` (temporary illustrations, labelled in README).

- [ ] Brand system per spec §8.6; product grid; qty steppers; cart drawer + sticky mobile cart bar; free-delivery progress ("Add ₹X for free delivery"); checkout with live pincode check and minimum-order message; Razorpay checkout.js loaded only on checkout; confirmation + track pages with status timeline; footer shows FSSAI/contact from settings; empty, loading and error states.
- [ ] Manual screenshot check at 390×844 and 1440×900. Commit.

### Task 9: Admin UI

**Files:** `src/app/admin/(auth)/login/page.tsx`, `src/app/admin/(panel)/layout.tsx`, `orders/page.tsx`, `orders/[id]/page.tsx`, `products/page.tsx`, `products/new/page.tsx`, `products/[id]/page.tsx`, `pincodes/page.tsx`, `settings/page.tsx`, `src/app/admin/actions/*.ts`, `src/server/images.ts`.

**Interfaces:** `saveProductImage(file: File): Promise<string>` — max 5 MB, jpeg/png/webp only, sharp resize to 800×800 cover → WebP q82.

- [ ] Server actions all call `requireAdmin()` first; product create/edit/archive/delete (delete blocked when orders exist); order actions per Task 5; WhatsApp link `https://wa.me/91{phone}?text=...`; pincode add/toggle/remove; settings form.
- [ ] Integration test for image validation + product delete guard. Commit.

### Task 10: E2E, docs, final verification

**Files:** `playwright.config.ts`, `tests/e2e/*.spec.ts`, `README.md`.

- [ ] E2E: COD purchase on mobile viewport → track by number+phone; below-minimum blocked; unserviceable pincode blocked; admin login → ship with courier → customer sees tracking; admin adds a new product → appears on storefront.
- [ ] README: setup, env, scripts, architecture, Razorpay test/live steps, webhook URL, deployment options, launch blockers (photos, logo, FSSAI, Razorpay KYC, pincode list).
- [ ] lint, typecheck, unit+integration, e2e, `next build` all green. Commit.
