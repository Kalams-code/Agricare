# AgriCare Supabase setup

AgriCare uses Supabase Auth for email/password accounts and a per-user JSONB row for cloud sync. No service-role key belongs in this browser app.

## 1. Create a Supabase project

Create a project at Supabase, then open **Project Settings → API** and copy the project URL and the publishable/anon key. Only the public anon key goes in this front end. Never paste the service-role key into this repository.

## 2. Create the user-data, marketplace, and admin tables

Open **SQL Editor** and run the contents of `supabase/schema.sql`. It creates the private `agricare_user_data` table, shared `market_listings`, protected admin membership, ad campaigns, and DAM name-matching criteria. Re-run the script after schema changes; its table and policy statements are safe to apply to an existing project. Confirm Row Level Security is enabled on every table.

Marketplace listings are visible to signed-in AgriCare users. Listing owners can publish and manage their own rows; admins can moderate all rows. A seller's name, district, ad details, photo, and phone number are shared with signed-in users; the publish form requires explicit consent before exposing the phone number. Anonymous visitors cannot query listings. Photos use a public-read `market-listing-photos` bucket so listing images can load in the app; owners can upload/delete their own objects and admins can upload or remove marketplace photos. Do not put private images in this bucket.

## 3. Grant the first admin

Create the owner account using the normal AgriCare sign-up flow and verify its email if email confirmation is enabled. Then, as the project owner, run this statement in Supabase **SQL Editor**, replacing the email with the exact account email. The app checks `public.agricare_admin_users.user_id` against the UUID returned by Supabase Auth as `auth.users.id`; adding a UUID to another table or to a different column will not grant access.

```sql
insert into public.agricare_admin_users (user_id)
select id from auth.users where lower(email) = lower('owner@example.com')
on conflict (user_id) do nothing;
```

Verify that the account exists and that the membership row was created:

```sql
select u.id as auth_user_id, u.email, a.user_id as admin_user_id
from auth.users u
left join public.agricare_admin_users a on a.user_id = u.id
where lower(u.email) = lower('owner@example.com');
```

The result should show matching `auth_user_id` and `admin_user_id` UUIDs. If no user is returned, the email does not match an account in this Supabase project. If the IDs differ or `admin_user_id` is null, rerun the insert above using the correct email. Also confirm that `js/supabase-config.js` points to this same project and that the app is signed in to that account.

Open the deployed app's `/admin.html` while signed in as that account. The admin page is not linked in regular navigation, but its URL is not the security boundary: the `is_agricare_admin()` function and RLS policies enforce access on Supabase. Never grant admin membership from browser code or expose a service-role key. To revoke access, delete that user's row from `agricare_admin_users` in SQL Editor.

The admin console can create, edit, block, and delete all marketplace ads, including uploading a compressed image with EXIF/GPS removed. Admin moderation is enforced by RLS; sellers cannot unhide an admin-blocked ad. It can also create multiple home campaigns, upload an optional compressed image for each, schedule them, and change DAM source-name matching rules. Active campaigns rotate on the home page; the home campaign image is stored in the public-read `market-listing-photos` bucket. After updating this feature, re-run `supabase/schema.sql` so existing projects get the campaign `image_url` column. The rules only map a source label to an existing display product, category, and unit; they cannot change DAM prices or create district/wholesale data that the source does not provide. Home campaigns display only when active and inside their configured date window. If no campaign is active, the built-in demo creative remains visible.

## Shared AI

1. Run the updated `supabase/schema.sql` in the project SQL Editor. It creates the daily per-user AI quota, global AI settings, and per-user access tables. The Gemini key/settings and access records have no grants for `anon` or `authenticated`; only the server-side Edge Functions use the service role.
2. Install/use the Supabase CLI and link this project with `supabase link --project-ref YOUR_PROJECT_REF`. From the repository's `Agricare` directory, deploy both functions: `supabase functions deploy agricare-ai` and `supabase functions deploy agricare-admin-ai`. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; never expose the service-role key to the browser.
3. Sign in to the app using an account in `agricare_admin_users`, open Admin → Shared AI, paste the Gemini API key in the password field, choose whether AI is enabled globally, and save. The admin endpoint verifies admin membership on every request and stores the key server-side. It never returns the key to the app; the input is cleared after saving. Do not commit the key or put it in `js/supabase-config.js`.
4. Use the user list in Admin → Shared AI to see each account's request count for today and enable/disable AI access individually. The global switch can disable AI for everyone. Users still need to give consent in Settings before prompts, chat history, or leaf images are sent to the shared AI service and Google. The function limits each authenticated account to 40 requests per UTC day and limits input/output sizes. Monitor provider usage and configure billing limits/alerts in Google Cloud; per-user quotas cannot by themselves cap total project spend.

## 4. Configure the browser app

Set `url` and `anonKey` in `js/supabase-config.js`. This file contains public project configuration, not a server secret. Keep the table's RLS policies enabled.

## 5. Configure authentication URLs

In **Authentication → URL Configuration**, set the production Site URL and add the deployed app's `login.html` URL to Redirect URLs. For local testing, start the included zero-dependency static server from the `Agricare` directory with `node server/static-server.js`, then add `http://127.0.0.1:3000/login.html` to Redirect URLs. Open `http://127.0.0.1:3000/`; opening HTML directly as `file://` is not supported for cross-origin authentication.

In **Authentication → Providers → Email**, decide whether to require email confirmation. If enabled, configure SMTP for production and test the confirmation and password-reset links. Set the email redirect URL to the deployed `login.html` page.

## 6. What syncs

After sign-in and explicit consent, AgriCare syncs the farmer profile (including a small compressed profile photo), crop scan records, expenses, and loan checklist to the signed-in user's row. Each account is isolated by RLS. A photo can be selected during sign-up or changed later from the profile page; it appears on the home page after sign-in. Existing browser data is migrated to the first signed-in account on that browser. Marketplace listings use a separate shared table and are not part of personal-data sync; the app refreshes the feed every 30 seconds. The AI provider key is kept as a Supabase Edge Function secret; each user gives consent on their own device before AI requests are sent. Display preferences and cached weather/news/market data are not uploaded. Voice-chat history is cleared at sign-out or account switch. Scan image data is not included in cloud sync, so images remain only on the originating device.

For production, serve the app over HTTPS, restrict Supabase Auth redirect URLs to trusted hosts, enable email confirmation and appropriate password rules, and monitor project quota/backups. The Supabase anon key is public; database security comes from RLS, not from hiding that key.
