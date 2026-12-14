# Rasayana Online Store — Design

Date: 2026-12-14
Status: Draft, awaiting owner approval

## 1. Intent

Rasayana sells fruit juices in 200 ml bottles. Today there is no way for a
customer to order directly. This store lets people in **Vadodara** browse the
7 flavours, order from their phone, and pay by **cash on delivery, UPI, or
card/netbanking/wallet**. Orders reach the owner in an admin panel, the owner
books a local courier by hand, and the customer can see their order's status.

Success = a Vadodara customer can go from landing page to a placed, paid (or
COD) order in under 2 minutes on a phone, and the owner can process an order
from "new" to "delivered" without leaving the admin panel (except to book the
courier in the courier's own app).

## 2. Goals

- Mobile-first storefront with the 7 flavours, MRP shown, add to cart.
- Guest checkout (no customer accounts): name, phone, address, pincode.
- Delivery restricted to serviceable Vadodara pincodes, editable by admin.
- Payments: COD, and online (UPI + card/netbanking/wallet) via Razorpay.
- Prices, totals and stock always computed on the server.
- Order status page the customer can open by order number + phone.
- Password-protected admin panel: orders, statuses, courier tracking,
  products (price, stock, active), pincodes, store settings.
- Courier is booked manually; admin records courier name + tracking ID/link.

## 3. Non-goals (v1)

- Customer accounts / login, wishlists, reviews, coupons.
- Automatic courier booking (Shiprocket/Porter API) — later; data model leaves
  room for it (see §8).
- SMS/WhatsApp/email API notifications (paid services). v1 gives the admin a
  one-tap "WhatsApp customer" link (wa.me with prefilled text) — free.
- Delivery outside Vadodara, multiple warehouses.
- Automated refunds (done manually in the Razorpay dashboard; admin marks
  the order refunded).
- GST tax invoices, Gujarati/Hindi UI, subscriptions, mixed packs/bundles.

## 4. Anti-goals

- A store that looks like a generic template. It must look like the juice brand.
- Any way for a browser to change a price, total, or payment status.
- An order marked "paid" without a verified Razorpay signature or webhook.
- Selling more bottles than are in stock.
- Placeholder product images shipped as final.

## 5. Constraints

- Products are perishable: fast local delivery only; Vadodara only.
- Selling price must never exceed MRP (Indian Legal Metrology rule). Admin
  may set a selling price ≤ MRP; default selling price = MRP.
- Food business selling online: the footer must show the FSSAI licence
  number (owner to provide).
- Razorpay requires a verified business account to go live; the store must
  work in Razorpay **test mode** until then.
- Budget: prefer free tiers / low monthly cost.

## 6. Catalogue (seed data)

All 200 ml bottles. Prices in INR, stored as integer paise.

| Flavour | MRP |
|---|---|
| Orange | 129 |
| Pineapple | 129 |
| Pomegranate | 169 |
| Coconut Water | 89 |
| Mango | 119 |
| Guava | 119 |
| Watermelon | 109 |

## 7. Approaches considered

### Courier handling
- **A. Manual booking, store tracks it — CHOSEN.** Admin books the courier in
  its own app, pastes tracking ID/link. Any courier, no account, launch now.
  Cost: ~1 min manual work per order.
- B. Shiprocket API auto-booking. Hands-off, handles COD remittance; needs an
  account, per-order fees, aggregator lock-in. Planned for later.
- C. Direct Porter/Borzo API. Cheapest per trip; business onboarding, COD
  harder. Rejected for now.

### Tech stack (builder's call, stated to owner)
- **Next.js (App Router, TypeScript) + PostgreSQL + Drizzle ORM — CHOSEN.**
  (Drizzle instead of Prisma: Prisma's current `latest` tag is a release
  candidate; Drizzle is stable, has no engine binary, and suits serverless.) One
  codebase for storefront, API and admin; server components keep price logic
  on the server; large ecosystem; deployable on Vercel or any Node host.
- Laravel/PHP — runs on cheap shared hosting, but slower to build a polished
  mobile UI with. Rejected.
- Shopify/WooCommerce — fastest to launch, but monthly fees/plugins, less
  control over design; owner asked for a store built from scratch. Rejected.

### Payments
- **Razorpay Standard Checkout — CHOSEN.** One integration covers UPI (intent
  + QR), cards, netbanking, wallets; widely used in India.
- Cashfree — comparable; kept as an alternative behind a small payment
  module interface. Final gateway choice can change before go-live without
  touching checkout UI.

## 8. Design

### 8.1 Customer journey
1. **Home**: brand hero, the 7 flavour cards (photo, name, 200 ml, price,
   Add / − qty +). Out-of-stock cards show "Sold out" and disable Add.
   Delivery note: "Delivering across Vadodara".
2. **Cart** (slide-over drawer on mobile, page also at /cart): lines, qty,
   subtotal, delivery fee, total. Cart lives in localStorage; server
   re-validates everything at checkout.
3. **Checkout** (/checkout): name, 10-digit Indian mobile, address lines,
   landmark, pincode (checked live against serviceable list), payment method
   (UPI / Card-Netbanking-Wallet / Cash on Delivery).
4. **Place order** → server creates the order:
   - COD → status CONFIRMED, payment COD_PENDING → confirmation page.
   - Online → status PENDING_PAYMENT, Razorpay order created → Razorpay
     Checkout opens → on success the browser posts ids + signature → server
     verifies HMAC → PAID + CONFIRMED → confirmation page. Webhook
     (payment.captured / payment.failed) is the source of truth if the browser
     never returns.
5. **Confirmation / Track** (/order/[orderNumber], requires phone match or a
   signed link): status timeline, items, total, payment method, courier name
   + tracking link once shipped.

### 8.2 Admin
- Login at /admin with a single admin password (bcrypt hash in env), signed
  httpOnly session cookie, login rate-limited.
- **Orders**: list with filters (status, date, payment), newest first,
  paginated. Detail: customer, address (copy button), items, payment info,
  actions: Mark packed → Mark shipped (courier name + tracking ID/URL
  required) → Mark delivered; Cancel (restocks); Mark COD paid; Mark refunded.
  "WhatsApp customer" button with prefilled status message.
- **Products** (fully admin-managed, owner decision 2026-12-14): add new
  products, edit name, description, size (ml), selling price (≤ MRP
  enforced), MRP, stock, sort order, accent colour, active/hidden, upload
  image. Products with orders are archived (hidden), never hard-deleted, so
  order history stays intact; products without orders can be deleted.
  Images are resized to WebP on upload and stored in Postgres (no paid
  storage service), served with long cache headers.
- **Pincodes**: list, add, remove serviceable pincodes (seeded with Vadodara
  city pincodes 390001–390025 range, owner to confirm).
- **Settings**: delivery fee, free-delivery threshold, minimum order value,
  COD on/off, store contact phone, FSSAI number.

### 8.3 Order states
- Order status: PENDING_PAYMENT → CONFIRMED → PACKED → SHIPPED → DELIVERED;
  CANCELLED from any state before SHIPPED.
- Payment status: PENDING, PAID, FAILED, COD_PENDING, COD_COLLECTED, REFUNDED.
- Stock is reserved (decremented) inside the transaction that creates the
  order; restored on cancel and on PENDING_PAYMENT orders that expire after
  30 minutes unpaid.

### 8.4 Data model (Drizzle)
- Product(id, slug, name, description, sizeMl, mrpPaise, pricePaise, stock,
  active, imageId, accentColor, sortOrder)
- ProductImage(id, mime, data bytea, width, height, createdAt)
- Order(id, orderNumber, status, paymentMethod, paymentStatus,
  customerName, phone, addressLine1, addressLine2, landmark, pincode,
  subtotalPaise, deliveryFeePaise, totalPaise, razorpayOrderId,
  razorpayPaymentId, courierName, trackingId, trackingUrl, timestamps)
- OrderItem(id, orderId, productId, nameSnapshot, unitPricePaise, qty)
- ServiceablePincode(pincode, area, active)
- Setting(key, value)
- OrderEvent(id, orderId, type, note, createdAt) — audit trail of status
  changes.
- Indexes: Order(orderNumber unique), Order(phone), Order(status, createdAt),
  Order(razorpayOrderId unique).

### 8.5 Security
- All money math server-side in integer paise; client sends only product ids
  and quantities.
- Zod validation on every API input.
- Razorpay signature verified with HMAC-SHA256; webhook body verified with
  webhook secret; idempotent handling (same payment processed once).
- Secrets only in server env vars; `.env.example` committed, `.env` ignored.
- Rate limits on checkout, order lookup, admin login.
- Order lookup needs order number + phone; no enumeration of orders.

### 8.6 Look and feel
Fresh, fruit-forward brand: warm off-white background, deep green brand
colour, each flavour carries its own accent colour (orange, pineapple
yellow, pomegranate red, coconut cream, mango, guava pink, watermelon).
Large product photography, clear prices, big touch targets, sticky
"View cart" bar on mobile. Respects reduced-motion. Real product photos
from the owner; until then the build uses clearly-marked temporary images
and the README lists them as a launch blocker.

### 8.7 Quality
- Unit tests: pricing/totals, pincode check, state transitions, signature
  verification.
- Integration tests: order creation transaction (stock, totals), webhook
  idempotency.
- E2E (Playwright): browse → cart → COD checkout → track; admin ship flow;
  mobile and desktop viewports.
- Lint, typecheck, production build must pass.

### 8.8 Hosting (decided at deploy time, compared for cost)
Candidates: Vercel + managed Postgres (Neon/Supabase free tier), or a
Hostinger VPS running Node + Postgres. Requires owner approval before any
purchase.

## 9. Owner decisions recorded
- New store from scratch, in ChiragPatel61/E-Commerce.
- Vadodara only; courier delivery, booked manually.
- 200 ml bottles, 7 flavours at the MRPs above.
- Payments: COD, UPI, online gateway.
- Minimum order ₹299; delivery fee ₹40; free delivery at ₹499 and above
  (subtotal before delivery). Stored as admin-editable settings.

## 10. Open items (do not block the build)
- Product photos and logo: temporary images, clearly marked, until supplied.
  Launch blocker.
- FSSAI licence number: footer shows it from settings. Launch blocker.
- Vadodara pincode list: seeded, owner to confirm.

## 11. Builder's calls (owner may override)
- Razorpay as gateway; Next.js + Postgres + Drizzle stack.
- Guest checkout only; tracking by order number + phone.
- Unpaid online orders expire after 30 minutes and release stock.
- "WhatsApp customer" link instead of paid notification APIs.
- Max 24 bottles per flavour per order (abuse guard).
- COD = customer pays the delivery person by cash or UPI; admin marks
  "COD collected" and settles with the courier outside the system. A COD
  on/off switch in settings turns COD off if the courier can't collect.
