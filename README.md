# AHO Havens

AHO Havens is a Next.js hospitality application for Anagalpura, India. The repository includes the public site, a Supabase-backed booking engine, guest accounts, a property-scoped management portal, and deployment configuration.

Public booking starts disabled. The first database migration creates one unpublished property and seven draft houses. Add the actual room distribution, capacity, rates and policies before launch. The provisional visual identity uses abstract placeholders until the owner uploads approved media.

## Start locally

Node.js 22 or newer, npm, and Docker are required for the database-backed workflows.

```powershell
npm ci
npx --yes supabase@3.6.0 start
Copy-Item .env.example .env.local
npx --yes supabase@3.6.0 status
npm run dev
```

Set **SUPABASE_URL**, **SUPABASE_PUBLISHABLE_KEY** and **SUPABASE_SERVICE_ROLE_KEY** in the ignored **.env.local** file using the local API URL, publishable key and service-role key. The repository uses ports 35431 for the API, 35432 for PostgreSQL and 35434 for the email viewer. Open [http://localhost:3048](http://localhost:3048). The informational pages also run with no Supabase configuration.

## Verify

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --audit-level=high
```

For native PostgreSQL concurrency and browser verification against local Supabase, see [TEST_REPORT.md](TEST_REPORT.md).

## Handover

- [Owner setup and operating guide](OWNER_MANUAL.md)
- [Deployment and recovery](DEPLOYMENT.md)
- [Launch gates](LAUNCH_CHECKLIST.md)
- [Feature status and outstanding work](PROGRESS.md)
- [Integration setup](INTEGRATIONS.md)
- [System architecture](ARCHITECTURE.md), [database guide](DATABASE.md), and [security model](SECURITY.md)

## Public website redesign
The public preview includes the homepage, two photographed house previews, dining, events, and a filterable gallery. It runs with no database or payment credentials. House previews are separate from database listings and show no availability or rates. See [ASSET_MANIFEST.md](ASSET_MANIFEST.md) for the public photographs and their provenance.
