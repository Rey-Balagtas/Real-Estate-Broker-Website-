-- Core relational schema. SQLite uses this same DDL for the local demo.
-- Dates are ISO calendar dates in Manila. Audit timestamps are UTC ISO strings.
create table if not exists website_settings (
  id text primary key check (id = 'site'),
  content jsonb not null,
  hours jsonb not null,
  demo boolean not null default false,
  updated_at text not null
);
create table if not exists properties (
  id text primary key,
  reference text not null unique,
  slug text not null unique,
  title text not null,
  description text not null,
  type text not null,
  purpose text not null check (purpose in ('For Sale','For Rent')),
  completion text not null check (completion in ('Pre-selling','Ready for Occupancy')),
  status text not null check (status in ('Draft','Available','Reserved','Under Negotiation','Sold','Rented','Archived')),
  price double precision not null check (price > 0),
  province text not null,
  city text not null,
  barangay text not null,
  address text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  bedrooms integer not null check (bedrooms >= 0),
  bathrooms integer not null check (bathrooms >= 0),
  floor_area double precision not null check (floor_area >= 0),
  lot_area double precision not null check (lot_area >= 0),
  parking integer not null check (parking >= 0),
  furnishing text not null,
  amenities jsonb not null,
  nearby jsonb not null,
  video text not null default '',
  tour text not null default '',
  featured boolean not null default false,
  published boolean not null default false,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null,
  check (not published or status not in ('Draft','Archived'))
);
create index if not exists published_listings on properties (published, status, featured, created_at);
create index if not exists property_location on properties (province,city,barangay);

create table if not exists property_images (
  id text primary key,
  property_id text not null references properties(id) on delete cascade,
  url text not null,
  kind text not null check (kind in ('photo','plan')),
  position integer not null check (position >= 0),
  unique(property_id,kind,position)
);
create index if not exists image_source on property_images(url);
create table if not exists property_private (
  property_id text primary key references properties(id) on delete cascade,
  owner_name text not null,
  owner_contact text not null,
  agreement text not null,
  notes text not null
);

