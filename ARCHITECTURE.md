# Architecture

A modular Next.js App Router application serves public pages, guest pages, the management portal, and API routes. The UI uses React, Tailwind CSS, semantic HTML and native form controls. TypeScript strict mode and Zod validate input at the server boundary. The application embeds OFL-licensed DM Sans and Cormorant Garamond through their Fontsource packages.

Supabase Auth manages identities and TOTP. PostgreSQL and PostgREST provide persistence. Browser clients have restricted direct table access. Server modules use a private Supabase service client, with ownership checks and property assignments on every privileged path. PostgreSQL functions create transactions around inventory, holds, coupon counters, payment transitions, stock movements and financial records.

## Routes

| Area | Routes |
| --- | --- |
| Public | `/`, `/havens`, `/havens/:property/:house`, `/havens/:property/:house/:room`, `/about`, `/experiences`, `/amenities`, `/events`, `/gallery`, `/offers`, `/contact`, `/faq`, `/policies`, `/policies/:slug` |
| Localised content | `/en/information/:slug`, `/kn/information/:slug`, `/hi/information/:slug` |
| Reservations | `/book`, `/checkout`, `/booking/:id`, `/booking/:id/receipt/:number`, `/booking/:id/document/:number`, `/access/:id` |
| Guest | `/login`, `/register`, `/recover`, `/reset`, `/account`, `/stay/:qr` |
| Management | `/admin`, `/admin/:module`, `/admin/qr/:id`, `/mfa` |
| Server | `/api/webhooks/razorpay`, `/api/jobs`, `/auth/callback`, `/manifest.webmanifest`, `/sitemap.xml`, `/robots.txt` |

Bookings use half-open date ranges in the property time zone. Each bedroom is one canonical inventory unit. A house stay allocates every bedroom in that house. Active allocations are subject to a PostgreSQL GiST exclusion constraint. A property row lock serialises fan-out, placement of holds, coupon redemption, hold cleanup and capture transitions. A newly added room inherits overlapping active full-house allocations.

Money is stored in INR paise. Nightly rules use highest numeric priority, then a matching unit-specific rule before a property-wide rule, then rule ID. The booking transaction validates the full price and amount due against the accepted checkout. Captured payment, reservation state, and refunds have distinct records.

The service worker caches a single static information fallback. Private and financial routes always use the network, and public pages use the fallback only when a navigation request fails.

## Public presentation
The homepage and gallery use bundled WebP assets from a typed manifest. House photo previews under `/havens/preview/:house` are independent of publishable inventory. A paid reservation still depends on the existing booked-property, date, inventory and payment checks. The search interface can filter whole houses or bedrooms and delegates pricing and availability to the same server queries. CMS previews under `/admin/content-preview/:slug` require the property scope and staff MFA and are excluded from indexing.
