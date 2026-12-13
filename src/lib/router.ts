export type RouteName = "dashboard" | "minerals" | "rocks" | "flashcards" | "progress" | "settings" | "about";
const VALID = new Set<RouteName>(["dashboard", "minerals", "rocks", "flashcards", "progress", "settings", "about"]);

export function parseHashRoute(): RouteName {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0].trim().toLowerCase();
  return raw && VALID.has(raw as RouteName) ? (raw as RouteName) : "dashboard";
}

export function navigateTo(route: RouteName): void {
  const target = route === "dashboard" ? "#/" : `#/${route}`;
  if (window.location.hash !== target) window.location.hash = target;
}
