import { APP_CONFIG } from "../config.ts";
import { el, formatCapyCoins } from "../lib/dom.ts";
import { navigateTo, type RouteName } from "../lib/router.ts";
import { appStore } from "../state/appState.ts";

const NAV_ITEMS: Array<{ route: RouteName; label: string }> = [
  { route: "dashboard", label: "Dashboard" },
  { route: "minerals", label: "Minerals ID" },
  { route: "rocks", label: "Rocks ID" },
  { route: "flashcards", label: "Flashcards" },
  { route: "progress", label: "Progress" },
  { route: "settings", label: "Settings" },
];

export function renderNavbar(activeRoute: RouteName): HTMLElement {
  const state = appStore.getState();
  const links = el("nav", { className: "nav-links", "aria-label": "Main navigation" },
    NAV_ITEMS.map((item) => el("button", {
      type: "button",
      className: `nav-btn${activeRoute === item.route ? " active" : ""}`,
      onClick: () => navigateTo(item.route),
    }, [item.label]))
  );

  const accountChildren: Array<HTMLElement | string> = [];
  if (state.user && state.profile) {
    const tooltip = "Saved CapyCoins account balance from Supabase. May briefly lag coins held unsaved in your browser on the main CapyCoins site.";
    accountChildren.push(el("span", { className: "coin-pill", title: tooltip, "aria-label": `${formatCapyCoins(state.profile.total_cents)} CapyCoins` }, [`${formatCapyCoins(state.profile.total_cents)} CC`]));
    accountChildren.push(el("button", {
      type: "button",
      className: state.profile.username ? "btn btn-sm" : "btn btn-sm btn-primary",
      onClick: () => appStore.openAuthModal(state.profile?.username ? "signin" : "username"),
    }, [state.profile.username || "Set Username"]));
  } else if (!state.authLoading) {
    accountChildren.push(el("button", { type: "button", className: "btn btn-sm btn-primary", onClick: () => appStore.openAuthModal("signin") }, ["Sign In"]));
  }

  return el("header", { className: "navbar" }, [
    el("div", { className: "navbar-inner" }, [
      el("button", { type: "button", className: "brand", onClick: () => navigateTo("dashboard") }, [
        el("img", { src: `${APP_CONFIG.basePath}favicon.svg`, alt: "", width: "26", height: "26" }),
        "SciOly Rocks & Minerals",
      ]),
      links,
      el("div", { className: "nav-account" }, accountChildren),
    ]),
  ]);
}
