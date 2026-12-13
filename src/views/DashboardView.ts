import { el, formatCapyCoins } from "../lib/dom.ts";
import { navigateTo } from "../lib/router.ts";
import { appStore } from "../state/appState.ts";
import { isCardDue } from "../../shared/fsrs.ts";

export function renderDashboardView(): HTMLElement {
  const state = appStore.getState();
  const totalAttempts = state.attempts.length;
  const correctAttempts = state.attempts.filter((a) => a.correct).length;
  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
  const trackedCards = Object.values(state.cardStates);
  const dueCards = trackedCards.filter((c) => isCardDue(c)).length;

  return el("div", { className: "stack" }, [
    el("section", { className: "card stack" }, [
      el("h1", { style: "margin:0;font-size:1.65rem;" }, ["Science Olympiad Rocks & Minerals Trainer"]),
      el("p", { className: "muted", style: "margin:0;" }, [
        "Practice identifying 85 official minerals and 44 official rocks from specimen photography, master traits with FSRS spaced-repetition flashcards, and earn CapyCoins on server-verified questions.",
      ]),
      el("div", { className: "row" }, [
        el("button", { type: "button", className: "btn btn-primary", onClick: () => navigateTo("minerals") }, ["Start Minerals ID"]),
        el("button", { type: "button", className: "btn btn-primary", onClick: () => navigateTo("rocks") }, ["Start Rocks ID"]),
        el("button", { type: "button", className: "btn", onClick: () => navigateTo("flashcards") }, ["Study Flashcards"]),
      ]),
    ]),
    el("section", { className: "grid-3" }, [
      el("div", { className: "card stack" }, [
        el("span", { className: "muted" }, ["CapyCoins Balance"]),
        el("div", { className: "stat-value" }, [state.profile ? `${formatCapyCoins(state.profile.total_cents)} CC` : "Guest Mode"]),
        el("p", { className: "muted", style: "margin:0;font-size:0.85rem;" }, [
          state.profile ? (state.profile.username ? `Account: ${state.profile.username}` : "Set a username to receive rewards.") : "Sign in to sync progress and earn rewards.",
        ]),
      ]),
      el("div", { className: "card stack" }, [
        el("span", { className: "muted" }, ["Identification Accuracy"]),
        el("div", { className: "stat-value" }, [totalAttempts > 0 ? `${accuracy}%` : "—"]),
        el("p", { className: "muted", style: "margin:0;font-size:0.85rem;" }, [`${correctAttempts} correct out of ${totalAttempts} recorded attempts`]),
      ]),
      el("div", { className: "card stack" }, [
        el("span", { className: "muted" }, ["Flashcards Tracked"]),
        el("div", { className: "stat-value" }, [String(trackedCards.length)]),
        el("p", { className: "muted", style: "margin:0;font-size:0.85rem;" }, [`${dueCards} currently due for FSRS review`]),
      ]),
    ]),
    el("section", { className: "grid-2" }, [
      el("div", { className: "card stack" }, [
        el("h2", { style: "margin:0;font-size:1.15rem;" }, ["Photo Identification"]),
        el("p", { className: "muted", style: "margin:0;" }, [
          "Easy, Medium, and Hard modes for both Minerals (22,667 declared photos) and Rocks (2,376 deduplicated photos). Zero-based photo indexing includes 0.jpg, with safe leak-checked hints and alias recognition.",
        ]),
        el("div", { className: "row" }, [
          el("button", { type: "button", className: "btn btn-sm", onClick: () => navigateTo("minerals") }, ["Minerals ID"]),
          el("button", { type: "button", className: "btn btn-sm", onClick: () => navigateTo("rocks") }, ["Rocks ID"]),
        ]),
      ]),
      el("div", { className: "card stack" }, [
        el("h2", { style: "margin:0;font-size:1.15rem;" }, ["Trait Flashcards (Offline Ready)"]),
        el("p", { className: "muted", style: "margin:0;" }, [
          "Covers all real scioly.rocks fields across four unambiguous formats: Specimen → Trait, Trait → Specimen, Reverse Recall (protoliths & aliases), and Multiple Choice. Works even if external photo hosts are unreachable.",
        ]),
        el("div", { className: "row" }, [
          el("button", { type: "button", className: "btn btn-sm", onClick: () => navigateTo("flashcards") }, ["Open Flashcards"]),
          el("button", { type: "button", className: "btn btn-sm", onClick: () => navigateTo("progress") }, ["View Progress"]),
        ]),
      ]),
    ]),
  ]);
}
