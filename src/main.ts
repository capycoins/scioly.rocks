import "./style.css";
import { APP_CONFIG } from "./config.ts";
import { renderAuthModal } from "./components/AuthModal.ts";
import { renderFooter } from "./components/Footer.ts";
import { renderNavbar } from "./components/Navbar.ts";
import { el } from "./lib/dom.ts";
import { parseHashRoute, type RouteName } from "./lib/router.ts";
import { appStore } from "./state/appState.ts";
import { renderAboutView } from "./views/AboutView.ts";
import { renderDashboardView } from "./views/DashboardView.ts";
import { renderFlashcardsView } from "./views/FlashcardsView.ts";
import { renderIdentificationView } from "./views/IdentificationView.ts";
import { renderProgressView } from "./views/ProgressView.ts";
import { renderSettingsView } from "./views/SettingsView.ts";

let currentRoute: RouteName = parseHashRoute();
let mountedViewRoute: RouteName | null = null;
let mainEl: HTMLElement | null = null;
let headerSlot: HTMLElement | null = null;
let modalSlot: HTMLElement | null = null;

function buildView(route: RouteName): HTMLElement {
  switch (route) {
    case "minerals": return renderIdentificationView("minerals");
    case "rocks": return renderIdentificationView("rocks");
    case "flashcards": return renderFlashcardsView();
    case "progress": return renderProgressView();
    case "settings": return renderSettingsView();
    case "about": return renderAboutView();
    default: return renderDashboardView();
  }
}

function renderChrome(): void {
  if (headerSlot) headerSlot.replaceChildren(renderNavbar(currentRoute));
  if (modalSlot) {
    const modal = renderAuthModal();
    if (modal) modalSlot.replaceChildren(modal);
    else modalSlot.replaceChildren();
  }
}

function renderRoute(force = false): void {
  currentRoute = parseHashRoute();
  renderChrome();
  if (mainEl && (force || mountedViewRoute !== currentRoute)) {
    mountedViewRoute = currentRoute;
    mainEl.replaceChildren(buildView(currentRoute));
  }
}

function registerScopedServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${APP_CONFIG.basePath}sw.js`, { scope: APP_CONFIG.basePath }).catch(() => {});
  });
}

function bootstrap(): void {
  const root = document.getElementById("app");
  if (!root) return;
  headerSlot = el("div");
  mainEl = el("main", { className: "main-container" });
  modalSlot = el("div");
  root.replaceChildren(el("div", { className: "app-shell" }, [headerSlot, mainEl, renderFooter(), modalSlot]));

  appStore.subscribe(() => {
    renderChrome();
    if (currentRoute === "dashboard" || currentRoute === "progress" || currentRoute === "settings") {
      if (mainEl) mainEl.replaceChildren(buildView(currentRoute));
    }
  });

  window.addEventListener("hashchange", () => renderRoute(false));
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => appStore.applyThemeAndMotion());
  appStore.initAuth().catch(() => {});
  renderRoute(true);
  registerScopedServiceWorker();
}

bootstrap();
