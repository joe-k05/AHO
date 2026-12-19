# Deployment and recovery

The repository is ready for local use and hosted setup. Hosted access and a private remote are required for staging and production deployment. Do not reuse the local database or test records for public hosting.

## Hosted setup

1. From GitHub, create an empty private repository in the approved account. After push authorisation, run `git remote add origin <private-repo-url>`, then `git push -u origin main`. The GitHub Actions workflow verifies the lockfile, lint, types, database tests, build and public browser tests.
2. Create a separate Supabase project for each environment. While authenticated with the CLI, run `npx --yes supabase@3.6.0 link --project-ref <project-ref>`, review `npx --yes supabase@3.6.0 db push --dry-run`, then apply approved migrations with `npx --yes supabase@3.6.0 db push`.
3. In Vercel, import the private repository into a commercial-eligible plan. Configure project environment variables and distinct staging and production databases. Set **APP_URL** to the exact HTTPS origin and add its **/auth/callback** to Supabase Auth.
4. Set **CRON_SECRET** with a high-entropy value. The scheduled route authenticates that secret and cleans up holds and runs enabled transactional email work. The current five-minute schedule requires a Vercel plan that supports this frequency. Check invocation logs after deploy.
5. Publish only approved property pages. Keep **SITE_INDEXABLE=false** on staging. Verify owner access, sitemap, signup, enquiries, booking and payment health, and the complete launch checklist before activating production bookings.
6. Add the owner-authorised domain in Vercel when purchased. Verify HTTPS and the auth and gateway callback URLs again after DNS completes.

Estimated infrastructure is one Next.js deployment per environment, one relational Supabase project per environment with Auth, one scheduled URL, a verified email sender, and a Razorpay merchant account. Size database storage, backups, gateway limits, email volume and Vercel execution after measuring traffic. No paid resources were provisioned.

## Backup and recovery drill

- Verify the plan's snapshot and point-in-time restore coverage. Record recovery targets and authorised operators. Export signed off database snapshots and any separate media object backups to encrypted restricted storage.
- Restore to an isolated Supabase project. Check the migration ledger, Auth identities, property permissions, active allocation counts, financial documents and payment/refund totals against provider records.
- Keep booking disabled during recovery. Rotate credentials if applicable and reassess webhooks and outbox work before production traffic resumes.
- For application rollback, use Vercel deployment rollback with a schema-compatible release. Use reviewed forward migrations for schema corrections.

[Vercel Cron documentation](https://vercel.com/docs/cron-jobs/manage-cron-jobs), [Supabase CLI and migrations](https://supabase.com/docs/guides/local-development/cli/getting-started).

## AHO repository and launch modes
The target repository is [joe-k05/AHO](https://github.com/joe-k05/AHO), with `main` as the deploy branch. Review the luxury-redesign feature branch and its CI before merging. Connect the repository to an approved server-capable Vercel project, with Git preview deployments enabled for feature branches. An informational deployment can omit database and payment credentials. For operational staging, use an approved non-production Supabase project and test gateway settings, with indexing disabled. Apply migration 013 before connecting the application to a database. Promote reviewed revisions from `main` only once the owner has approved the launch configuration.

## AHO Havens production deployment

The existing Netlify project serves [AHO Havens](https://aho-afj6.netlify.app/) from the [main branch](https://github.com/joe-k05/AHO/tree/main). Apply migration `202612190014_guest_portal.sql` to each configured Supabase environment before using the inventory calendar or enquiry replies. The informational homepage, local saved havens, and profile drawer work without Supabase credentials.

Check the production deploy's source commit in Netlify. When Netlify supplies `COMMIT_REF`, the HTTP response includes the same public commit identifier as `X-AHO-Revision`. Confirm the homepage, gallery, property previews, and closed booking state before enabling any operational settings.
