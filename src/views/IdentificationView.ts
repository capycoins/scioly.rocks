import { APP_CONFIG, imageFallbackUrl, imageUrl } from "../config.ts";
import { loadDifficultySnapshot, loadImagesManifest, loadMinerals, loadRocks } from "../lib/dataLoader.ts";
import { el, formatCapyCoins } from "../lib/dom.ts";
import { issueIdentificationChallenge, submitChallengeAnswer } from "../lib/rewardClient.ts";
import { navigateTo } from "../lib/router.ts";
import { playTone } from "../lib/sound.ts";
import { appStore } from "../state/appState.ts";
import { matchSpecimenGuess } from "../../shared/answerMatcher.ts";
import { buildMineralHints, buildRockHints, type HintItem } from "../../shared/hints.ts";
import {
  detectSpecimenPreset, filterSelectedSpecimens, presetSpecimenIds, reconcileSelectedIds,
} from "../../shared/specimenSelection.ts";
import type {
  DifficultySnapshot, DifficultyTier, ImagesManifest, MineralRecord, RewardOutcome, RockRecord, SpecimenRecord, Subject,
} from "../../shared/types.ts";

interface PhotoCandidate { specimen: SpecimenRecord; index: number; url: string; }

function isDataSaverActive(settingEnabled: boolean): boolean {
  if (!settingEnabled) return false;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData || window.innerWidth <= 768);
}

function getTierMaxHints(tier: DifficultyTier, isProvisional: boolean): number {
  if (!isProvisional) return 4;
  return tier === "easy" ? 3 : tier === "medium" ? 1 : 0;
}

