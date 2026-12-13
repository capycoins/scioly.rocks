import { expandParentheticals, normalizeAnswer } from "./answerMatcher.ts";
import type { MineralRecord, RockRecord } from "./types.ts";

export interface HintItem { field: string; label: string; value: string; }

export function containsMohsAnchor(text: string): boolean {
  return String(text ?? "").toLowerCase().includes("defines mohs hardness");
}

export function leaksAnswer(hintValue: string, specimenName: string, aliases: string[]): boolean {
  if (!hintValue || !hintValue.trim()) return true;
  if (containsMohsAnchor(hintValue)) return true;
  const normHint = normalizeAnswer(hintValue);
  if (!normHint) return true;
  const forbidden = new Set<string>();
  for (const raw of [specimenName, ...(aliases || [])]) {
    for (const variant of expandParentheticals(raw)) {
      const n = normalizeAnswer(variant);
      if (n.length >= 3) forbidden.add(n);
    }
  }
  for (const term of forbidden) {
    if (normHint.includes(term)) return true;
  }
  return false;
}

export function buildMineralHints(mineral: MineralRecord): HintItem[] {
  const candidates = [
    { field: "family", label: "Mineral Family", value: mineral.family },
    { field: "streak", label: "Streak", value: mineral.streak },
    { field: "crystalSystem", label: "Crystal System", value: mineral.crystalSystem },
    { field: "uses", label: "Uses", value: mineral.uses },
  ];
  return candidates.filter((h) => h.value.trim() !== "" && !leaksAnswer(h.value, mineral.name, mineral.aliases));
}

export function buildRockHints(rock: RockRecord): HintItem[] {
  const candidates = [
    { field: "topClass", label: "Rock Class", value: rock.topClass },
    { field: "texture", label: "Texture", value: rock.texture },
    { field: "grainSize", label: "Grain Size", value: rock.grainSize },
    { field: "environment", label: "Formation Environment", value: rock.environment },
  ];
  return candidates.filter((h) => h.value.trim() !== "" && !leaksAnswer(h.value, rock.name, rock.aliases));
}
