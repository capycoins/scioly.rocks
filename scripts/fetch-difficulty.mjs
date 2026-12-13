#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const PROJECT_ID = "minerals-eeba4";
const WEB_API_KEY = process.env.SCIOLY_FIRESTORE_API_KEY || "AIzaSyBhZD91sAHQJx-OWhpTAcV1KDWusDnb9p4";
const ALLOWED_FIELDS = ["correct", "incorrect", "bestMs", "subject", "imageIndex", "path", "label"];
const PRIOR_STRENGTH = 10;
const MIN_ATTEMPTS_FOR_PHOTO = 10;

const readInt = (o) => { const n = Number(o?.integerValue ?? o?.doubleValue ?? 0); return Number.isFinite(n) ? n : 0; };
const readStr = (o) => (typeof o?.stringValue === "string" ? o.stringValue : "");

function buildPageUrl(pageToken) {
  const params = new URLSearchParams({ pageSize: "300", key: WEB_API_KEY });
  for (const fp of ALLOWED_FIELDS) params.append("mask.fieldPaths", fp);
  if (pageToken) params.set("pageToken", pageToken);
  return `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/imageStats?${params.toString()}`;
}

async function fetchAllStats() {
  const docs = [];
  let pageToken = null;
  for (let p = 0; p < 250; p++) {
    const res = await fetch(buildPageUrl(pageToken));
    if (!res.ok) throw new Error(`Firestore HTTP ${res.status}`);
    const body = await res.json();
    for (const doc of body.documents || []) {
      const f = doc.fields || {};
      // Strictly pick ONLY allowed fields; discard bestBy/bestAt if ever present
      docs.push({
        docId: String(doc.name || "").split("/").pop() || "",
        correct: readInt(f.correct), incorrect: readInt(f.incorrect), bestMs: readInt(f.bestMs),
        subject: readStr(f.subject), imageIndex: readInt(f.imageIndex), path: readStr(f.path), label: readStr(f.label),
      });
    }
    if (!body.nextPageToken) break;
    pageToken = body.nextPageToken;
    await new Promise((r) => setTimeout(r, 150));
  }
  return docs;
}

function scoreAndTierSubject(records, docs) {
  const folderSet = new Set(records.filter((r) => r.official).map((r) => r.folder));
  const folderToName = new Map(records.filter((r) => r.official).map((r) => [r.folder, r.name]));
  const perFolder = new Map();
  let nonOfficial = 0, labelMismatches = 0;

  for (const d of docs) {
    const parts = d.path.replace(/^\/+/, "").split("/");
    const folder = parts[0] === "rocks" ? parts[1] : parts[0];
    if (!folder || !folderSet.has(folder)) { nonOfficial++; continue; }
    if (d.label && folderToName.get(folder) && d.label.toLowerCase() !== folderToName.get(folder).toLowerCase()) labelMismatches++;
    if (!perFolder.has(folder)) perFolder.set(folder, []);
    perFolder.get(folder).push(d);
  }

  let tc = 0, ti = 0;
  for (const list of perFolder.values()) for (const d of list) { tc += d.correct; ti += d.incorrect; }
  const subjectRate = tc + ti > 0 ? ti / (tc + ti) : 0.5;
  const scored = [], folders = {};

  for (const [folder, list] of perFolder.entries()) {
    const fc = list.reduce((s, x) => s + x.correct, 0), fi = list.reduce((s, x) => s + x.incorrect, 0), fn = fc + fi;
    const specRate = fn >= MIN_ATTEMPTS_FOR_PHOTO ? fi / fn : (fi + PRIOR_STRENGTH * subjectRate) / (fn + PRIOR_STRENGTH);
    const photos = {};
    for (const d of list) {
      const n = d.correct + d.incorrect;
      const smoothed = n >= MIN_ATTEMPTS_FOR_PHOTO ? (d.incorrect + PRIOR_STRENGTH * specRate) / (n + PRIOR_STRENGTH) : specRate;
      const score = Number((smoothed + (d.bestMs > 0 ? Math.min(d.bestMs, 60000) / 1e9 : 0)).toFixed(6));
      scored.push({ folder, index: d.imageIndex, score });
      // Only the difficulty tier is needed at runtime; drop correct/incorrect/score to keep the bundle small.
      photos[String(d.imageIndex)] = { t: "medium" };
    }
    folders[folder] = { specimenErrorRate: Number(specRate.toFixed(4)), photos };
  }

  scored.sort((a, b) => a.score - b.score);
  for (let i = 0; i < scored.length; i++) {
    folders[scored[i].folder].photos[String(scored[i].index)].t = i < scored.length / 3 ? "easy" : i < (2 * scored.length) / 3 ? "medium" : "hard";
  }
  return {
    available: scored.length >= 3,
    coverage: { documents: docs.length, officialImagesCovered: scored.length, nonOfficialDocuments: nonOfficial, labelMismatchCount: labelMismatches },
    folders,
  };
}

async function main() {
  const minerals = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "minerals.json"), "utf8"));
  const rocks = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "rocks.json"), "utf8"));
  try {
    const all = await fetchAllStats();
    const mRes = scoreAndTierSubject(minerals, all.filter((d) => d.subject !== "rocks" && !d.path.startsWith("rocks/")));
    const rRes = scoreAndTierSubject(rocks, all.filter((d) => d.subject === "rocks" || d.path.startsWith("rocks/")));
    const out = {
      status: mRes.available || rRes.available ? "FETCHED" : "PROVISIONAL_NO_FIRESTORE_STATS",
      fetchedAt: new Date().toISOString(),
      statsAvailable: { minerals: mRes.available, rocks: rRes.available },
      method: { smoothing: "empirical_bayes_specimen_shrinkage", priorStrength: PRIOR_STRENGTH, minAttemptsForPhoto: MIN_ATTEMPTS_FOR_PHOTO, tierStrategy: "percentile_thirds_per_subject", coldStartFallback: "study_aid_rules_plus_user_history" },
      coverage: { minerals: mRes.coverage, rocks: rRes.coverage },
      minerals: mRes.folders,
      rocks: rRes.folders,
    };
    const txt = JSON.stringify(out) + "\n";
    if (txt.includes("bestBy") || txt.includes("bestAt")) throw new Error("PRIVACY VIOLATION: bestBy/bestAt found.");
    fs.writeFileSync(path.join(DATA_DIR, "difficulty.json"), txt, "utf8");
    console.log("Saved data/difficulty.json:", out.coverage);
  } catch (err) {
    console.warn("Firestore unavailable; keeping provisional snapshot:", err.message);
  }
}

main();
