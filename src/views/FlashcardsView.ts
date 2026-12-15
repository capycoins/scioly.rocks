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

// Emoji familiarity ratings, left to right. Each rating maps 1:1 onto the
// existing FSRS rating it replaces (1=Again, 2=Hard, 3=Good, 4=Easy), so
// scheduleFsrsCard and the review logic are unchanged.
const RATING_OPTIONS: { rating: FsrsRating; emoji: string; label: string; colorName: string }[] = [
  { rating: 1, emoji: "😡", label: "Really unfamiliar", colorName: "Red" },
  { rating: 2, emoji: "😐", label: "Slightly unfamiliar", colorName: "Orange" },
  { rating: 3, emoji: "🙂", label: "Somewhat familiar / OK", colorName: "Green" },
  { rating: 4, emoji: "😊", label: "Really familiar", colorName: "Blue" },
];

export function renderFlashcardsView(): HTMLElement {
  const root = el("div", { className: "stack" });
  let allCards: FlashcardRecord[] = [], minerals: SpecimenRecord[] = [], rocks: SpecimenRecord[] = [];
  let deckFilter: DeckFilter = "all_minerals", selectedSpecimenId = "", selectedTrait = "";
  let queue: FlashcardRecord[] = [], currentCard: FlashcardRecord | null = null;
  let revealed = false, activeChallengeId: string | null = null;
  let gradedResult: { correct: boolean; reason: string; rewardText: string; selectedIdx?: number } | null = null;
  let selectedRating: FsrsRating | null = null;
  let segmentEls: HTMLButtonElement[] = [];
  let selectedMcIndex: number | null = null;
  let mcOptionEls: HTMLButtonElement[] = [];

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
    revealed = false; gradedResult = null; activeChallengeId = null; selectedRating = null; segmentEls = []; selectedMcIndex = null; mcOptionEls = [];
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

  function updateSegmentSelection(): void {
    for (const btn of segmentEls) {
      const rating = Number(btn.dataset.rating) as FsrsRating;
      const isSelected = rating === selectedRating;
      btn.classList.toggle("selected", isSelected);
      btn.setAttribute("aria-checked", String(isSelected));
      btn.tabIndex = isSelected || (selectedRating === null && rating === 1) ? 0 : -1;
    }
  }

  function selectRating(rating: FsrsRating, opts: { focus?: boolean } = {}): void {
    selectedRating = rating;
    updateSegmentSelection();
    if (opts.focus) segmentEls[rating - 1]?.focus();
  }

  function updateMcSelection(): void {
    mcOptionEls.forEach((btn, idx) => {
      const isSelected = idx === selectedMcIndex;
      btn.classList.toggle("selected", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function selectMcOption(idx: number): void {
    selectedMcIndex = idx;
    updateMcSelection();
  }

  // Picking (click, 1-4, or ←/→ for the rating) only highlights the choice;
  // Enter submits it: the MC answer via submitServerGradable(), or the
  // selected rating via the unchanged advanceQueue() to move on.
  function onFlashcardKeyDown(ev: KeyboardEvent): void {
    if (!root.isConnected) { document.removeEventListener("keydown", onFlashcardKeyDown); return; }
    if (!currentCard || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const target = ev.target instanceof HTMLElement ? ev.target : null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || target?.isContentEditable) return;
    const inView = target === document.body || target === document.documentElement || (target !== null && root.contains(target));
    if (!inView) return;

    if (!revealed && currentCard.format === "multiple_choice" && currentCard.options?.length) {
      if (ev.key === "Enter") {
        if (selectedMcIndex === null) return;
        ev.preventDefault();
        void submitServerGradable(selectedMcIndex, selectedMcIndex);
      } else if (ev.key === "1" || ev.key === "2" || ev.key === "3" || ev.key === "4") {
        const idx = Number(ev.key) - 1;
        if (idx < currentCard.options.length) { ev.preventDefault(); selectMcOption(idx); }
      }
      return;
    }

    if (!revealed) return;
    if (ev.key === "Enter") {
      if (selectedRating === null) return;
      ev.preventDefault();
      advanceQueue(selectedRating);
    } else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      ev.preventDefault();
      const dir = ev.key === "ArrowRight" ? 1 : -1;
      const nextIndex = selectedRating === null
        ? (dir === 1 ? 0 : RATING_OPTIONS.length - 1)
        : (selectedRating - 1 + dir + RATING_OPTIONS.length) % RATING_OPTIONS.length;
      selectRating(RATING_OPTIONS[nextIndex].rating, { focus: true });
    } else if (ev.key === "1" || ev.key === "2" || ev.key === "3" || ev.key === "4") {
      ev.preventDefault();
      selectRating(Number(ev.key) as FsrsRating);
    }
  }
  document.addEventListener("keydown", onFlashcardKeyDown);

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
      mcOptionEls = [];
      if (!revealed) {
        cardBody.appendChild(el("p", { className: "muted", style: "margin:0;font-size:0.9rem;" }, ["Press 1–4 to select an answer, then Enter to submit."]));
      }
      cardBody.appendChild(el("div", { className: "mc-grid" }, card.options.map((opt, idx) => {
        let cls = "btn mc-option";
        const isSelected = !revealed && selectedMcIndex === idx;
        if (revealed) { if (idx === card.correctIndex) cls += " selected-correct"; else if (gradedResult?.selectedIdx === idx) cls += " selected-wrong"; }
        else if (isSelected) cls += " selected";
        const btn = el("button", {
          type: "button", className: cls, disabled: revealed,
          "aria-pressed": String(isSelected),
          "aria-label": `${opt} (key ${idx + 1})`,
          title: `Select this answer (${idx + 1})`,
          onClick: () => selectMcOption(idx),
        }, [`${String.fromCharCode(65 + idx)}. ${opt}`]);
        mcOptionEls.push(btn);
        return btn;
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
      if (appStore.getState().settings.autoFocusInput) queueMicrotask(() => input.focus());
    } else if (!revealed) {
      cardBody.appendChild(el("div", { className: "row" }, [el("button", { type: "button", className: "btn btn-primary", onClick: () => { revealed = true; render(); } }, ["Show Answer"])]));
    }

    if (revealed) {
      segmentEls = [];
      const segments = RATING_OPTIONS.map((opt) => {
        const isSelected = selectedRating === opt.rating;
        const btn = el("button", {
          type: "button",
          className: `rating-segment rating-segment-${opt.rating}${isSelected ? " selected" : ""}`,
          "data-rating": String(opt.rating),
          "data-color": opt.colorName.toLowerCase(),
          role: "radio",
          "aria-checked": String(isSelected),
          "aria-label": `${opt.label} (key ${opt.rating})`,
          title: `${opt.label} (${opt.rating})`,
          tabindex: isSelected || (selectedRating === null && opt.rating === 1) ? "0" : "-1",
          onClick: () => selectRating(opt.rating),
        }, [opt.emoji]);
        segmentEls.push(btn);
        return btn;
      });
      cardBody.appendChild(el("div", { className: "card stack", style: "background:var(--surface-muted);" }, [
        el("div", { className: "row", style: "justify-content:space-between;" }, [
          el("strong", {}, ["Source Answer:"]),
          gradedResult ? el("span", { className: gradedResult.correct ? "badge badge-success" : "badge badge-danger" }, [gradedResult.correct ? "CORRECT" : "INCORRECT"]) : el("span", { className: "badge" }, ["Self-Rating"]),
        ]),
        el("p", { style: "margin:0;font-size:1.05rem;font-weight:600;" }, [card.answerDisplay]),
        ...(gradedResult
          ? [el("div", { className: "row" }, [el("span", { className: "muted", style: "font-size:0.86rem;" }, [gradedResult.reason]), el("span", { className: "badge badge-coin" }, [gradedResult.rewardText])])]
          : []),
        el("p", { className: "muted", style: "margin:0;font-size:0.9rem;" }, ["How familiar are you with this card? Rate how familiar you are by picking an emoji (or press ←/→ or keys 1–4), then press Enter for the next card."]),
        el("div", { className: "rating-segments", role: "radiogroup", "aria-label": "Rate how familiar you are with this card" }, segments),
      ]));
    }
    container.replaceChildren(controlsCard, cardBody);
  }

  Promise.all([loadFlashcards("all"), loadMinerals(false), loadRocks()])
    .then(([cards, mList, rList]) => { allCards = cards; minerals = mList; rocks = rList; rebuildQueue(); })
    .catch((err) => { container.replaceChildren(el("div", { className: "card" }, [`Error loading flashcards: ${String(err)}`])); });
  return root;
}
