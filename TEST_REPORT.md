# Verification report

## Luxury redesign checks

| Check | Result |
| --- | --- |
| npm ci, lint, strict TypeScript and production build | Passed |
| Vitest | 14 passed across booking and photographic assets |
| Local Supabase | All 13 migrations applied |
| Native PostgreSQL | 8 independent-connection scenarios passed in a fresh local test database |
| Public Playwright | 11 passed, one duplicate-width case intentionally skipped in the mobile project |
| Supabase Playwright | 2 passed, covering MFA, inventory edits, private content preview, booking and signed payment callback |
| Dependency audit | Zero known vulnerabilities reported |
| Responsive sweep | 320, 375, 390, 768, 1024, 1440 and 1920 px across home, accommodation, gallery and dining |
| Automated accessibility | No axe violations on homepage and gallery in the tested Chromium desktop and mobile profiles |

## Lighthouse

Lighthouse 13.8.0 ran against a production build on loopback with payments, database configuration and indexing disabled. These are individual runs under Lighthouse emulation.

| Route and preset | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Homepage, mobile | 100 | 100 | 100 | 69 |
| Gallery, desktop | 100 | 100 | 100 | 69 |

The SEO deduction was for the deliberate noindex policy. The first scan also found a missing browser icon. The icon was added, verified over HTTP, and both reports were rerun. Real hosted performance and indexing were not measured.

## Visual review

Fourteen full-page captures were generated for home, accommodation, AHO 5, gallery, dining, events and contact at desktop and mobile sizes. Local captures and raw Lighthouse reports are in the ignored `artifacts/` folder. Actual provider checkout, refund settlement, mail delivery and hosting remain unverified.

## Baseline verification before redesign

## Build and static checks

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm audit --audit-level=high`. The production build compiled the application routes. The dependency scan reported zero known vulnerabilities at verification time.

## PostgreSQL migrations and concurrency

All 12 migrations applied to local Supabase PostgreSQL 17. Vitest passed 12 local cases against PGlite PostgreSQL, including migrations, publication defaults, quote calculation, inventory conflicts, protection against client price changes, refund caps, immutable receipt, expired captures, RLS and OTA replay.

The native test verified eight scenarios using independent PostgreSQL connections: two bedroom holds, bedroom versus house, two house holds, direct versus OTA, coupon redemption, duplicate callback/receipt issuance, stock deductions and loyalty redemption. The native runner requires an empty **aho_havens_test** database on loopback and refuses remote targets.

```powershell
docker exec supabase_db_aho-havens createdb -U postgres aho_havens_test
$env:AHO_TEST_DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:35432/aho_havens_test'
node tests/native-postgres.mjs
```

Use a fresh disposable test database for each run.

## Browser and accessibility

The public Playwright suite covers desktop Chromium and Pixel 7 Chromium emulation. It exercises accommodation navigation and closed reservations, checks private redirection and inaccessible reservation references, and runs axe WCAG A/AA rules on the homepage. The first scan detected a visible wordmark and accessible name mismatch, which was corrected.

A second Playwright suite exercises real local Supabase sign-in, TOTP, property role checks, draft inventory edits, stay search, checkout, prices and booking holds. It uses a local fixture key format only to enable checkout UI. The signed webhook case tests the application receiver without calling Razorpay. Run the suite against a disposable stack because it creates property, property roles, users and finance fixtures.

```powershell
$status = npx --yes supabase@3.6.0 status -o json | ConvertFrom-Json
$env:SUPABASE_URL = $status.API_URL
$env:SUPABASE_PUBLISHABLE_KEY = $status.PUBLISHABLE_KEY
$env:SUPABASE_SERVICE_ROLE_KEY = $status.SERVICE_ROLE_KEY
npm run build
npx playwright test -c playwright.supabase.config.ts
```

## Document and integration review

Rendered a sample payment receipt with Poppler and inspected the full page. The preview contains fixture data only. Directly generated receipts currently use Roman text with accent normalisation. The printable invoice page preserves the browser's Unicode text rendering.

Razorpay sandbox/live, Resend delivery, outbound OTA, WhatsApp automation, focus and screen-reader field tests across the full portal, and hosted performance and capacity tests require further verification. The local checks do not establish production compliance or provider certification.


## Local performance sample

Three fresh browser contexts per viewport loaded the informational homepage over loopback. Desktop load events were 193–576 ms with 270 KiB transferred. Pixel 7 emulation load events were 181–238 ms with 264 KiB transferred. The first desktop sample included a cold application response. These navigation timings describe the local preview under the measured conditions. No Lighthouse score or hosted latency was measured.

## Final check summary

- Production build, lint, strict TypeScript checking and whitespace diff check passed.
- PostgreSQL migrations 12 of 12, Vitest 12 of 12, native concurrency scenarios 8 of 8.
- Public Playwright 6 of 6, including axe scans on desktop and mobile.
- Supabase-backed Playwright 2 of 2, including an invalid signature, a captured-payment webhook, a replay, confirmation and a PDF download. Provider callbacks were signed locally with the fixture secret. No real gateway API was called.
