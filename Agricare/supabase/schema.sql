-- Run this once in Supabase Dashboard > SQL Editor.
-- Row Level Security ensures each signed-in farmer can access only their own row.
create table if not exists public.agricare_user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.agricare_user_data enable row level security;

revoke all on table public.agricare_user_data from anon;
grant select, insert, update on table public.agricare_user_data to authenticated;

drop policy if exists "Users can read their own AgriCare data" on public.agricare_user_data;
create policy "Users can read their own AgriCare data"
  on public.agricare_user_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own AgriCare data" on public.agricare_user_data;
create policy "Users can create their own AgriCare data"
  on public.agricare_user_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own AgriCare data" on public.agricare_user_data;
create policy "Users can update their own AgriCare data"
  on public.agricare_user_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Shared marketplace: active ads are visible to signed-in AgriCare users.
create table if not exists public.market_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users (id) on delete cascade,
  listing_type text not null check (listing_type in ('sell', 'buy')),
  crop text not null check (char_length(crop) between 1 and 40),
  title text not null check (char_length(title) between 3 and 70),
  price numeric(12, 2) not null check (price >= 0),
  unit text not null check (unit in ('কেজি', 'মণ', 'বস্তা')),
  quantity numeric(12, 2) not null check (quantity > 0),
  location text not null check (char_length(location) between 1 and 40),
  contact_phone text not null check (contact_phone ~ '^\+?[0-9][0-9 ()-]{6,17}$'),
  seller_name text not null default 'কৃষক' check (char_length(seller_name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 200),
  image_url text,
  status text not null default 'active' check (status in ('active', 'closed')),
  admin_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.market_listings add column if not exists admin_hidden boolean not null default false;

create index if not exists market_listings_active_created_idx
  on public.market_listings (created_at desc) where status = 'active';
create index if not exists market_listings_owner_created_idx
  on public.market_listings (seller_id, created_at desc);
create index if not exists market_listings_active_type_location_idx
  on public.market_listings (listing_type, location) where status = 'active';

alter table public.market_listings enable row level security;
revoke all on table public.market_listings from anon;
grant select, insert, update, delete on table public.market_listings to authenticated;

drop policy if exists "Signed-in users can view active marketplace listings" on public.market_listings;
create policy "Signed-in users can view active marketplace listings"
  on public.market_listings for select to authenticated
  using (status = 'active' or (select auth.uid()) = seller_id);

drop policy if exists "Users can publish their own marketplace listings" on public.market_listings;
create policy "Users can publish their own marketplace listings"
  on public.market_listings for insert to authenticated
  with check ((select auth.uid()) = seller_id);

drop policy if exists "Users can update their own marketplace listings" on public.market_listings;
create policy "Users can update their own marketplace listings"
  on public.market_listings for update to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id);

drop policy if exists "Users can delete their own marketplace listings" on public.market_listings;
create policy "Users can delete their own marketplace listings"
  on public.market_listings for delete to authenticated
  using ((select auth.uid()) = seller_id);

