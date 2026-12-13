import { APP_CONFIG, isSupabaseConfigured } from "../config.ts";
import { getSupabaseClient } from "./supabase.ts";
import type { DifficultyTier, RewardOutcome, Subject } from "../../shared/types.ts";

export interface IssuedChallenge { challengeId: string; expiresAt: string; }
const inFlightSubmissions = new Set<string>();

async function callRewardFunction<T>(payload: Record<string, unknown>): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;

  const res = await fetch(`${APP_CONFIG.supabaseUrl}/functions/v1/scioly-reward`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: APP_CONFIG.supabasePublishableKey,
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) {
      return { status: "limit_reached", addedCents: 0, message: body?.message || "Daily reward limit reached — keep studying!" } as unknown as T;
    }
    return { status: "error", addedCents: 0, message: body?.message || "Could not verify reward right now." } as unknown as T;
  }
  return body as T;
}

export async function issueIdentificationChallenge(params: {
  subject: Subject; specimenId: string; photoIndex: number; difficulty: DifficultyTier;
}): Promise<IssuedChallenge | null> {
  try {
    const res = await callRewardFunction<{ challengeId?: string; expiresAt?: string }>({
      action: "issue_challenge", mode: "identification",
      subject: params.subject, targetId: params.specimenId, photoIndex: params.photoIndex, difficulty: params.difficulty,
    });
    return res?.challengeId ? { challengeId: res.challengeId, expiresAt: res.expiresAt || "" } : null;
  } catch { return null; }
}

export async function issueFlashcardChallenge(params: { subject: Subject; cardId: string; }): Promise<IssuedChallenge | null> {
  try {
    const res = await callRewardFunction<{ challengeId?: string; expiresAt?: string }>({
      action: "issue_challenge", mode: "flashcard", subject: params.subject, targetId: params.cardId,
    });
    return res?.challengeId ? { challengeId: res.challengeId, expiresAt: res.expiresAt || "" } : null;
  } catch { return null; }
}

export async function submitChallengeAnswer(params: {
  challengeId: string; answer: string | number; hintsUsed?: number; allowTypo?: boolean;
}): Promise<RewardOutcome> {
  if (inFlightSubmissions.has(params.challengeId)) {
    return { status: "already_paid", addedCents: 0, message: "Already submitting..." };
  }
  inFlightSubmissions.add(params.challengeId);
  try {
    const res = await callRewardFunction<RewardOutcome>({
      action: "submit_answer", challengeId: params.challengeId, answer: params.answer,
      hintsUsed: params.hintsUsed ?? 0, allowTypo: params.allowTypo ?? true,
    });
    return res ?? { status: "not_rewarded", addedCents: 0, message: "Sign in to earn CapyCoins." };
  } catch {
    return { status: "error", addedCents: 0, message: "Network error checking reward." };
  } finally {
    inFlightSubmissions.delete(params.challengeId);
  }
}
