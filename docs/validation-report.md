# Data Validation Report

- **Seed source verified:** `rocks_and_minerals_traits.xlsx` (extracted 8 Dec 2026, SHA-256: `200ae3e1031c2b93536dabffce06a4b9507e76a83a24c37fc235391303e15d05`)
- **Live JS (`mineralData.js`, `rocksData.js`) cross-check:** **NOT RUN** (sandbox has no outbound network access; run `npm run data:import` locally to verify against live JS and update this report).
- **Live image verification (`HEAD` / `Range GET`):** **NOT RUN** (sandbox has no outbound network access; run `npm run data:verify-images` locally).
- **Firestore `imageStats` difficulty fetch:** **NOT RUN** (sandbox has no outbound network access; run `npm run data:difficulty` locally).
- **Dataset Bundle SHA-256:** `dc337bcd2c6317e84ba6f927ff9493792828dc063dd50508c9c19a298e57ce62` (verified identical between client `data/` and Edge Function `_shared/bundleHash.ts`).

---

## 1. Specimen Counts & Scope

| Collection | Count | Declared Photos | Verified Photos | Notes |
| :--- | :---: | :---: | :---: | :--- |
| Official Minerals | 85 | 22,667 | NOT RUN | Zero `/starter/` paths. Folder derivation (`spaces` & `apostrophes` stripped, case kept) matched 85/85 workbook Image Folder URLs. |
| Additional Minerals (`Apatite`) | 1 | 155 | NOT RUN | Present in `mineralCounts` per `handoff_note.md`, absent from `mineralList` and workbook. Stored with `official: false, excludedByDefault: true, status: "additional_source_record"`. |
| Official Rocks | 44 | 2,376 | NOT RUN | Deduplicated from 53 workbook rows by unique folder URL. Handoff total `2,774` is confirmed to double-count 398 photos across the 9 alias rows. |

---

## 2. Alias Maps & Discrepancies

### Rocks: 9 Alias Rows Confirmed in Workbook
Every one of the 9 non-official rows shares an identical `Image Folder`, `# Images`, and all 10 trait columns with its official rock. None appear as separate specimens or flashcard subjects; all 9 are accepted as answer aliases:
- `Anthracite Coal` → **Anthracite** (60 photos)
- `Bituminous Coal` → **Bituminous** (40 photos)
- `Lignite Coal` → **Lignite** (50 photos)
- `BIF`, `Banded-Iron Formation` → **Banded Iron Formation** (59 photos)
- `Fossiliferous Limestone` → **Fossil Limestone** (50 photos)
- `Quartz Arenite` → **Quartz Sandstone** (20 photos)
- `Soapstone`, `Talc Schist` → **Talc Schist (Soapstone)** (30 photos; parenthetical outer/inner forms also matched automatically)

### Minerals: Alias Gap Pending Live JS Check
- **Workbook `Also Known As` (3 rows, 4 entries):** `Actinolite` → `Nephrite`; `Spodumene` → `Kunzite`, `Hiddenite`; `Tiger's Eye` → `Tiger's eye`.
- **Unresolved discrepancy vs `handoff_note.md`:** The handoff states `mineralFacts` has 90 keys for 85 minerals (5 alias keys). Identifying the 5th alias key missing from the workbook and verifying whether `Tiger's eye` is a distinct key in `mineralData.js` is **NOT RUN** until `npm run data:import` runs with network access.

---

## 3. Blank Values Classification

| Subject | Field | Blank Count | Classification | Evidence |
| :--- | :--- | :---: | :--- | :--- |
| Minerals | `silicateType` | 41 / 85 | **Inapplicable** | Exact 1-to-1 match with the 41 non-silicate minerals; all 44 silicates are populated. Confirm JS representation (`""` vs `"N/A"`) on live import (`NOT RUN`). |
| Minerals | `polymorphs` | 49 / 85 | **Inapplicable / None listed** | Left blank; produces no flashcard and no hint. |
| Minerals | `aliases` (`Also Known As`) | 82 / 85 | **Inapplicable** | Only specimens with aliases produce alias cards. |
| Minerals | `streak` (Diamond) | **0 / 85** | **Literal `"None"` (NOT blank)** | Verified `Diamond.streak === "None"` (leaves no streak) and `Diamond.silicateType === ""`. |
| Minerals | `cleavage` (`"None;..."`) | **0 / 85** | **Literal `"None;"` preserved** | Verified all 21 minerals starting with `"None;"` survive import intact; 29 minerals mention `"fracture"` inside `cleavage` prose. |
| Rocks | `protolith` | 33 / 44 official | **Inapplicable** | Populated on exactly 11 of 44 official rocks (all 11 metamorphic rocks including `Anthracite`); igneous & sedimentary rocks have no protolith. |
| Rocks | `grainSize` | 36 / 44 official (45/53 rows) | **Inapplicable / Sparse** | Left blank where absent; produces no flashcard or hint. |
| Rocks | `environment` | 11 / 44 official (14/53 rows) | **Missing in workbook / Sparse** | Left blank; cross-check against `rocksData.js` on live import (`NOT RUN`). |
| Rocks | `sorting`, `rounding` | 44 / 44 in workbook | **Missing column in workbook** | Present in `rocksData.js` per handoff; `scripts/import-data.mjs` populates both from live JS (`NOT RUN`). |

---

## 4. Numeric Parsing & Special Fields Report

- **Hardness (`hardnessParsed`):** 84/85 official minerals parsed cleanly to `{ min, max, mid }`. **1 expected parse exclusion:** `Kyanite` (`"4.5 parallel / 6.5 perpendicular"`) is preserved verbatim with `hardnessParsed: null`, excluded from numeric grading, and served as a self-rated verbatim flashcard. (Confirms the handoff's "100% parse rate" claim fails on Kyanite unless directionality is excluded.)
- **Specific Gravity (`specificGravityParsed`):** 85/85 official minerals parsed cleanly (including `≈` prefixed strings).
- **Mohs anchor notes:** 21 minerals contain `"Defines Mohs hardness N."` in `notes`. Preserved in data, shown only on post-answer reveal cards, and strictly suppressed from hints and hardness flashcard prompts.
- **Rock `type`:** 23 distinct verbatim strings preserved; `topClass` (`Igneous` / `Sedimentary` / `Metamorphic`) derived deterministically by prefix for 44/44 official rocks.
- **Non-existent traits excluded:** No flashcards or hints created for `luster`, standalone `fracture`, `color`, or non-formula mineral composition. No derived cleavage sub-traits were shipped.
- **Overrides (`data/overrides.json`):** 0 active overrides.

---

## 5. Difficulty Stats & Privacy

- **Coverage:** `minerals`: 0 docs (`NOT RUN`), `rocks`: 0 docs (`NOT RUN`). Both subjects are cleanly labeled **Provisional** in the UI with study-aid tier rules (Easy: 3 hints, Medium: 1 hint, Hard: 0 hints & exact spelling) plus user-history weighting.
- **Privacy confirmation:** Verified **0 occurrences** of `bestBy` or `bestAt` across all committed `data/` and `src/` files.
