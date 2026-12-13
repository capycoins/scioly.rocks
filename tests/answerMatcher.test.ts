import { describe, expect, it } from "vitest";
import mineralsRaw from "../data/minerals.json";
import rocksRaw from "../data/rocks.json";
import { matchSpecimenGuess, normalizeAnswer } from "../shared/answerMatcher.ts";
import type { MineralRecord, RockRecord, SpecimenRecord } from "../shared/types.ts";

const officialMinerals = (mineralsRaw as MineralRecord[]).filter((m) => m.official);
const officialRocks = (rocksRaw as RockRecord[]).filter((r) => r.official);
const allOfficial: SpecimenRecord[] = [...officialMinerals, ...officialRocks];

describe("Answer normalization, aliases, parentheticals, and typo safety", () => {
  it("normalizes punctuation, spacing, and case", () => {
    const tigersEye = officialMinerals.find((m) => m.name === "Tiger's Eye")!;
    expect(matchSpecimenGuess("tiger's eye", tigersEye).correct).toBe(true);
    expect(matchSpecimenGuess("tigers-eye", tigersEye).correct).toBe(true);
    expect(matchSpecimenGuess("TIGERS EYE", tigersEye).correct).toBe(true);
  });

  it("accepts mineral and rock aliases and parenthetical variants", () => {
    const actinolite = officialMinerals.find((m) => m.name === "Actinolite")!;
    expect(matchSpecimenGuess("Nephrite", actinolite)).toMatchObject({ correct: true, matchedBy: "alias" });

    const qSandstone = officialRocks.find((r) => r.name === "Quartz Sandstone")!;
    expect(matchSpecimenGuess("Quartz Arenite", qSandstone)).toMatchObject({ correct: true, matchedBy: "alias" });

    const talcSchist = officialRocks.find((r) => r.name === "Talc Schist (Soapstone)")!;
    expect(matchSpecimenGuess("Talc Schist (Soapstone)", talcSchist).correct).toBe(true);
    expect(matchSpecimenGuess("Talc Schist", talcSchist).correct).toBe(true);
    expect(matchSpecimenGuess("Soapstone", talcSchist).correct).toBe(true);
  });

  it("proves NO specimen name or alias from the dataset is wrongly accepted for ANY other specimen under typo tolerance", () => {
    for (const target of allOfficial) {
      for (const other of allOfficial) {
        if (other.id === target.id) continue;
        for (const candidateName of [other.name, ...(other.aliases || [])]) {
          // Skip exact shared string (should never happen across distinct official records)
          if (normalizeAnswer(candidateName) === normalizeAnswer(target.name)) continue;
          const res = matchSpecimenGuess(candidateName, target, { allowTypo: true });
          expect(res.correct, `Wrongly accepted "${candidateName}" (${other.id}) for "${target.name}" (${target.id})`).toBe(false);
        }
      }
    }
  });

  it("rejects Magnesite for Magnetite and protected suffix swaps", () => {
    const magnetite = officialMinerals.find((m) => m.name === "Magnetite")!;
    expect(matchSpecimenGuess("Magnesite", magnetite, { allowTypo: true }).correct).toBe(false);
    const sphalerite = officialMinerals.find((m) => m.name === "Sphalerite")!;
    expect(matchSpecimenGuess("Sphaleride", sphalerite, { allowTypo: true }).correct).toBe(false);
  });
});
