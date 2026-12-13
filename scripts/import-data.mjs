#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const RAW_DIR = path.join(DATA_DIR, "raw");
const USER_AGENT = "CapyCoins-SciOly-Importer/1.0 (+https://github.com/capycoins/scioly)";
const MINERAL_URL = "https://www.scioly.rocks/mineralData.js";
const ROCK_URL = "https://www.scioly.rocks/rocksData.js";

const sha256 = (t) => crypto.createHash("sha256").update(t, "utf8").digest("hex");
const readJsonSafe = (p, fb) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fb; } };
const normalizeGuess = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function expandParentheticals(name) {
  const out = [name];
  const m = String(name).match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (m) {
    if (m[1].trim()) out.push(m[1].trim());
    if (m[2].trim()) out.push(m[2].trim());
  }
  return out;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (a.length < b.length) [a, b] = [b, a];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      curr.push(Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    prev = curr;
  }
  return prev[b.length];
}

function parseNumericRange(raw) {
  const s = String(raw ?? "").trim();
  if (!s || /[a-zA-Z/]/.test(s)) return null;
  const cleaned = s.replace(/[≈~]/g, "").replace(/[–—]/g, "-").trim();
  const m = cleaned.match(/^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  let lo = Number(m[1]), hi = m[2] !== undefined ? Number(m[2]) : lo;
  if (Number.isNaN(lo) || Number.isNaN(hi)) return null;
  if (hi < lo) [lo, hi] = [hi, lo];
  return { min: lo, max: hi, mid: Math.round(((lo + hi) / 2) * 10000) / 10000 };
}

function deriveRockTopClass(typeStr) {
  const t = String(typeStr ?? "").trim().toLowerCase();
  if (t.startsWith("igneous")) return "Igneous";
  if (t.startsWith("sedimentary")) return "Sedimentary";
  if (t.startsWith("metamorphic")) return "Metamorphic";
  return "";
}

function evaluateInSandbox(code, filename) {
  const sandbox = Object.create(null);
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  const context = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
  new vm.Script(code, { filename }).runInContext(context, { timeout: 3000 });
  return sandbox;
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return await res.text();
}

function applyOverrides(records, subject, overridesList) {
  const flagged = [];
  const byId = new Map(records.map((r) => [r.id, r]));
  for (const ov of overridesList) {
    if (ov.subject !== subject) continue;
    const rec = byId.get(ov.id);
    if (!rec) { flagged.push(`Override target not found: ${subject}/${ov.id}`); continue; }
    if (ov.expectedSourceValue !== undefined && JSON.stringify(rec[ov.field]) !== JSON.stringify(ov.expectedSourceValue)) {
      flagged.push(`REVIEW NEEDED: Upstream changed overridden field ${subject}/${ov.id}.${ov.field}`);
    }
    rec[ov.field] = ov.value;
    if (ov.field === "hardness") rec.hardnessParsed = parseNumericRange(ov.value);
    if (ov.field === "specificGravity") rec.specificGravityParsed = parseNumericRange(ov.value);
  }
  return flagged;
}

function computeTypoSafeForms(records, allOfficial) {
  const allNorms = [];
  for (const r of allOfficial) {
    for (const raw of [r.name, ...(r.aliases || [])]) {
      for (const v of expandParentheticals(raw)) {
        const n = normalizeGuess(v);
        if (n) allNorms.push({ id: r.id, norm: n });
      }
    }
  }
  for (const r of records) {
    if (!r.official) { r.typoSafeForms = []; continue; }
    const forms = new Set();
    for (const raw of [r.name, ...(r.aliases || [])]) {
      for (const v of expandParentheticals(raw)) { const n = normalizeGuess(v); if (n) forms.add(n); }
    }
    r.typoSafeForms = [...forms].sort().filter((f) => f.length >= 6 && !allNorms.some((o) => o.id !== r.id && levenshtein(f, o.norm) <= 2));
  }
}

function printDiff(label, prevList, nextList) {
  const pm = new Map(prevList.map((x) => [x.id, x]));
  const nm = new Map(nextList.map((x) => [x.id, x]));
  const added = [...nm.keys()].filter((k) => !pm.has(k));
  const removed = [...pm.keys()].filter((k) => !nm.has(k));
  const changed = [];
  for (const [id, nrec] of nm.entries()) {
    const prec = pm.get(id);
    if (!prec) continue;
    const diffs = Object.keys(nrec).filter((k) => JSON.stringify(prec[k]) !== JSON.stringify(nrec[k]));
    if (diffs.length) changed.push(`${id}: [${diffs.join(", ")}]`);
  }
  console.log(`\n=== DIFF: ${label} ===\nAdded (${added.length}): ${added.join(", ") || "none"}\nRemoved (${removed.length}): ${removed.join(", ") || "none"}\nChanged (${changed.length}): ${changed.slice(0, 25).join(" | ") || "none"}`);
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const nowIso = new Date().toISOString();
  const [mineralJs, rockJs] = await Promise.all([fetchText(MINERAL_URL), fetchText(ROCK_URL)]);
  fs.writeFileSync(path.join(RAW_DIR, "mineralData.js"), mineralJs, "utf8");
  fs.writeFileSync(path.join(RAW_DIR, "rocksData.js"), rockJs, "utf8");

  const mBox = evaluateInSandbox(mineralJs, "mineralData.js");
  const rBox = evaluateInSandbox(rockJs, "rocksData.js");

  const mineralList = Array.from(mBox.mineralList || []);
  const mineralFacts = mBox.mineralFacts || {};
  const mineralCounts = mBox.mineralCounts || {};

  const objToOfficial = new Map();
  const aliasesByOfficial = new Map();
  for (const name of mineralList) {
    if (mineralFacts[name] && typeof mineralFacts[name] === "object") {
      objToOfficial.set(mineralFacts[name], name);
      aliasesByOfficial.set(name, new Set());
    }
  }
  for (const [k, obj] of Object.entries(mineralFacts)) {
    const off = objToOfficial.get(obj);
    if (off && k !== off) aliasesByOfficial.get(off).add(k);
  }

  const officialMineralSet = new Set(mineralList);
  const minerals = mineralList.map((name) => {
    const f = mineralFacts[name] || {};
    const folder = String(name).replace(/[ '\u2019]/g, "");
    const hRaw = String(f.hardness ?? "").trim();
    const sgRaw = String(f.specificGravity ?? "").trim();
    return {
      id: folder, name, folder, aliases: [...(aliasesByOfficial.get(name) || [])].sort(),
      count: Number(mineralCounts[name] ?? 0), official: true, status: "official", excludedByDefault: false,
      formula: String(f.formula ?? "").trim(), hardness: hRaw, hardnessParsed: parseNumericRange(hRaw),
      streak: String(f.streak ?? "").trim(), cleavage: String(f.cleavage ?? "").trim(),
      specificGravity: sgRaw, specificGravityParsed: parseNumericRange(sgRaw),
      crystalSystem: String(f.crystalSystem ?? "").trim(), family: String(f.family ?? "").trim(),
      silicateType: String(f.silicateType ?? "").trim(), polymorphs: String(f.polymorphs ?? "").trim(),
      uses: String(f.uses ?? "").trim(), notes: String(f.notes ?? "").trim(), typoSafeForms: [],
    };
  });

  for (const [name, count] of Object.entries(mineralCounts)) {
    if (!officialMineralSet.has(name)) {
      const folder = String(name).replace(/[ '\u2019]/g, "");
      minerals.push({
        id: folder, name, folder, aliases: [], count: Number(count ?? 0),
        official: false, status: "additional_source_record", excludedByDefault: true,
        formula: "", hardness: "", hardnessParsed: null, streak: "", cleavage: "",
        specificGravity: "", specificGravityParsed: null, crystalSystem: "", family: "",
        silicateType: "", polymorphs: "", uses: "", notes: "", typoSafeForms: [],
      });
    }
  }

  const rockList = Array.from(rBox.rockList || []);
  const rockFacts = rBox.rockFacts || {};
  const slugToOfficial = new Map();
  const slugToAliases = new Map();
  for (const name of rockList) {
    const rec = rockFacts[name];
    if (!rec?.slug) continue;
    slugToOfficial.set(rec.slug, name);
    slugToAliases.set(rec.slug, new Set(Array.isArray(rec.aliases) ? rec.aliases : []));
  }
  for (const [k, rec] of Object.entries(rockFacts)) {
    if (!rec?.slug) continue;
    const off = slugToOfficial.get(rec.slug);
    if (off && k !== off) slugToAliases.get(rec.slug).add(k);
    if (Array.isArray(rec.aliases) && slugToAliases.has(rec.slug)) {
      for (const a of rec.aliases) if (a && a !== off) slugToAliases.get(rec.slug).add(a);
    }
  }

  const rocks = rockList.map((name) => {
    const f = rockFacts[name] || {};
    const slug = String(f.slug ?? name.replace(/[ '\u2019()]/g, ""));
    const typeStr = String(f.type ?? "").trim();
    return {
      id: slug, name, slug, folder: slug, aliases: [...(slugToAliases.get(slug) || [])].filter((a) => a !== name).sort(),
      count: Number(f.count ?? 0), official: true, status: "official", excludedByDefault: false,
      type: typeStr, topClass: deriveRockTopClass(typeStr),
      texture: String(f.texture ?? "").trim(), grainSize: String(f.grainSize ?? "").trim(),
      sorting: String(f.sorting ?? "").trim(), rounding: String(f.rounding ?? "").trim(),
      composition: String(f.composition ?? "").trim(), protolith: String(f.protolith ?? "").trim(),
      environment: String(f.environment ?? "").trim(),
      keyCues: Array.isArray(f.keyCues) ? f.keyCues.map((x) => String(x).trim()).filter(Boolean) : [],
      diagnosticTests: Array.isArray(f.diagnosticTests) ? f.diagnosticTests.map((x) => String(x).trim()).filter(Boolean) : [],
      notes: String(f.notes ?? "").trim(), typoSafeForms: [],
    };
  });

  const overridesDoc = readJsonSafe(path.join(DATA_DIR, "overrides.json"), { schemaVersion: 1, entries: [] });
  for (const w of [...applyOverrides(minerals, "minerals", overridesDoc.entries || []), ...applyOverrides(rocks, "rocks", overridesDoc.entries || [])]) {
    console.warn(w);
  }

  const allOfficial = [...minerals.filter((m) => m.official), ...rocks.filter((r) => r.official)];
  computeTypoSafeForms(minerals, allOfficial);
  computeTypoSafeForms(rocks, allOfficial);

  printDiff("Minerals", readJsonSafe(path.join(DATA_DIR, "minerals.json"), []), minerals);
  printDiff("Rocks", readJsonSafe(path.join(DATA_DIR, "rocks.json"), []), rocks);

  const prevImages = readJsonSafe(path.join(DATA_DIR, "images.json"), { minerals: {}, rocks: {} });
  const nextImages = {
    status: prevImages.status || "NOT VERIFIED",
    note: "Run `npm run data:verify-images -- --incremental` to verify changed folders.",
    oversizedThresholdBytes: prevImages.oversizedThresholdBytes || 500 * 1024,
    verifiedAt: prevImages.verifiedAt || null,
    totals: {
      officialMineralsDeclared: minerals.filter((m) => m.official).reduce((s, m) => s + m.count, 0),
      additionalMineralsDeclared: minerals.filter((m) => !m.official).reduce((s, m) => s + m.count, 0),
      officialRocksDeclared: rocks.filter((r) => r.official).reduce((s, r) => s + r.count, 0),
      verified: prevImages.totals?.verified ?? null,
    },
    minerals: {},
    rocks: {},
  };
  for (const m of minerals) {
    const old = prevImages.minerals?.[m.folder];
    nextImages.minerals[m.folder] = old && old.declaredCount === m.count ? { ...old, official: m.official } : { declaredCount: m.count, verifiedCount: null, missingIndexes: [], oversizedIndexes: [], official: m.official };
  }
  for (const r of rocks) {
    const old = prevImages.rocks?.[r.slug];
    nextImages.rocks[r.slug] = old && old.declaredCount === r.count ? { ...old, official: r.official } : { declaredCount: r.count, verifiedCount: null, missingIndexes: [], oversizedIndexes: [], official: r.official };
  }

  fs.writeFileSync(path.join(DATA_DIR, "minerals.json"), JSON.stringify(minerals, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(DATA_DIR, "rocks.json"), JSON.stringify(rocks, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(DATA_DIR, "images.json"), JSON.stringify(nextImages, null, 2) + "\n", "utf8");

  const sourcesPrev = readJsonSafe(path.join(DATA_DIR, "sources.json"), {});
  fs.writeFileSync(path.join(DATA_DIR, "sources.json"), JSON.stringify({
    ...sourcesPrev,
    liveJsImportStatus: "IMPORTED",
    liveFiles: {
      "mineralData.js": { url: MINERAL_URL, fetchedAt: nowIso, sha256: sha256(mineralJs) },
      "rocksData.js": { url: ROCK_URL, fetchedAt: nowIso, sha256: sha256(rockJs) },
    },
    generatedAt: nowIso,
  }, null, 2) + "\n", "utf8");
  console.log("Import finished. Run `npm run data:flashcards && npm run data:sync-edge && npm run data:validate`.");
}

main().catch((err) => { console.error("Import failed:", err); process.exit(1); });
