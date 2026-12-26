# 🌱 AgriCare (এগ্রিকেয়ার)

**কৃষকের ডিজিটাল সহকারী — A Rural-First, Eco-Tech Smart Agriculture Web App for Bangladesh**

AgriCare is a mobile-first, Bengali-language web application built to help Bangladeshi farmers diagnose crop diseases, access live weather and Haor flood alerts, check daily market prices, manage farm expenses, prepare bank-ready agricultural loan applications, and ask farming questions by voice—backed by Supabase Auth, Row Level Security (RLS), and a server-side Google Gemini AI Edge Function.

---

## ✨ Key Features

### 🤖 AI Crop Health & Field Monitoring (`diagnose.html`)
- **AI Leaf Scanner:** Upload or capture a leaf photo (JPEG/PNG/WebP, magic-byte verified, EXIF/GPS stripped locally via Canvas) for AI-assisted disease matching against a 12-class crop pathology knowledge base.
- **Land-Area Dosage Calculator:** Automatically pre-filled from the farmer's saved land area (`শতাংশ`, `বিঘা`, or `একর` converted cleanly) to compute exact water and approved generic chemical quantities.
- **Dealer-Proof Prescription & Offline Records:** View generic active ingredients with a Bangla voice readout, save scan records locally (with offline sync queue), and print/share clean prescription cards.
- **AI Field Observation (EIL Helper):** Non-prescriptive pest scouting guidance tailored to pest type, crop stage, and PII-free farm context.

### 🎙️ Bengali Voice Assistant (`voice.html`)
- **Hardened Speech-to-Text (STT):** Secure-context check, explicit microphone permission probe, live interim transcript, automatic `bn-BD` → `bn-IN` language fallback, and a 15-second `MediaRecorder` fallback option.
- **Natural Bengali Narration (TTS):** Async voice ranker prioritizing **Microsoft Neural/Natural Online Bangla voices** (`Nabanita`, `Pradeep`, `Tanishaa`, `Bashkar`) and **Google Bangla** online voices before local fallbacks.
- **Smart Speech Pre-Processor:** Strips Markdown/emojis/URLs and converts symbols/units into natural spoken Bengali (`৳` → `টাকা`, `%` → `শতাংশ`, `°C` → `ডিগ্রি সেলসিয়াস`, `কিমি` → `কিলোমিটার`, `মিমি` → `মিলিমিটার`) with gentle inter-clause pauses and Play/Pause/Resume/Stop controls.
- **Profile-Synced AI Context:** Displays a compact non-PII `প্রোফাইল সিঙ্কড` chip bar and accepts pre-filled queries via `voice.html?q=...`.

### 🏦 Agricultural Loans & Farmers' Welfare Hub (`loans.html`)
Grounded in **Bangladesh Bank's FY 2026–27 Agricultural & Rural Credit Policy**:
- **Profile-Synced Eligibility Verdict:** Dynamically evaluates the farmer's crops, acreage (converted to acres), district, ownership type (`বর্গাচাষী` / own land / lease), and Krishi Card status to highlight applicable interest rates (`4%` concessional, `5%` hill districts, `7%` north/refinance, `7%–8%` standard), collateral/CIB exemptions (≤5 acres / ≤৳2.50L), and abolished mandatory passbook rules.
- **Interactive Crop-Season Repayment Timeline:** Computes harvest and repayment windows from crop type and disbursement month.
- **Actionable Welfare Guides:** Natural-voice audio buttons (`শুনুন`) on all 5 government welfare cards (Krishi Card, free seeds/fertilizer incentives, 50%–70% machinery subsidy, Krishoker App procurement, and Weather-Index Insurance + disaster loan rescheduling) with direct links to scan damage, view records, and locate DAE offices.
- **Bank Readiness Slip (Printable & WhatsApp-Safe):** `@media print` styled summary with masked NID by default (opt-in checkbox for self-printing) and WhatsApp share that strictly strips raw NID.
- **Active Loan & Due-Date Tracker:** Cloud-synced tracker (`agricare_v2_active_loans`) with live days-remaining countdown and amber/red warnings for loans due within 30 days or overdue.

### 🌦️ Weather, Flood & Haor Command (`weather-flood.html`)
- **All 64 Districts Supported:** Every district across all 8 divisions maps to coordinates in `WEATHER_LOCATIONS` for Open-Meteo forecasts, 6-hour spray-suitability checks, and GloFAS river discharge flood alerts.
- **Haor 80% Harvest Readiness Meter:** Automatically elevates early-harvest and waterlogging advisories on Home and Weather pages when the farmer selects `নিচু / হাওর জমি`.
- **Satellite Map & Windy Layer:** Interactive Leaflet map with GPS lookup and Windy cloud animation embed.

