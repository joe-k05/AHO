# Database

Apply migrations in lexical order through the Supabase CLI. The initial seed contains one organisation, one unpublished property, seven internal draft houses and the confirmed property amenities. It has no bedroom, price, customer, contact, or staff fixtures. The test data is made by the test suites in separate disposable databases or the local stack.

| Data | Main records |
| --- | --- |
| Ownership and property | organisations, properties, staff_assignments |
| Accommodation and CMS | houses, bedrooms, amenities, amenity_locations, brand_settings, cms_entries, cms_revisions, rate_rules |
| Booking | reservations, reservation_items, inventory_allocations, booking_access_links, coupons, coupon_uses |
| Finance | payments, gateway_events, payment_exceptions, refunds, issued_documents, document_adjustments |
| Operations | enquiries, event_quotes, operational_tasks, menu_items, food_orders, guest_requests, reviews, guest_qr_codes |
| Administration | subscribers, stock_items, stock_movements, expenses, audit_log, rate_buckets, email_jobs |

Foreign keys prevent a room or operational record from crossing property boundaries. All business tables have RLS enabled and restricted default grants. The one direct guest policy allows logged-in guests to read a limited projection of their own reservations. Server service credentials are needed to execute write functions. Explicit payment, hold, inventory, and refund logic is in the migrations.

Monitor expired holds and the reconciliation queue. Missing or mismatched captures are never interpreted as a successful booking. Immutable issued documents are append-only. Stock quantity and movement history commit together.

Backups need to account for Supabase Auth, database records, storage objects if introduced, and secrets held in the deployment environment. Test restores in an isolated project.

## Redesign migration
Migration `202612150013_accommodation_details.sql` adds nullable house bathroom counts and bedroom bathroom descriptions. It leaves all existing room, pricing and allocation records intact. Apply database changes before deploying the redesigned code. For rollback, restore the previous application deployment and leave the additive columns in place to retain owner-entered values.
