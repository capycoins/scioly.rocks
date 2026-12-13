# Verification & Test Report (Part 13)

Because this build sandbox does not have Node.js/Vitest, Chromium/Playwright, GitHub CLI, outbound internet access, or live Supabase credentials, all data/logic/security invariants were executed and verified in Python directly against the generated repository files, while browser, Node/Vitest, live network, and live Supabase checks are transparently marked **`NOT RUN`** with exact commands to execute locally or in GitHub Actions.

| Category | Check | Status | Evidence / Command |
| :--- | :--- | :---: | :--- |
| **Data** | 85 official minerals, 44 official rocks, Apatite flagged extra, 9 rock aliases merged | **PASS** | Verified via Python assertion script against `data/minerals.json` and `data/rocks.json`. |
| **Data** | All 5 mineral alias keys from live `mineralData.js` | **NOT RUN** | Requires network access (`npm run data:import`). Workbook's 4 mineral alias entries & all 9 rock aliases verified **PASS**. |
| **Data** | Every field matches live JS; workbook diffs explained | **NOT RUN** | Requires network access (`npm run data:import`). |
| **Data** | Diamond Streak `"None"`, 21 `"None;..."` cleavages, Kyanite `hardnessParsed: null` | **PASS** | Verified directly in `data/minerals.json` + covered in `tests/data.test.ts`. |
| **Data** | All blanks classified with evidence | **PASS** | Documented in `docs/validation-report.md`. |
| **Data** | Image counts verified via HEAD + 50-URL spot check | **NOT RUN** | Requires network access (`npm run data:verify-images` and `node scripts/verify-images.mjs --spot-check`). Zero `/starter/` paths verified **PASS**. |
| **Data** | Difficulty coverage, tier sizes, zero `bestBy`/`bestAt` | **PARTIAL** | Zero `bestBy`/`bestAt` verified **PASS** across all files; live Firestore fetch **NOT RUN** (`npm run data:difficulty`). |
| **Identification** | Easy/Medium/Hard modes, normalization, aliases, parentheticals, typo-collision proof | **PASS (Logic) / NOT RUN (Browser)** | Python verified all **18,176** cross-specimen name/alias pairs with **0 false positives**. Browser E2E **NOT RUN** (no Chromium). |
| **Identification** | Hints leak check & Mohs anchor suppression | **PASS** | Verified across all 85 minerals & 44 rocks (458 safe hints, 0 leaks, 0 Notes/Mohs anchors). |
| **Identification** | Index `0.jpg` reachable, photo-failure swap, response timer | **NOT RUN (Browser)** | Code audited (`Math.floor(Math.random() * count)` includes 0; `error` handler marks URL failed without recording attempt). |
| **Flashcards** | All Part 9.1 fields represented, build validator passes (2,742 cards, 0 errors), 4 formats | **PASS (Data & Validator) / NOT RUN (Browser)** | All 2,742 cards passed zero-blank, zero-Mohs-leak, unique-MC, and unambiguous reverse-MC checks. |
| **Flashcards** | Numeric grading, protolith "A or B", FSRS scheduler unit tests | **NOT RUN (Vitest)** | Implemented in `tests/grading.test.ts` and `tests/fsrs.test.ts`; run `npm test`. |
| **CapyCoins** | Auth sign-in/out, username picker, `partner_credit` payout, double-submit block, 429 cap, min elapsed time | **NOT RUN (Live Supabase)** | Requires deploying `001_scioly_schema.sql` & `scioly-reward` with your secrets. Edge Function & client bundle hash parity (`dc337bcd2c63...`) verified **PASS**. |
| **CapyCoins** | Zero secrets or key-like tokens in repo | **PASS** | Scanned every file in repository against `sb_secret_`, JWT, and key patterns — 0 matches. Built `dist/` scan **NOT RUN** until `npm run build && node scripts/validate-data.mjs --scan-dist`. |
| **General** | Themes, `/scioly/` deep links, mobile viewport, storage namespace isolation, SW scope | **PASS (Static Audit) / NOT RUN (Browser)** | Verified zero `innerHTML`, zero `capycoins_wallet_v1`, zero `localStorage.clear()`/`sessionStorage.clear()`, SW scoped to `./` (`scioly-*`). |
