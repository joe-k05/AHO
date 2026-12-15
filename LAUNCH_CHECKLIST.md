# Launch checklist

- [ ] Verify the organisation identity, property address, coordinates, business contacts and website publication.
- [ ] Confirm house names, number of bedrooms, guest capacities, pet rules, images and accommodation rates.
- [ ] Review and publish English policies for terms, privacy, cancellation, refunds, check-in/out, payments, house rules and pets.
- [ ] Confirm GST treatment, legal supplier details and invoice workflow with the appropriate adviser.
- [ ] Enable owner MFA, review staff scopes and verify staging authentication.
- [ ] Run native concurrency and browser automation. Test cancellation, direct checkout, refund reconciliation and recoveries against a real Razorpay test account.
- [ ] Verify Resend sender and DNS records before activating transactional mail. Keep messaging, marketing, OTA and AI disabled until their own readiness gates are met.
- [ ] Verify staged migration, restore, monitoring and Vercel Cron authentication. Record a verified URL and test it after cutover.
- [ ] Obtain explicit owner approval for live credentials, capture rules, gateway webhook verification, and tested refunds.
- [ ] Record owner activation in **Property setup**. Test the informational site and private portal before indexing or announcing booking availability.

## Redesigned site checks
- [ ] Review the gallery and confirm consent separately for the three withheld photographs before using them.
- [ ] Approve property, room, event, dining and SEO content. Verify any newly entered contact details, policies and capacities.
- [ ] Apply migration 013 and confirm existing inventory can still be edited.
- [ ] Run a real sandbox checkout and refund on approved staging. Keep production indexing and real payments inactive until approved.
- [ ] Connect the approved GitHub repository to an authorised hosting project and verify the resulting informational or operational URL.