-- The bucket is public for image display; uploads/deletes remain owner-scoped.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('market-listing-photos', 'market-listing-photos', true, 5242880, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Marketplace owners can upload listing photos" on storage.objects;
create policy "Marketplace owners can upload listing photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'market-listing-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Marketplace owners can delete listing photos" on storage.objects;
create policy "Marketplace owners can delete listing photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'market-listing-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Admin membership is managed only by the project owner in the Supabase SQL Editor.
-- There are intentionally no client-side insert/update/delete grants or policies here.
create table if not exists public.agricare_admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.agricare_admin_users enable row level security;
revoke all on table public.agricare_admin_users from anon, authenticated;

create or replace function public.is_agricare_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.agricare_admin_users a
    where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_agricare_admin() from public, anon;
grant execute on function public.is_agricare_admin() to authenticated;

-- Admins can moderate every marketplace listing. Sellers cannot change a
-- listing while hidden or set admin_hidden themselves when editing it.
drop policy if exists "Signed-in users can view active marketplace listings" on public.market_listings;
create policy "Signed-in users can view active marketplace listings"
  on public.market_listings for select to authenticated
  using (
    (status = 'active' and not admin_hidden)
    or (select auth.uid()) = seller_id
    or (select public.is_agricare_admin())
  );
drop policy if exists "Users can update their own marketplace listings" on public.market_listings;
create policy "Users can update their own marketplace listings"
  on public.market_listings for update to authenticated
  using ((select auth.uid()) = seller_id and not admin_hidden)
  with check ((select auth.uid()) = seller_id and not admin_hidden);
drop policy if exists "Users can publish their own marketplace listings" on public.market_listings;
create policy "Users can publish their own marketplace listings"
  on public.market_listings for insert to authenticated
  with check ((select auth.uid()) = seller_id and not admin_hidden);
drop policy if exists "AgriCare admins can update any marketplace listing" on public.market_listings;
create policy "AgriCare admins can update any marketplace listing"
  on public.market_listings for update to authenticated
  using ((select public.is_agricare_admin()))
  with check ((select public.is_agricare_admin()));
drop policy if exists "AgriCare admins can delete any marketplace listing" on public.market_listings;
create policy "AgriCare admins can delete any marketplace listing"
  on public.market_listings for delete to authenticated
  using ((select public.is_agricare_admin()));

drop policy if exists "AgriCare admins can upload marketplace photos" on storage.objects;
create policy "AgriCare admins can upload marketplace photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'market-listing-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_agricare_admin())
  );
drop policy if exists "AgriCare admins can delete marketplace photos" on storage.objects;
create policy "AgriCare admins can delete marketplace photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'market-listing-photos'
    and (select public.is_agricare_admin())
  );

-- A small server-enforced daily quota for the shared AI Edge Function.
create table if not exists public.agricare_ai_daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0,
  primary key (user_id, usage_date)
);
alter table public.agricare_ai_daily_usage enable row level security;
revoke all on table public.agricare_ai_daily_usage from anon, authenticated;

