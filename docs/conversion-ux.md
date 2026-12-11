# Vekara Conversion UX, Trust Layer, and Behavioral Design

This document records Vekara's conversion UX architecture, honest behavioral design choices, India Consumer Protection (E-Commerce) Rules, 2020 and CCPA Dark Patterns (2023) safeguards, DPDP Act 2023 telemetry governance, and one-line PR rationales.

---

## 1. Honest Psychology Principles

| Principle | Where Applied | Honest Implementation | PR Decision Rationale (1 line) |
| --- | --- | --- | --- |
| **Social Proof** | Home, Product Page, Footer | Live Google rating & review count near the fold linking to `#reviews-heading`; verified product-level reviews shown only when that SKU has reviews | Ground trust in real Google Maps & customer data rather than borrowed or synthetic ratings |
| **Authority & Trust** | Header, Cart, Checkout, Footer | Direct phone numbers (`tel:`), Udumalpet showroom address, `ESTD 2021` badge, Cashfree secure payment mark, GST-inclusive breakdown, E-Commerce Rules 2020 Grievance Officer block | Surface verifiable physical identity and regulatory contact points before asking for payment |
| **Reciprocity** | Size Analyser, WhatsApp | Zero-signup interactive Size Analyser and genuine WhatsApp styling help from showroom staff | Deliver immediate fitting utility upfront with zero gating or aggressive popups |
| **Commitment & Consistency** | Size Profile, Wishlist, Save for Later, Checkout | Saved size profile pre-fills brand fit recommendations; wishlist & cart save-for-later preserve intent; 4-step progress shows completed steps (`✓`) | Let customers keep and build upon prior choices without restarting workflows |
| **Liking** | Our Story, Visit Section | Authentic brand story ("Seven Stripes · ESTD 2021") paired with real Udumalpet showroom directions and hours | Build human familiarity with the physical flagship behind the screen |
| **Scarcity (Real Only)** | Product Page, Live Availability | `Only X left` renders strictly from real `variant.stock_qty - variant.reserved_qty` when `0 < available <= low_stock_threshold` | Protect shopper trust under CCPA 2023 by showing scarcity only when inventory is actually low |
| **Anchoring & Value Framing** | Product Card, Product Page | MRP struck through beside red selling price, paired with `-%` and exact `Save ₹X` savings | Present discount arithmetic clearly on a single baseline without visual noise |
| **Loss Aversion (Honest)** | Cart | `Add ₹X more to unlock free delivery` appears only when `free_shipping_threshold_paise > 0` in `site_settings` | Frame real shipping savings transparently so customers aren't surprised at checkout |
| **Choice Reduction (Hick's Law)** | Category Filters, Mobile Bottom Sheet | Compact curated category tiles (`8 + All Categories`), collapsible filter drawers, clean `Newest` default sort, removable filter chips | Prevent choice overload on mobile by hiding secondary facets until requested |
| **Default Effect** | Product Size Selector | Pre-selects recommended variant automatically when a saved size profile matches an active in-stock size; displays inline prompt otherwise | Reduce decision paralysis by defaulting only to verified customer measurements |
| **Progressive Disclosure** | Product Page, Cart, Checkout | Accordions for Fabric/Care & Shipping/Returns; coupon input collapsed in `<details>` on Cart & Checkout | Keep primary conversion actions front-and-center while keeping policy & promo inputs one tap away |
| **Peak-End Rule** | Order Success (`/checkout/return`) | Clear confirmation state, order number, next dispatch steps (`deliveryWindow`), `Track your order`, WhatsApp support, and single next action | End the purchase cleanly with clarity and zero post-checkout clutter |
| **Effort Reduction** | Checkout | Guest checkout allowed after session OTP verification, 6-digit pincode auto-fills state and regional city hint, `inputMode`/`autoComplete` attributes | Eliminate typing friction on mobile keyboards and pre-populate Indian postal states deterministically |
| **Cross-Sell by Relevance** | Product Page | `Complete the look` (related styles) and `Customers also bought` (real co-purchase history only) positioned cleanly below reviews | Place complementary styles after decision info without interrupting `Add to bag` |

---

## 2. Dark Pattern Prevention (CCPA Guidelines, 2023)

- **Zero False Urgency**: Countdown badges render strictly if `banners.ends_at` is set and in the future (`formatRealCountdown`); expired or empty dates render nothing.
- **Zero Fake Scarcity**: Low-stock copy requires `low_stock_threshold > 0` in `site_settings` and real remaining stock `<= threshold`.
- **Zero Basket Sneaking / Drip Pricing**: Server-backed `quoteCartCheckout` (`/api/cart/quote`) uses `calculateOrderTotals` identically on Cart and Checkout so subtotal, coupon discount, delivery, GST, COD fee (when enabled), and total match 1:1 before payment.
- **Zero Pre-Selected Consents / Confirmshaming**: Checkout WhatsApp opt-in defaults to `false`; DPDP analytics consent banner gives equal visual weight (`44px+`) to `Accept analytics` and `Decline`; no manipulative opt-out copy anywhere.
- **Equal Escape Paths**: Back, Close, Remove, Save for Later, and Return to Bag actions are prominent and consistently accessible.

---

## 3. Compliance Notes (Confirm Wording With Advisor)

- **Consumer Protection (E-Commerce) Rules, 2020 (Rule 4(4) & 5(3))**: Storefront Footer surfaces `grievance_officer_name`, `grievance_officer_contact`, `grievance_ack_sla` (`Acknowledgement within 48 hours`), and `grievance_resolution_sla` (`Resolution within 30 days`) configurable via Admin Brand Settings (`site_settings`).
- **Digital Personal Data Protection (DPDP) Act, 2023**: `ConsentBanner` gates Google Analytics 4 (`ga_measurement_id`) and Microsoft Clarity (`clarity_project_id`); `track()` strips any email/phone/name/address keys via allowlist (`sanitizeAnalyticsPayload`) and executes Clarity with explicit input masking.

---

## 4. Six-Step Selling Path & CTA Hierarchy

1. **Entry (`/`)**: Single hero value proposition + `Shop new arrivals` (`primary`) + `Find my size` (`secondary`), fold-adjacent Google rating badge, 8 New Arrivals (`arrivals.slice(0, 8)`), 8 Category tiles + `All categories`, Brand Story teaser (`ESTD 2021`), Visit Showroom, and Google Reviews.
2. **Browse (`/shop`, `/category/[slug]`)**: `1280px` grid container, laptop sidebar filters + mobile bottom sheet drawer (`FilterToggle`), live count, `Newest` default sort, removable active filter chips, `4:5` uniform cards, `Quick add` bottom-sheet size picker, and `RecentlyViewed`.
3. **Decide (`/products/[slug]`)**: Image gallery -> Brand & Title -> Single-baseline Price/MRP/Save -> Real Product Rating -> Pre-selected Profile Size or Inline Size Prompt -> Primary `Add to bag` + Secondary `Find my size` & `Ask about this on WhatsApp` -> Pincode estimator + 1-line return policy -> Mobile sticky bottom bar (auto-hides floating WhatsApp button) -> Accordions & Product Reviews.
4. **Commit (`/cart`)**: Real itemized server quote (`subtotal`, `discount`, `delivery`, `GST`, `total`), `free_shipping_threshold_paise` bar when > 0, `Save for later`, collapsed `<details>` coupon, primary `Checkout` + secondary `Continue shopping`.
5. **Pay (`/checkout`)**: 4-step progress (`Contact` -> `Address` -> `Payment` -> `Review`), single column mobile / sticky right summary laptop, pincode lookup auto-fill, `Pay ₹X securely` + Cashfree guarantee note, floating WhatsApp hidden.
6. **Confirm (`/checkout/return`)**: Order number + amount paid, dispatch expectation, `Track your order`, WhatsApp confirmation link, return policy route, and single follow-up action (`Find your size for your next order`).

---

## 5. Responsive Grid & Media Query Summary

- **Grid**: `4` columns (`360px+`), `8` columns (`768px+`), `12` columns (`1024px+`), `8px` spacing scale, `1280px` max width, `4:5` apparel card media ratio, `>= 16px` mobile base typography (`1.5` body / `1.2` heading line heights, max 2 weights `400` and `600`).
- **Capability Queries**: `(hover: hover) and (pointer: fine)` scopes image swap and subtle lift; `(pointer: coarse)` enforces `48px` touch targets and always-visible quick-add; `(max-height: 500px) and (orientation: landscape)` compacts hero/header/dialogs; `(prefers-reduced-motion: reduce)` disables autoplay, Ken Burns, transitions, and scroll reveals.

---

## 6. Analytics & Telemetry Taxonomy (`lib/analytics/track.ts`)

| Event | Trigger Surface | Consent-Gated |
| --- | --- | --- |
| `view_item` | Product page load (deduped by product ID) | Yes |
| `select_size` | Size chip selection (PDP / Quick Add) | Yes |
| `add_to_cart` | Add to bag (PDP / Quick Add) | Yes |
| `remove_from_cart` | Remove item on Cart | Yes |
| `begin_checkout` | Checkout load (deduped) | Yes |
| `add_payment_info` | Advancing past Checkout Step 3 Payment | Yes |
| `purchase` | Paid order return confirmation (deduped by order number) | Yes |
| `size_analyser_complete` | Size Finder calculation complete | Yes |
| `whatsapp_click` | Header, Drawer, PDP, Cart, Checkout, Order Return WhatsApp links | Yes |
| `review_read_more` | Expanding Google review text | Yes |
| `filter_apply` | Applying mobile/desktop filters | Yes |
| `search` | Submitting header product search | Yes |