create table if not exists clients (
  id text primary key,
  name text not null,
  email text not null,
  phone text not null,
  location text not null,
  budget double precision not null default 0 check (budget >= 0),
  preferences text not null,
  interests jsonb not null,
  source text not null,
  status text not null check (status in ('Active','Prospect','Inactive')),
  notes text not null,
  follow_up text not null,
  last_contact text not null,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create index if not exists client_email on clients(email);
create table if not exists leads (
  id text primary key,
  client_id text references clients(id) on delete set null,
  property_id text references properties(id) on delete set null,
  name text not null,
  email text not null,
  phone text not null,
  property_label text not null,
  source text not null,
  stage text not null check (stage in ('New Lead','Contacted','Interested','Viewing Scheduled','Negotiation','Reserved','Closed Deal','Lost Lead')),
  preferences jsonb not null,
  notes text not null,
  follow_up text not null,
  last_contact text not null,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create index if not exists lead_client on leads(client_id);
create index if not exists lead_pipeline on leads(stage,updated_at);
create table if not exists inquiries (
  id text primary key,
  lead_id text references leads(id) on delete set null,
  client_id text references clients(id) on delete set null,
  property_id text references properties(id) on delete set null,
  property_label text not null,
  message text not null,
  source text not null,
  delivery text not null default 'Not configured',
  demo boolean not null default false,
  created_at text not null
);
create index if not exists inquiry_history on inquiries(client_id,created_at);
create index if not exists inquiry_listing on inquiries(property_id);
-- Reserve a submission before any booking or CRM writes. A failed transaction
-- releases the reservation, and a retry returns the original receipt.
create table if not exists submission_receipts (
  request_hash text primary key,
  inquiry_id text not null unique references inquiries(id) on delete cascade deferrable initially deferred
);
create table if not exists seller_submissions (
  id text primary key,
  lead_id text references leads(id) on delete set null,
  client_id text references clients(id) on delete set null,
  type text not null,
  location text not null,
  lot_area double precision not null,
  floor_area double precision not null,
  expected_price double precision not null check (expected_price>0),
  description text not null,
  contact_method text not null,
  photos jsonb not null,
  status text not null check (status in ('Pending','Reviewing','Accepted','Declined')),
  demo boolean not null default false,
  created_at text not null
);
create table if not exists appointments (
  id text primary key,
  lead_id text references leads(id) on delete set null,
  client_id text references clients(id) on delete set null,
  property_id text references properties(id) on delete set null,
  property_label text not null,
  name text not null,
  email text not null,
  phone text not null,
  kind text not null check (kind in ('In-person viewing','Online consultation','Office consultation')),
  day text not null,
  slot text not null,
  notes text not null,
  status text not null check (status in ('Requested','Approved','Cancelled','Completed')),
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create unique index if not exists active_appointment on appointments(day,slot)
  where status in ('Requested','Approved');
create index if not exists appointment_history on appointments(client_id,day);

create table if not exists commissions (
  id text primary key,
  property_id text references properties(id) on delete set null,
  client_id text references clients(id) on delete set null,
  property_label text not null,
  name text not null,
  price double precision not null check (price > 0),
  rate double precision not null check (rate between 0 and 100),
  split double precision not null check (split between 0 and 100),
  expenses double precision not null check (expenses >= 0),
  status text not null check (status in ('Pending','Paid')),
  sold_on text not null,
  payment_due text not null,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create index if not exists transaction_month on commissions(sold_on);
create table if not exists tasks (
  id text primary key,
  property_id text references properties(id) on delete set null,
  client_id text references clients(id) on delete set null,
  title text not null,
  kind text not null,
  priority text not null check (priority in ('Low','Normal','High')),
  due text not null,
  completed boolean not null default false,
  notes text not null,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create index if not exists task_due on tasks(completed,due);
create table if not exists testimonials (
  id text primary key,
  name text not null,
  detail text not null,
  quote text not null,
  rating integer not null check (rating between 1 and 5),
  photo text not null,
  published boolean not null default false,
  demo boolean not null default false,
  created_at text not null,
  updated_at text not null
);
create table if not exists analytics (
  id text primary key,
  visitor text not null,
  event text not null check(event in ('visit','property','inquiry','booking')),
  property_id text references properties(id) on delete set null,
  location text not null,
  category text not null,
  path text not null,
  demo boolean not null default false,
  created_at text not null
);
create index if not exists analytics_range on analytics(demo,created_at,event);
create table if not exists activity (
  id text primary key,
  label text not null,
  demo boolean not null default false,
  created_at text not null
);
create table if not exists admin_sessions (
  token_hash text primary key,
  user_id text not null,
  email text not null,
  expires_at text not null
);
create table if not exists rate_limits (
  scope text primary key,
  hits integer not null,
  expires_at text not null
);
create index if not exists rate_expiry on rate_limits(expires_at);
create table if not exists uploads (
  id text primary key,
  kind text not null check (kind in ('site','seller')),
  created_at text not null
);

-- Supabase only
-- Postgres is used exclusively through trusted server connections. None of the
-- application tables should be available through the auto-generated Data API.
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'website_settings','properties','property_images','property_private','clients','leads',
    'inquiries','submission_receipts','seller_submissions','appointments','commissions','tasks','testimonials',
    'analytics','activity','admin_sessions','rate_limits','uploads'
  ] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated',tbl);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('broker-media','broker-media',false,4194304,array['image/webp']),
       ('seller-photos','seller-photos',false,4194304,array['image/webp'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;
-- Only the server-side service key may write/read these buckets. This restriction
-- also applies when a project has a pre-existing broad permissive policy.
drop policy if exists "Private brokerage storage" on storage.objects;
create policy "Private brokerage storage" on storage.objects as restrictive
  for all to anon, authenticated
  using (bucket_id not in ('broker-media','seller-photos'))
  with check (bucket_id not in ('broker-media','seller-photos'));
