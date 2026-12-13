# CapyCoins SciOly — Rocks & Minerals Study Trainer

A standalone, modern Science Olympiad Rocks & Minerals trainer with **Photo Identification** and **FSRS Spaced-Repetition Flashcards**, integrated securely with the CapyCoins Supabase ecosystem.

- **Planned repository:** `https://github.com/capycoins/scioly`
- **Live URL:** `https://capycoins.github.io/scioly/` (move-ready via `VITE_BASE_PATH`)
- **Primary specimen data & photo source:** [scioly.rocks](https://www.scioly.rocks/)

## Features

1. **Rocks & Minerals Photo Identification** (`#/minerals`, `#/rocks`)
   - 85 official minerals (22,667 declared photos; `Apatite` flagged as an additional source record and excluded by default) and 44 official rocks (2,376 deduplicated declared photos; the 9 alternate rock rows merged as answer aliases).
   - Zero-based photo indexing (`0.jpg` through `count - 1`), one photo shown at a time, at most one next photo preloaded, bounded 50 MB / 250-image Service Worker cache (`scioly-img-v1`), and mobile/Data-Saver skip for >500 KB outliers.
   - Normalized answer matching (`toLowerCase().replace(/[^a-z0-9]/g, "")`), aliases, parenthetical matching (e.g. `Talc Schist (Soapstone)`), and optional conservative typo tolerance proven collision-free across all 129 official specimens.
   - Leak-checked hints (never from `Notes`, never containing the specimen name/alias or Mohs anchor sentence).
2. **Trait Flashcards with FSRS Spaced Repetition** (`#/flashcards`)
   - 2,742 build-validated flashcards (1,957 mineral + 785 rock) split per subject (`< 1 MB` per file) across all four unambiguous formats: *Specimen → Trait*, *Trait → Specimen*, *Reverse Recall* (protoliths & aliases), and *Multiple Choice*.
   - Works completely offline with zero runtime calls to `scioly.rocks` or Firestore.
3. **CapyCoins Integration & Same-Origin Isolation**
   - Uses the shared Supabase project (PKCE Auth flow) and official `partner_credit` RPC via a dedicated Supabase Edge Function (`scioly-reward`).
   - All local browser storage is strictly namespaced under `scioly_v1:*`, IndexedDB `scioly-v1`, and Cache Storage `scioly-*`. Never touches `capycoins_wallet_v1` or root-site keys.

## Security Position (Honest Risk Disclosure)

Rewards are capped and server-checked (via server-issued expiring challenges, server-side grading, minimum elapsed times, same-photo cooldowns, and rolling 24-hour caps), but because this is a static study site using public specimen data and folder-named photo URLs, a determined person can still earn the capped maximum by reading the data. Rewards ship **disabled by default** (`rewards_enabled = false` in `scioly_reward_config`) until the project owner approves values and switches them on in Supabase.

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local
npm run dev
```

## Data Maintenance & Refresh

```bash
# 1. Re-fetch live mineralData.js and rocksData.js in a sandboxed node:vm context & print diff
npm run data:import

# 2. Verify image URLs (HEAD / Range GET requiring Content-Type: image/jpeg; resumable cache in .cache/)
npm run data:verify-images -- --incremental
# Or run a 50-photo random spot check:
node scripts/verify-images.mjs --spot-check

# 3. Optional import-time-only Firestore imageStats difficulty snapshot (strictly excludes bestBy & bestAt)
npm run data:difficulty

# 4. Rebuild & validate flashcards, sync Edge Function _shared bundle, and run all CI checks
npm run data:flashcards
npm run data:sync-edge
npm run data:validate
npm test
```

## Deployment & Moving the Site

- GitHub Actions workflow `.github/workflows/deploy.yml` validates data, runs `vitest`, checks bundle hash parity, scans `dist/` for secrets or `bestBy`, and deploys to GitHub Pages.
- To move the site to another repo or domain root, change `VITE_BASE_PATH` (default `/scioly/`), update the Supabase Auth Redirect URL allow-list, and (if the origin changes) update `SCIOLY_ALLOWED_ORIGINS` on the `scioly-reward` Edge Function.

## Documentation

- `docs/setup-supabase.md` — Exact manual setup steps, SQL commands, secrets, and Edge Function deployment.
- `docs/validation-report.md` — Complete data audit, blanks classification, alias maps, parse report, and image totals.
- `docs/test-report.md` — Part 13 verification matrix (`PASS` / `FAIL` / `NOT RUN` with evidence).
- `docs/audit.md` — Part 14 end-to-end code audit findings and fixes.
- `docs/permission-request-draft.md` — Polite draft message to send to the `scioly.rocks` / `useso.org` owner.
