# Owner operating guide

## Create the first owner

1. Start the local application and Supabase or open the authorised staging deployment.
2. Register through **Create an account**. Confirm the address via your inbox or the local Mailpit viewer.
3. In the Supabase SQL Editor, grant that verified identity the owner role for the initial property. Substitute the actual verified email address and review the result.

```sql
insert into public.staff_assignments (user_id, property_id, role)
select u.id, p.id, 'owner'
from auth.users u
cross join public.properties p
where lower(u.email) = lower('OWNER_EMAIL_HERE')
  and u.email_confirmed_at is not null
  and p.slug = 'anagalpura'
returning user_id, property_id, role;
```

4. Sign in, open **Management portal** from **My bookings**, and enrol a TOTP authenticator. Keep recovery arrangements with the authorised Supabase operator. Assign staff only after verifying their Auth user IDs. The staff screen can deactivate a property assignment.

## Configure the seven houses and bedrooms

1. In **Property setup**, enter verified identity, contact, coordinates, payment terms and professionally approved tax settings.
2. In **Accommodation**, open each of the seven drafts. Enter its actual public name, description, URL slug, occupancy, applicable rates and booking modes. Photos can be linked from approved HTTPS storage.
3. Add the correct bedrooms under each house. Verify that the final total matches the physical inventory. The working figure of 16 requires owner confirmation.
4. Open **Nightly rates** to set date-specific rules and **Website content** to publish approved policies and translations. The same management menu provides amenities and brand controls.
5. Publish the property and accurate accommodation records while keeping online booking disabled. Run the launch checklist in staging.
6. The property owner can use **Reservation activation** after verification. Enter the confirmed bedroom count and record the attestation. The database checks publication, verified owner approval fields, inventory, legal details, contact details, tax settings and required policies.

## Operate the property

- Review arrivals, departures, checked-in guests, balances and operational alerts on the overview. Reservation date filters apply to the overlapping-stay count and expense period.
- Make staff or walk-in inventory allocations through **Reservations**. Resolve conflicts by inspecting the existing reservation before trying again.
- Check guests in or out from the reservation record. Checkout adds bedroom cleaning tasks. Review pre-arrival notes and verify identities through the approved onsite procedure.
- Create event quote revisions from an enquiry. Share approved quotes using the business's established communication channel.
- Use **Payments and exceptions** to inspect unresolved captures. Owners and accountants can request refunds or refresh the existing request. Review the gateway settlement before accounting for a refund.
- Issue only reviewed accommodation tax documents. The guest can download a payment receipt or print a pro forma, tax invoice or refund acknowledgment. Apply any statutory correction through the approved accounting workflow.
- Use **QR codes** to download the current printable file. For replacement, create a new code, verify access and revoke the old code after swapping the signage.

## Update the website photographs
Open **Content management** and save the page as a draft. Use **Preview content** to inspect page text and the selected photograph privately. Set **Published** when the content is ready. A **home-hero** entry controls the home hero image and introduction. Copy a photo path from the asset manifest and put a slash before it, or paste an approved HTTPS URL. Replace the low-resolution originals with an approved high-resolution set when available. Avoid attaching a photo to a house unless its source folder or the owner confirms the association.

Use **Accommodation** to enter the actual bathroom count for each house and the bathroom arrangement for its bedrooms. The photo previews of AHO 5 and AHO 7 do not create listings. Use **Property setup** to make an approved amenity available at the property, house or bedroom level and record when it is chargeable.
