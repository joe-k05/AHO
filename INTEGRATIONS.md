# Integration setup

## Supabase

Set the project URL, publishable key and server-only service-role key. Set each environment's exact auth callback URL. Hosted and local projects must use separate credentials. Activation requires a verified owner and TOTP. See the [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client).

## Razorpay

Configure separate staging keys, webhook secret and capture mode. Subscribe to **payment.captured**, **refund.processed** and **refund.failed** at `/api/webhooks/razorpay`. Confirmation requires the locally created order, expected amount, currency and unexpired allocations. If an order-create response was lost, look up the payment attempt UUID as the receipt in Razorpay and reconcile before offering a new attempt. Failed or pending refunds keep their original idempotency key.

Production requires HTTPS, live keys, **RAZORPAY_MODE=live**, **RAZORPAY_LIVE_APPROVED=true**, **RAZORPAY_WEBHOOK_VERIFIED=true**, and **RAZORPAY_REFUNDS_VERIFIED=true**. Set the verification flags after documented gateway and refund tests. Enable public reservations in the portal separately. No Razorpay credentials were provided for this implementation run. [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), [webhook verification](https://razorpay.com/docs/webhooks/validate-test/), [normal refunds](https://razorpay.com/docs/api/refunds/create-normal/).

## Resend

Set **RESEND_API_KEY**, **RESEND_FROM**, and a high-entropy **BOOKING_LINK_SECRET**. Verify the sending domain and check SPF, DKIM and DMARC. Set **RESEND_TRANSACTIONAL_ENABLED=true** only after approved staging sends. The scheduled job claims booking confirmations with a locked queue, retries with backoff, stores provider receipt IDs and uses idempotency keys. Preserve the booking link secret while jobs are in flight. Live sends and delivery tracking have not been tested. [Send email](https://resend.com/docs/api-reference/emails/send-email), [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys).

## Other external services

- WhatsApp click-to-chat uses the configured property number. Automated WhatsApp requires an approved Business account, consent, templates and implementation of delivery handlers.
- Google Maps directions use verified coordinates. Embedded maps, local attractions and a paid API configuration remain outstanding.
- OTA inbound webhooks support authorised partner adapters. Create a disabled channel and mappings in **Channel imports**. Set **OTA_IMPORT_ENABLED** and **OTA_WEBHOOK_SECRET** after an integration test. Send JSON with a stable event ID, external booking reference and reserve or cancel action to the channel UUID endpoint. Sign the channel UUID, Unix seconds and exact UTF-8 request body joined with periods, using HMAC-SHA256 hex in **X-Aho-Signature** and the timestamp in **X-Aho-Timestamp**. Reservation events include room mapping key, start/end ISO dates and guest display name. Retry conflicts after resolution. Outbound rate/inventory sync, commissions and iCal remain unimplemented.
- The public FAQ is available. AI provider configuration and a grounded concierge remain outstanding.
- Vercel logs can report server failures. The monitoring DSN placeholder is reserved for a future error-monitoring adapter.

## Redesigned public site
The information-only launch mode can run without credentials. Enquiries, guest accounts and reservation actions appear according to configuration. Turning on informational hosting leaves real payments disabled. Run sandbox checkout, callback, webhook, refund and reconciliation tests with a real Razorpay test account before requesting approval for live payment activation.
