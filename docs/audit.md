# Full Code Audit Report (Part 14)

Every source file (`src/`, `shared/`, `public/sw.js`, `scripts/`, `supabase/migrations/`, `supabase/functions/scioly-reward/index.ts`, and `data/`) was reviewed end-to-end against the Part 14 audit checklist.

## Audit Findings & Fixes Applied

### Finding 1 (Fixed) — Per-Trait Progress Parsing Bug for Format B / C / D_rev Cards
- **Location:** `src/views/ProgressView.ts`
- **Issue:** Card IDs follow two shapes: `A:<subject>:<specimenId>:<trait>` / `D:<subject>:<specimenId>:<trait>` (trait at index 3) versus `B:<subject>:<trait>:<hash>`, `C:<subject>:<trait>:<hash>`, and `D_rev:<subject>:<trait>:<hash>` (trait at index 2). The initial implementation used `parts[3] || parts[2]`, which would have grouped `B:`, `C:`, and `D_rev:` progress under their 10-character hash instead of the trait name.
- **Fix:** Updated trait extraction to `(parts[0] === "A" || parts[0] === "D") ? (parts[3] || "trait") : (parts[2] || "trait")`.

### Finding 2 (Fixed) — Missing Server-Side Payout Logic for Seeded Unique-Specimen Milestones
- **Location:** `supabase/functions/scioly-reward/index.ts`
- **Issue:** `supabase/migrations/001_scioly_schema.sql` seeded `milestone_25_specimens` and `milestone_75_specimens` in `scioly_reward_config`, but the initial Edge Function only evaluated `practice_set_10`.
- **Fix:** Added server-computed milestone evaluation counting distinct `(subject, target_id)` pairs from `scioly_challenges` where `mode = 'identification' and graded_correct = true`, paying once via deterministic `request_id = scioly_milestone_25_specimens_<userId>` / `scioly_milestone_75_specimens_<userId>` when enabled in `scioly_reward_config`.

### Finding 3 (Fixed Earlier During Generation) — Normalized Multiple-Choice Distractor Collisions
- **Location:** Flashcard generator (`scripts/build-flashcards.mjs`)
- **Issue:** On the first build pass, the strict validator caught 2 cards (`D:minerals:Corundum:hardness` and `D:minerals:Labradorite:formula`) where two distinct source strings normalized to the same alphanumeric string.
- **Fix:** Added normalized-value deduplication (`seenNorms`) before picking MC distractors; re-ran the validator across all 2,742 cards with **0 errors**.

### Finding 4 (Fixed During Packaging) — Flashcards Single File Exceeded 1 MB Target
- **Location:** `data/`
- **Issue:** Combined `flashcards.json` was 1.48 MB, exceeding the Part 6.4 `< 1 MB` per-file guideline.
- **Fix:** Split into per-subject compact JSON files loaded on demand (`data/flashcards-minerals.json` = 826 KB, `data/flashcards-rocks.json` = 339 KB).


### Finding 5 (Fixed) — Missing TypeScript Ambient Types (`vite-env.d.ts`, `@types/node`) and `npm ci` Without Lockfile
- **Location:** `src/vite-env.d.ts`, `package.json`, `tsconfig.json`, `.github/workflows/*.yml`, `src/lib/dom.ts`
- **Issue:** Strict `tsc --noEmit` requires `vite/client` types for `import.meta.env` and `@types/node` for Node built-ins in `tests/data.test.ts`; GitHub Actions workflows invoked `npm ci` with `cache: "npm"` before a `package-lock.json` exists; `dom.ts` set `selected` as an attribute rather than the `.selected` DOM property on `<option>`.
- **Fix:** Added `src/vite-env.d.ts`, added `@types/node` to `devDependencies`, excluded Deno `supabase/functions` from frontend `tsconfig.json`, updated workflows to fall back to `npm install` when no lockfile is present, and set `.selected` directly in `src/lib/dom.ts`.

---

## Checklist Verification Summary

- **Off-by-one & photo indexing:** Verified `0 <= index < count` in `IdentificationView.ts`, `verify-images.mjs`, and `scioly-reward/index.ts` (`0.jpg` included; `count - 1` max).
- **Answer matching & typo safety:** Exhaustively verified **18,176** cross-specimen pairs with **0 false matches**. Same `shared/answerMatcher.ts` and `shared/grading.ts` synced into Edge Function `_shared/` with verified SHA-256 parity (`dc337bcd2c6317e84ba6f927ff9493792828dc063dd50508c9c19a298e57ce62`).
- **Reward races & double submissions:** Prevented at three layers: (1) client `inFlightSubmissions` set, (2) atomic DB claim `UPDATE scioly_challenges SET consumed_at = now() WHERE id = ... AND consumed_at IS NULL`, and (3) `UNIQUE (challenge_id)` / `UNIQUE (request_id)` on `scioly_reward_events` plus `partner_credit` idempotency (`duplicate: true`).
- **Untrusted client values:** Server verifies user via `admin.auth.getUser(token)`, resolves `username` from `public.profiles`, grades using bundled data, computes elapsed time from `issued_at`, and computes sets/milestones from server tables.
- **RLS & secrets:** RLS enabled on all 7 `scioly_*` tables using `(select auth.uid())`; 0 policies on challenge/reward/config tables; 0 secrets found in repo.
- **Unsafe HTML / XSS:** 0 occurrences of `innerHTML` or `dangerouslySetInnerHTML`; all DOM text inserted via `document.createTextNode` (`src/lib/dom.ts`); restrictive CSP meta tag in `index.html`.
- **Storage namespace & SW scope:** 0 occurrences of `capycoins_wallet_v1`, `localStorage.clear()`, or `sessionStorage.clear()` in `src/`. Service Worker registered strictly with `scope: APP_CONFIG.basePath`, uses `scioly-*` caches only, and bypasses all `*.supabase.co` requests.
- **Sensitive Firestore fields:** 0 occurrences of `bestBy` or `bestAt` in `data/` or `src/`.
