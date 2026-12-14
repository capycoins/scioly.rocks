import { describe, expect, it } from "vitest";
import { shuffle } from "../shared/shuffle.ts";

// Small deterministic PRNG so the test is reproducible.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("shuffle (Fisher-Yates)", () => {
  it("returns a permutation without mutating the input", () => {
    const input = ["Actinolite", "Biotite", "Calcite", "Diamond", "Fluorite", "Galena"];
    const out = shuffle(input, mulberry32(42));
    expect([...out].sort()).toEqual([...input].sort());
    expect(input).toEqual(["Actinolite", "Biotite", "Calcite", "Diamond", "Fluorite", "Galena"]);
  });

  it("breaks up the input order instead of preserving alphabetical order", () => {
    const input = Array.from({ length: 20 }, (_, i) => `specimen-${String(i).padStart(2, "0")}`);
    const orders = new Set<string>();
    const firsts = new Set<string>();
    for (let seed = 1; seed <= 50; seed++) {
      const out = shuffle(input, mulberry32(seed));
      orders.add(out.join(","));
      firsts.add(out[0]);
      expect(out).not.toEqual(input);
    }
    // Different seeds give different orders, and any card can come first.
    expect(orders.size).toBe(50);
    expect(firsts.size).toBeGreaterThan(10);
  });

  it("handles empty and single-item inputs", () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle(["only"], mulberry32(1))).toEqual(["only"]);
  });
});
