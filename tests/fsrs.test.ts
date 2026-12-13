import { describe, expect, it } from "vitest";
import { computeRetrievability, createInitialFsrsState, isCardDue, scheduleFsrsCard } from "../shared/fsrs.ts";

describe("Pure FSRS-4.5 scheduler", () => {
  it("initializes new cards as due immediately", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const c = createInitialFsrsState("A:minerals:Diamond:hardness", now);
    expect(c.state).toBe("new");
    expect(isCardDue(c, now)).toBe(true);
  });

  it("schedules longer intervals for Good/Easy and shorter relearning intervals + lapses for Again", () => {
    const t0 = new Date("2026-12-10T12:00:00Z");
    const init = createInitialFsrsState("card-1", t0);

    const again = scheduleFsrsCard(init, 1, t0);
    expect(again.lapses).toBe(1);
    expect(again.scheduledDays).toBe(0);
    expect(again.state).toBe("learning");

    const good = scheduleFsrsCard(init, 3, t0);
    expect(good.lapses).toBe(0);
    expect(good.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(good.state).toBe("review");

    const easy = scheduleFsrsCard(init, 4, t0);
    expect(easy.scheduledDays).toBeGreaterThanOrEqual(good.scheduledDays);

    const t1 = new Date(t0.getTime() + good.scheduledDays * 86_400_000);
    const secondGood = scheduleFsrsCard(good, 3, t1);
    expect(secondGood.stability).toBeGreaterThan(good.stability);
  });

  it("computes bounded retrievability in (0, 1]", () => {
    expect(computeRetrievability(0, 5)).toBeCloseTo(1, 5);
    expect(computeRetrievability(10, 5)).toBeLessThan(1);
    expect(computeRetrievability(10, 5)).toBeGreaterThan(0);
  });
});
