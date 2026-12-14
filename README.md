# Rasayana — online juice store

An online store for Rasayana juices (200 ml bottles), delivering within Vadodara. Customers order from their phone and pay by **UPI, card/netbanking/wallet (Razorpay)** or **cash on delivery**. The owner runs everything from a password-protected **admin panel**: orders, courier tracking, products and photos, delivery pincodes and store settings.

- Design: [`docs/superpowers/specs/2026-12-14-rasayana-store-design.md`](docs/superpowers/specs/2026-12-14-rasayana-store-design.md)
- Implementation plan: [`docs/superpowers/plans/2026-12-14-rasayana-store.md`](docs/superpowers/plans/2026-12-14-rasayana-store.md)

## Before going live (launch checklist)

These are **not done yet** and need the owner:

1. **Product photos and logo.** Products currently show a drawn bottle illustration. Upload real photos in **Admin → Products → (product) → Product photo**.
2. **FSSAI licence number.** Required for selling food online. Add it in **Admin → Settings**. The footer shows it.
3. **Customer care phone/email.** Set these in **Admin → Settings**.
4. **Razorpay live account.** Complete Razorpay KYC, switch to `rzp_live_` keys, and add the webhook (see below). Place one real low-value order and refund it before announcing the store.
5. **Delivery pincodes.** The store is seeded with 390001–390025. Check the list in **Admin → Pincodes** and add or remove areas.
6. **Starting stock.** Each flavour is seeded with 50 bottles. Set the real counts in **Admin → Products**.
7. **Hosting, domain and HTTPS.** See [Deployment](#deployment).

## Features

**Storefront** (mobile-first)
- Flavour shelf with prices (MRP), stock-aware "Sold out" state, quantity steppers.
- Cart drawer with a free-delivery progress bar; minimum order ₹299, delivery ₹40, free from ₹499 (all editable in admin).
- Checkout: live pincode check (Vadodara only), UPI / card / cash on delivery.
- Order page with a status timeline and the courier's tracking link. Customers reach it from a private link, or with **order number + mobile number** on `/track`.
- Bottles are reserved at checkout. Unpaid online orders expire after 30 minutes and release their stock.

**Admin panel** (`/admin`)
- **Orders:** filter by status, search by order number, phone or name. Order actions: Mark packed → Ship (courier name, tracking ID/link) → Mark delivered, plus Cancel (restocks), Mark cash collected, Mark refunded. One-tap call and WhatsApp buttons, copyable address, full history.
- **Products:** add, edit, hide, archive, delete; price (never above MRP), MRP, size, stock, colour, position, photo upload (auto-resized to WebP).
- **Pincodes:** add, switch off or remove delivery areas.
- **Settings:** minimum order, delivery fee, free-delivery threshold, COD on/off, contact details, FSSAI number.

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4, fonts Anybody + Hanken Grotesk (`next/font`) |
| Database | PostgreSQL + Drizzle ORM (migrations in `drizzle/`) |
| Payments | Razorpay Standard Checkout + webhooks |
| Images | `sharp`, stored in Postgres (`product_images`), served from `/api/images/:id` with immutable caching |
| Auth (admin) | Single admin password (scrypt hash) + signed, httpOnly session cookie (`jose`) |
| Tests | Vitest (unit + integration on a real Postgres), Playwright (end-to-end) |

## Architecture

```
src/
  domain/        Pure business rules, no I/O: pricing quote, order status rules, validation, money format
  db/            Drizzle schema, client, migrations runner, idempotent seed
  server/        Services (orders, catalog, settings, admin-*), payments, auth, rate limiting
  app/
    (store)/     Storefront pages: home, checkout, order/[orderNumber], track
    admin/       Login + panel pages, server actions (actions.ts)
    api/         checkout, quote, payments/verify, webhooks/razorpay, pincodes, orders/lookup, images
  components/    store/ and admin/ UI
  proxy.ts       Sends visitors without a session to /admin/login (every admin page/action re-checks)
```

Key rules:
- **The browser only sends product IDs and quantities.** All prices, delivery fees and totals are calculated on the server (`src/domain/quote.ts`) inside the checkout transaction.
- **Stock is reserved with row locks**, so two people can't buy the last bottle.
- **An order is only marked paid after the Razorpay signature is verified** (browser callback) **or a signed webhook arrives.** Both paths are idempotent, and the amount is checked against the order total.
- A payment that arrives after an order expired re-reserves stock if available. Otherwise the order is flagged "Refund needed" in the admin panel.

## Local setup

Requirements: Node.js 22+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env            # then fill it in (see below)
npm run admin:hash -- "choose-a-strong-password"   # paste the output line into .env
npm run db:migrate
npm run db:seed                 # 7 flavours, Vadodara pincodes, default settings (safe to re-run)
npm run dev                     # http://localhost:3000, admin at /admin
```

### Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `RAZORPAY_KEY_ID` / `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay key ID (same value; the public one is used by the browser checkout) |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret (server only) |
| `RAZORPAY_WEBHOOK_SECRET` | Secret you choose when creating the Razorpay webhook |
| `ADMIN_PASSWORD_HASH` | Output of `npm run admin:hash -- "password"` (format `scrypt:…`) |
| `SESSION_SECRET` | Random string ≥ 32 chars, e.g. `openssl rand -base64 48` |
| `APP_URL` | Public URL of the store, e.g. `https://rasayana.example` |

Never commit `.env`. `.env.test` and `.env.e2e` contain only dummy values for the test databases.

### Razorpay

1. Razorpay Dashboard → API Keys: create **test** keys (`rzp_test_…`) and put them in `.env`.
2. Dashboard → Webhooks: add `https://YOUR_DOMAIN/api/webhooks/razorpay` with a secret (same as `RAZORPAY_WEBHOOK_SECRET`) and the events **payment.captured**, **payment.failed** and **order.paid**.
3. Make sure payments are set to auto-capture so `payment.captured` fires.
4. After KYC, switch both key variables to the live keys and update the webhook secret if it changed.

The signature formats were implemented from Razorpay's documented behaviour but could not be re-checked against their docs from the build environment. **Run a test-mode payment end to end before going live.**

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / server (the build needs no database or secrets) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit + integration tests (needs the `rasayana_test` database from `.env.test`) |
| `npm run test:e2e` | Playwright end-to-end tests: builds the app and runs it on port 3100 against `rasayana_e2e` (`.env.e2e`) |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` / `npm run db:seed` | Apply migrations / insert missing seed rows |
| `npm run admin:hash -- "pw"` | Generate `ADMIN_PASSWORD_HASH` |

Test databases: create `rasayana_test` and `rasayana_e2e` owned by the user in `.env.test` / `.env.e2e`. The tests wipe and reseed them on every run, and refuse to touch a database whose name does not contain `_test` or `_e2e`.

## Deployment

The app is a standard Node.js server and needs PostgreSQL. Two reasonable options; compare current pricing before choosing (not decided yet, and nothing has been purchased):

- **Vercel + managed Postgres (e.g. Neon or Supabase).** Set the env vars in the project, run `npm run db:migrate` against the production database, and point the Razorpay webhook to the Vercel domain.
- **A VPS (e.g. Hostinger VPS) running Node 22 + PostgreSQL** behind Nginx with HTTPS: `npm ci && npm run build && npm run db:migrate && npm start` under a process manager (systemd/pm2). Shared web-hosting plans without Node.js support are not suitable.

Notes:
- Admin login and checkout rate limits are kept in memory per server instance. That's fine for one server; use a shared store (e.g. Redis) if you run several.
- Expired unpaid orders are cleaned up when someone checks out or opens the admin orders list (no cron needed).
- Take regular PostgreSQL backups. Product photos live in the database too.

## Known limitations

- No customer accounts, coupons, GST invoices or automatic SMS/WhatsApp messages (the admin has a one-tap WhatsApp button instead).
- Courier pickup is booked manually in the courier's own app. Automatic booking (e.g. Shiprocket) can be added later.
- Refunds are made in the Razorpay dashboard, then recorded in the admin panel.
- UI is English only.