### 🛒 Marketplace & Live DAM Prices (`market.html`, `market-listing.html`)
- Shared Supabase marketplace for signed-in farmers (auto-fills seller name, district, and phone from profile).
- Explicit consent required before displaying contact phone numbers to signed-in users.
- On-demand Department of Agricultural Marketing (DAM) price explorer with division/district/category filters and Bangla voice readout.

### 📒 Expenses, Planting Calendar & Directory
- **Farm Income/Expense Ledger (`expenses.html`):** Voice entry, quick-amount chips, category breakdown chart, break-even calculator, CSV export, and printable summary.
- **Planting Calendar & Crop Rotation (`calendar.html`):** Pre-selects profile district, land type, soil type, and primary crop; includes Bangla/Gregorian calendars and AI-refined seasonal tips.
- **Verified Helplines & DAE Directory (`offices-helpline.html`):** Offline verified DAE offices, GPS/OpenStreetMap nearby office lookup, and one-tap calls (`16123`, `3331`, `1090`, `999`, `16236`).
- **Farmer Profile (`profile.html`) & Settings (`settings.html`):** 2-step registration (`login.html`) with Bengali-digit auto-normalization, masked NID with eye toggle, voice narration selector & speed controls, Sunlight Mode (high contrast), language toggle (`বাংলা` / `English`), and cloud sync/wipe controls.

### 🛡️ Admin Console (`admin.html`)
- Protected by Supabase RLS (`agricare_admin_users` / `is_agricare_admin()`).
- Manage marketplace moderation, rotating home ad campaigns, DAM product-name matching rules, and the shared server-side Gemini API key & per-user AI quotas.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["Farmer Browser (Mobile-First Eco-Tech UI)"]
    S["Supabase Auth & Postgres (RLS)"]
    EF["Edge Functions: agricare-ai / agricare-admin-ai"]
    G["Google Gemini AI"]
    W["Open-Meteo / GloFAS / OSM"]
    P["Local Node Proxies (Optional)"]

    U -->|"JWT + User Data JSONB"| S
    U -->|"PII-Free Agronomic Context + Consented Media"| EF
    EF -->|"Server-Side Secret Key"| G
    U -->|"Forecast & Flood Data"| W
    U -.->|"DAM Prices & Agri News"| P
```

---

## 🔒 Security & Privacy Design

- **Strict PII Privacy Firewall:** `Storage.getAiFarmContext()` builds concise agronomic context (district, upazila, farm area, land/soil type, irrigation, primary crops, crop stage, farmer type, Krishi Card flag) and **strictly excludes** `name`, `nid`, `phone`, `email`, and `avatarDataUrl` from all Google Gemini prompts and chat payloads.
- **No Raw NID in Auth Metadata or WhatsApp:** NID is never stored inside Supabase Auth `user_metadata` and is automatically excluded from WhatsApp loan readiness shares.
- **Client-Side Hardening:** Strict Content-Security-Policy (CSP) headers on every page, `Security.el()` / `textContent` DOM rendering to prevent XSS, magic-byte image validation, local EXIF/GPS stripping via Canvas re-encoding, and FNV-1a integrity checksums on local storage envelopes.
- **Server-Side AI Credentials:** No Gemini API keys are stored on the client. All AI traffic routes through Supabase Edge Functions (`https://*.supabase.co`) with per-user daily quotas and explicit in-app consent.

---

## 📁 Project Structure

