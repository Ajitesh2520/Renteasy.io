# RentEasy

A minimalist web app for building and PG owners to collect rent over WhatsApp and UPI.
Owners log in; tenants never sign up — they get a WhatsApp message with a link to their dues page.

It's an **installable web app (PWA)**: owners can add it to their phone's home screen and it opens
full-screen like a normal app — no Play Store or App Store needed.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vercel
**Cost for the pilot:** ₹0 (all free tiers)

---

## Phase 0 setup (about 1 hour)

### 1. Install tools on your computer

- [Node.js 22](https://nodejs.org) (22.18 or newer) — check with `node -v`
- [Git](https://git-scm.com) — check with `git --version`
- A code editor, e.g. VS Code

### 2. Create free accounts

| Service | What for | Sign up |
| --- | --- | --- |
| GitHub | Code repo + CI | github.com |
| Supabase | Database, login, file storage | supabase.com (sign in with GitHub) |
| Vercel | Hosting | vercel.com (sign in with GitHub) |

### 3. Put the code on GitHub

```bash
cd rent-manager
npm install                 # creates package-lock.json
git init
git add .
git commit -m "Phase 0: project setup"
# Create an empty private repo named rent-manager on github.com, then:
git remote add origin https://github.com/<your-username>/rent-manager.git
git branch -M main
git push -u origin main
```

Commit `package-lock.json` — CI uses `npm ci`, which needs it.

### 4. Set up Supabase

1. **New project** → name `rent-manager`, region **South Asia (Mumbai)**, set a strong database password and save it.
2. **SQL Editor** → New query → paste all of `supabase/migrations/0001_init.sql` → **Run**.
   You should see the six tables under **Table Editor**.
3. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000` (change to your Vercel URL after step 6)
   - Redirect URLs: add `http://localhost:3000/**` and `https://*.vercel.app/**`
4. **Authentication → Emails → Templates**: in both the **Confirm signup** and **Magic Link**
   templates, add this line below the link: `<p>Or enter this code in RentEasy: <strong>{{ .Token }}</strong></p>`
   and save. The installed app on iPhone needs the code, because email links open in Safari,
   which keeps a separate login.
5. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
   The built-in email sender is rate-limited (a few emails per hour) — fine for testing.
   Before the pilot, connect a free SMTP sender (e.g. Resend or Brevo free tier) under **Authentication → Emails → SMTP**.
6. **Project Settings → API Keys**: copy the project URL, the **publishable** key and the **secret** key.

### 5. Run it locally

```bash
cp .env.example .env.local   # then paste the values from step 4.6
npm run dev
```

Open http://localhost:3000 → **Owner login** → enter your email → type the code from the email (or click its link).
You should land on the dashboard showing "Properties: 0". Phase 0 works.

### 6. Deploy to Vercel

1. vercel.com → **Add New → Project** → import the `rent-manager` repo.
2. Add the four environment variables from `.env.local` (use a fresh random `CRON_SECRET`).
3. **Deploy**. You get a URL like `rent-manager-xyz.vercel.app`.
4. Back in Supabase → Authentication → URL Configuration, set **Site URL** to that URL.

Every push to `main` now redeploys automatically, and every pull request gets a preview URL.

### 7. Install it on your phone

The install option only appears on the **deployed https URL** (or `npm run build && npm start`
locally) — the service worker is switched off in `npm run dev`.

- **Android (Chrome):** open the Vercel URL, log in, tap **Install** on the dashboard card
  (or Chrome menu ⋮ → **Install app**).
- **iPhone (Safari):** open the URL, tap **Share** → **Add to Home Screen**.

RentEasy then opens from the home-screen icon, full-screen, starting at the dashboard.

How it works:

| File | Role |
| --- | --- |
| `src/app/manifest.ts` | App name, icons, colours, start page (served as `/manifest.webmanifest`) |
| `public/sw.js` | Service worker: caches build files and icons for fast start; shows `/offline` without internet. Never caches pages or tenant data |
| `src/components/pwa.tsx` | Registers the service worker; the "Install RentEasy" card |
| `public/icons/` | App icons (normal, maskable for Android, Apple touch icon) |

When you change `public/sw.js`, bump its `VERSION` so phones drop the old caches.

---

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Local dev server on port 3000 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests for UPI and WhatsApp helpers (Node's built-in test runner) |
| `npm run check` | Lint + typecheck + tests (same as CI, minus build) |

## Project structure

```
src/
  app/
    page.tsx                 Landing page
    manifest.ts              Installable-app manifest
    offline/                 Shown when there's no internet
    login/                   Email magic-link login
    auth/callback/           Exchanges the email link for a session
    auth/signout/            Sign out
    dashboard/               Owner dashboard (placeholder until phase 6)
    d/[token]/               Public tenant dues page with UPI link + QR
    api/keep-alive/          Daily cron ping so Supabase free tier never pauses
  components/
    pwa.tsx                  Service worker registration + "Install RentEasy" card
  lib/
    supabase/                Browser, server and middleware Supabase clients
    upi.ts                   UPI deep-link builder + UPI ID validation
    whatsapp.ts              wa.me link builder + reminder/collection message text
    format.ts                ₹ and date formatting
  middleware.ts              Refreshes session, protects owner pages
supabase/migrations/
  0001_init.sql              Tables, row-level security, functions, storage bucket
supabase/seed-test-data.sql  Optional: one test property + tenant so you can see the dues page
```

## Data model

`owners` → `properties` → `units` (flat / room / bed) → `tenants` → `rent_records` (one per month) → `message_logs`

Every table has row-level security: an owner can only read and write their own rows.
Tenants read their dues only through `get_dues(token)`, which returns one tenant's details for one secret link.

## Build phases

| # | Phase | Status |
| --- | --- | --- |
| 0 | Setup and foundations, installable app (PWA) | ✅ This commit |
| 1 | Owner login and profile (UPI ID) | Next |
| 2 | Properties and units | |
| 3 | Tenant onboarding | |
| 4 | Monthly rent cycle | |
| 5 | WhatsApp messages, tenant page, "I've paid" upload | |
| 6 | Dashboard and analytics | |
| 7 | Production hardening and pilot | |

Libraries to add when their phase starts: `react-hook-form` + `@hookform/resolvers` (phase 1 forms), `recharts` (phase 6 charts).

## Security notes

- Never put `SUPABASE_SECRET_KEY` in a `NEXT_PUBLIC_` variable or in client code.
- `.env.local` is git-ignored; keep it that way.
- Supabase free has no automatic backups — export tables to CSV weekly during the pilot.
