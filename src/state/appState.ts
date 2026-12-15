import type { User } from "@supabase/supabase-js";
import { getStoredJson, setStoredJson } from "../lib/storage.ts";
import { fetchMyProfile, getSupabaseClient, type ProfileSummary } from "../lib/supabase.ts";
import { mergeAndPullAccountData, pushFsrsState, pushIdentificationAttempt, pushUserSettings } from "../lib/sync.ts";
import type { FsrsCardState, IdentificationAttempt, UserSettings } from "../../shared/types.ts";

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "system", soundEnabled: true, reducedMotion: "system", allowTypoTolerance: true,
  autoFocusInput: true, dataSaverSkipLarge: true,
  flashcardFormats: ["specimen_to_trait", "trait_to_specimen", "reverse_recall", "multiple_choice"],
  flashcardDailyGoal: 20, showProvisionalBadges: true,
  identificationSelection: { minerals: null, rocks: null },
};

export interface AppSnapshot {
  user: User | null; profile: ProfileSummary | null; authLoading: boolean;
  authModalOpen: boolean; authModalMode: "signin" | "username";
  settings: UserSettings; attempts: IdentificationAttempt[];
  cardStates: Record<string, FsrsCardState>; failedPhotoUrls: Set<string>;
}

type Listener = (state: AppSnapshot) => void;

class AppStore {
  private state: AppSnapshot;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = {
      user: null, profile: null, authLoading: true, authModalOpen: false, authModalMode: "signin",
      settings: { ...DEFAULT_SETTINGS, ...getStoredJson<Partial<UserSettings>>("settings", {}) },
      attempts: getStoredJson<IdentificationAttempt[]>("attempts", []),
      cardStates: getStoredJson<Record<string, FsrsCardState>>("card_states", {}),
      failedPhotoUrls: new Set<string>(),
    };
  }

  getState(): AppSnapshot { return this.state; }
  subscribe(fn: Listener): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit(): void { for (const fn of this.listeners) fn(this.state); }

  applyThemeAndMotion(): void {
    const { theme, reducedMotion } = this.state.settings;
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    document.documentElement.dataset.theme = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    document.documentElement.dataset.reducedMotion = (reducedMotion === "system" ? prefersReduced : reducedMotion === "on") ? "true" : "false";
  }

  updateSettings(patch: Partial<UserSettings>): void {
    this.state = { ...this.state, settings: { ...this.state.settings, ...patch } };
    setStoredJson("settings", this.state.settings);
    this.applyThemeAndMotion();
    if (this.state.user) pushUserSettings(this.state.user.id, this.state.settings).catch(() => {});
    this.emit();
  }

  openAuthModal(mode: "signin" | "username" = "signin"): void { this.state = { ...this.state, authModalOpen: true, authModalMode: mode }; this.emit(); }
  closeAuthModal(): void { this.state = { ...this.state, authModalOpen: false }; this.emit(); }
  setProfileBalance(newTotalCents: number): void { if (!this.state.profile) return; this.state = { ...this.state, profile: { ...this.state.profile, total_cents: newTotalCents } }; this.emit(); }
  setProfileUsername(username: string): void { if (!this.state.profile) return; this.state = { ...this.state, profile: { ...this.state.profile, username } }; this.emit(); }

  recordAttempt(attempt: IdentificationAttempt): void {
    const next = [...this.state.attempts, attempt].slice(-1500);
    this.state = { ...this.state, attempts: next };
    setStoredJson("attempts", next);
    if (this.state.user) pushIdentificationAttempt(this.state.user.id, attempt).catch(() => {});
    this.emit();
  }

  recordFsrsReview(state: FsrsCardState, meta: { subject: string; specimenId: string; trait: string; rating: number }): void {
    const next = { ...this.state.cardStates, [state.cardId]: state };
    this.state = { ...this.state, cardStates: next };
    setStoredJson("card_states", next);
    if (this.state.user) pushFsrsState(this.state.user.id, state, meta.subject, meta.specimenId, meta.trait, meta.rating).catch(() => {});
    this.emit();
  }

  markPhotoFailed(url: string): void { this.state.failedPhotoUrls.add(url); }

  clearFailedPhotoUrls(): void { this.state.failedPhotoUrls.clear(); }

  async initAuth(): Promise<void> {
    this.applyThemeAndMotion();
    const sb = getSupabaseClient();
    if (!sb) { this.state = { ...this.state, authLoading: false }; this.emit(); return; }

    const handleUser = async (user: User | null) => {
      if (!user) { this.state = { ...this.state, user: null, profile: null, authLoading: false }; this.emit(); return; }
      const profile = await fetchMyProfile(user);
      this.state = { ...this.state, user, profile, authLoading: false };
      this.emit();
      try {
        const merged = await mergeAndPullAccountData({
          userId: user.id, localAttempts: this.state.attempts,
          localCardStates: this.state.cardStates, localSettings: this.state.settings,
        });
        this.state = { ...this.state, attempts: merged.attempts, cardStates: merged.cardStates, settings: merged.settings };
        setStoredJson("attempts", merged.attempts);
        setStoredJson("card_states", merged.cardStates);
        setStoredJson("settings", merged.settings);
        this.applyThemeAndMotion();
        this.emit();
      } catch { /* Offline or migrations pending */ }
    };

    const { data } = await sb.auth.getUser();
    await handleUser(data.user ?? null);
    sb.auth.onAuthStateChange((_ev, session) => { handleUser(session?.user ?? null).catch(() => {}); });
  }
}

export const appStore = new AppStore();