```text
Agricare/
├── index.html                  # Home dashboard, dates, live weather, news & launcher grid
├── login.html                  # 2-step farmer signup, login, recovery & password reset
├── profile.html                # Farmer profile (64 districts, masked NID, sync pill) & scan records
├── settings.html               # AI consent, voice narrator settings, Sunlight Mode & cloud sync
├── voice.html                  # Bengali voice assistant (STT + Neural TTS + farm context sync)
├── diagnose.html               # AI leaf scanner, dosage calculator & EIL field observation
├── loans.html                  # FY 2026–27 loan eligibility, timeline, slip & active loan tracker
├── expenses.html               # Farm income/expense ledger, break-even & CSV export
├── calendar.html               # Smart planting calendar, crop rotation & BN/EN calendars
├── weather-flood.html          # Weather forecast, spray window, flood map & Haor 80% meter
├── market.html                 # Shared farmer marketplace & on-demand DAM price explorer
├── market-listing.html         # Marketplace listing detail view
├── offices-helpline.html       # Verified helplines & DAE office directory (offline + GPS)
├── verifier.html               # Pesticide AP-number guidance page
├── admin.html                  # RLS-protected admin dashboard
├── css/
│   ├── theme.css               # Design tokens, Eco-Tech palette & Sunlight Mode
│   ├── components.css          # Modular UI components, modals & print styles
│   ├── auth.css                # Login & 2-step registration styling
│   └── admin.css               # Admin dashboard styling
├── js/
│   ├── supabase-config.js      # Public Supabase URL & anon key (no service-role keys)
│   ├── auth.js                 # Supabase Auth, pending signup profile merge & JSONB sync
│   ├── storage.js              # Checksummed localStorage, validators & PII-free AI context
│   ├── security.js             # XSS-safe DOM helpers, EXIF stripping & magic-byte checks
│   ├── data.js                 # 64-district coords, disease KB, loans, welfare & timelines
│   ├── ai-client.js            # Shared Edge Function client for Google Gemini AI
│   ├── voice.js                # Hardened STT, MediaRecorder fallback & Natural Bangla TTS
│   ├── weather.js              # Open-Meteo & GloFAS alerts with Haor elevation
│   ├── market-prices.js        # DAM price fetching & scope projection
│   ├── news.js                 # Verified live agri news & in-app reader
│   ├── home-ads.js             # Rotating home campaign banner
│   ├── app-shell.js            # Shared navigation, header sync, toasts & consent modal
│   ├── page-diagnose.js        # Leaf scanner, dosage calc & EIL page controller
│   ├── page-directory.js       # Profile & DAE directory controller
│   ├── page-finance.js         # Expenses ledger & loans hub controller
│   ├── page-market.js          # Marketplace & DAM table controller
│   ├── page-settings.js        # Settings & voice preferences controller
│   ├── page-tools.js           # Verifier, calendar & weather-flood controller
│   └── admin.js                # Admin console controller
├── server/
│   ├── static-server.js        # Zero-dependency local static server (port 3000)
│   └── dam-proxy.js            # Optional zero-dependency proxy for DAM prices & news (port 3001)
├── supabase/
│   ├── config.toml             # Supabase project configuration
│   ├── schema.sql              # RLS-enabled tables, policies & buckets
│   └── functions/
│       ├── agricare-ai/        # Authenticated Gemini proxy with daily quota
│       └── agricare-admin-ai/  # Admin-only AI key & user access management
└── SUPABASE_SETUP.md           # Detailed Supabase provisioning & admin setup guide
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended; servers use zero external npm dependencies)
- A [Supabase](https://supabase.com/) project (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md) for full details)

### 1. Configure Supabase
1. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase **SQL Editor** to create tables, RLS policies, and the `market-listing-photos` storage bucket.
2. Add your public Project URL and anon key to `js/supabase-config.js` *(never commit a service-role key or Gemini API key)*.
3. Deploy the Edge Functions using the Supabase CLI:
   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy agricare-ai
   supabase functions deploy agricare-admin-ai
   ```
4. In **Authentication → URL Configuration**, add `http://127.0.0.1:3000/login.html` to **Redirect URLs**.

### 2. Start the Local Servers
From the `Agricare/` directory:

```bash
# Terminal 1 — Serve the web app (http://127.0.0.1:3000)
node server/static-server.js

# Terminal 2 (Optional) — Local DAM price & agri news proxy (port 3001)
node server/dam-proxy.js
```

Open **http://127.0.0.1:3000/** in Chrome or Microsoft Edge (opening HTML files directly via `file://` is not supported for auth or microphone access).

> **Tip for Natural Bengali Voices:** Microsoft Edge (Windows) provides built-in `Nabanita` and `Pradeep` Natural/Neural online Bengali voices, and Android Chrome provides Google Bangla voices. You can preview and select your preferred voice and reading speed in **Settings → ভয়েস ও অডিও সেটিংস**.

---

## 🔄 What Syncs to the Cloud

Stored per-user inside `agricare_user_data.data` (JSONB, isolated by Supabase RLS):
- `agricare_v2_profile` — Farmer profile & compressed avatar
- `agricare_v2_scan_records` — Scan metadata *(raw leaf images stay locally on-device)*
- `agricare_v2_expenses` & `agricare_v2_expenses_init` — Farm ledger entries
- `agricare_v2_loan_docs` — Loan document checklist state
- `agricare_v2_active_loans` — Active bank loans & due dates
- `agricare_v2_voice_prefs` — Selected Bengali voice & narration speed

Marketplace listings live in the separate shared `market_listings` table and refresh automatically every 30 seconds.

---

## 🤝 Contributing

Contributions are welcome! Please ensure any pull requests:
- Preserve the existing `.app` mobile-first Eco-Tech UI shell and Sunlight Mode.
- Render all dynamic content via `Security.el()` / `textContent` (no raw `innerHTML` with user inputs).
- Keep the PII firewall intact—never send `nid`, `phone`, `email`, or `avatarDataUrl` to AI endpoints.
- Keep `supabase/schema.sql` RLS enabled on all tables and never commit secret keys.

---

## 📄 License

Add your preferred license (e.g., MIT) in a `LICENSE` file if you plan to publish this repository publicly.
