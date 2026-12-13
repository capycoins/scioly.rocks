import { el } from "../lib/dom.ts";
import { resetSciolyLocalData } from "../lib/storage.ts";
import { appStore } from "../state/appState.ts";
import type { FlashcardFormat } from "../../shared/types.ts";

const ALL_FORMATS: Array<{ id: FlashcardFormat; label: string }> = [
  { id: "specimen_to_trait", label: "Specimen → Trait" },
  { id: "trait_to_specimen", label: "Trait → Specimen" },
  { id: "reverse_recall", label: "Reverse Recall (Protoliths & Aliases)" },
  { id: "multiple_choice", label: "Multiple Choice" },
];

export function renderSettingsView(): HTMLElement {
  const s = appStore.getState().settings;
  const formatBoxes = ALL_FORMATS.map((f) => {
    const box = el("input", {
      type: "checkbox", checked: s.flashcardFormats.includes(f.id),
      onChange: (ev: Event) => {
        const checked = (ev.target as HTMLInputElement).checked;
        const cur = appStore.getState().settings.flashcardFormats;
        const next = checked ? [...new Set([...cur, f.id])] : cur.filter((x) => x !== f.id);
        if (next.length > 0) appStore.updateSettings({ flashcardFormats: next });
        else (ev.target as HTMLInputElement).checked = true;
      },
    });
    return el("label", { className: "row", style: "cursor:pointer;" }, [box, f.label]);
  });

  return el("div", { className: "stack" }, [
    el("div", { className: "card stack" }, [
      el("h1", { style: "margin:0;font-size:1.35rem;" }, ["Settings"]),
      el("p", { className: "muted", style: "margin:0;font-size:0.88rem;" }, ["Stored under scioly_v1:* and synced to your account when signed in."]),
      el("div", { className: "grid-2" }, [
        el("label", { className: "stack", style: "gap:0.35rem;" }, [
          el("strong", {}, ["Theme"]),
          el("select", { className: "select", onChange: (ev: Event) => appStore.updateSettings({ theme: (ev.target as HTMLSelectElement).value as "system" | "light" | "dark" }) }, [
            el("option", { value: "system", selected: s.theme === "system" }, ["System default"]),
            el("option", { value: "light", selected: s.theme === "light" }, ["Light (Calm Sage)"]),
            el("option", { value: "dark", selected: s.theme === "dark" }, ["Dark (Deep Slate)"]),
          ]),
        ]),
        el("label", { className: "stack", style: "gap:0.35rem;" }, [
          el("strong", {}, ["Reduced Motion"]),
          el("select", { className: "select", onChange: (ev: Event) => appStore.updateSettings({ reducedMotion: (ev.target as HTMLSelectElement).value as "system" | "on" | "off" }) }, [
            el("option", { value: "system", selected: s.reducedMotion === "system" }, ["Follow OS preference"]),
            el("option", { value: "on", selected: s.reducedMotion === "on" }, ["Always reduce motion"]),
            el("option", { value: "off", selected: s.reducedMotion === "off" }, ["Standard transitions"]),
          ]),
        ]),
      ]),
      el("label", { className: "row", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: s.soundEnabled, onChange: (ev: Event) => appStore.updateSettings({ soundEnabled: (ev.target as HTMLInputElement).checked }) }),
        "Play subtle audio feedback on answers and confirmed CapyCoins",
      ]),
    ]),
    el("div", { className: "card stack" }, [
      el("h2", { style: "margin:0;font-size:1.1rem;" }, ["Identification Preferences"]),
      el("label", { className: "row", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: s.allowTypoTolerance, onChange: (ev: Event) => appStore.updateSettings({ allowTypoTolerance: (ev.target as HTMLInputElement).checked }) }),
        "Allow conservative 1-letter typo tolerance on unambiguous names (≥ 6 letters; disabled on Provisional Hard)",
      ]),
      el("label", { className: "row", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: s.autoFocusInput, onChange: (ev: Event) => appStore.updateSettings({ autoFocusInput: (ev.target as HTMLInputElement).checked }) }),
        "Automatically focus the answer input on each new specimen",
      ]),
      el("label", { className: "row", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: s.dataSaverSkipLarge, onChange: (ev: Event) => appStore.updateSettings({ dataSaverSkipLarge: (ev.target as HTMLInputElement).checked }) }),
        "Skip flagged >500 KB specimen photos on mobile or Data-Saver connections",
      ]),
      el("label", { className: "row", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: s.showProvisionalBadges, onChange: (ev: Event) => appStore.updateSettings({ showProvisionalBadges: (ev.target as HTMLInputElement).checked }) }),
        "Show explanation banner when difficulty tiers are provisional",
      ]),
    ]),
    el("div", { className: "card stack" }, [
      el("h2", { style: "margin:0;font-size:1.1rem;" }, ["Flashcard Preferences"]),
      el("div", { className: "stack", style: "gap:0.4rem;" }, [el("strong", {}, ["Enabled Card Formats (at least one required)"]), ...formatBoxes]),
      el("label", { className: "stack", style: "gap:0.35rem;max-width:240px;" }, [
        el("strong", {}, ["Daily Flashcard Goal"]),
        el("input", {
          className: "input", type: "number", min: "5", max: "200", value: String(s.flashcardDailyGoal),
          onChange: (ev: Event) => appStore.updateSettings({ flashcardDailyGoal: Math.min(200, Math.max(5, Number((ev.target as HTMLInputElement).value) || 20)) }),
        }),
      ]),
    ]),
    el("div", { className: "card stack" }, [
      el("h2", { style: "margin:0;font-size:1.1rem;" }, ["Local Browser Storage"]),
      el("p", { className: "muted", style: "margin:0;font-size:0.86rem;" }, ["Clears only scioly_v1:* keys created by this app. Your main CapyCoins wallet and Supabase session are untouched."]),
      el("div", {}, [el("button", { type: "button", className: "btn btn-danger btn-sm", onClick: () => { resetSciolyLocalData(); window.location.reload(); } }, ["Clear SciOly Local Cache & Reload"])]),
    ]),
  ]);
}
