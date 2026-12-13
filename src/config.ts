import type { Subject } from "../shared/types.ts";

function cleanUrl(raw: string | undefined, fallback: string): string {
  const v = (raw ?? "").trim();
  return v ? v.replace(/\/+$/, "") : fallback;
}

export const APP_CONFIG = {
  basePath: import.meta.env.BASE_URL || "/scioly/",
  supabaseUrl: cleanUrl(import.meta.env.VITE_SUPABASE_URL, "https://YOUR_PROJECT_REF.supabase.co"),
  supabasePublishableKey: (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_REPLACE_WITH_YOUR_PUBLISHABLE_KEY").trim(),
  imageBaseUrl: cleanUrl(import.meta.env.VITE_IMAGE_BASE_URL, "https://www.scioly.rocks"),
  mainSiteUrl: (import.meta.env.VITE_MAIN_SITE_URL ?? "https://capycoins.github.io/").trim(),
  oversizedImageThresholdBytes: 500 * 1024,
  consecutiveFailureLimit: 3,
} as const;

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(APP_CONFIG.supabaseUrl) &&
    !APP_CONFIG.supabaseUrl.includes("YOUR_PROJECT_REF") &&
    Boolean(APP_CONFIG.supabasePublishableKey) &&
    !APP_CONFIG.supabasePublishableKey.includes("REPLACE_WITH_YOUR_PUBLISHABLE_KEY")
  );
}

export function imageUrl(subject: Subject, folder: string, index: number): string {
  const safeFolder = String(folder).replace(/[^A-Za-z0-9_-]/g, "");
  const safeIndex = Math.max(0, Math.floor(index));
  if (subject === "rocks") return `${APP_CONFIG.imageBaseUrl}/rocks/${safeFolder}/${safeIndex}.jpg`;
  return `${APP_CONFIG.imageBaseUrl}/${safeFolder}/${safeIndex}.jpg`;
}

/** Same photo on the apex host (scioly.rocks), used as a retry when www fails. */
export function imageFallbackUrl(subject: Subject, folder: string, index: number): string {
  const primary = imageUrl(subject, folder, index);
  try {
    const u = new URL(primary);
    if (u.hostname.startsWith("www.")) {
      u.hostname = u.hostname.slice("www.".length);
      return u.toString();
    }
  } catch { /* fall through to primary */ }
  return primary;
}

export function getAuthRedirectUrl(): string {
  return new URL(APP_CONFIG.basePath, window.location.origin).toString();
}
