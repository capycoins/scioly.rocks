// CapyCoins SciOly Server-Verified Reward Edge Function (Deno / Supabase Edge Functions)
// Uses confirmed public.partner_credit(site_key text, player text, capycoins numeric, request_id text, note text)
// and public.partner_check_player(site_key text, player text) signatures.
//
// Required Edge Function Secrets (set via `supabase secrets set` — NEVER commit):
//   SCIOLY_PARTNER_SITE_KEY   : secret key printed once by public.new_partner_site('SciOly')
//   SCIOLY_ALLOWED_ORIGINS    : optional comma-separated origins (default: https://capycoins.github.io,http://localhost:5173)
// Supabase built-in env vars (or secret key name):
//   SUPABASE_URL
//   SUPABASE_SECRET_KEY (preferred new naming) or SUPABASE_SERVICE_ROLE_KEY (legacy fallback)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { matchSpecimenGuess } from "./_shared/answerMatcher.ts";
import { gradeFlashcardResponse } from "./_shared/grading.ts";
import { EDGE_DATASET_BUNDLE_SHA256 } from "./_shared/bundleHash.ts";
import mineralsData from "./_shared/minerals.json" with { type: "json" };
import rocksData from "./_shared/rocks.json" with { type: "json" };
import mineralCardsData from "./_shared/flashcards-minerals.json" with { type: "json" };
import rockCardsData from "./_shared/flashcards-rocks.json" with { type: "json" };
import type { FlashcardRecord, MineralRecord, RockRecord, SpecimenRecord } from "./_shared/types.ts";

const officialMinerals = (mineralsData as MineralRecord[]).filter((m) => m.official && !m.excludedByDefault);
const officialRocks = (rocksData as RockRecord[]).filter((r) => r.official && !r.excludedByDefault);
const mineralsById = new Map<string, MineralRecord>(officialMinerals.map((m) => [m.id, m]));
const rocksById = new Map<string, RockRecord>(officialRocks.map((r) => [r.id, r]));
const cardsById = new Map<string, FlashcardRecord>(
  [...(mineralCardsData as FlashcardRecord[]), ...(rockCardsData as FlashcardRecord[])].map((c) => [c.id, c])
);

