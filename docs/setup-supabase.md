# Supabase Setup & Manual Deployment Guide

Follow these steps in order in the Supabase Dashboard, SQL Editor, and CLI. Never commit any secret key into this repository.

## 1. Verify Existing Database Functions (Already Confirmed)

Confirmed from your Supabase SQL inspection:
- `public.partner_credit(site_key text, player text, capycoins numeric, request_id text, note text DEFAULT NULL)` returns JSONB `{ ok, duplicate, request_id, username?, added_cents?, new_total_cents? }`, expects `capycoins` in CapyCoins (decimals allowed, minimum `0.01`), requires `request_id` length `8..100`, and enforces a **rolling 24-hour** site limit (`PT429`).
- `public.partner_check_player(site_key text, player text)` returns `{ exists, username }`.
- `public.profiles` restricts `UPDATE` for `authenticated` strictly to `username` (`^[A-Za-z0-9_]{3,16}$`, case-insensitively unique) and requires zeroed defaults on `INSERT`.

## 2. Run the Additive SciOly Migration

Open the **Supabase SQL Editor** and run `supabase/migrations/001_scioly_schema.sql`.
- Creates only `scioly_*` tables and `public.scioly_get_specimen_aggregates(text)`.
- Enables RLS on every new table with zero client access to `scioly_challenges`, `scioly_reward_events`, and `scioly_reward_config`.
- Ships with `rewards_enabled = false` on every row in `scioly_reward_config`.
- To undo completely at any time, run `supabase/migrations/001_scioly_rollback.sql`.

## 3. Register the Partner Site

In the **Supabase SQL Editor**, create the partner site record and copy the secret key it prints (shown once):

```sql
select * from public.new_partner_site('SciOly Rocks & Minerals');
```

Optionally adjust its site-wide limits and allowed origins to match your preferred caps (example: 5 CC max per call, 200 CC max per rolling 24h site-wide):

```sql
update public.partner_sites
set max_per_call_cents = 500,
    max_per_day_cents = 20000,
    allowed_origins = array['https://capycoins.github.io']
where name = 'SciOly Rocks & Minerals';
```

## 4. Set Edge Function Secrets & Deploy `scioly-reward`

Using the Supabase CLI (never put these in `.env` or GitHub):

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# Set the partner secret key printed in Step 3
supabase secrets set SCIOLY_PARTNER_SITE_KEY="PASTE_SECRET_KEY_FROM_STEP_3"

# Optional: configure allowed browser origins (defaults to https://capycoins.github.io + localhost:5173)
supabase secrets set SCIOLY_ALLOWED_ORIGINS="https://capycoins.github.io,http://localhost:5173"

# If your Supabase project uses the new secret key naming in Edge Functions, set it as well:
# supabase secrets set SUPABASE_SECRET_KEY="sb_secret_..."

# Deploy the Edge Function (--no-verify-jwt is optional; the function verifies the caller via auth.getUser(token))
supabase functions deploy scioly-reward
```

## 5. Configure Auth Redirect Allow-List (Do NOT Change Site URL)

In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, **add** (do not replace the main site's Site URL):
- `https://capycoins.github.io/scioly/`
- `http://localhost:5173/scioly/` (for local dev)

## 6. Configure GitHub Repository Variables (Publishable Only!)

In **GitHub Repo (`capycoins/scioly`) → Settings → Secrets and variables → Actions → Variables**:
- `VITE_BASE_PATH` = `/scioly/`
- `VITE_SUPABASE_URL` = `https://YOUR_PROJECT_REF.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_...`
- `VITE_IMAGE_BASE_URL` = `https://www.scioly.rocks`
- `VITE_MAIN_SITE_URL` = `https://capycoins.github.io/`

And under **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.

## 7. Run Manual 2-User RLS Verification

Open `supabase/tests/rls_manual_test.sql`, plug in two test user UUIDs from `auth.users`, and execute in the SQL Editor (it runs inside `begin ... rollback;` so no test data persists).

## 8. Enable Rewards When Ready

Review the seeded table in `scioly_reward_config`:

| Activity Key | Proposed Amount | Per-User 24h Cap | Same-Photo Cooldown | Hint Rule | Min Elapsed |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `mineral_id_correct` | 15 cents (0.15 CC) | 500 cents (5.00 CC) | 60 min | 0.5x if hint used | 1,200 ms |
| `rock_id_correct` | 15 cents (0.15 CC) | 500 cents (5.00 CC) | 60 min | 0.5x if hint used | 1,200 ms |
| `flashcard_correct` | 10 cents (0.10 CC) | 500 cents (5.00 CC) | 60 min (per card) | N/A (server-graded only) | 1,000 ms |
| `practice_set_10` | 50 cents (0.50 CC) | included in 500c cap | None | Server-counted every 10 correct/24h | — |
| `milestone_25_specimens` | 200 cents (2.00 CC) | One-time | — | Server-counted distinct ID specimens | — |
| `milestone_75_specimens` | 500 cents (5.00 CC) | One-time | — | Server-counted distinct ID specimens | — |

When you approve (or adjust) the values, turn rewards on in SQL Editor without redeploying:

```sql
update public.scioly_reward_config
set rewards_enabled = true, updated_at = now();
```
