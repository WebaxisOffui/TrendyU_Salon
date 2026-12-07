# Using the salon website
## Owner access
The hosted dashboard is at /owner. Restrict the Cloudflare Access application to the confirmed owner's email and protect both /owner and its descendants. The Worker independently checks the signed Access token. Store secrets in Cloudflare secret bindings. Transfer administrator access through individual account invitations. The local review uses /local-sign-in and a random password stored in .local/owner-password on this computer. Local credentials work only in the loopback development build.

## Appointments
Open Appointments and search by customer, number or reference. Pending requests do not reserve space. Enter the actual start and end, then approve. A conflict leaves the booking as it was. Rescheduling uses the same capacity checks. A stale edit asks you to refresh. Open the WhatsApp link after saving, review the message and send it from your account. Opening the link alone does not notify the client. Use Availability to block a period. For a whole day, specify midnight to midnight the following day. Resolve conflicting appointments before adding a block or reducing capacity.

## Services, gallery and bridal
Open Services, add or select a service, set its name, unique URL slug, category, description, price, starting-price flag and order. Publish to expose the page, listing, booking choice and sitemap entry. Keep established slugs stable. Record any URL change for a permanent redirect.
    
Upload JPEG, PNG or WebP photographs in Photographs. The browser prepares each image and shows transfer progress. New records are drafts. Add meaningful alt text, a category and caption, confirm rights and publish. Check the gallery in another browser. Assign a published photograph to a service in its editor. Lower order numbers display first. Unpublish for a reversible removal. Delete removes the record and queues deletion of all stored sizes.

Edit Bridal packages for base, bridesmaid and flower girl prices. Edit Bridal extras for optional dressing and prices. The calculator reads these records on a fresh page load. Use Business settings for contact details, opening hours, one-to-three capacity, business introduction and approved bridal policy. Save, then verify from a fresh public session.

## Operations
WebAxis maintains releases and application dependencies. The salon verifies customer terms, media permissions, scheduling and contact details. Record domain registration and billing ownership when a custom domain is requested. Use isolated staging records and synthetic customers. Keep real names, notes, telephone numbers and credentials out of analytics, Git and public reports. Agree a personal-data retention period with the owner before accepting production requests.

## Release and recovery
Build with npm ci and npm run build. The production module is dist/worker.mjs. Use D1 binding DB and private R2 binding PHOTOS. Use Workers Static Assets binding ASSETS, or upload public resources under site/ in PHOTOS. Create new resources per environment, apply db/migrations in order to a new database, then import the authorized media manifest and its three size variants. Do not reapply seed scripts to a live database. The server expects salon/<image-id>-small, -medium and -large. Set PUBLIC_ORIGIN to the deployment origin. INDEXABLE defaults to no. STAGING=yes displays a test-data notice. Hosted booking needs TURNSTILE_SITEKEY, TURNSTILE_SECRET, TURNSTILE_HOST and a random RATE_SALT. Owner access needs ACCESS_ISSUER, ACCESS_AUD and OWNER_EMAIL. Schedule storage cleanup through the Worker's scheduled handler. Release only after real hosted auth, form, upload and cross-session checks.

Before each migration, export D1 and copy R2 objects to a restricted backup with a dated manifest. Keep a last known good Worker version. For restore, import the export into a fresh D1, restore objects to a separate bucket, compare reference counts and open image variants, then run booking and dashboard checks. Switch bindings after verification. A Worker rollback alone does not undo schema or media changes. Review billing and logs regularly. Benchmark actual photo uploads on the deployed Worker CPU allowance before relying on a free hosting estimate.

## Current staging environment
The review host is https://trendy-u-salon-staging.webaxisoffui.workers.dev. It uses its own staging-only reviewer login at /review-sign-in with a high-entropy password in the ignored local file .local/staging-review-password. Share that password privately with authorized reviewers. The Worker stores its digest as a secret. Review sessions expire in one hour. The production bundle has no reviewer login. Rotate the staging password/digest and revoke staging sessions at handover. Host a fresh managed challenge for each new booking environment. The future custom domain is deferred at the client's request.

## Homepage portfolio and customer reviews

The homepage slideshow displays the first eight published bridal and hair styling photos in gallery order, excluding the hero portrait. Update their captions or order in the owner gallery. Visitors can swipe, use the arrows or open the full gallery.

Google reviews open the salon listing matched to the address and telephone number. The homepage shows a dated Google rating recorded on 7 December 2026. Facebook recommendations open the official page linked by the owner. These links open the platforms directly. When updating the Google rating in src/pages.mjs, verify the number on the same listing and update its visible date.

## Appointment calendar and WhatsApp

After a request is saved, the customer can open the salon WhatsApp chat with the reference, service, quoted price, Sri Lanka date and time, name, telephone and optional notes filled in. The customer taps Send in WhatsApp. The dashboard receives the pending request even if the customer closes WhatsApp. To reserve the entire interval, enter the actual start and end, select “Reserve this entire period for this client” and approve. Other customers cannot request a time within that interval. Changing the interval moves the reservation and cancelling releases it. Leave the checkbox clear for ordinary shared capacity.