const DEFAULT_ALLOWED_ORIGINS = ["https://capycoins.github.io", "http://localhost:5173", "http://127.0.0.1:5173"];
const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const USER_RATE_WINDOW_MS = 60 * 1000;
const USER_MAX_CALLS_PER_MIN = 45;
const userCallTimestamps = new Map<string, number[]>();

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get("SCIOLY_ALLOWED_ORIGINS");
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = getAllowedOrigins();
  const matched = origin && allowed.includes(origin) ? origin : allowed[0];
  return {
    "Access-Control-Allow-Origin": matched,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(body: Record<string, unknown>, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const prev = (userCallTimestamps.get(userId) || []).filter((ts) => now - ts < USER_RATE_WINDOW_MS);
  if (prev.length >= USER_MAX_CALLS_PER_MIN) {
    userCallTimestamps.set(userId, prev);
    return true;
  }
  prev.push(now);
  userCallTimestamps.set(userId, prev);
  return false;
}

async function payViaPartnerCredit(params: {
  admin: ReturnType<typeof createClient>;
  partnerKey: string;
  userId: string;
  username: string;
  challengeId: string | null;
  activityKey: string;
  subject: string | null;
  targetId: string | null;
  photoIndex: number | null;
  amountCents: number;
  requestId: string;
  note: string;
}): Promise<{ ok: boolean; status: "paid" | "already_paid" | "limit_reached" | "error"; addedCents: number; newTotalCents?: number }> {
  const { admin, partnerKey, userId, username, challengeId, activityKey, subject, targetId, photoIndex, amountCents, requestId, note } = params;
  if (amountCents <= 0) return { ok: true, status: "paid", addedCents: 0 };

  // Write PENDING row BEFORE calling partner_credit so any crash can be reconciled
  const { error: pendErr } = await admin.from("scioly_reward_events").insert({
    user_id: userId,
    challenge_id: challengeId,
    activity_key: activityKey,
    subject,
    target_id: targetId,
    photo_index: photoIndex,
    amount_cents: amountCents,
    request_id: requestId,
    status: "pending",
  });
  if (pendErr) {
    // Unique constraint on challenge_id or request_id => already submitted
    if (pendErr.code === "23505") {
      return { ok: true, status: "already_paid", addedCents: 0 };
    }
    console.error("Failed inserting pending reward event:", pendErr.code);
    return { ok: false, status: "error", addedCents: 0 };
  }

  // Confirmed DB signature: partner_credit(site_key text, player text, capycoins numeric, request_id text, note text)
  const capycoinsDecimal = Number((amountCents / 100).toFixed(2));
  const { data, error } = await admin.rpc("partner_credit", {
    site_key: partnerKey,
    player: username,
    capycoins: capycoinsDecimal,
    request_id: requestId,
    note: note.slice(0, 200),
  });

  if (error) {
    const code = String(error.code || "");
    const msg = String(error.message || "");
    const isLimit = code === "PT429" || msg.toLowerCase().includes("daily limit");
    await admin
      .from("scioly_reward_events")
      .update({ status: "failed", error_detail: code || "rpc_error", updated_at: new Date().toISOString() })
      .eq("request_id", requestId);

    // Log status code only — NEVER log partnerKey or sensitive fields
    console.warn("partner_credit declined:", { code, activityKey, isLimit });
    return { ok: false, status: isLimit ? "limit_reached" : "error", addedCents: 0 };
  }

  const resObj = (data ?? {}) as { ok?: boolean; duplicate?: boolean; added_cents?: number; new_total_cents?: number };
  if (resObj.duplicate === true) {
    await admin
      .from("scioly_reward_events")
      .update({ status: "already_paid", updated_at: new Date().toISOString() })
      .eq("request_id", requestId);
    return { ok: true, status: "already_paid", addedCents: 0 };
  }

  await admin
    .from("scioly_reward_events")
    .update({ status: "paid", updated_at: new Date().toISOString() })
    .eq("request_id", requestId);

  return {
    ok: true,
    status: "paid",
    addedCents: Number(resObj.added_cents ?? amountCents),
    newTotalCents: typeof resObj.new_total_cents === "number" ? resObj.new_total_cents : undefined,
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = buildCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ status: "error", addedCents: 0, message: "Method not allowed" }, 405, corsHeaders);
  }
  if (origin && !getAllowedOrigins().includes(origin)) {
    return jsonResponse({ status: "error", addedCents: 0, message: "Origin not allowed" }, 403, corsHeaders);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serverKey = Deno.env.get("SUPABASE_SECRET_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const partnerKey = Deno.env.get("SCIOLY_PARTNER_SITE_KEY") || "";

  if (!supabaseUrl || !serverKey) {
    console.error("Missing Supabase URL or server key env var.");
    return jsonResponse({ status: "error", addedCents: 0, message: "Server configuration incomplete." }, 500, corsHeaders);
  }

  // Verify caller via Supabase Auth getUser (never trust decoded JWT or body user_id)
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return jsonResponse({ status: "not_rewarded", addedCents: 0, message: "Authentication required." }, 401, corsHeaders);
  }

  const admin = createClient(supabaseUrl, serverKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !userData?.user) {
    return jsonResponse({ status: "not_rewarded", addedCents: 0, message: "Invalid session." }, 401, corsHeaders);
  }
  const userId = userData.user.id;

  if (isRateLimited(userId)) {
    return jsonResponse({ status: "limit_reached", addedCents: 0, message: "Too many requests — slow down a bit!" }, 429, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ status: "error", addedCents: 0, message: "Invalid JSON payload." }, 400, corsHeaders);
  }

  const action = String(body.action || "");

  // ==========================================================
  // ACTION 1: issue_challenge
  // ==========================================================
  if (action === "issue_challenge") {
    const mode = body.mode === "flashcard" ? "flashcard" : "identification";
    const subject = body.subject === "rocks" ? "rocks" : "minerals";
    const targetId = String(body.targetId || "").trim();

    if (mode === "identification") {
      const spec = subject === "minerals" ? mineralsById.get(targetId) : rocksById.get(targetId);
      const photoIndex = Number(body.photoIndex);
      if (!spec || !Number.isInteger(photoIndex) || photoIndex < 0 || photoIndex >= spec.count) {
        return jsonResponse({ status: "error", addedCents: 0, message: "Invalid specimen challenge request." }, 400, corsHeaders);
      }
      const difficulty = ["easy", "medium", "hard"].includes(String(body.difficulty)) ? String(body.difficulty) : "medium";
      const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();
      const { data: inserted, error } = await admin
        .from("scioly_challenges")
        .insert({ user_id: userId, mode, subject, target_id: spec.id, photo_index: photoIndex, difficulty, expires_at: expiresAt })
        .select("id, expires_at")
        .single();
      if (error || !inserted) {
        return jsonResponse({ status: "error", addedCents: 0, message: "Could not register challenge." }, 500, corsHeaders);
      }
      return jsonResponse({ ok: true, challengeId: inserted.id, expiresAt: inserted.expires_at, bundleHash: EDGE_DATASET_BUNDLE_SHA256 }, 200, corsHeaders);
    }

    // Flashcard challenge (only serverGradable cards!)
    const card = cardsById.get(targetId);
    if (!card || !card.serverGradable) {
      return jsonResponse({ status: "not_rewarded", addedCents: 0, message: "Card is self-rated and not eligible for rewards." }, 200, corsHeaders);
    }
    const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();
    const { data: inserted, error } = await admin
      .from("scioly_challenges")
      .insert({ user_id: userId, mode: "flashcard", subject: card.subject, target_id: card.id, expires_at: expiresAt })
      .select("id, expires_at")
      .single();
    if (error || !inserted) {
      return jsonResponse({ status: "error", addedCents: 0, message: "Could not register flashcard challenge." }, 500, corsHeaders);
    }
    return jsonResponse({ ok: true, challengeId: inserted.id, expiresAt: inserted.expires_at, bundleHash: EDGE_DATASET_BUNDLE_SHA256 }, 200, corsHeaders);
  }

  // ==========================================================
  // ACTION 2: submit_answer (Atomic single-claim grading + reward)
  // ==========================================================
  if (action === "submit_answer") {
    const challengeId = String(body.challengeId || "").trim();
    const answer = body.answer as string | number;
    const hintsUsed = Math.max(0, Math.floor(Number(body.hintsUsed ?? 0)));
    const allowTypo = Boolean(body.allowTypo ?? true);

    if (!challengeId) {
      return jsonResponse({ status: "error", addedCents: 0, message: "Missing challengeId." }, 400, corsHeaders);
    }

    // Atomic single-claim lock: prevents double-click / two-tab race conditions
    const nowIso = new Date().toISOString();
    const { data: challenge, error: claimErr } = await admin
      .from("scioly_challenges")
      .update({ consumed_at: nowIso })
      .eq("id", challengeId)
      .eq("user_id", userId)
      .is("consumed_at", null)
      .gt("expires_at", nowIso)
      .select("*")
      .maybeSingle();

    if (claimErr || !challenge) {
      return jsonResponse({ status: "already_paid", addedCents: 0, message: "Challenge already submitted or expired." }, 200, corsHeaders);
    }

    // Server-side grading using bundled shared modules
    let isCorrect = false;
    let activityKey = "flashcard_correct";
    if (challenge.mode === "identification") {
      activityKey = challenge.subject === "minerals" ? "mineral_id_correct" : "rock_id_correct";
      const spec = challenge.subject === "minerals" ? mineralsById.get(challenge.target_id) : rocksById.get(challenge.target_id);
      if (spec) {
        const res = matchSpecimenGuess(String(answer ?? ""), spec, { allowTypo });
        isCorrect = res.correct;
      }
    } else {
      const card = cardsById.get(challenge.target_id);
      if (card && card.serverGradable) {
        const subjectList: SpecimenRecord[] = card.subject === "minerals" ? officialMinerals : officialRocks;
        const res = gradeFlashcardResponse(card, answer, subjectList, { allowTypo });
        isCorrect = res.correct;
      }
    }

    await admin.from("scioly_challenges").update({ graded_correct: isCorrect }).eq("id", challenge.id);
    if (!isCorrect) {
      return jsonResponse({ status: "not_rewarded", addedCents: 0, message: "Answer did not match." }, 200, corsHeaders);
    }

    // Load reward config row
    const { data: cfg } = await admin.from("scioly_reward_config").select("*").eq("activity_key", activityKey).maybeSingle();
    if (!cfg || !cfg.rewards_enabled) {
      return jsonResponse({ status: "disabled", addedCents: 0, message: "Rewards are currently disabled." }, 200, corsHeaders);
    }

    // Server-side minimum elapsed time check (reject instant automated answers)
    const elapsedMs = Date.now() - Date.parse(challenge.issued_at);
    if (elapsedMs < Number(cfg.min_elapsed_ms ?? 1000)) {
      return jsonResponse({ status: "too_fast", addedCents: 0, message: "Answer submitted too quickly for a reward." }, 200, corsHeaders);
    }

    // Resolve username server-side from public.profiles
    const { data: profile } = await admin.from("profiles").select("username").eq("id", userId).maybeSingle();
    const username = profile?.username ? String(profile.username) : null;
    if (!username) {
      return jsonResponse({ status: "needs_username", addedCents: 0, message: "Set a username to receive CapyCoins." }, 200, corsHeaders);
    }
    if (!partnerKey) {
      console.error("SCIOLY_PARTNER_SITE_KEY secret is not configured.");
      return jsonResponse({ status: "disabled", addedCents: 0, message: "Partner reward key not configured yet." }, 200, corsHeaders);
    }

    // Same-photo / same-card cooldown check
    const cooldownMins = Number(cfg.same_photo_cooldown_minutes ?? 60);
    if (cooldownMins > 0) {
      const cutoff = new Date(Date.now() - cooldownMins * 60_000).toISOString();
      let cooldownQuery = admin
        .from("scioly_reward_events")
        .select("id")
        .eq("user_id", userId)
        .eq("subject", challenge.subject)
        .eq("target_id", challenge.target_id)
        .eq("status", "paid")
        .gt("created_at", cutoff)
        .limit(1);
      if (challenge.photo_index !== null) {
        cooldownQuery = cooldownQuery.eq("photo_index", challenge.photo_index);
      }
      const { data: recentSame } = await cooldownQuery;
      if (recentSame && recentSame.length > 0) {
        return jsonResponse({ status: "cooldown", addedCents: 0, message: "Recently rewarded for this item — keep practicing!" }, 200, corsHeaders);
      }
    }

    // Per-user rolling 24h cap check
    const dayAgoIso = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data: dayEvents } = await admin
      .from("scioly_reward_events")
      .select("amount_cents")
      .eq("user_id", userId)
      .eq("status", "paid")
      .gt("created_at", dayAgoIso);
    const earnedTodayCents = (dayEvents || []).reduce((sum, r) => sum + Number(r.amount_cents || 0), 0);
    const userDailyCap = Number(cfg.per_user_daily_cap_cents ?? 500);

    let rewardCents = Number(cfg.amount_cents ?? 0);
    if (hintsUsed > 0) {
      rewardCents = Math.floor(rewardCents * Number(cfg.hint_multiplier ?? 0.5));
    }
    if (rewardCents <= 0) {
      return jsonResponse({ status: "not_rewarded", addedCents: 0, message: "Reward amount is 0." }, 200, corsHeaders);
    }
    if (earnedTodayCents + rewardCents > userDailyCap) {
      return jsonResponse({ status: "limit_reached", addedCents: 0, message: "Your daily study reward cap is reached — keep learning!" }, 429, corsHeaders);
    }

    // Deterministic request_id derived from challenge.id (length 43, inside 8..100)
    const requestId = `scioly_${challenge.id}`;
    const primaryPay = await payViaPartnerCredit({
      admin,
      partnerKey,
      userId,
      username,
      challengeId: challenge.id,
      activityKey,
      subject: challenge.subject,
      targetId: challenge.target_id,
      photoIndex: challenge.photo_index,
      amountCents: rewardCents,
      requestId,
      note: `SciOly ${activityKey}: ${challenge.target_id}`,
    });

    if (primaryPay.status === "limit_reached") {
      return jsonResponse({ status: "limit_reached", addedCents: 0, message: "Daily reward limit reached — keep learning!" }, 429, corsHeaders);
    }
    if (primaryPay.status === "error") {
      return jsonResponse({ status: "error", addedCents: 0, message: "Could not credit reward right now." }, 502, corsHeaders);
    }
    if (primaryPay.status === "already_paid") {
      return jsonResponse({ status: "already_paid", addedCents: 0, message: "Already credited." }, 200, corsHeaders);
    }

    // Server-computed practice-set bonus (every 10 server-verified correct challenges in rolling 24h)
    let milestoneAddedCents = 0;
    let latestTotal = primaryPay.newTotalCents;

    const { data: setCfg } = await admin.from("scioly_reward_config").select("*").eq("activity_key", "practice_set_10").maybeSingle();
    if (setCfg?.rewards_enabled && Number(setCfg.amount_cents) > 0) {
      const { count: correct24h } = await admin
        .from("scioly_challenges")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("graded_correct", true)
        .gt("consumed_at", dayAgoIso);
      const cCount = Number(correct24h ?? 0);
      if (cCount > 0 && cCount % 10 === 0 && earnedTodayCents + primaryPay.addedCents + Number(setCfg.amount_cents) <= userDailyCap) {
        const setReqId = `scioly_set10_${challenge.id}`.slice(0, 95);
        const bonusPay = await payViaPartnerCredit({
          admin,
          partnerKey,
          userId,
          username,
          challengeId: null,
          activityKey: "practice_set_10",
          subject: challenge.subject,
          targetId: `set_${cCount}`,
          photoIndex: null,
          amountCents: Number(setCfg.amount_cents),
          requestId: setReqId,
          note: `SciOly 10-question practice set bonus`,
        });
        if (bonusPay.status === "paid") {
          milestoneAddedCents += bonusPay.addedCents;
          if (typeof bonusPay.newTotalCents === "number") latestTotal = bonusPay.newTotalCents;
        }
      }
    }

    // Server-computed unique-specimen milestones (25 and 75 distinct specimens correctly identified)
    if (challenge.mode === "identification") {
      const { data: solvedRows } = await admin
        .from("scioly_challenges")
        .select("subject, target_id")
        .eq("user_id", userId)
        .eq("mode", "identification")
        .eq("graded_correct", true);
      const uniqueSolved = new Set((solvedRows || []).map((r) => `${r.subject}:${r.target_id}`)).size;

      for (const [threshold, key] of [[25, "milestone_25_specimens"], [75, "milestone_75_specimens"]] as const) {
        if (uniqueSolved < threshold) continue;
        const { data: mCfg } = await admin.from("scioly_reward_config").select("*").eq("activity_key", key).maybeSingle();
        if (!mCfg?.rewards_enabled || Number(mCfg.amount_cents) <= 0) continue;
        const mReqId = `scioly_${key}_${userId}`.slice(0, 95);
        const mPay = await payViaPartnerCredit({
          admin,
          partnerKey,
          userId,
          username,
          challengeId: null,
          activityKey: key,
          subject: null,
          targetId: `unique_${threshold}`,
          photoIndex: null,
          amountCents: Number(mCfg.amount_cents),
          requestId: mReqId,
          note: `SciOly milestone: ${threshold} unique specimens identified`,
        });
        if (mPay.status === "paid") {
          milestoneAddedCents += mPay.addedCents;
          if (typeof mPay.newTotalCents === "number") latestTotal = mPay.newTotalCents;
        }
      }
    }

    return jsonResponse(
      {
        status: "paid",
        addedCents: primaryPay.addedCents,
        milestoneAddedCents,
        newTotalCents: latestTotal,
        message: "CapyCoins credited!",
      },
      200,
      corsHeaders
    );
  }

  return jsonResponse({ status: "error", addedCents: 0, message: "Unknown action." }, 400, corsHeaders);
});
