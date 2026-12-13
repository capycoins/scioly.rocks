import { getSupabaseClient } from "./supabase.ts";
import type { FsrsCardState, IdentificationAttempt, UserSettings } from "../../shared/types.ts";

export async function pushIdentificationAttempt(userId: string, attempt: IdentificationAttempt): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("scioly_id_attempts").upsert({
    client_attempt_id: attempt.clientAttemptId, user_id: userId, subject: attempt.subject,
    specimen_id: attempt.specimenId, photo_index: attempt.photoIndex, difficulty: attempt.difficulty,
    correct: attempt.correct, outcome: attempt.outcome, response_ms: Math.max(0, Math.round(attempt.responseMs)),
    hints_used: Math.max(0, Math.round(attempt.hintsUsed)), attempted_at: attempt.timestamp,
  }, { onConflict: "user_id,client_attempt_id", ignoreDuplicates: true });
}

export async function pushFsrsState(userId: string, state: FsrsCardState, subject: string, specimenId: string, trait: string, rating: number): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("scioly_card_states").upsert({
    user_id: userId, card_id: state.cardId, subject, specimen_id: specimenId, trait,
    stability: state.stability, difficulty: state.difficulty, elapsed_days: state.elapsedDays,
    scheduled_days: state.scheduledDays, reps: state.reps, lapses: state.lapses,
    state: state.state, due_at: state.dueAt, last_reviewed_at: state.lastReviewedAt,
  }, { onConflict: "user_id,card_id" });
  await sb.from("scioly_flashcard_reviews").insert({
    user_id: userId, card_id: state.cardId, subject, specimen_id: specimenId, trait, rating,
    reviewed_at: state.lastReviewedAt || new Date().toISOString(),
  });
}

export async function pushUserSettings(userId: string, settings: UserSettings): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("scioly_user_settings").upsert({
    user_id: userId, settings_json: settings, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
}

export async function mergeAndPullAccountData(params: {
  userId: string; localAttempts: IdentificationAttempt[];
  localCardStates: Record<string, FsrsCardState>; localSettings: UserSettings;
}): Promise<{ attempts: IdentificationAttempt[]; cardStates: Record<string, FsrsCardState>; settings: UserSettings; }> {
  const sb = getSupabaseClient();
  if (!sb) return { attempts: params.localAttempts, cardStates: params.localCardStates, settings: params.localSettings };

  if (params.localAttempts.length > 0) {
    const rows = params.localAttempts.slice(-300).map((a) => ({
      client_attempt_id: a.clientAttemptId, user_id: params.userId, subject: a.subject,
      specimen_id: a.specimenId, photo_index: a.photoIndex, difficulty: a.difficulty,
      correct: a.correct, outcome: a.outcome, response_ms: Math.max(0, Math.round(a.responseMs)),
      hints_used: Math.max(0, Math.round(a.hintsUsed)), attempted_at: a.timestamp,
    }));
    await sb.from("scioly_id_attempts").upsert(rows, { onConflict: "user_id,client_attempt_id", ignoreDuplicates: true });
  }

  const { data: remoteAttempts } = await sb
    .from("scioly_id_attempts")
    .select("client_attempt_id, subject, specimen_id, photo_index, difficulty, correct, outcome, response_ms, hints_used, attempted_at")
    .eq("user_id", params.userId).order("attempted_at", { ascending: false }).limit(500);

  const attemptMap = new Map<string, IdentificationAttempt>();
  for (const a of params.localAttempts) attemptMap.set(a.clientAttemptId, a);
  for (const r of remoteAttempts || []) {
    attemptMap.set(r.client_attempt_id, {
      clientAttemptId: r.client_attempt_id, subject: r.subject, specimenId: r.specimen_id,
      photoIndex: r.photo_index, difficulty: r.difficulty, correct: r.correct, outcome: r.outcome,
      responseMs: r.response_ms, hintsUsed: r.hints_used, timestamp: r.attempted_at,
    });
  }

  const { data: remoteCards } = await sb
    .from("scioly_card_states")
    .select("card_id, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, due_at, last_reviewed_at")
    .eq("user_id", params.userId);

  const mergedCards: Record<string, FsrsCardState> = { ...params.localCardStates };
  for (const rc of remoteCards || []) {
    const remoteState: FsrsCardState = {
      cardId: rc.card_id, stability: Number(rc.stability), difficulty: Number(rc.difficulty),
      elapsedDays: Number(rc.elapsed_days), scheduledDays: Number(rc.scheduled_days),
      reps: Number(rc.reps), lapses: Number(rc.lapses), state: rc.state,
      dueAt: rc.due_at, lastReviewedAt: rc.last_reviewed_at,
    };
    const local = mergedCards[rc.card_id];
    if (!local || remoteState.reps >= local.reps) mergedCards[rc.card_id] = remoteState;
  }

  const { data: remoteSettingsRow } = await sb
    .from("scioly_user_settings").select("settings_json").eq("user_id", params.userId).maybeSingle();

  const mergedSettings: UserSettings = remoteSettingsRow?.settings_json
    ? { ...params.localSettings, ...(remoteSettingsRow.settings_json as Partial<UserSettings>) }
    : params.localSettings;

  return {
    attempts: [...attemptMap.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    cardStates: mergedCards,
    settings: mergedSettings,
  };
}
