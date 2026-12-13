#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const sha256 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const normalizeGuess = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const hasMohsAnchor = (t) => String(t ?? "").toLowerCase().includes("defines mohs hardness");
const hasAnswerLeak = (p, terms) => { const np = normalizeGuess(p); return terms.some((t) => { const nt = normalizeGuess(t); return nt.length >= 3 && np.includes(nt); }); };
const deterministicPick = (pool, count, seed) => [...pool].map((i) => ({ i, h: sha256(`${seed}::${i}`) })).sort((a, b) => a.h.localeCompare(b.h)).slice(0, count).map((x) => x.i);
const getFieldDisplay = (rec, f) => Array.isArray(rec[f]) ? rec[f].filter(Boolean).join("; ") : String(rec[f] ?? "").trim();

function parseNumericRange(raw) {
  const s = String(raw ?? "").trim();
  if (!s || /[a-zA-Z/]/.test(s)) return null;
  const m = s.replace(/[≈~]/g, "").replace(/[–—]/g, "-").trim().match(/^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  let lo = Number(m[1]), hi = m[2] !== undefined ? Number(m[2]) : lo;
  if (hi < lo) [lo, hi] = [hi, lo];
  return { min: lo, max: hi, mid: Math.round(((lo + hi) / 2) * 10000) / 10000 };
}

const MINERAL_TRAITS = [
  ["formula", "Chemical Formula", "freetext_or_mc"], ["hardness", "Hardness (Mohs)", "numeric"],
  ["streak", "Streak", "categorical"], ["family", "Mineral Family", "categorical"],
  ["silicateType", "Silicate Type", "categorical"], ["crystalSystem", "Crystal System", "categorical"],
  ["polymorphs", "Polymorphs", "freetext"], ["cleavage", "Cleavage", "freetext"],
  ["specificGravity", "Specific Gravity", "numeric"], ["uses", "Uses", "freetext"],
  ["notes", "Notes", "freetext"], ["aliases", "Also Known As", "aliases"],
];
const ROCK_TRAITS = [
  ["type", "Rock Type", "categorical"], ["topClass", "Rock Class", "categorical"],
  ["texture", "Texture", "categorical"], ["grainSize", "Grain Size", "categorical"],
  ["sorting", "Sorting", "categorical"], ["rounding", "Rounding", "categorical"],
  ["composition", "Composition", "freetext_or_mc"], ["protolith", "Protolith", "protolith"],
  ["environment", "Formation Environment", "categorical"], ["keyCues", "Key Cues", "freetext"],
  ["diagnosticTests", "Diagnostic Tests", "freetext"], ["notes", "Notes", "freetext"],
  ["aliases", "Also Known As", "aliases"],
];

function buildCards(subject, records, traitMeta) {
  const cards = [];
  const fieldValues = {};
  for (const [f] of traitMeta) fieldValues[f] = [...new Set(records.map((r) => getFieldDisplay(r, f)).filter(Boolean))].sort();

  for (const rec of records) {
    for (const [field, label, kind] of traitMeta) {
      const val = getFieldDisplay(rec, field);
      if (!val) continue;
      const baseId = `${subject}:${rec.id}:${field}`;
      let grading = "self_rate", serverGradable = false;
      if (kind === "numeric" && (field === "hardness" ? rec.hardnessParsed : rec.specificGravityParsed)) { grading = "numeric"; serverGradable = true; }
      else if (kind === "categorical" || kind === "protolith") { grading = "controlled_list"; serverGradable = true; }
      else if (kind === "aliases") { grading = "alias_match"; serverGradable = true; }

      cards.push({
        id: `A:${baseId}`, subject, specimenId: rec.id, specimenName: rec.name, trait: field, traitLabel: label,
        format: "specimen_to_trait", grading, serverGradable, prompt: `What is the ${label.toLowerCase()} of ${rec.name}?`,
        answerDisplay: val, acceptedValues: kind === "aliases" ? rec.aliases : [val],
        numericRange: kind === "numeric" ? (field === "hardness" ? rec.hardnessParsed : rec.specificGravityParsed) : null,
        numericTolerance: field === "hardness" ? 0.0 : field === "specificGravity" ? 0.1 : null,
      });

      if (["categorical", "numeric", "protolith", "freetext_or_mc", "freetext"].includes(kind) && field !== "notes") {
        const seen = new Set([normalizeGuess(val)]);
        const cands = [];
        for (const v of fieldValues[field]) {
          const nv = normalizeGuess(v);
          if (seen.has(nv)) continue;
          if (kind === "numeric") {
            const ps = field === "hardness" ? rec.hardnessParsed : rec.specificGravityParsed, pc = parseNumericRange(v);
            if (ps && pc && ps.min === pc.min && ps.max === pc.max) continue;
          }
          seen.add(nv);
          cands.push(v);
        }
        if (cands.length >= 3) {
          const opts = deterministicPick([val, ...deterministicPick(cands, 3, `D:${baseId}`)], 4, `Dopt:${baseId}`);
          cards.push({
            id: `D:${baseId}`, subject, specimenId: rec.id, specimenName: rec.name, trait: field, traitLabel: label,
            format: "multiple_choice", grading: "multiple_choice", serverGradable: true,
            prompt: `Select the ${label.toLowerCase()} of ${rec.name}:`, options: opts, correctIndex: opts.indexOf(val), answerDisplay: val,
          });
        }
      }
    }
  }

  const labelByField = Object.fromEntries(traitMeta.map(([f, l]) => [f, l]));
  const t2s = subject === "minerals" ? ["hardness", "streak", "crystalSystem", "family", "silicateType", "formula"] : ["topClass", "texture", "grainSize", "environment"];
  for (const field of t2s) {
    const label = labelByField[field], groups = new Map();
    for (const rec of records) { const v = getFieldDisplay(rec, field); if (v) { if (!groups.has(v)) groups.set(v, []); groups.get(v).push(rec); } }
    for (const [val, matching] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (matching.some((r) => hasAnswerLeak(val, [r.name, ...(r.aliases || [])])) || hasMohsAnchor(val)) continue;
      const accIds = matching.map((r) => r.id), accNames = matching.map((r) => r.name), noun = subject === "minerals" ? "mineral" : "rock";
      const vh = sha256(`${subject}:${field}:${val}`).slice(0, 10);
      cards.push({
        id: `B:${subject}:${field}:${vh}`, subject, specimenId: matching.length === 1 ? matching[0].id : "MULTI",
        specimenIds: accIds, specimenName: accNames.join(", "), trait: field, traitLabel: label,
        format: "trait_to_specimen", grading: "specimen_set", serverGradable: true,
        prompt: matching.length === 1 ? `Which ${noun} has ${label.toLowerCase()}: ${val}?` : `Name a ${noun} with ${label.toLowerCase()}: ${val}`,
        answerDisplay: accNames.join(", "), acceptedSpecimenIds: accIds,
      });
      const nonMatch = records.filter((r) => !accIds.includes(r.id));
      if (nonMatch.length >= 3) {
        const target = matching[0], id2n = Object.fromEntries(records.map((r) => [r.id, r.name]));
        const opts = deterministicPick([target.name, ...deterministicPick(nonMatch.map((r) => r.id), 3, `BMC:${subject}:${field}:${vh}`).map((i) => id2n[i])], 4, `BMCopt:${subject}:${field}:${vh}`);
        cards.push({
          id: `D_rev:${subject}:${field}:${vh}`, subject, specimenId: target.id, specimenIds: [target.id], specimenName: target.name,
          trait: field, traitLabel: label, format: "multiple_choice", grading: "multiple_choice", serverGradable: true,
          prompt: `Which of these ${noun}s has ${label.toLowerCase()}: ${val}?`, options: opts, correctIndex: opts.indexOf(target.name),
          answerDisplay: target.name, matchingSetIds: accIds,
        });
      }
    }
  }

  if (subject === "rocks") {
    const pg = new Map();
    for (const r of records) if (r.protolith) { if (!pg.has(r.protolith)) pg.set(r.protolith, []); pg.get(r.protolith).push(r); }
    for (const [pval, matching] of [...pg.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (matching.some((r) => hasAnswerLeak(pval, [r.name, ...(r.aliases || [])]))) continue;
      const accIds = matching.map((r) => r.id), accNames = matching.map((r) => r.name), vh = sha256(`protolith:${pval}`).slice(0, 10);
      cards.push({
        id: `C:rocks:protolith:${vh}`, subject: "rocks", specimenId: matching.length === 1 ? matching[0].id : "MULTI",
        specimenIds: accIds, specimenName: accNames.join(", "), trait: "protolith", traitLabel: "Protolith (Reverse Recall)",
        format: "reverse_recall", grading: "specimen_set", serverGradable: true,
        prompt: matching.length > 1 ? `Name a metamorphic rock that forms from protolith: ${pval}` : `Which rock forms from protolith: ${pval}?`,
        answerDisplay: accNames.join(", "), acceptedSpecimenIds: accIds,
      });
    }
  } else {
    for (const r of records) {
      for (const alias of r.aliases || []) {
        if (normalizeGuess(alias) === normalizeGuess(r.name)) continue;
        cards.push({
          id: `C:minerals:alias:${sha256(`alias:${alias}`).slice(0, 10)}`, subject: "minerals",
          specimenId: r.id, specimenIds: [r.id], specimenName: r.name, trait: "aliases", traitLabel: "Alias (Reverse Recall)",
          format: "reverse_recall", grading: "specimen_set", serverGradable: true,
          prompt: `Which official mineral is also known as ${alias}?`, answerDisplay: r.name, acceptedSpecimenIds: [r.id],
        });
      }
    }
  }
  return cards;
}

const minerals = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "minerals.json"), "utf8")).filter((m) => m.official);
const rocks = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "rocks.json"), "utf8")).filter((r) => r.official);
const mCards = buildCards("minerals", minerals, MINERAL_TRAITS);
const rCards = buildCards("rocks", rocks, ROCK_TRAITS);

