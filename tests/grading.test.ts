import { describe, expect, it } from "vitest";
import mineralsRaw from "../data/minerals.json";
import rocksRaw from "../data/rocks.json";
import mineralCardsRaw from "../data/flashcards-minerals.json";
import rockCardsRaw from "../data/flashcards-rocks.json";
import { gradeFlashcardResponse } from "../shared/grading.ts";
import type { FlashcardRecord, MineralRecord, RockRecord } from "../shared/types.ts";

const officialMinerals = (mineralsRaw as MineralRecord[]).filter((m) => m.official);
const officialRocks = (rocksRaw as RockRecord[]).filter((r) => r.official);
const mCards = mineralCardsRaw as FlashcardRecord[];
const rCards = rockCardsRaw as FlashcardRecord[];

describe("Flashcard grading & Part 9 unambiguity rules", () => {
  it("grades numeric hardness ranges and single values accurately", () => {
    const albiteH = mCards.find((c) => c.id === "A:minerals:Albite:hardness")!;
    expect(gradeFlashcardResponse(albiteH, "6.2", officialMinerals).correct).toBe(true);
    expect(gradeFlashcardResponse(albiteH, "6-6.5", officialMinerals).correct).toBe(true);
    expect(gradeFlashcardResponse(albiteH, "5.5", officialMinerals).correct).toBe(false);
  });

  it("keeps Kyanite hardness as self-rated (not numeric auto-graded)", () => {
    const kyaniteH = mCards.find((c) => c.id === "A:minerals:Kyanite:hardness")!;
    expect(kyaniteH.grading).toBe("self_rate");
    expect(kyaniteH.serverGradable).toBe(false);
    expect(gradeFlashcardResponse(kyaniteH, "4.5", officialMinerals).correct).toBe(false);
  });

  it("accepts ANY matching rock on many-to-one protolith reverse recall (Shale -> Slate or Phyllite)", () => {
    const shaleCard = rCards.find((c) => c.format === "reverse_recall" && c.prompt.includes("protolith: Shale"))!;
    expect(shaleCard).toBeDefined();
    expect(gradeFlashcardResponse(shaleCard, "Slate", officialRocks).correct).toBe(true);
    expect(gradeFlashcardResponse(shaleCard, "Phyllite", officialRocks).correct).toBe(true);
    expect(gradeFlashcardResponse(shaleCard, "Marble", officialRocks).correct).toBe(false);
  });

  it("handles 'A or B' protoliths without rewriting source values", () => {
    const marbleProto = rCards.find((c) => c.id === "A:rocks:Marble:protolith")!;
    expect(marbleProto.answerDisplay).toBe("Limestone or dolostone");
    expect(gradeFlashcardResponse(marbleProto, "Limestone", officialRocks).correct).toBe(true);
    expect(gradeFlashcardResponse(marbleProto, "dolostone", officialRocks).correct).toBe(true);
    expect(gradeFlashcardResponse(marbleProto, "Limestone or dolostone", officialRocks).correct).toBe(true);
  });

  it("never creates cards with blank answers or Mohs anchors in hardness prompts", () => {
    for (const c of [...mCards, ...rCards]) {
      expect(c.answerDisplay.trim().length).toBeGreaterThan(0);
      if (c.trait === "hardness") {
        expect(c.prompt.toLowerCase()).not.toContain("defines mohs hardness");
      }
    }
  });
});
