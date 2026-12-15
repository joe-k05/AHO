# Implementation status

## Luxury website redesign

| Scope | Status | Details |
| --- | --- | --- |
| Photo-led website and navigation | Implemented and verified | Home, accommodation previews, gallery, dining, amenities, events and contact are usable as an informational site. All seven requested viewport widths were tested. |
| Bundled photographs | Implemented and verified | 28 published images with source provenance, including 8 from AHO 5, 11 from AHO 7, and 9 general exteriors. Three are withheld pending consent. |
| Booking, guest and staff flows | Implemented and verified locally | Direct booking, concurrency protection, guest checkout, MFA, verified payment receiver and receipt flow are preserved. |
| Accommodation and CMS | Partially implemented | Added draft previews, managed photo references, bathroom information and scoped amenities. Managed file uploads, configurable gallery ordering, and integrated availability calendars remain. |
| Razorpay and Resend | Implemented but awaiting configuration | Actual provider credentials and approved sandbox verification are outstanding. |
| Hosting, domain and paid activation | Blocked by external requirements | No authorised hosting project, linked operational database, verified gateway integration or owner launch approval was supplied. |
| Gift vouchers, automated WhatsApp and AI concierge | Not implemented | Click-to-chat and search of approved information are available. No automated delivery, AI answers or gift payments are active. |

## Detailed baseline scope

The application runs from this workspace. The project is still pre-launch. A hosted deployment and real payment credentials have not been supplied.

| Module | Status | Verified scope or remaining work |
| --- | --- | --- |
| Local app, published property listings, draft inventory, owner login and TOTP | Implemented and verified | Local Supabase and Playwright. Private and draft routes are gated. |
| Rooms, entire houses, multi-selection, allocation holds and availability | Implemented and verified | Actual PostgreSQL exclusion constraint and multi-connection tests. Staff and OTA allocations share the same inventory. |
| Pricing and coupons | Partially implemented | Server-calculated nightly priority rules, exact rounding, advances, coupons, caps and concurrent redemption verified. Occupancy bands, add-ons, pet pricing, discounts by booking lead time and advanced stacking remain. |
| Razorpay and balance payments | Implemented but awaiting external configuration | Checkout and server verification code present. Local signed capture and duplicate handling tested. Real test checkout, link payments, gateway failure recovery tests and settlement verification are pending. Payment links are not implemented. |
| Refunds and reconciliation | Implemented but awaiting external configuration | Local reservation, idempotency and approval flows verified against the database. Real refunds, disputes and settlement recovery require provider tests. |
| Documents | Partially implemented | Immutable numbered payment receipts with downloadable PDF, printable accommodation tax invoices and pro forma documents, and refund acknowledgments. Statutory credit-note corrections and broader invoice line categories remain. |
| Guest portal and service requests | Partially implemented | Account and booking access, receipt access, request history, room services and active-stay menu requests. Profile editing, full structured registration, identity verification attachments and retention execution remain. |
| Staff management, dashboard and front desk | Partially implemented | Property scope, TOTP, role assignment, counts, reservation statuses and inventory blocks. Invite lifecycle, granular custom permissions, room transfers, booking modifications, calendar and broader revenue analytics remain. |
| Events, housekeeping, food, maintenance, stock and expenses | Partially implemented | Enquiries, itemised event quote revisions, work tasks, food request lifecycle, expenses and audited stock quantities. Event deposits, online food charges, recipes, transfers, preventative servicing, receipts and CSV reporting remain. |
| CMS, media, reviews and localised content | Partially implemented | CMS revisions, editable logo, colours and tagline, HTTPS image references, public feedback from completed stays and language-specific content. Managed media uploads, video galleries, navigation editing and fully translated booking flows remain. |
| QR guest guide and PWA | Partially implemented | Revocable PNG guide links, web manifest and static offline fallback. End-to-end QR revocation and platform install prompts need wider testing. |
| Referrals and loyalty | Partially implemented | Enrolment, qualifying completed stays, referrer reward ledger and account-scoped discount redemption. Concurrent redemption tested. Tier rules, reward reversal after late refunds, expiry handling and fraud operations remain. |
| Resend booking confirmations | Implemented but awaiting external configuration | Durable confirmation queue and one-use guest link, with retry and idempotency. Verified sender, DNS and provider tests are outstanding. |
| Email marketing | Partially implemented | Newsletter opt-in records. Unsubscribe and suppression workflow, segmentation, campaign delivery and analytics remain. |
| WhatsApp and Maps | Partially implemented | Property click-to-chat and directions links. Approved automated WhatsApp and embedded Maps are not implemented. |
| OTA | Partially implemented | Signed adapter endpoint, mappings, confirmed allocation, cancellation, duplicate ingest, and conflict logs. Partner connectivity, outbound rates and availability, iCal and commissions remain. |
| Concierge | Partially implemented | Published-content search and contact fallback. AI provider and automated answers are not implemented. |
| Gift vouchers | Not implemented | Checkout purchase, issuance, voucher ledger and redemptions remain. |
| Hosted infrastructure | Blocked | No authorised staging or production infrastructure or private remote was supplied. No paid resources were activated. |
| Production security and compliance review | Blocked | Independent penetration/accessibility review, business policy approval, retention policy and recovery verification are pending. |

## Owner decisions

Verify all accommodation details, the tentative bedroom count, room capacities, location and contacts, approved rates, check-in and cancellation rules, payment terms, legal identity, tax treatment and launch materials. Supply sandbox provider access and an authorised hosting destination before integration or deployment verification. Keep the [launch checklist](LAUNCH_CHECKLIST.md) in use.

## Continuation

Run the suites described in [TEST_REPORT.md](TEST_REPORT.md). Start with the outstanding launch-critical staging cases, then extend chargeable operations and integrations through the existing property, allocation, refund and guest access services. Native HTML forms plus Zod and CSS transitions were selected for this implementation. Motion and React Hook Form were omitted to keep the existing server action workflows and client bundle simpler.
