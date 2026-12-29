# Philippine Real Estate Broker Website

A public property catalog and a private workspace for an independent broker in the Philippines. A visitor can compare homes, calculate monthly payments, and request a viewing. The broker receives the request in the CRM with its property reference and reserved time slot.

**Demo content** · Aurea Realty, Isabel Reyes, the listings, client stories, credentials, and sample metrics are fictional. The [stock photographs](docs/photography.md) illustrate the design. Replace them with approved business and property photos before launch.

![Aurea Realty demonstration homepage with property filters and featured listings](docs/images/homepage.png)

[Local setup](#run-the-demo) · [Broker guide](docs/broker-guide.md) · [Supabase setup](#set-up-production-with-supabase) · [Demo cleanup](#remove-demonstration-data) · [Deploy](#deploy-on-vercel) · [Tests](#verification)

## What the platform does

| For visitors | For the broker |
| --- | --- |
| Filter listings in grid, list, or map view. Save favorites locally and compare up to four homes. | Manage listings, availability, photo galleries, private owner notes, and PDF brochures with QR codes. |
| Explore floor plans and tours, estimate mortgage payments in pesos, or take a matching quiz. | Review inquiries, match preferences, client histories, follow-ups, and pipeline stages. |
| Book a viewing or consultation in Philippine time. Submit a property for private review. | Approve or reschedule appointments, block unavailable dates, review seller photos, and track commissions. |
| Read broker information, services, and approved reviews. | Edit website content, track actual engagement separately from demo activity, and export reports. |

<details>
<summary>Preview the broker dashboard with fictional records</summary>

![Dashboard in Sample mode with fictional listings, commissions, and appointments](docs/images/workspace.png)

</details>

Built with Next.js App Router, TypeScript, Tailwind CSS, React Hook Form, Zod, Leaflet, Recharts, and React PDF. Local demos use SQLite. Hosted installations use Supabase PostgreSQL, Auth and private Storage, with optional Resend email alerts. See the [architecture overview](docs/architecture.md) and [database migration](supabase/migrations/001_broker.sql).

## Run the demo

Install Node.js 24.12 or newer and npm. Clone or extract the project, open the folder containing `package.json`, and run the following commands.

```sh
npm ci
npm run demo:admin
npm run dev -- --hostname 127.0.0.1
```

In Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution is restricted.

Open [the homepage](http://localhost:3000) or [the broker workspace](http://localhost:3000/admin). The account command prints a generated password once in your terminal. Store it privately. Running `npm run demo:admin` again rotates the password and signs out existing local sessions. Browsing the catalog does not require an account.

The first local database access creates the example records. The database, password hash and uploaded files persist in `.data/` across restarts. Use only fictional information in this mode. No cloud credentials are needed, and demo mode sends no email. The local demo requires a trusted computer with a persistent disk and is disabled on Vercel and AWS Lambda.

## Keep business data private

- The repository contains source code, the [empty configuration template](.env.example), fictional sample data, and stock assets. Keep local settings, real listing files, seller photos, client exports, database backups, and sign-in details outside version control.
- Configure public contact information in **Settings**. Store infrastructure credentials and the private notification address in the deployment provider’s environment settings.
- Before sharing changes, review `git diff --cached --name-only` and `git diff --cached` locally. Check screenshots and logs for personal information. If an access key is accidentally published, revoke or rotate it with its provider.

## Choose an environment

No environment file is required for the local demo. For custom settings copy [`.env.example`](.env.example) to `.env.local` and restart the server. Use a secret manager or the deployment provider’s environment settings for production. Only set `NEXT_PUBLIC_MAPTILER_KEY` with a public, domain-restricted map key.

| Variable | Purpose |
| --- | --- |
| `BROKER_MODE` | Choose `demo` locally or `supabase` for the hosted application. |
| `BROKER_DATA_DIR` | Optional directory for demo data. The default is `.data`. |
| `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` | Optional local override. Use a unique password of at least 14 characters, or leave it empty and run `demo:admin`. Omit both in production. |
| `SITE_URL` | The exact HTTPS origin used by visitors, such as `https://property.example.com`. Used for origin checks, metadata, notifications, and QR codes. Leave blank locally on port 3000. |
| `DATABASE_URL` | Supabase Postgres transaction pooler URI. URL-encode the database password. The application disables prepared statements and verifies TLS. |
| `DATABASE_CA_CERT` | Optional trusted PEM root certificate for database TLS. Put literal `\n` between lines or use a multiline environment value. |
| `SUPABASE_URL` | The HTTPS Supabase project URL. |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase project publishable key for server-side password sign-in. |
| `SUPABASE_SECRET_KEY` | Server-only service key for private Storage and the hosted setup check. Never expose it to the browser. |
| `SUPABASE_ADMIN_ID` | UUID of the one confirmed Supabase Auth user allowed to sign in. |
| `RESEND_API_KEY`, `RESEND_FROM`, `NOTIFY_EMAIL` | Optional. Configure all three for broker alerts. Use a verified sender and the broker’s private inbox. |
| `NEXT_PUBLIC_MAPTILER_KEY` | Optional, public, domain-restricted MapTiler key. Supply before building. |
| `TRUSTED_PROXY_HEADER` | Optional on a self-hosted deployment behind a proxy that **overwrites** this client IP header. Leave blank on Vercel, where the app uses `x-vercel-forwarded-for`. Without a trusted header, visitors share a rate limit. |

The public email address a broker edits in Settings is separate from the private notification recipient and the administrator account.

## Set up production with Supabase

1. Create a dedicated Supabase project. In the SQL editor run all of [001_broker.sql](supabase/migrations/001_broker.sql) once as the database owner. The script also supports repeat execution, but creates or updates the two named private buckets. Use a dedicated project to avoid name collisions.
2. In **Authentication → Users**, create a broker account with a unique, strong password. Confirm its email address and copy its user UUID to `SUPABASE_ADMIN_ID`. Disable public sign-ups. There is no public user registration flow.
3. Copy the project URL, publishable key, secret key, and the [Postgres connection URI](https://supabase.com/docs/guides/database/connecting-to-postgres) from the same project. The server expects a trusted database role that can access the application tables. The project’s transaction pooler on port 6543 is suitable for serverless use. Omit URI SSL overrides. Set `DATABASE_CA_CERT` from the project’s certificate settings if its CA is needed.
4. Set `BROKER_MODE=supabase` and the exact production `SITE_URL`. Configure the other hosted variables in the table above. For local validation, put them in an untracked `.env.local` on a trusted machine. Production mode requires HTTPS and secure cookies.
5. Run `npm run db:check`. This read-only check verifies table access restrictions, the confirmed broker account, and both private buckets. It also lists unfinished launch steps. A successful check still requires testing sign-in and uploads on your actual deployment.
6. Use the clean project for live data. Hosted mode starts with editable placeholders and an empty catalog. For a separate, empty **staging** project only, run `npm run db:seed -- --confirm-sample-data` if you want the examples.

The migration enables row-level security and revokes access to application tables from browser roles. The app uses server-side parameterized database queries. Both `broker-media` and `seller-photos` stay [private](https://supabase.com/docs/guides/storage/security/access-control). The server verifies a media file’s current publication status or the broker session before returning it. Keep the raw buckets private. Sign-in uses Supabase Auth and a one-hour opaque session cookie. Signing out revokes the session. To revoke all sessions immediately after an account change, clear the rows in `public.admin_sessions` as the database owner.

## Replace the placeholders

Sign in at `/admin`. **Settings** controls the business profile. **Website Content** manages the homepage and legal text. Select **Save website changes** after each set of edits. **Preview** shows the unsaved homepage and **View site** opens the saved version. Updating a featured listing takes effect immediately.

| Settings section | Editable values |
| --- | --- |
| Broker profile | `[BUSINESS_NAME]`, `[BROKER_NAME]`, `[BUSINESS_LOGO]`, `[BROKER_PROFILE_PHOTO]`, `[BROKER_BIOGRAPHY]` |
| Credentials | `[PRC_LICENSE_NUMBER]`, `[DHSUD_REGISTRATION_NUMBER_IF_APPLICABLE]`, `[YEARS_OF_EXPERIENCE]`, `[PROPERTIES_SOLD]`, `[HAPPY_CLIENTS]`, `[SERVICE_AREAS]` |
| Contacts | `[PHONE_NUMBER]`, `[EMAIL_ADDRESS]`, `[OFFICE_ADDRESS]`, and the office map pin |
| Social links | `[FACEBOOK_PAGE]`, `[MESSENGER_LINK]`, `[WHATSAPP_NUMBER]`, `[INSTAGRAM_LINK]`, `[TIKTOK_LINK]` |
| Office & hours | Public office hours and the separate appointment schedule |

Enter only verifiable claims. Leave optional details blank if they do not apply. The demo uses realistic fictional text for the named fields, a stock portrait, and an architectural monogram. Empty phone, photo and social controls accept actual numbers, uploads and links. Use HTTPS social profiles and a WhatsApp phone number including the country code.

In **Website Content**, set the headline, supporting text, hero photos, featured locations, services, colors, footer, SEO, privacy policy, and terms. Choose locations from published properties. Review typography and contrast after changing colors. Replace the legal templates with reviewed business-specific text. In **Testimonials**, add only reviews and images you have permission to publish.

## Remove demonstration data

The seed contains 20 listings with 60 distinct listing photos, 15 clients, 25 leads, 25 inquiries, 10 appointments, 8 transactions, 10 tasks, 6 reviews, and simulated activity. Each sample record is flagged. Dashboard and Analytics use separate **Sample** and **Business** views. Visitor actions and new admin records are business data even when demo mode is on.

1. Back up your database and storage. Save your profile changes. Replace fictional details, listing photos, and reviews. New records are the simplest way to enter real information.
2. If you edited a sample listing or testimonial into a genuine record, save, reopen, and explicitly select **Keep saved record as verified** after checking every field. Duplicating a sample retains its sample flag. Edits to other sample records remain examples.
3. In **Settings → Remove demonstration data**, choose **Review cleanup**, type `REMOVE DEMO`, and confirm. This transaction deletes only flagged records, clears unchanged fictional settings, and removes sample slides. Existing business records, submissions, edited settings and their uploads remain. When their referenced demo listing disappears, transaction and inquiry labels remain as history.
4. Inspect the launch checklist and review the site signed out. The app withholds search indexing while the demo is active or required identity, contact, license, and policy entries remain placeholders. Cleanup does not move a local SQLite installation to Supabase.

Seeded stock files remain bundled as static assets for the reusable template. They are removed from the active demo records during cleanup. Public forms exercised manually in a staging installation create **real saved submissions**. Use separate staging and production projects to keep test traffic and forms out of live reports.

## Integrations and operating limits

- **Receipts.** Every saved request has a reference a visitor can quote. Search this reference in **Leads**. Retrying an unchanged submission from the same open form returns the original receipt and does not create a second lead, booking or notification. A new form or a change to the submitted details creates a separate request.
- **Notifications.** Public requests commit to the database first. Hosted [Resend](https://resend.com/docs/send-with-nextjs) alerts contain a link to the private lead. The receipt records whether the provider accepted the request, failed, or was unconfigured. Acceptance is separate from inbox delivery. Demo mode never sends email. Confirm and communicate appointment changes with clients directly.
- **Maps.** Leaflet uses OpenStreetMap data with attribution. Without a MapTiler key the app uses the standard tiles for modest interactive use under the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Configure a suitable production tile plan before significant traffic. Tiles and embedded video or virtual tours require a network connection.
- **Uploads.** The browser resizes JPEG, PNG and WebP photos. The server accepts at most 4 MiB per multipart request, checks decoded content, strips metadata, and saves WebP. Admin photos upload individually. Seller forms submit up to five compressed photos together. Floor plans use images. Tour links support YouTube, Vimeo, Matterport and Kuula, with an external link for other HTTPS providers.
- **Time and money.** Bookings use one-hour Philippine time slots over the next 90 days. A pending or approved request occupies the slot across the broker’s entire calendar. Prices and reports use PHP. Fixed-rate monthly estimates exclude taxes, fees and insurance.
- **Analytics.** Website visitors are unique tracked browser sessions. A random session ID links page views to inquiries. The footer switch, Do Not Track and Global Privacy Control disable browser tracking. Untracked submissions still appear in business totals. The conversion rate divides tracked sessions with a request by tracked sessions with a view in the selected period.
- **Maintenance.** Schedule database and object-storage backups through your provider. Test restores. Establish a retention and deletion process for client records, images, audit entries, and CSV exports. Removed or unattached uploads remain private until separately purged. Never delete a file that is still linked to another record.

## Deploy on Vercel

1. Run the checks below and import the repository into Vercel as a Next.js project. Use the repository root, Node.js 24 or a newer supported runtime, `npm ci`, and `npm run build`. Use the Node.js runtime for the database, Sharp and PDF routes.
2. Configure the hosted environment variables in Production. Use an independent Supabase project and matching HTTPS origin for previews, or disable previews that cannot be safely configured. Do not deploy with `BROKER_MODE=demo`.
3. Configure your custom domain and make it the canonical origin. Redirect other domains to it. Cross-origin changes are rejected. Rebuild whenever the public map key changes.
4. Test on the actual HTTPS domain. Sign in, upload a photo, publish a listing, review its social preview and QR link, submit a private inquiry, check the broker alert, hold a slot, and confirm the held time cannot be booked again. Check the private upload while signed out. Repeat the launch checklist before announcing the site.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

With Google Chrome already installed on Windows, skip the browser download and run `$env:PLAYWRIGHT_CHANNEL='chrome'` before `npm.cmd run test:e2e`. Leave ports 3317 and 3318 free. Playwright starts isolated local production servers with random test credentials and fresh temporary data, including a separate installation for the cleanup test. It never targets a deployed database.

To run additional browser engines from PowerShell, use the commands below after building. Each run starts a new pair of test servers. The default engine is Chromium. Only set `PLAYWRIGHT_CHANNEL` when using a locally installed Chromium channel such as Chrome.

```powershell
npx.cmd playwright install firefox webkit
Remove-Item Env:PLAYWRIGHT_CHANNEL -ErrorAction SilentlyContinue
$env:PLAYWRIGHT_BROWSER = 'webkit'
npm.cmd run test:e2e
$env:PLAYWRIGHT_BROWSER = 'firefox'
npm.cmd run test:e2e
Remove-Item Env:PLAYWRIGHT_BROWSER -ErrorAction SilentlyContinue
```

The automated suite covers the relational seed and cleanup on SQLite and embedded Postgres through the production driver, concurrent booking, finance calculations, PDF rendering and QR decoding, public workflows, authenticated administration, access restrictions, image visibility, CSV reports, and responsive and accessibility checks. Embedded Postgres emulates the Supabase browser roles and storage tables. Live Auth, Storage, mail delivery, domain configuration, and assistive-technology usability still require checks with the intended providers and users.
