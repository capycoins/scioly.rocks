import type { FsrsCardState, FsrsRating } from "./types.ts";

const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];
const REQUEST_RETENTION = 0.9;
const MAX_INTERVAL_DAYS = 365;
const FACTOR = 19 / 81;
const DECAY = -0.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function createInitialFsrsState(cardId: string, now: Date = new Date()): FsrsCardState {
  return {
    cardId, stability: 0, difficulty: 0, elapsedDays: 0, scheduledDays: 0,
    reps: 0, lapses: 0, state: "new", dueAt: now.toISOString(), lastReviewedAt: null,
  };
}

export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + FACTOR * (Math.max(0, elapsedDays) / stability), DECAY);
}

function nextInterval(stability: number): number {
  return clamp(Math.round((stability / FACTOR) * (Math.pow(REQUEST_RETENTION, 1 / DECAY) - 1)), 1, MAX_INTERVAL_DAYS);
}

function initDifficulty(rating: FsrsRating): number {
  return clamp(W[4] - Math.exp(W[5] * (rating - 1)) + 1, 1, 10);
}

function nextDifficulty(d: number, rating: FsrsRating): number {
  const next = d + (-W[6] * (rating - 3)) * ((10 - d) / 9);
  return clamp(W[7] * initDifficulty(3) + (1 - W[7]) * next, 1, 10);
}

function nextRecallStability(d: number, s: number, r: number, rating: FsrsRating): number {
  const hardPenalty = rating === 2 ? W[15] : 1;
  const easyBonus = rating === 4 ? W[16] : 1;
  const inc = Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * hardPenalty * easyBonus;
  return Math.max(0.1, s * (1 + inc));
}

function nextForgetStability(d: number, s: number, r: number): number {
  const sf = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]);
  return Math.max(0.1, Math.min(s, sf));
}

export function scheduleFsrsCard(prev: FsrsCardState, rating: FsrsRating, now: Date = new Date()): FsrsCardState {
  const nowMs = now.getTime();
  const elapsedDays = prev.lastReviewedAt ? Math.max(0, (nowMs - Date.parse(prev.lastReviewedAt)) / 86_400_000) : 0;
  let { stability, difficulty, state, lapses } = prev;
  const reps = prev.reps + 1;
  let scheduledDays = 0;
  let nextDueMs = nowMs;

  if (prev.state === "new") {
    stability = Math.max(0.1, W[rating - 1]);
    difficulty = initDifficulty(rating);
    if (rating === 1) { state = "learning"; lapses += 1; nextDueMs = nowMs + 5 * 60_000; }
    else if (rating === 2) { state = "learning"; nextDueMs = nowMs + 15 * 60_000; }
    else {
      state = "review";
      scheduledDays = rating === 4 ? Math.max(2, nextInterval(stability)) : nextInterval(stability);
      nextDueMs = nowMs + scheduledDays * 86_400_000;
    }
  } else {
    const r = computeRetrievability(elapsedDays, Math.max(0.1, prev.stability));
    difficulty = nextDifficulty(prev.difficulty || 5, rating);
    if (rating === 1) {
      lapses += 1; state = "relearning";
      stability = nextForgetStability(difficulty, Math.max(0.1, prev.stability), r);
      nextDueMs = nowMs + 10 * 60_000;
    } else {
      state = "review";
      stability = nextRecallStability(difficulty, Math.max(0.1, prev.stability), r, rating);
      scheduledDays = nextInterval(stability);
      if (rating === 2) scheduledDays = Math.max(1, Math.min(scheduledDays, Math.max(1, prev.scheduledDays)));
      else if (rating === 4) scheduledDays = Math.max(scheduledDays, prev.scheduledDays + 2);
      nextDueMs = nowMs + scheduledDays * 86_400_000;
    }
  }

  return {
    cardId: prev.cardId, stability: Number(stability.toFixed(4)), difficulty: Number(difficulty.toFixed(4)),
    elapsedDays: Number(elapsedDays.toFixed(4)), scheduledDays, reps, lapses, state,
    dueAt: new Date(nextDueMs).toISOString(), lastReviewedAt: now.toISOString(),
  };
}

export function isCardDue(card: FsrsCardState, now: Date = new Date()): boolean {
  return Date.parse(card.dueAt) <= now.getTime();
}