-- AI credentials/settings are accessed only by the server-side Edge Functions.
create table if not exists public.agricare_ai_settings (
  id smallint primary key check (id = 1),
  gemini_api_key text,
  ai_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.agricare_ai_settings (id, ai_enabled)
values (1, false)
on conflict (id) do nothing;
alter table public.agricare_ai_settings enable row level security;
revoke all on table public.agricare_ai_settings from public, anon, authenticated;
grant all on table public.agricare_ai_settings to service_role;

-- Missing user rows mean default access; admins can explicitly disable individual accounts.
create table if not exists public.agricare_ai_user_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ai_allowed boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.agricare_ai_user_access enable row level security;
revoke all on table public.agricare_ai_user_access from public, anon, authenticated;
grant all on table public.agricare_ai_user_access to service_role;

create or replace function public.consume_agricare_ai_quota()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  if auth.uid() is null then
    return false;
  end if;
  insert into public.agricare_ai_daily_usage as daily_usage (user_id, usage_date, request_count)
  values ((select auth.uid()), (now() at time zone 'utc')::date, 1)
  on conflict (user_id, usage_date)
  do update set request_count = daily_usage.request_count + 1
  returning request_count into used;
  return used <= 40;
end;
$$;
revoke all on function public.consume_agricare_ai_quota() from public, anon;
grant execute on function public.consume_agricare_ai_quota() to authenticated;

create table if not exists public.agricare_ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  title_bn text not null check (char_length(title_bn) between 3 and 90),
  title_en text not null check (char_length(title_en) between 3 and 90),
  body_bn text not null check (char_length(body_bn) between 3 and 180),
  body_en text not null check (char_length(body_en) between 3 and 180),
  image_url text,
  cta_bn text not null default 'বাজার দেখুন' check (char_length(cta_bn) between 2 and 32),
  cta_en text not null default 'Visit market' check (char_length(cta_en) between 2 and 32),
  target_path text not null default 'market.html'
    check (target_path in ('index.html', 'market.html', 'calendar.html', 'weather-flood.html', 'offices-helpline.html')),
  is_active boolean not null default false,
  sort_order integer not null default 100 check (sort_order between 0 and 10000),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
alter table public.agricare_ad_campaigns add column if not exists image_url text;
create index if not exists agricare_ad_campaigns_display_idx
  on public.agricare_ad_campaigns (sort_order, created_at desc)
  where is_active = true;
alter table public.agricare_ad_campaigns enable row level security;
revoke all on table public.agricare_ad_campaigns from anon;
grant select, insert, update, delete on table public.agricare_ad_campaigns to authenticated;
drop policy if exists "Users can read currently active AgriCare ads" on public.agricare_ad_campaigns;
create policy "Users can read currently active AgriCare ads"
  on public.agricare_ad_campaigns for select to authenticated
  using (
    (select public.is_agricare_admin())
    or (
      is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
  );
drop policy if exists "AgriCare admins can create ads" on public.agricare_ad_campaigns;
create policy "AgriCare admins can create ads"
  on public.agricare_ad_campaigns for insert to authenticated
  with check ((select public.is_agricare_admin()) and (created_by is null or created_by = (select auth.uid())));
drop policy if exists "AgriCare admins can update ads" on public.agricare_ad_campaigns;
create policy "AgriCare admins can update ads"
  on public.agricare_ad_campaigns for update to authenticated
  using ((select public.is_agricare_admin()))
  with check ((select public.is_agricare_admin()));
drop policy if exists "AgriCare admins can delete ads" on public.agricare_ad_campaigns;
create policy "AgriCare admins can delete ads"
  on public.agricare_ad_campaigns for delete to authenticated
  using ((select public.is_agricare_admin()));

-- These rules map DAM source labels to display products; they never create or change prices.
create table if not exists public.agricare_market_price_rules (
  product_id text primary key check (product_id ~ '^[a-z0-9-]{2,50}$'),
  product_name_bn text not null check (char_length(product_name_bn) between 2 and 80),
  category text not null check (category in ('চাল ও ধান', 'আলু ও পেঁয়াজ', 'সবজি', 'মসলা ও ডাল', 'তেল ও অন্যান্য')),
  unit text not null check (unit in ('কেজি', 'লিটার', 'হালি')),
  match_terms text[] not null check (cardinality(match_terms) between 1 and 15),
  priority integer not null default 100 check (priority between 0 and 10000),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.agricare_market_price_rules enable row level security;
revoke all on table public.agricare_market_price_rules from anon;
grant select, insert, update, delete on table public.agricare_market_price_rules to authenticated;
drop policy if exists "Signed-in users can read active price rules" on public.agricare_market_price_rules;
create policy "Signed-in users can read active price rules"
  on public.agricare_market_price_rules for select to authenticated
  using (is_active or (select public.is_agricare_admin()));
drop policy if exists "AgriCare admins can create price rules" on public.agricare_market_price_rules;
create policy "AgriCare admins can create price rules"
  on public.agricare_market_price_rules for insert to authenticated
  with check ((select public.is_agricare_admin()));
drop policy if exists "AgriCare admins can update price rules" on public.agricare_market_price_rules;
create policy "AgriCare admins can update price rules"
  on public.agricare_market_price_rules for update to authenticated
  using ((select public.is_agricare_admin()))
  with check ((select public.is_agricare_admin()));
drop policy if exists "AgriCare admins can delete price rules" on public.agricare_market_price_rules;
create policy "AgriCare admins can delete price rules"
  on public.agricare_market_price_rules for delete to authenticated
  using ((select public.is_agricare_admin()));

-- Initial matching criteria mirror the current client-side map. Alias patterns are
-- comma-free array entries; words in one entry must all occur in a source label.
insert into public.agricare_market_price_rules
  (product_id, product_name_bn, category, unit, match_terms, priority)
values
  ('aman-fine', 'আমন চাল (চিকন)', 'চাল ও ধান', 'কেজি', array['aman fine', 'আমন সরু'], 10),
  ('aman-med', 'আমন চাল (মাঝারি)', 'চাল ও ধান', 'কেজি', array['aman med', 'aman medium', 'আমন মাঝারি'], 11),
  ('aman-coarse', 'আমন চাল (মোটা)', 'চাল ও ধান', 'কেজি', array['aman coarse', 'আমন মোটা'], 12),
  ('boro-fine', 'বোরো চাল (চিকন)', 'চাল ও ধান', 'কেজি', array['boro fine', 'বোরো সরু'], 13),
  ('boro-med', 'বোরো চাল (মাঝারি)', 'চাল ও ধান', 'কেজি', array['boro med', 'boro medium', 'বোরো মাঝারি'], 14),
  ('boro-coarse', 'বোরো চাল (মোটা)', 'চাল ও ধান', 'কেজি', array['boro coarse', 'বোরো মোটা'], 15),
  ('ata-loose', 'আটা (প্যাকেটজাত)', 'চাল ও ধান', 'কেজি', array['ata', 'flour', 'আটা'], 30),
  ('potato-diamond', 'আলু (ডায়মন্ড/দেশি)', 'আলু ও পেঁয়াজ', 'কেজি', array['potato', 'আলু'], 40),
  ('onion-local', 'দেশি পেঁয়াজ', 'আলু ও পেঁয়াজ', 'কেজি', array['onion local', 'local onion', 'deshi onion', 'পেঁয়াজ দেশি'], 20),
  ('onion-imp', 'পেঁয়াজ (আমদানি)', 'আলু ও পেঁয়াজ', 'কেজি', array['onion', 'পেঁয়াজ'], 21),
  ('tomato', 'পাকা টমেটো', 'সবজি', 'কেজি', array['tomato', 'টমেটো'], 50),
  ('brinjal', 'বেগুন', 'সবজি', 'কেজি', array['brinjal', 'eggplant', 'বেগুন'], 51),
  ('green-chilli', 'কাঁচা মরিচ', 'মসলা ও ডাল', 'কেজি', array['chilli', 'chili', 'কাঁচা মরিচ'], 60),
  ('garlic-imp', 'রসুন (আমদানি)', 'মসলা ও ডাল', 'কেজি', array['garlic imported', 'imported garlic', 'রসুন আমদানিকৃত'], 22),
  ('garlic-local', 'রসুন (দেশি)', 'মসলা ও ডাল', 'কেজি', array['garlic', 'রসুন'], 23),
  ('ginger-imp', 'আদা (আমদানি)', 'মসলা ও ডাল', 'কেজি', array['ginger imported', 'imported ginger', 'আদা আমদানিকৃত'], 24),
  ('ginger', 'আদা (দেশি)', 'মসলা ও ডাল', 'কেজি', array['ginger', 'আদা'], 25),
  ('masur-fine', 'মসুর ডাল', 'মসলা ও ডাল', 'কেজি', array['lentil', 'masur', 'মসুর ডাল'], 70),
  ('mung-dal', 'মুগ ডাল', 'মসলা ও ডাল', 'কেজি', array['মুগ ডাল'], 71),
  ('chickpea', 'ছোলা (গোটা)', 'মসলা ও ডাল', 'কেজি', array['ছোলা'], 72),
  ('soybean-oil', 'সয়াবিন তেল', 'তেল ও অন্যান্য', 'লিটার', array['soybean oil', 'soybean', 'সয়াবিন তেল'], 80),
  ('sugar-local', 'চিনি (দেশি)', 'তেল ও অন্যান্য', 'কেজি', array['চিনি'], 81),
  ('salt-iodized', 'আয়োডিনযুক্ত লবণ', 'তেল ও অন্যান্য', 'কেজি', array['লবণ'], 82),
  ('farm-egg', 'ফার্মের ডিম (লাল)', 'তেল ও অন্যান্য', 'হালি', array['egg', 'ডিম'], 83),
  ('broiler-chicken', 'ব্রয়লার মুরগি', 'তেল ও অন্যান্য', 'কেজি', array['chicken', 'broiler', 'খামারের মুরগি'], 84),
  ('beef', 'গরুর মাংস', 'তেল ও অন্যান্য', 'কেজি', array['beef', 'মাংস গরু'], 85),
  ('mutton', 'খাসির মাংস', 'তেল ও অন্যান্য', 'কেজি', array['mutton', 'খাসি'], 86)
on conflict (product_id) do nothing;
