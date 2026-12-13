import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { APP_CONFIG, getAuthRedirectUrl, isSupabaseConfigured } from "../config.ts";

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!clientInstance) {
    clientInstance = createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabasePublishableKey, {
      auth: {
        flowType: "pkce",
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clientInstance;
}

export interface ProfileSummary {
  id: string;
  username: string | null;
  total_cents: number;
}

export const USERNAME_REGEX = /^[A-Za-z0-9_]{3,16}$/;

export async function fetchMyProfile(user: User): Promise<ProfileSummary | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from("profiles")
    .select("id, username, total_cents")
    .eq("id", user.id)
    .maybeSingle();

  if (error) return null;
  if (data) {
    return { id: data.id, username: data.username ?? null, total_cents: Number(data.total_cents ?? 0) };
  }

  const { data: inserted, error: insertErr } = await sb
    .from("profiles")
    .insert({
      id: user.id,
      username: null,
      total_cents: 0,
      clicks: 0,
      best_cps: 0,
      days: {},
      games: {},
      game_stats: {},
    })
    .select("id, username, total_cents")
    .single();

  if (insertErr || !inserted) return { id: user.id, username: null, total_cents: 0 };
  return { id: inserted.id, username: inserted.username ?? null, total_cents: Number(inserted.total_cents ?? 0) };
}

export async function updateMyUsername(
  userId: string,
  username: string
): Promise<{ ok: boolean; error?: string; username?: string }> {
  const trimmed = username.trim();
  if (!USERNAME_REGEX.test(trimmed)) {
    return { ok: false, error: "Username must be 3-16 letters, numbers, or underscores." };
  }
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: "Supabase is not configured." };

  const { data, error } = await sb
    .from("profiles")
    .update({ username: trimmed })
    .eq("id", userId)
    .select("username")
    .single();

  if (error) {
    const msg = error.message.toLowerCase();
    if (error.code === "23505" || msg.includes("duplicate") || msg.includes("unique")) {
      return { ok: false, error: "That username is already taken (usernames are case-insensitive)." };
    }
    return { ok: false, error: "Could not save username. Please try another." };
  }
  return { ok: true, username: data?.username ?? trimmed };
}

export async function signInWithPassword(email: string, password: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { error: "Supabase is not configured yet." };
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { error: error.message } : {};
}

export async function signUpWithPassword(email: string, password: string): Promise<{ error?: string; message?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { error: "Supabase is not configured yet." };
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: getAuthRedirectUrl() },
  });
  if (error) return { error: error.message };
  return data.session ? { message: "Signed up and logged in!" } : { message: "Check your email for the confirmation link." };
}

export async function signOutSharedSession(): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return {};
  const { error } = await sb.auth.signOut();
  return error ? { error: error.message } : {};
}
