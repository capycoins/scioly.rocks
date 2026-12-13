import { el } from "../lib/dom.ts";
import { appStore } from "../state/appState.ts";
import { isCardDue } from "../../shared/fsrs.ts";

export function renderProgressView(): HTMLElement {
  const { attempts, cardStates } = appStore.getState();
  const cardList = Object.values(cardStates);

  const bySpec = new Map<string, { subject: string; ok: number; total: number; totalMs: number; photos: Set<number> }>();
  for (const a of attempts) {
    const key = `${a.subject}:${a.specimenId}`;
    const cur = bySpec.get(key) || { subject: a.subject, ok: 0, total: 0, totalMs: 0, photos: new Set<number>() };
    cur.total += 1; if (a.correct) cur.ok += 1; cur.totalMs += a.responseMs; cur.photos.add(a.photoIndex);
    bySpec.set(key, cur);
  }

  const byTrait = new Map<string, { count: number; mastered: number; lapses: number }>();
  for (const c of cardList) {
    const parts = c.cardId.split(":");
    const trait = (parts[0] === "A" || parts[0] === "D") ? (parts[3] || "trait") : (parts[2] || "trait");
    const cur = byTrait.get(trait) || { count: 0, mastered: 0, lapses: 0 };
    cur.count += 1; if (c.scheduledDays >= 7) cur.mastered += 1; cur.lapses += c.lapses;
    byTrait.set(trait, cur);
  }

  const specRows = [...bySpec.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 30);
  const traitRows = [...byTrait.entries()].sort((a, b) => b[1].count - a[1].count);

  return el("div", { className: "stack" }, [
    el("div", { className: "card stack" }, [
      el("h1", { style: "margin:0;font-size:1.35rem;" }, ["Study Progress"]),
      el("div", { className: "grid-3" }, [
        el("div", {}, [el("span", { className: "muted" }, ["ID Attempts"]), el("div", { className: "stat-value" }, [String(attempts.length)])]),
        el("div", {}, [el("span", { className: "muted" }, ["Unique Specimens"]), el("div", { className: "stat-value" }, [String(bySpec.size)])]),
        el("div", {}, [el("span", { className: "muted" }, ["Due Flashcards"]), el("div", { className: "stat-value" }, [String(cardList.filter((c) => isCardDue(c)).length)])]),
      ]),
    ]),
    el("div", { className: "card stack" }, [
      el("h2", { style: "margin:0;font-size:1.1rem;" }, ["Per-Specimen Identification Stats"]),
      specRows.length === 0 ? el("p", { className: "muted", style: "margin:0;" }, ["No identification attempts recorded yet."])
        : el("table", { className: "trait-table" }, [
            el("thead", {}, [el("tr", {}, [el("th", {}, ["Specimen"]), el("th", {}, ["Subject"]), el("th", {}, ["Accuracy"]), el("th", {}, ["Photos"]), el("th", {}, ["Avg Time"])])]),
            el("tbody", {}, specRows.map(([k, st]) => el("tr", {}, [
              el("td", {}, [k.split(":")[1]]), el("td", {}, [st.subject]),
              el("td", {}, [`${st.ok}/${st.total} (${Math.round((st.ok / st.total) * 100)}%)`]),
              el("td", {}, [String(st.photos.size)]), el("td", {}, [`${(st.totalMs / Math.max(1, st.total) / 1000).toFixed(1)}s`]),
            ]))),
          ]),
    ]),
    el("div", { className: "card stack" }, [
      el("h2", { style: "margin:0;font-size:1.1rem;" }, ["Per-Trait Flashcard Mastery"]),
      traitRows.length === 0 ? el("p", { className: "muted", style: "margin:0;" }, ["No flashcard reviews recorded yet."])
        : el("table", { className: "trait-table" }, [
            el("thead", {}, [el("tr", {}, [el("th", {}, ["Trait"]), el("th", {}, ["Cards Studied"]), el("th", {}, ["Interval ≥ 7d"]), el("th", {}, ["Lapses"])])]),
            el("tbody", {}, traitRows.map(([t, st]) => el("tr", {}, [el("td", {}, [t]), el("td", {}, [String(st.count)]), el("td", {}, [String(st.mastered)]), el("td", {}, [String(st.lapses)])]))),
          ]),
    ]),
  ]);
}
