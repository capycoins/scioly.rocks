#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const SCAN_DIST = process.argv.includes("--scan-dist");
const errors = [];
const check = (cond, msg) => { if (!cond) errors.push(msg); };
const sha256 = (t) => crypto.createHash("sha256").update(t, "utf8").digest("hex");

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full)); else out.push(full);
  }
  return out;
}

const mText = fs.readFileSync(path.join(DATA_DIR, "minerals.json"), "utf8");
const rText = fs.readFileSync(path.join(DATA_DIR, "rocks.json"), "utf8");
const fmText = fs.readFileSync(path.join(DATA_DIR, "flashcards-minerals.json"), "utf8");
const frText = fs.readFileSync(path.join(DATA_DIR, "flashcards-rocks.json"), "utf8");
const sources = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "sources.json"), "utf8"));
const minerals = JSON.parse(mText);
const rocks = JSON.parse(rText);

const officialMinerals = minerals.filter((m) => m.official);
check(officialMinerals.length === 85, `Expected 85 official minerals, got ${officialMinerals.length}`);
check(minerals.some((m) => m.name === "Apatite" && !m.official && m.excludedByDefault), "Apatite must be flagged excludedByDefault");
check(rocks.length === 44, `Expected 44 official rocks, got ${rocks.length}`);
const diamond = officialMinerals.find((m) => m.name === "Diamond");
check(diamond?.streak === "None" && diamond?.silicateType === "", "Diamond streak must be literal 'None' and silicateType blank");
check(officialMinerals.filter((m) => m.cleavage.startsWith("None;")).length === 21, "Expected 21 'None;' cleavages");
check(officialMinerals.find((m) => m.name === "Kyanite")?.hardnessParsed === null, "Kyanite hardnessParsed must be null");

const nineAliases = ["Anthracite Coal", "Bituminous Coal", "Lignite Coal", "BIF", "Banded-Iron Formation", "Fossiliferous Limestone", "Quartz Arenite", "Soapstone", "Talc Schist"];
const rockNames = new Set(rocks.map((r) => r.name));
const allRockAliases = new Set(rocks.flatMap((r) => r.aliases || []));
for (const a of nineAliases) {
  check(!rockNames.has(a), `Alias rock ${a} must not be a separate specimen`);
  check(allRockAliases.has(a), `Alias rock ${a} missing from official rock aliases`);
}

const expectedHash = sha256(mText + rText + fmText + frText);
check(sources.datasetBundleSha256 === expectedHash, "sources.json datasetBundleSha256 mismatch");
const edgeHashFile = path.join(ROOT, "supabase", "functions", "scioly-reward", "_shared", "bundleHash.ts");
check(fs.existsSync(edgeHashFile) && fs.readFileSync(edgeHashFile, "utf8").includes(expectedHash), "Edge Function bundleHash.ts mismatch");

for (const f of walkFiles(DATA_DIR)) {
  if (f.includes(`${path.sep}raw${path.sep}`)) continue;
  check(fs.statSync(f).size < 1024 * 1024, `Data file >= 1 MB: ${path.relative(ROOT, f)}`);
  const c = fs.readFileSync(f, "utf8");
  check(!c.includes("bestBy") && !c.includes("bestAt"), `Banned Firestore field in ${path.relative(ROOT, f)}`);
  check(!c.includes("/starter/"), `Forbidden /starter/ path in ${path.relative(ROOT, f)}`);
}

const secretPatterns = [/sb_secret_[A-Za-z0-9_-]{10,}/, /service_role/i, /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/];
for (const f of walkFiles(path.join(ROOT, "src"))) {
  const txt = fs.readFileSync(f, "utf8");
  check(!txt.includes("capycoins_wallet_v1"), `Forbidden capycoins_wallet_v1 in ${path.relative(ROOT, f)}`);
  check(!txt.includes("localStorage.clear") && !txt.includes("sessionStorage.clear"), `Forbidden storage.clear() in ${path.relative(ROOT, f)}`);
  for (const pat of secretPatterns) check(!pat.test(txt), `Potential secret in ${path.relative(ROOT, f)}`);
}

if (SCAN_DIST) {
  check(fs.existsSync(path.join(ROOT, "dist")), "dist/ missing for --scan-dist");
  for (const f of walkFiles(path.join(ROOT, "dist"))) {
    if (!/\.(js|css|html|json|mjs)$/.test(f)) continue;
    const txt = fs.readFileSync(f, "utf8");
    check(!txt.includes("bestBy"), `Banned bestBy in dist: ${path.relative(ROOT, f)}`);
    for (const pat of secretPatterns) check(!pat.test(txt), `Potential secret in dist: ${path.relative(ROOT, f)}`);
  }
}

if (errors.length) { console.error("Validation FAILED:\n- " + errors.join("\n- ")); process.exit(1); }
console.log("All data, privacy, hash-parity, and security checks PASSED.");
