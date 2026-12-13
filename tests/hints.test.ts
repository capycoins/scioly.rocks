import { describe, expect, it } from "vitest";
import mineralsRaw from "../data/minerals.json";
import rocksRaw from "../data/rocks.json";
import { buildMineralHints, buildRockHints, containsMohsAnchor, leaksAnswer } from "../shared/hints.ts";
import type { MineralRecord, RockRecord } from "../shared/types.ts";

const officialMinerals = (mineralsRaw as MineralRecord[]).filter((m) => m.official);
const officialRocks = (rocksRaw as RockRecord[]).filter((r) => r.official);

describe("Hint generation & leak suppression (Part 8.4)", () => {
  it("suppresses any hint that leaks the specimen name or alias", () => {
    expect(leaksAnswer("Silicate • Quartz", "Quartz", [])).toBe(true);
    expect(leaksAnswer("Silicate • Quartz", "Rose Quartz", ["Quartz"])).toBe(true);
    expect(leaksAnswer("Defines Mohs hardness 7.", "Agate", [])).toBe(true);
  });

  it("never emits Notes, Mohs anchors, or leaking hints across all 85 minerals and 44 rocks", () => {
    for (const m of officialMinerals) {
      const hints = buildMineralHints(m);
      for (const h of hints) {
        expect(h.field).not.toBe("notes");
        expect(containsMohsAnchor(h.value)).toBe(false);
        expect(leaksAnswer(h.value, m.name, m.aliases)).toBe(false);
      }
    }
    for (const r of officialRocks) {
      const hints = buildRockHints(r);
      for (const h of hints) {
        expect(h.field).not.toBe("notes");
        expect(containsMohsAnchor(h.value)).toBe(false);
        expect(leaksAnswer(h.value, r.name, r.aliases)).toBe(false);
      }
    }
  });
});
