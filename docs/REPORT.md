# Status report (updated)
## Done (written and type-checked, database logic tested locally on Postgres)
Auth + email verification, MFA gate for staff, roles; stays search (total price incl. tax, cheapest first), property page with live quotes, checkout with price-change check and idempotency, Razorpay order/verify/webhook, bookings, cancellation and refunds queue, reviews (verified stays only); host portal (apply, documents, properties, rooms, rates/inventory, bookings accept/decline, reviews, payouts view, Pro plan purchase); admin (suppliers, properties, bookings, refunds, settlements, commission, providers Go-live guide, partner links, reviews, users/roles, audit, articles CMS, tickets); guides, support, trip planner, saved stays, notifications, policies (drafts), sitemap, robots, cron.
## Not done / pending
Not built or browser-tested (no npm access in the build environment). Run the first Vercel build and report any error. Live payments untested. Flights, buses, cars, transfers, experiences: link-out only (partner links). Trains: official IRCTC link only. No provider adapters are live. Policies need lawyer review. GST treatment of commission and TCS need a CA.
## Blocked on you
Razorpay live KYC, Brevo domain, provider signups (see Admin -> Providers), real hosts and photos.
## Added in v1f
100 starter guides (auto-loaded once on first visit to Guides or Home), 50 destinations with pages, Explore hub, Travel gear shop, Admin > Links and shop (any company, any kind incl. airport transfers, parking, insurance, eSIM, visa, forex, gear), children in search and booking, SQL 11 (starter plain links, no affiliate tags).
