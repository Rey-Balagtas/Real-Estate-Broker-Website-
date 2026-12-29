# Aurea Realty • implementation plan

A single independent broker serves the public through the Next.js App Router. Server components query a server-only data access layer. Interactive islands handle search, maps, financing, appointments, and administrative editing. No browser has database or storage credentials.

## Storage and trust boundaries

- Supabase Postgres in hosted environments. A local SQLite file implements the same relational schema in demo mode. Writes use transactions, foreign keys and database constraints in both. Production uses the transaction pooler with prepared statements disabled.
- properties → property_images (ordered gallery and floor plan). property_private holds owner details, internal notes and agreements separately. Public projections require publication and an eligible status and use an explicit field allowlist, also for brochures and metadata.
- clients ← leads ← inquiries, seller_submissions and appointments. Public actions create related records in one transaction. The submission_receipts table reserves a request key in the same transaction. Retrying the same form with the same data returns the existing inquiry reference. A submission is never a listing. Use a time slot unique index for all active appointments and lock schedule configuration during booking and rescheduling. Display Manila civil time throughout.
- commissions and tasks can reference clients and listings. Keep transaction snapshots for historical reports. Use set-null relationships to retain real activity after demo cleanup or listing removal.
- website_settings stores editable presentation and availability. testimonials, analytics and business records carry a seed flag. Only the seed path creates sample rows. Cleanup deletes flagged rows only. Preserve existing inquiries, new records and edited settings. Present sample data and tracked events separately.
- Admin sign-in validates Supabase Auth identity against an explicit allowlist. Use short-lived opaque server sessions with a hashed token and HttpOnly cookie. A local demo account is provisioned separately. Check authorization again at each server entry point. Deny anonymous direct access through row security. Uploaded files live in private storage. Authorize delivery by their current published references or an admin session.
- Assign a fresh script nonce to each dynamically rendered page with [Next.js Proxy and Content Security Policy](https://nextjs.org/docs/app/guides/content-security-policy). Leaflet and the chart renderer use inline styling.
- Reject cross-origin mutations, apply rate limits, validate payloads and decoded images, and use plain text for notifications. Save first, then report actual notification results. Email is optional.

## Visual direction

Warm white #FAF9F6 surfaces, deep navy #10263D ink, champagne #C5A572 highlights, #E8E8E8 separators and charcoal #222222 copy. Playfair Display carries the brand and property titles. Inter sets navigation, forms, and numerals. Align the hero, search controls and listing grid to the same wide gutters. Reserve the largest image for the hero and use authentic interior and exterior photography throughout.

```
[gold architectural mark / wordmark]  navigation   [saved] [Book a Viewing]
|                                                                        |
| Two-line promise                        full-bleed residential photo   |
| Short description                            manual gallery controls  |
|                                                                        |
| Location      Property type      Price range     Buy/rent     Search   |
|________________________________________________________________________|
  Featured properties                                      All properties
  [large photograph]       [large photograph]        [large photograph]
```

A centered search over a generic skyline would conceal the property. Instead, left-align the headline over the darker side of a real villa and preserve the facade on the right. Cue the gallery with restrained manual controls. Keep the form readable against the photo. Use a compact wordmark, restrained radii, and light dividers. The dashboard trades display-scale type for smaller, clear data tables and prominent primary actions.

## Delivery checks

1. Verify seed counts, translations between demo and production schema, money calculations and scheduling invariants.
2. Exercise public navigation, filters, listing pages, saved comparisons, seller photos, inquiry, matching and booking flows.
3. Verify authenticated mutations, publishing, client history, scheduling, reporting, brochure output and demo cleanup.
4. Check desktop and mobile layouts, accessibility, private field isolation and unauthenticated access. Run lint, type checking, a production build and a browser suite against an isolated database.