export function renderIdentificationView(subject: Subject): HTMLElement {
  const root = el("div", { className: "stack" });
  const titleText = subject === "minerals" ? "Minerals Identification" : "Rocks Identification";

  let tier: DifficultyTier = "medium";
  let specimens: SpecimenRecord[] = [];
  let manifest: ImagesManifest | null = null;
  let difficultyData: DifficultySnapshot | null = null;
  let recentPhotoKeys: string[] = [];
  let consecutiveFailures = 0;
  const photoLoadFailures = new Map<string, number>();
  let current: PhotoCandidate | null = null;
  let nextQueued: PhotoCandidate | null = null;
  let activeChallengeId: string | null = null;
  let photoShownAtMs = 0;
  let hintsForCurrent: HintItem[] = [];
  let hintsRevealedCount = 0;
  let selectedIds: string[] = [];
  let chipScrollTop = 0;
  let skipNextAutofocus = false;
  let answered = false;
  let lastOutcome: {
    outcome: "correct" | "wrong" | "skipped" | "revealed"; guess: string; matchedBy?: string;
    responseMs: number; rewardText: string; rewardBadgeClass: string;
  } | null = null;

  const contentArea = el("div", { className: "stack" }, [el("div", { className: "card" }, ["Loading specimen data..."])]);
  const isProvisional = () => !(difficultyData?.statsAvailable?.[subject]);

  function activePool(): SpecimenRecord[] {
    return filterSelectedSpecimens(specimens, selectedIds);
  }

  function pickCandidate(excludeKey?: string): PhotoCandidate | null {
    const pool = activePool();
    if (pool.length === 0) return null;
    const settings = appStore.getState().settings;
    const failedUrls = appStore.getState().failedPhotoUrls;
    const skipOversized = isDataSaverActive(settings.dataSaverSkipLarge);
    const folderManifestMap = subject === "minerals" ? manifest?.minerals : manifest?.rocks;
    const diffFolders = subject === "minerals" ? difficultyData?.minerals : difficultyData?.rocks;
    const statsReady = !isProvisional();

    const attempts = appStore.getState().attempts.filter((a) => a.subject === subject);
    const accBySpec = new Map<string, { ok: number; total: number }>();
    for (const a of attempts) {
      const cur = accBySpec.get(a.specimenId) || { ok: 0, total: 0 };
      cur.total += 1; if (a.correct) cur.ok += 1;
      accBySpec.set(a.specimenId, cur);
    }

    for (let tries = 0; tries < 80; tries++) {
      let chosenSpec: SpecimenRecord;
      if (!statsReady && accBySpec.size >= 4 && Math.random() < 0.45) {
        const ranked = [...pool].sort((a, b) => {
          const sa = accBySpec.get(a.id), sb = accBySpec.get(b.id);
          const ra = sa ? sa.ok / sa.total : 0.5, rb = sb ? sb.ok / sb.total : 0.5;
          return tier === "hard" ? ra - rb : rb - ra;
        });
        const topSlice = ranked.slice(0, Math.max(5, Math.floor(ranked.length / 3)));
        chosenSpec = topSlice[Math.floor(Math.random() * topSlice.length)];
      } else {
        chosenSpec = pool[Math.floor(Math.random() * pool.length)];
      }

      const fEntry = folderManifestMap?.[chosenSpec.folder];
      const count = fEntry?.declaredCount ?? chosenSpec.count;
      if (count <= 0) continue;

      const missingSet = new Set(fEntry?.missingIndexes || []);
      const oversizedSet = skipOversized ? new Set(fEntry?.oversizedIndexes || []) : new Set<number>();

      let chosenIdx: number | null = null;
      if (statsReady && diffFolders?.[chosenSpec.folder]?.photos) {
        const tierIndexes = Object.entries(diffFolders[chosenSpec.folder].photos)
          .filter(([, stat]) => stat.t === tier)
          .map(([idxStr]) => Number(idxStr))
          .filter((i) => i >= 0 && i < count && !missingSet.has(i) && !oversizedSet.has(i));
        if (tierIndexes.length > 0) chosenIdx = tierIndexes[Math.floor(Math.random() * tierIndexes.length)];
      }
      if (chosenIdx === null) {
        const idx = Math.floor(Math.random() * count);
        if (missingSet.has(idx) || oversizedSet.has(idx)) continue;
        chosenIdx = idx;
      }

      const key = `${chosenSpec.id}:${chosenIdx}`;
      if (key === excludeKey || recentPhotoKeys.includes(key)) continue;
      const url = imageUrl(subject, chosenSpec.folder, chosenIdx);
      if (failedUrls.has(url)) continue;
      return { specimen: chosenSpec, index: chosenIdx, url };
    }

    for (const s of pool) {
      if (s.count <= 0) continue;
      const url = imageUrl(subject, s.folder, 0);
      if (!failedUrls.has(url)) return { specimen: s, index: 0, url };
    }
    return null;
  }

  function preloadNextPhoto(candidate: PhotoCandidate | null): void {
    if (!candidate) return;
    const pre = new Image();
    pre.decoding = "async";
    pre.src = candidate.url;
  }

  function loadQuestion(): void {
    answered = false; lastOutcome = null; hintsRevealedCount = 0; activeChallengeId = null; photoShownAtMs = 0;
    current = nextQueued || pickCandidate();
    if (current) {
      const key = `${current.specimen.id}:${current.index}`;
      recentPhotoKeys = [...recentPhotoKeys.slice(-24), key];
      nextQueued = pickCandidate(key);
      preloadNextPhoto(nextQueued);
      hintsForCurrent = subject === "minerals"
        ? buildMineralHints(current.specimen as MineralRecord)
        : buildRockHints(current.specimen as RockRecord);

      if (appStore.getState().user) {
        issueIdentificationChallenge({ subject, specimenId: current.specimen.id, photoIndex: current.index, difficulty: tier })
          .then((res) => { if (res && current && !answered) activeChallengeId = res.challengeId; })
          .catch(() => {});
      }
    }
    renderQuestion();
  }

  function buildTraitsTable(spec: SpecimenRecord): HTMLElement {
    const pairs: Array<[string, string]> = subject === "minerals"
      ? (() => {
          const m = spec as MineralRecord;
          return [
            ["Aliases", m.aliases.join(", ")], ["Chemical Formula", m.formula], ["Hardness (Mohs)", m.hardness],
            ["Streak", m.streak], ["Cleavage", m.cleavage], ["Specific Gravity", m.specificGravity],
            ["Crystal System", m.crystalSystem], ["Family", m.family], ["Silicate Type", m.silicateType],
            ["Polymorphs", m.polymorphs], ["Uses", m.uses], ["Notes", m.notes],
          ];
        })()
      : (() => {
          const r = spec as RockRecord;
          return [
            ["Aliases", r.aliases.join(", ")], ["Type", r.type], ["Texture", r.texture], ["Grain Size", r.grainSize],
            ["Sorting", r.sorting], ["Rounding", r.rounding], ["Composition", r.composition], ["Protolith", r.protolith],
            ["Environment", r.environment], ["Key Cues", r.keyCues.join("; ")], ["Diagnostic Tests", r.diagnosticTests.join("; ")], ["Notes", r.notes],
          ];
        })();
    return el("table", { className: "trait-table" }, [
      el("tbody", {}, pairs.filter(([, v]) => Boolean(v)).map(([k, v]) => el("tr", {}, [el("th", {}, [k]), el("td", {}, [v])]))),
    ]);
  }

  async function finalizeAnswer(outcome: "correct" | "wrong" | "skipped" | "revealed", guessText: string, matchedBy?: string) {
    if (!current || answered) return;
    answered = true;
    const responseMs = photoShownAtMs > 0 ? Math.max(0, Math.round(performance.now() - photoShownAtMs)) : 0;
    const isCorrect = outcome === "correct";
    const state = appStore.getState();
    playTone(isCorrect ? "correct" : "wrong", state.settings.soundEnabled);

    const attemptId = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID() : `att_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    appStore.recordAttempt({
      clientAttemptId: attemptId, subject, specimenId: current.specimen.id, photoIndex: current.index,
      difficulty: tier, correct: isCorrect, outcome, responseMs, hintsUsed: hintsRevealedCount,
      timestamp: new Date().toISOString(),
    });

    const willCheckServer = isCorrect && Boolean(state.user) && Boolean(activeChallengeId);
    lastOutcome = {
      outcome, guess: guessText, matchedBy, responseMs,
      rewardText: !isCorrect ? "No CapyCoins earned" : !state.user ? "Guest mode (sign in to earn CapyCoins)"
        : willCheckServer ? "Checking CapyCoins reward..." : "Challenge not registered (offline or Supabase unconfigured)",
      rewardBadgeClass: willCheckServer ? "badge-coin" : "badge",
    };
    renderQuestion();

    if (willCheckServer && activeChallengeId) {
      const allowTypo = state.settings.allowTypoTolerance && !(isProvisional() && tier === "hard");
      const res: RewardOutcome = await submitChallengeAnswer({ challengeId: activeChallengeId, answer: guessText, hintsUsed: hintsRevealedCount, allowTypo });
      if (res.status === "paid") {
        playTone("coin", appStore.getState().settings.soundEnabled);
        if (typeof res.newTotalCents === "number") appStore.setProfileBalance(res.newTotalCents);
        const totalAdded = res.addedCents + (res.milestoneAddedCents ?? 0);
        lastOutcome.rewardText = `+${formatCapyCoins(totalAdded)} CapyCoins confirmed!${res.milestoneAddedCents ? ` (incl. +${formatCapyCoins(res.milestoneAddedCents)} milestone!)` : ""}`;
        lastOutcome.rewardBadgeClass = "badge-coin";
      } else if (res.status === "needs_username") {
        lastOutcome.rewardText = "Pick a username in Account to start earning CapyCoins (not retroactive).";
        lastOutcome.rewardBadgeClass = "badge-warn";
      } else if (res.status === "limit_reached") {
        lastOutcome.rewardText = "Daily reward limit reached — keep learning!";
        lastOutcome.rewardBadgeClass = "badge-warn";
      } else if (res.status === "disabled") {
        lastOutcome.rewardText = "Rewards currently paused by admin.";
        lastOutcome.rewardBadgeClass = "badge";
      } else {
        lastOutcome.rewardText = res.message;
        lastOutcome.rewardBadgeClass = "badge";
      }
      renderQuestion();
    }
  }

  function applySelection(nextIds: string[]): void {
    const unchanged = nextIds.length === selectedIds.length && nextIds.every((id) => selectedIds.includes(id));
    if (unchanged) return;
    selectedIds = nextIds;
    const prev = appStore.getState().settings.identificationSelection ?? {};
    appStore.updateSettings({ identificationSelection: { ...prev, [subject]: nextIds } });
    nextQueued = null;
    skipNextAutofocus = true;
    loadQuestion();
  }

  function buildSelectionCard(): HTMLElement {
    const preset = detectSpecimenPreset(subject, specimens, selectedIds);
    const label = subject === "minerals" ? "Minerals to ID" : "Rocks to ID";
    const presetBar = el("div", { className: "tier-bar", role: "group", "aria-label": "Specimen preset" },
      (["all", "regionals"] as const).map((p) => el("button", {
        type: "button", className: `tier-btn${preset === p ? " active" : ""}`,
        "aria-pressed": preset === p ? "true" : "false",
        onClick: () => applySelection(presetSpecimenIds(subject, specimens, p)),
      }, [p === "all" ? "ALL" : "REGIONALS"]))
    );
    const chipRow = el("div", { className: "chip-row", role: "group", "aria-label": `${label} selection` },
      specimens.map((s) => {
        const active = selectedIds.includes(s.id);
        return el("button", {
          type: "button", className: `chip${active ? " active" : ""}`,
          "aria-pressed": active ? "true" : "false",
          onClick: () => {
            if (active && selectedIds.length <= 1) return;
            applySelection(active ? selectedIds.filter((id) => id !== s.id) : [...selectedIds, s.id]);
          },
        }, [s.name]);
      })
    );
    chipRow.scrollTop = chipScrollTop;
    chipRow.addEventListener("scroll", () => { chipScrollTop = chipRow.scrollTop; });
    return el("div", { className: "card stack", style: "gap:0.6rem;" }, [
      el("div", { className: "row", style: "justify-content:space-between;" }, [
        el("strong", {}, [label]),
        el("span", { className: "muted", style: "font-size:0.84rem;" }, [
          `${selectedIds.length} of ${specimens.length} selected${preset === "custom" ? " (Custom)" : ""}`,
        ]),
      ]),
      el("div", { className: "row", style: "justify-content:space-between;" }, [
        presetBar,
        el("span", { className: "muted", style: "font-size:0.82rem;" }, ["Tap chips to add or remove specimens. At least one must stay selected."]),
      ]),
      chipRow,
    ]);
  }

  function renderQuestion(): void {
    const state = appStore.getState();
    const provisional = isProvisional();
    const maxHints = getTierMaxHints(tier, provisional);

    const tierBar = el("div", { className: "tier-bar", role: "group", "aria-label": "Difficulty tier" },
      (["easy", "medium", "hard"] as DifficultyTier[]).map((t) => el("button", {
        type: "button", className: `tier-btn${tier === t ? " active" : ""}`,
        onClick: () => { if (tier !== t) { tier = t; nextQueued = null; loadQuestion(); } },
      }, [t[0].toUpperCase() + t.slice(1)]))
    );

    const headerCard = el("div", { className: "card row", style: "justify-content:space-between;" }, [
      el("div", { className: "stack", style: "gap:0.25rem;" }, [
        el("h1", { style: "margin:0;font-size:1.35rem;" }, [titleText]),
        provisional && state.settings.showProvisionalBadges
          ? el("div", { className: "row" }, [
              el("span", { className: "badge badge-warn" }, ["Provisional Tiers"]),
              el("span", { className: "muted", style: "font-size:0.82rem;" }, ["No measured Firestore stats yet — Easy: 3 hints, Medium: 1 hint, Hard: 0 hints & exact spelling."]),
            ])
          : el("span", { className: "muted", style: "font-size:0.84rem;" }, ["Difficulty tiers derived from smoothed specimen photo accuracy."]),
      ]),
      tierBar,
    ]);

    if (specimens.length > 0 && activePool().length === 0) {
      contentArea.replaceChildren(headerCard, el("div", { className: "card stack" }, [
        el("h2", { style: "margin:0;" }, ["No specimens selected"]),
        el("p", { className: "muted", style: "margin:0;" }, ["Select at least one mineral or rock below to start identifying."]),
      ]), buildSelectionCard());
      return;
    }

    if (consecutiveFailures >= APP_CONFIG.consecutiveFailureLimit || !current) {
      contentArea.replaceChildren(headerCard, el("div", { className: "card stack" }, [
        el("h2", { style: "margin:0;" }, ["Photos unavailable right now"]),
        el("p", { className: "muted", style: "margin:0;" }, ["Could not load specimen photos from scioly.rocks after repeated tries. No attempts were recorded. Keep studying offline with flashcards."]),
        el("div", { className: "row" }, [
          el("button", { type: "button", className: "btn btn-primary", onClick: () => navigateTo("flashcards") }, ["Go to Flashcards"]),
          el("button", { type: "button", className: "btn", onClick: () => { consecutiveFailures = 0; photoLoadFailures.clear(); appStore.clearFailedPhotoUrls(); nextQueued = null; loadQuestion(); } }, ["Retry Photos"]),
        ]),
      ]), ...(specimens.length > 0 ? [buildSelectionCard()] : []));
      return;
    }

    const active = current;
    const frame = el("div", { className: "specimen-frame" }, [el("span", { className: "muted" }, ["Loading specimen photo..."])]);
    // Attach handlers BEFORE setting src: a cached/preloaded photo can
    // complete before listeners registered after src is set would see it.
    const img = el("img", { alt: `Mystery ${subject === "minerals" ? "mineral" : "rock"} specimen photo`, decoding: "async", loading: "eager" }) as HTMLImageElement;
    img.style.display = "none";
    let settled = false;
    const onLoad = () => {
      if (settled) return; settled = true;
      consecutiveFailures = 0; photoLoadFailures.delete(active.url);
      img.style.display = "block"; frame.replaceChildren(img);
      if (photoShownAtMs === 0) photoShownAtMs = performance.now();
    };
    const onError = () => {
      if (settled) return;
      const failures = (photoLoadFailures.get(active.url) ?? 0) + 1;
      photoLoadFailures.set(active.url, failures);
      if (failures === 1) {
        // Transient failure (or www.scioly.rocks hiccup): retry this same
        // photo once on the apex host before giving up on it.
        settled = false;
        img.src = imageFallbackUrl(subject, active.specimen.folder, active.index);
        return;
      }
      if (failures === 2) {
        // Apex also failed: one last try on the primary URL (fresh fetch).
        settled = false;
        img.src = active.url;
        return;
      }
      settled = true;
      appStore.markPhotoFailed(active.url);
      consecutiveFailures += 1;
      if (consecutiveFailures >= APP_CONFIG.consecutiveFailureLimit) renderQuestion();
      else { nextQueued = null; loadQuestion(); }
    };
    img.addEventListener("load", onLoad);
    img.addEventListener("error", onError);
    frame.appendChild(img);
    img.src = active.url;
    // Cached-image race: if the load already finished synchronously, the
    // event may not (re)fire — treat a complete image explicitly.
    if (img.complete) {
      if (img.naturalWidth > 0) onLoad();
      else onError();
    }

    const questionCard = el("div", { className: "card stack" }, [frame]);
    if (hintsRevealedCount > 0) {
      questionCard.appendChild(el("div", { className: "hint-list" },
        hintsForCurrent.slice(0, hintsRevealedCount).map((h) => el("div", { className: "hint-item" }, [el("strong", {}, [`${h.label}: `]), h.value]))
      ));
    }

    if (!answered) {
      const guessInput = el("input", { className: "input", type: "text", placeholder: `Type ${subject === "minerals" ? "mineral" : "rock"} name...`, autocomplete: "off", spellcheck: "false", "aria-label": "Specimen name guess" }) as HTMLInputElement;
      const allowTypoNow = state.settings.allowTypoTolerance && !(provisional && tier === "hard");
      const canHint = hintsRevealedCount < Math.min(maxHints, hintsForCurrent.length);
      questionCard.appendChild(el("form", {
        className: "stack",
        onSubmit: (ev: Event) => {
          ev.preventDefault();
          const val = guessInput.value.trim();
          if (!val) return;
          const match = matchSpecimenGuess(val, active.specimen, { allowTypo: allowTypoNow });
          finalizeAnswer(match.correct ? "correct" : "wrong", val, match.matchedBy);
        },
      }, [
        guessInput,
        el("div", { className: "row" }, [
          el("button", { type: "submit", className: "btn btn-primary" }, ["Submit Answer"]),
          el("button", { type: "button", className: "btn", disabled: !canHint, onClick: () => { if (canHint) { hintsRevealedCount += 1; renderQuestion(); } } }, [
            maxHints === 0 ? "No Hints on Hard" : canHint ? `Hint (${hintsRevealedCount}/${Math.min(maxHints, hintsForCurrent.length)})` : "No More Hints",
          ]),
          el("button", { type: "button", className: "btn", onClick: () => finalizeAnswer("revealed", "") }, ["Reveal"]),
          el("button", { type: "button", className: "btn", onClick: () => finalizeAnswer("skipped", "") }, ["Skip"]),
        ]),
      ]));
      if (state.settings.autoFocusInput && !skipNextAutofocus) queueMicrotask(() => guessInput.focus());
      skipNextAutofocus = false;
    } else if (lastOutcome) {
      const bannerClass = lastOutcome.outcome === "correct" ? "badge-success" : lastOutcome.outcome === "wrong" ? "badge-danger" : "badge";
      const heading = lastOutcome.outcome === "correct"
        ? `Correct! ${active.specimen.name}${lastOutcome.matchedBy === "typo" ? " (accepted minor typo)" : lastOutcome.matchedBy === "alias" ? " (accepted alias)" : ""}`
        : lastOutcome.outcome === "wrong" ? `Not quite — this is ${active.specimen.name}`
        : `${lastOutcome.outcome === "skipped" ? "Skipped" : "Revealed"} — ${active.specimen.name}`;
      const nextBtn = el("button", { type: "button", className: "btn btn-primary", onClick: () => loadQuestion() }, ["Next Specimen →"]);
      questionCard.appendChild(el("div", { className: "stack" }, [
        el("div", { className: "row", style: "justify-content:space-between;" }, [
          el("div", { className: "row" }, [el("span", { className: `badge ${bannerClass}` }, [lastOutcome.outcome.toUpperCase()]), el("strong", { style: "font-size:1.1rem;" }, [heading])]),
          nextBtn,
        ]),
        el("div", { className: "row" }, [
          el("span", { className: "badge" }, [`Time: ${(lastOutcome.responseMs / 1000).toFixed(1)}s`]),
          el("span", { className: "badge" }, [`Photo #${active.index}`]),
          el("span", { className: `badge ${lastOutcome.rewardBadgeClass}` }, [lastOutcome.rewardText]),
        ]),
        buildTraitsTable(active.specimen),
      ]));
      queueMicrotask(() => nextBtn.focus());
    }
    contentArea.replaceChildren(headerCard, questionCard, buildSelectionCard());
  }

  root.appendChild(contentArea);
  Promise.all([subject === "minerals" ? loadMinerals(false) : loadRocks(), loadImagesManifest(), loadDifficultySnapshot()])
    .then(([list, imgManifest, diffSnap]) => {
      specimens = list; manifest = imgManifest; difficultyData = diffSnap;
      selectedIds = reconcileSelectedIds(specimens, appStore.getState().settings.identificationSelection?.[subject] ?? null);
      loadQuestion();
    })
    .catch((err) => { contentArea.replaceChildren(el("div", { className: "card" }, [`Could not load specimen dataset: ${String(err)}`])); });
  return root;
}
