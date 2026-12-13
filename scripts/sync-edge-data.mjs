#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const SHARED_SRC = path.join(ROOT, "shared");
const EDGE_SHARED = path.join(ROOT, "supabase", "functions", "scioly-reward", "_shared");
fs.mkdirSync(EDGE_SHARED, { recursive: true });

for (const fn of ["types.ts", "answerMatcher.ts", "grading.ts", "hints.ts"]) {
  fs.writeFileSync(path.join(EDGE_SHARED, fn), fs.readFileSync(path.join(SHARED_SRC, fn), "utf8"), "utf8");
}

const mText = fs.readFileSync(path.join(DATA_DIR, "minerals.json"), "utf8");
const rText = fs.readFileSync(path.join(DATA_DIR, "rocks.json"), "utf8");
const fmText = fs.readFileSync(path.join(DATA_DIR, "flashcards-minerals.json"), "utf8");
const frText = fs.readFileSync(path.join(DATA_DIR, "flashcards-rocks.json"), "utf8");
const bundleHash = crypto.createHash("sha256").update(mText + rText + fmText + frText, "utf8").digest("hex");

fs.writeFileSync(path.join(EDGE_SHARED, "minerals.json"), mText, "utf8");
fs.writeFileSync(path.join(EDGE_SHARED, "rocks.json"), rText, "utf8");
fs.writeFileSync(path.join(EDGE_SHARED, "flashcards-minerals.json"), fmText, "utf8");
fs.writeFileSync(path.join(EDGE_SHARED, "flashcards-rocks.json"), frText, "utf8");
fs.writeFileSync(path.join(EDGE_SHARED, "bundleHash.ts"), `export const EDGE_DATASET_BUNDLE_SHA256 = "${bundleHash}";\n`, "utf8");
console.log(`Synced Edge Function _shared bundle. SHA-256: ${bundleHash}`);
