import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import mineralsRaw from "../data/minerals.json";
import rocksRaw from "../data/rocks.json";
import imagesManifest from "../data/images.json";
import difficultySnapshot from "../data/difficulty.json";
import sources from "../data/sources.json";
import { EDGE_DATASET_BUNDLE_SHA256 } from "../supabase/functions/scioly-reward/_shared/bundleHash.ts";
import type { MineralRecord, RockRecord } from "../shared/types.ts";

const minerals = mineralsRaw as MineralRecord[];
const rocks = rocksRaw as RockRecord[];

describe("Dataset integrity & Part 3 rules", () => {
  it("contains 85 official minerals + Apatite flagged as additional_source_record", () => {
    const official = minerals.filter((m) => m.official);
    expect(official).toHaveLength(85);
    const apatite = minerals.find((m) => m.name === "Apatite");
    expect(apatite).toBeDefined();
    expect(apatite?.official).toBe(false);
    expect(apatite?.excludedByDefault).toBe(true);
    expect(apatite?.count).toBe(155);
  });

  it("contains 44 official rocks with 2,376 deduplicated photos and 9 aliases merged", () => {
    expect(rocks).toHaveLength(44);
    const totalRockPhotos = rocks.reduce((s, r) => s + r.count, 0);
    expect(totalRockPhotos).toBe(2376);

    const nineAliases = [
      "Anthracite Coal", "Bituminous Coal", "Lignite Coal",
      "BIF", "Banded-Iron Formation", "Fossiliferous Limestone",
      "Quartz Arenite", "Soapstone", "Talc Schist",
    ];
    const officialNames = new Set(rocks.map((r) => r.name));
    const aliasSet = new Set(rocks.flatMap((r) => r.aliases));
    for (const alias of nineAliases) {
      expect(officialNames.has(alias)).toBe(false);
      expect(aliasSet.has(alias)).toBe(true);
    }
  });

  it("preserves Diamond literal 'None' streak, 21 'None;' cleavages, and Kyanite directional hardness", () => {
    const diamond = minerals.find((m) => m.name === "Diamond");
    expect(diamond?.streak).toBe("None");
    expect(diamond?.silicateType).toBe("");

    const noneCleavages = minerals.filter((m) => m.official && m.cleavage.startsWith("None;"));
    expect(noneCleavages).toHaveLength(21);

    const kyanite = minerals.find((m) => m.name === "Kyanite");
    expect(kyanite?.hardness).toBe("4.5 parallel / 6.5 perpendicular");
    expect(kyanite?.hardnessParsed).toBeNull();
  });

  it("contains zero /starter/ paths and zero bestBy/bestAt fields", () => {
    const allText = JSON.stringify({ minerals, rocks, imagesManifest, difficultySnapshot });
    expect(allText).not.toContain("/starter/");
    expect(allText).not.toContain("bestBy");
    expect(allText).not.toContain("bestAt");
  });

  it("Edge Function dataset bundle SHA-256 equals client dataset SHA-256", () => {
    const dataDir = path.join(process.cwd(), "data");
    const combined =
      fs.readFileSync(path.join(dataDir, "minerals.json"), "utf8") +
      fs.readFileSync(path.join(dataDir, "rocks.json"), "utf8") +
      fs.readFileSync(path.join(dataDir, "flashcards-minerals.json"), "utf8") +
      fs.readFileSync(path.join(dataDir, "flashcards-rocks.json"), "utf8");
    const computed = crypto.createHash("sha256").update(combined, "utf8").digest("hex");
    expect(sources.datasetBundleSha256).toBe(computed);
    expect(EDGE_DATASET_BUNDLE_SHA256).toBe(computed);
  });
});
