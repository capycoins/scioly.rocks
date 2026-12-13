#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const CACHE_DIR = path.join(ROOT, ".cache");
const CACHE_FILE = path.join(CACHE_DIR, "image-verify.json");
const BASE_URL = process.env.IMAGE_BASE_URL || "https://www.scioly.rocks";
const USER_AGENT = "CapyCoins-SciOly-Verifier/1.0 (+https://github.com/capycoins/scioly)";
const CONCURRENCY = 12;
const OVERSIZED_BYTES = 500 * 1024;
const args = new Set(process.argv.slice(2));
const INCREMENTAL = args.has("--incremental");
const SPOT_CHECK = args.has("--spot-check");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const buildImageUrl = (subject, folder, index) => subject === "rocks" ? `${BASE_URL}/rocks/${folder}/${index}.jpg` : `${BASE_URL}/${folder}/${index}.jpg`;

async function probeUrl(url) {
  let delay = 400;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      let res = await fetch(url, { method: "HEAD", headers: { "User-Agent": USER_AGENT } });
      if (res.status === 405 || res.status === 501) {
        res = await fetch(url, { method: "GET", headers: { "User-Agent": USER_AGENT, Range: "bytes=0-0" } });
      }
      if (res.status === 429 || res.status >= 500) { await sleep(delay); delay *= 2; continue; }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const len = res.headers.get("content-length") || res.headers.get("content-range")?.split("/")[1];
      return { ok: res.ok && ct.startsWith("image/jpeg"), status: res.status, contentType: ct, bytes: len ? Number(len) : null };
    } catch { await sleep(delay); delay *= 2; }
  }
  return { ok: false, status: 0, contentType: "network_error", bytes: null };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) { const i = cursor++; results[i] = await worker(items[i], i); }
  }));
  return results;
}

const loadCache = () => { try { return JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")); } catch { return {}; } };
const saveCache = (c) => { fs.mkdirSync(CACHE_DIR, { recursive: true }); fs.writeFileSync(CACHE_FILE, JSON.stringify(c), "utf8"); };

async function main() {
  const manifestPath = path.join(DATA_DIR, "images.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const cache = loadCache();

  if (SPOT_CHECK) {
    const tasks = [];
    for (const [f, e] of Object.entries(manifest.minerals)) if (e.official) for (let i = 0; i < e.declaredCount; i++) tasks.push({ subject: "minerals", folder: f, index: i });
    for (const [s, e] of Object.entries(manifest.rocks)) if (e.official) for (let i = 0; i < e.declaredCount; i++) tasks.push({ subject: "rocks", folder: s, index: i });
    const sample = Array.from({ length: Math.min(50, tasks.length) }, () => tasks[Math.floor(Math.random() * tasks.length)]);
    const results = await runPool(sample, CONCURRENCY, async (t) => ({ url: buildImageUrl(t.subject, t.folder, t.index), ...(await probeUrl(buildImageUrl(t.subject, t.folder, t.index))) }));
    let pass = 0;
    for (const r of results) { if (r.ok) pass++; console.log(`${r.ok ? "PASS" : "FAIL"} | ${r.status} | ${r.contentType} | ${r.bytes ?? "?"}B | ${r.url}`); }
    console.log(`Spot check: ${pass}/${results.length} returned image/jpeg.`);
    process.exit(pass === results.length ? 0 : 1);
  }

  let checked = 0;
  for (const subject of ["minerals", "rocks"]) {
    for (const [folder, entry] of Object.entries(manifest[subject])) {
      if (INCREMENTAL && entry.verifiedCount !== null) continue;
      const missing = [], oversized = [];
      let verified = 0;
      await runPool(Array.from({ length: entry.declaredCount }, (_, i) => i), CONCURRENCY, async (idx) => {
        const url = buildImageUrl(subject, folder, idx);
        if (url.includes("/starter/")) throw new Error(`Forbidden /starter/ path: ${url}`);
        let info = cache[url];
        if (!info) {
          info = await probeUrl(url);
          cache[url] = info;
          if (++checked >= 250) { saveCache(cache); checked = 0; }
        }
        if (info.ok) { verified++; if (info.bytes && info.bytes > OVERSIZED_BYTES) oversized.push(idx); }
        else missing.push(idx);
      });
      entry.verifiedCount = verified;
      entry.missingIndexes = missing.sort((a, b) => a - b);
      entry.oversizedIndexes = oversized.sort((a, b) => a - b);
      console.log(`[${subject}] ${folder}: ${verified}/${entry.declaredCount} (${missing.length} missing, ${oversized.length} >500KB)`);
    }
  }
  saveCache(cache);
  manifest.status = "VERIFIED";
  manifest.verifiedAt = new Date().toISOString();
  manifest.totals.verified =
    Object.values(manifest.minerals).reduce((s, e) => s + (e.official ? (e.verifiedCount ?? 0) : 0), 0) +
    Object.values(manifest.rocks).reduce((s, e) => s + (e.official ? (e.verifiedCount ?? 0) : 0), 0);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Manifest updated. Official verified total: ${manifest.totals.verified}`);
}

main().catch((err) => { console.error("Verification failed:", err); process.exit(1); });
