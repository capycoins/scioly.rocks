import { el } from "../lib/dom.ts";

export function renderAboutView(): HTMLElement {
  return el("div", { className: "card stack" }, [
    el("h1", { style: "margin:0;font-size:1.35rem;" }, ["About & Data Provenance"]),
    el("p", { style: "margin:0;" }, [
      "This trainer helps students prepare for Science Olympiad Rocks & Minerals using specimen data and photography originally published at ",
      el("a", { href: "https://www.scioly.rocks/", target: "_blank", rel: "noopener noreferrer" }, ["scioly.rocks"]), ".",
    ]),
    el("h2", { style: "margin:0.5rem 0 0;font-size:1.05rem;" }, ["Scientific Accuracy & Source Integrity"]),
    el("p", { className: "muted", style: "margin:0;" }, [
      "Every trait displayed in identification reveals, hints, and flashcards comes directly from scioly.rocks data (or a deterministic parse of it, such as numeric hardness ranges). Blank source fields remain blank and never generate guessed hints or flashcards. Photos are hotlinked directly from scioly.rocks without redistribution.",
    ]),
    el("h2", { style: "margin:0.5rem 0 0;font-size:1.05rem;" }, ["CapyCoins Rewards & Privacy"]),
    el("p", { className: "muted", style: "margin:0;" }, [
      "Signed-in CapyCoins players earn server-checked rewards through the official CapyCoins partner API. Rewards are capped and server-checked, though because study datasets are public on a static site, a determined person can still earn the capped maximum by reading the data. No third-party analytics or trackers are used.",
    ]),
  ]);
}
