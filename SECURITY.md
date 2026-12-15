# Security

- Supabase Auth validates user sessions. Management access requires active property assignment and a verified AAL2 TOTP session. Management forms recheck the requested property and role.
- Supabase service credentials stay server-side. RLS and revoked browser-role privileges protect business tables. The guest portal checks ownership or a scoped HttpOnly booking cookie before returning private records. One-use emailed links use fragment-carried secrets and store hashes.
- Booking totals, available units and payment amounts come from PostgreSQL. Razorpay callbacks are checked with constant-time HMAC verification and incoming captured amounts must match the stored order. Webhooks use raw-body authentication. Refund requests use a persistent reservation and Razorpay idempotency key.
- Server actions use Next.js same-origin protections. HTML content is rendered as escaped text. Browser security headers include CSP, frame restrictions and MIME protections. Production Vercel deployments also use HSTS.
- Public inputs, auth flows, holds and private web actions use server-side rate buckets with a trusted Vercel forwarded IP on hosted deployments. Other hosting requires an adapted trusted proxy and provider-level abuse controls.
- The booking portal never collects raw payment details or identity document files. Pre-arrival notes are personal data. Configure access and retention procedures before accepting real guest information.

## Launch review

A full independent security review, legal privacy review, incident response drill, configurable retention enforcement, and expanded role/abuse tests remain outstanding. The CSP contains inline script allowance required by the current Next.js setup. Rashly enabling more third-party origins would widen that boundary. Validate hosted checkout and the deployed CSP together using Razorpay test credentials.

Report suspected unauthorised access through the private owner channel. Revoke affected staff assignments, rotate affected secrets, preserve restricted logs, reconcile payments and verify recovery before reopening bookings.

## Public photographs and drafts
Three photographs showing people were held back pending consent. Public derivatives strip source metadata and accept managed content references only from the packaged image manifest or credential-free HTTPS URLs. Remote images are loaded by the browser using a no-referrer policy. Staff content previews require an active property role and MFA. Keep confidential files in controlled storage and use only approved files in the public image fields.