const mByName = Object.fromEntries(minerals.map((m) => [m.name, m.id]));
const rByName = Object.fromEntries(rocks.map((r) => [r.name, r.id]));
const errors = [];
for (const c of [...mCards, ...rCards]) {
  if (!c.answerDisplay) errors.push(`Blank answer: ${c.id}`);
  if (c.trait === "hardness" && hasMohsAnchor(c.prompt)) errors.push(`Mohs anchor leaked: ${c.id}`);
  if (c.format === "multiple_choice") {
    if (c.correctIndex < 0 || c.correctIndex >= c.options.length) errors.push(`Bad correctIndex: ${c.id}`);
    if (new Set(c.options.map(normalizeGuess)).size !== c.options.length) errors.push(`Duplicate MC options: ${c.id}`);
    if (c.id.startsWith("D_rev:")) {
      const lookup = c.subject === "minerals" ? mByName : rByName;
      const valid = new Set(c.matchingSetIds || []);
      if (c.options.filter((o) => valid.has(lookup[o])).length !== 1) errors.push(`Ambiguous reverse MC: ${c.id}`);
    }
  }
}
if (errors.length) { console.error("Flashcard validator FAILED:\n" + errors.join("\n")); process.exit(1); }

const mText = JSON.stringify(mCards) + "\n";
const rText = JSON.stringify(rCards) + "\n";
fs.writeFileSync(path.join(DATA_DIR, "flashcards-minerals.json"), mText, "utf8");
fs.writeFileSync(path.join(DATA_DIR, "flashcards-rocks.json"), rText, "utf8");
const sources = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "sources.json"), "utf8"));
sources.datasetBundleSha256 = sha256(fs.readFileSync(path.join(DATA_DIR, "minerals.json"), "utf8") + fs.readFileSync(path.join(DATA_DIR, "rocks.json"), "utf8") + mText + rText);
fs.writeFileSync(path.join(DATA_DIR, "sources.json"), JSON.stringify(sources, null, 2) + "\n", "utf8");
console.log(`Built and validated ${mCards.length} mineral + ${rCards.length} rock flashcards. Hash: ${sources.datasetBundleSha256}`);
