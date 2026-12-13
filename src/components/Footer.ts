import { APP_CONFIG } from "../config.ts";
import { el } from "../lib/dom.ts";
import { navigateTo } from "../lib/router.ts";

export function renderFooter(): HTMLElement {
  return el("footer", { className: "footer" }, [
    el("div", { className: "footer-inner" }, [
      el("div", {}, [
        "Specimen photos and geology traits sourced from ",
        el("a", { href: "https://www.scioly.rocks/", target: "_blank", rel: "noopener noreferrer" }, ["scioly.rocks"]),
        ".",
      ]),
      el("div", { className: "row" }, [
        el("a", { href: APP_CONFIG.mainSiteUrl, rel: "noopener noreferrer" }, ["CapyCoins Main Site"]),
        "·",
        el("a", { href: "#/about", onClick: (ev: Event) => { ev.preventDefault(); navigateTo("about"); } }, ["About & Data Provenance"]),
      ]),
    ]),
  ]);
}
