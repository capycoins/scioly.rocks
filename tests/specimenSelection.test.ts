import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import mineralsRaw from "../data/minerals.json";
import rocksRaw from "../data/rocks.json";
import {
  REGIONALS_MINERAL_NAMES, REGIONALS_ROCK_NAMES, detectSpecimenPreset,
  filterSelectedSpecimens, presetSpecimenIds, reconcileSelectedIds,
} from "../shared/specimenSelection.ts";
import type { MineralRecord, RockRecord } from "../shared/types.ts";

const minerals = (mineralsRaw as MineralRecord[]).filter((m) => m.official && !m.excludedByDefault);
const rocks = (rocksRaw as RockRecord[]).filter((r) => r.official && !r.excludedByDefault);

describe("Specimen selection presets (INFO.txt lists)", () => {
  it("REGIONALS lists match INFO.txt sizes and exist in the ALL dataset", () => {
    expect(REGIONALS_MINERAL_NAMES).toHaveLength(59);
    expect(REGIONALS_ROCK_NAMES).toHaveLength(36);
    const mineralNames = new Set(minerals.map((m) => m.name));
    const rockNames = new Set(rocks.map((r) => r.name));
    for (const n of REGIONALS_MINERAL_NAMES) expect(mineralNames.has(n), n).toBe(true);
    for (const n of REGIONALS_ROCK_NAMES) expect(rockNames.has(n), n).toBe(true);
    // No duplicates within a list.
    expect(new Set(REGIONALS_MINERAL_NAMES).size).toBe(REGIONALS_MINERAL_NAMES.length);
    expect(new Set(REGIONALS_ROCK_NAMES).size).toBe(REGIONALS_ROCK_NAMES.length);
  });

  it("ALL preset returns every official specimen (85 minerals / 44 rocks)", () => {
    expect(presetSpecimenIds("minerals", minerals, "all")).toHaveLength(85);
    expect(presetSpecimenIds("rocks", rocks, "all")).toHaveLength(44);
  });

  it("REGIONALS preset returns exactly the INFO.txt regional specimens, matched by name", () => {
    const mineralIds = presetSpecimenIds("minerals", minerals, "regionals");
    expect(mineralIds).toHaveLength(59);
    // Names whose id differs from the display name still resolve.
    expect(mineralIds).toContain("TigersEye"); // Tiger's Eye
    expect(mineralIds).toContain("MilkyQuartz"); // Milky Quartz
    expect(mineralIds).not.toContain("Jasper"); // ALL-only
    expect(mineralIds).not.toContain("SmokyQuartz"); // ALL-only

    const rockIds = presetSpecimenIds("rocks", rocks, "regionals");
    expect(rockIds).toHaveLength(36);
    expect(rockIds).toContain("BandedIronFormation");
    expect(rockIds).not.toContain("TuffBreccia"); // ALL-only
    expect(rockIds).not.toContain("Amphibolite"); // ALL-only
  });

  it("detects all / regionals / custom selections", () => {
    expect(detectSpecimenPreset("minerals", minerals, null)).toBe("all");
    expect(detectSpecimenPreset("minerals", minerals, presetSpecimenIds("minerals", minerals, "all"))).toBe("all");
    expect(detectSpecimenPreset("rocks", rocks, presetSpecimenIds("rocks", rocks, "regionals"))).toBe("regionals");
    const custom = presetSpecimenIds("minerals", minerals, "regionals").slice(1);
    expect(detectSpecimenPreset("minerals", minerals, custom)).toBe("custom");
  });

  it("reconcile prunes unknown ids, falls back to ALL on null/empty, and filters the pool", () => {
    expect(reconcileSelectedIds(rocks, null)).toHaveLength(44);
    expect(reconcileSelectedIds(rocks, undefined)).toHaveLength(44);
    expect(reconcileSelectedIds(rocks, [])).toHaveLength(44);
    expect(reconcileSelectedIds(rocks, ["Basalt", "NoSuchRock"])).toEqual(["Basalt"]);
    expect(filterSelectedSpecimens(rocks, ["Basalt"]).map((r) => r.name)).toEqual(["Basalt"]);
    expect(filterSelectedSpecimens(rocks, null)).toHaveLength(44);
  });
});

describe("Blue UI tint", () => {
  it("style.css uses the blue palette and no longer the old green accent/background", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "src/style.css"), "utf8");
    expect(css).not.toContain("#2c6b54");
    expect(css).not.toContain("#f3f7f4");
    expect(css).toContain("--accent:#1e5896");
    expect(css).toContain("--accent:#4a90d9"); // dark theme buttons
    expect(css).toContain("--bg:#eef3fa");
    expect(css).toContain("--bg:#0e1725"); // dark theme
  });
});
