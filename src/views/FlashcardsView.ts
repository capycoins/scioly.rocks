import { loadFlashcards, loadMinerals, loadRocks } from "../lib/dataLoader.ts";
import { el, formatCapyCoins } from "../lib/dom.ts";
import { issueFlashcardChallenge, submitChallengeAnswer } from "../lib/rewardClient.ts";
import { playTone } from "../lib/sound.ts";
import { appStore } from "../state/appState.ts";
import { createInitialFsrsState, isCardDue, scheduleFsrsCard } from "../../shared/fsrs.ts";
import { gradeFlashcardResponse } from "../../shared/grading.ts";
import { shuffle } from "../../shared/shuffle.ts";
import type { FlashcardFormat, FlashcardRecord, FsrsRating, SpecimenRecord } from "../../shared/types.ts";

type DeckFilter = "all_minerals" | "all_rocks" | "random_mix" | "one_specimen" | "selected_trait" | "difficult" | "missed";

export function renderFlashcardsView(): HTMLElement {
  const root = el("div", { className: "stack" });
  let allCards: FlashcardRecord[] = [], minerals: SpecimenRecord[] = [], rocks: SpecimenRecord[] = [];
  let deckFilter: DeckFilter = "all_minerals", selectedSpecimenId = "", selectedTrait = "";
  let queue: FlashcardRecord[] = [], currentCard: FlashcardRecord | null = null;
  let revealed = false, activeChallengeId: string | null = null;
  let gradedResult: { correct: boolean; reason: string; rewardText: string; selectedIdx?: number } | null = null;

  const container = el("div", { className: "stack" }, [el("div", { className: "card" }, ["Loading flashcard decks..."])]);
  root.appendChild(container);

  function rebuildQueue(): void {
    const state = appStore.getState();
    const fmts = state.settings.flashcardFormats;
    const enabledFormats = new Set<FlashcardFormat>(fmts.length ? fmts : ["specimen_to_trait", "trait_to_specimen", "reverse_recall", "multiple_choice"]);
    let filtered = allCards.filter((c) => enabledFormats.has(c.format));
    if (deckFilter === "all_minerals") filtered = filtered.filter((c) => c.subject === "minerals");
    else if (deckFilter === "all_rocks") filtered = filtered.filter((c) => c.subject === "rocks");
    else if (deckFilter === "one_specimen" && selectedSpecimenId) filtered = filtered.filter((c) => c.specimenId === selectedSpecimenId || (c.specimenIds || []).includes(selectedSpecimenId));
    else if (deckFilter === "selected_trait" && selectedTrait) filtered = filtered.filter((c) => c.trait === selectedTrait);
    else if (deckFilter === "difficult") filtered = filtered.filter((c) => { const st = state.cardStates[c.id]; return st && (st.lapses > 0 || st.difficulty >= 6.5); });
    else if (deckFilter === "missed") filtered = filtered.filter((c) => { const st = state.cardStates[c.id]; return st && st.lapses > 0; });

    const now = new Date();
    const due: FlashcardRecord[] = [], unseen: FlashcardRecord[] = [], upcoming: FlashcardRecord[] = [];
    for (const c of filtered) {
      const st = state.cardStates[c.id];
      if (!st) unseen.push(c); else if (isCardDue(st, now)) due.push(c); else upcoming.push(c);
    }
    // Shuffle within each FSRS bucket (for every deck, not just random_mix) so the
    // queue isn't in the data file's alphabetical-by-specimen order. Due cards still
    // come first and still lead with the most-lapsed cards; shuffling before the
    // stable sort by lapses only randomizes ties.
    const shuffledDue = shuffle(due).sort((a, b) => (state.cardStates[b.id]?.lapses ?? 0) - (state.cardStates[a.id]?.lapses ?? 0));
    queue = [...shuffledDue, ...shuffle(unseen), ...shuffle(upcoming)];
    pickNextCard();
  }

  function pickNextCard(): void {
    revealed = false; gradedResult = null; activeChallengeId = null;
    currentCard = queue[0] ?? null;
    if (currentCard && currentCard.serverGradable && appStore.getState().user) {
      const cardRef = currentCard;
      issueFlashcardChallenge({ subject: cardRef.subject, cardId: cardRef.id })
        .then((res) => { if (res && currentCard?.id === cardRef.id && !revealed) activeChallengeId = res.challengeId; })
        .catch(() => {});
    }
    render();
  }

  function advanceQueue(rating: FsrsRating): void {
    if (!currentCard) return;
    const prev = appStore.getState().cardStates[currentCard.id] || createInitialFsrsState(currentCard.id);
    appStore.recordFsrsReview(scheduleFsrsCard(prev, rating), {
      subject: currentCard.subject, specimenId: currentCard.specimenId, trait: currentCard.trait, rating,
    });
    const rest = queue.slice(1);
    queue = rating === 1 ? [...rest.slice(0, Math.min(3, rest.length)), currentCard, ...rest.slice(Math.min(3, rest.length))] : [...rest, currentCard];
    pickNextCard();
  }

  async function submitServerGradable(answer: string | number, selectedIdx?: number): Promise<void> {
    if (!currentCard || revealed) return;
    const state = appStore.getState();
    const localGrade = gradeFlashcardResponse(currentCard, answer, currentCard.subject === "minerals" ? minerals : rocks, { allowTypo: state.settings.allowTypoTolerance });
    revealed = true;
    playTone(localGrade.correct ? "correct" : "wrong", state.settings.soundEnabled);
    const willCheck = localGrade.correct && Boolean(state.user) && Boolean(activeChallengeId);
    gradedResult = {
      correct: localGrade.correct, reason: localGrade.reason, selectedIdx,
      rewardText: !localGrade.correct ? "No CapyCoins earned" : !state.user ? "Guest mode (sign in to earn CapyCoins)" : willCheck ? "Confirming CapyCoins..." : "Challenge not registered",
    };
    render();
    if (willCheck && activeChallengeId) {
      const res = await submitChallengeAnswer({ challengeId: activeChallengeId, answer, allowTypo: state.settings.allowTypoTolerance });
      if (res.status === "paid") {
        playTone("coin", appStore.getState().settings.soundEnabled);
        if (typeof res.newTotalCents === "number") appStore.setProfileBalance(res.newTotalCents);
        gradedResult.rewardText = `+${formatCapyCoins(res.addedCents)} CapyCoins confirmed!`;
      } else if (res.status === "needs_username") gradedResult.rewardText = "Set a username to earn CapyCoins (not retroactive).";
      else if (res.status === "limit_reached") gradedResult.rewardText = "Daily reward limit reached — keep studying!";
      else gradedResult.rewardText = res.message;
      render();
    }
  }

  function render(): void {
    const allSpecimens = [...minerals, ...rocks].sort((a, b) => a.name.localeCompare(b.name));
    const uniqueTraits = [...new Set(allCards.map((c) => c.trait))].sort();
    const filterSelect = el("select", {
      className: "select", "aria-label": "Flashcard deck filter",
      onChange: (ev: Event) => {
        deckFilter = (ev.target as HTMLSelectElement).value as DeckFilter;
        if (deckFilter === "one_specimen" && !selectedSpecimenId && allSpecimens[0]) selectedSpecimenId = allSpecimens[0].id;
        if (deckFilter === "selected_trait" && !selectedTrait && uniqueTraits[0]) selectedTrait = uniqueTraits[0];
        rebuildQueue();
      },
    }, [
      el("option", { value: "all_minerals", selected: deckFilter === "all_minerals" }, ["All Minerals"]),
      el("option", { value: "all_rocks", selected: deckFilter === "all_rocks" }, ["All Rocks"]),
      el("option", { value: "random_mix", selected: deckFilter === "random_mix" }, ["Random Mix (Minerals + Rocks)"]),
      el("option", { value: "one_specimen", selected: deckFilter === "one_specimen" }, ["One Specimen"]),
      el("option", { value: "selected_trait", selected: deckFilter === "selected_trait" }, ["Selected Trait"]),
      el("option", { value: "difficult", selected: deckFilter === "difficult" }, ["Difficult Cards"]),
      el("option", { value: "missed", selected: deckFilter === "missed" }, ["Incorrectly Answered Cards"]),
    ]);

    const extras: HTMLElement[] = [];
    if (deckFilter === "one_specimen") {
      extras.push(el("select", { className: "select", "aria-label": "Select specimen", onChange: (ev: Event) => { selectedSpecimenId = (ev.target as HTMLSelectElement).value; rebuildQueue(); } },
        allSpecimens.map((s) => el("option", { value: s.id, selected: s.id === selectedSpecimenId }, [s.name]))));
    } else if (deckFilter === "selected_trait") {
      extras.push(el("select", { className: "select", "aria-label": "Select trait", onChange: (ev: Event) => { selectedTrait = (ev.target as HTMLSelectElement).value; rebuildQueue(); } },
        uniqueTraits.map((t) => el("option", { value: t, selected: t === selectedTrait }, [t]))));
    }

    const controlsCard = el("div", { className: "card stack" }, [
      el("div", { className: "row", style: "justify-content:space-between;" }, [
        el("h1", { style: "margin:0;font-size:1.35rem;" }, ["Trait Flashcards (FSRS)"]),
        el("span", { className: "badge" }, [`${queue.length} cards in deck`]),
      ]),
      el("div", { className: "grid-2" }, [filterSelect, ...extras]),
    ]);

    if (!currentCard) {
      container.replaceChildren(controlsCard, el("div", { className: "card stack" }, [
        el("h2", { style: "margin:0;" }, ["No cards match this filter yet"]),
        el("p", { className: "muted", style: "margin:0;" }, ["Switch decks or review a few cards first to populate Difficult / Missed decks."]),
      ]));
      return;
    }

    const card = currentCard;
    const fmtLabel: Record<FlashcardFormat, string> = { specimen_to_trait: "Specimen → Trait", trait_to_specimen: "Trait → Specimen", reverse_recall: "Reverse Recall", multiple_choice: "Multiple Choice" };
    const cardBody = el("div", { className: "card stack" }, [
      el("div", { className: "row", style: "justify-content:space-between;" }, [
        el("div", { className: "row" }, [el("span", { className: "badge" }, [card.subject === "minerals" ? "Mineral" : "Rock"]), el("span", { className: "badge" }, [fmtLabel[card.format]]), el("span", { className: "badge" }, [card.traitLabel])]),
        el("span", { className: card.serverGradable ? "badge badge-coin" : "badge" }, [card.serverGradable ? "Server-Graded" : "Self-Rated (0 CC)"]),
      ]),
      el("h2", { style: "margin:0.35rem 0;font-size:1.25rem;" }, [card.prompt]),
    ]);

    if (card.format === "multiple_choice" && card.options) {
      cardBody.appendChild(el("div", { className: "mc-grid" }, card.options.map((opt, idx) => {
        let cls = "btn mc-option";
        if (revealed) { if (idx === card.correctIndex) cls += " selected-correct"; else if (gradedResult?.selectedIdx === idx) cls += " selected-wrong"; }
        return el("button", { type: "button", className: cls, disabled: revealed, onClick: () => submitServerGradable(idx, idx) }, [`${String.fromCharCode(65 + idx)}. ${opt}`]);
      })));
    } else if (card.serverGradable && !revealed) {
      const input = el("input", { className: "input", type: "text", placeholder: card.grading === "numeric" ? "Enter number or range (e.g., 7 or 6-6.5)" : "Type your answer...", autocomplete: "off", "aria-label": "Flashcard answer" }) as HTMLInputElement;
      cardBody.appendChild(el("form", { className: "stack", onSubmit: (ev: Event) => { ev.preventDefault(); if (input.value.trim()) submitServerGradable(input.value.trim()); } }, [
        input,
        el("div", { className: "row" }, [
          el("button", { type: "submit", className: "btn btn-primary" }, ["Check Answer"]),
          el("button", { type: "button", className: "btn", onClick: () => { revealed = true; gradedResult = { correct: false, reason: "Revealed answer.", rewardText: "No CapyCoins earned" }; render(); } }, ["Reveal"]),
        ]),
      ]));
    } else if (!revealed) {
      cardBody.appendChild(el("div", { className: "row" }, [el("button", { type: "button", className: "btn btn-primary", onClick: () => { revealed = true; render(); } }, ["Show Answer"])]));
    }

    if (revealed) {
      cardBody.appendChild(el("div", { className: "card stack", style: "background:var(--surface-muted);" }, [
        el("div", { className: "row", style: "justify-content:space-between;" }, [
          el("strong", {}, ["Source Answer:"]),
          gradedResult ? el("span", { className: gradedResult.correct ? "badge badge-success" : "badge badge-danger" }, [gradedResult.correct ? "CORRECT" : "INCORRECT"]) : el("span", { className: "badge" }, ["Self-Rating"]),
        ]),
        el("p", { style: "margin:0;font-size:1.05rem;font-weight:600;" }, [card.answerDisplay]),
        gradedResult
          ? el("div", { className: "row" }, [el("span", { className: "muted", style: "font-size:0.86rem;" }, [gradedResult.reason]), el("span", { className: "badge badge-coin" }, [gradedResult.rewardText])])
          : el("p", { className: "muted", style: "margin:0;font-size:0.85rem;" }, ["Rate your recall to schedule your next FSRS review:"]),
        el("div", { className: "row" }, [
          el("button", { type: "button", className: "btn btn-danger btn-sm", onClick: () => advanceQueue(1) }, ["Again"]),
          el("button", { type: "button", className: "btn btn-sm", onClick: () => advanceQueue(2) }, ["Hard"]),
          el("button", { type: "button", className: "btn btn-primary btn-sm", onClick: () => advanceQueue(3) }, ["Good"]),
          el("button", { type: "button", className: "btn btn-sm", onClick: () => advanceQueue(4) }, ["Easy"]),
        ]),
      ]));
    }
    container.replaceChildren(controlsCard, cardBody);
  }

  Promise.all([loadFlashcards("all"), loadMinerals(false), loadRocks()])
    .then(([cards, mList, rList]) => { allCards = cards; minerals = mList; rocks = rList; rebuildQueue(); })
    .catch((err) => { container.replaceChildren(el("div", { className: "card" }, [`Error loading flashcards: ${String(err)}`])); });
  return root;
}
