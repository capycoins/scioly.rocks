import type { MatchResult, SpecimenRecord } from "./types.ts";

const PROTECTED_SUFFIXES = ["ite", "ide", "ate", "ine", "ene", "ose", "oid", "stone", "schist"];

export function normalizeAnswer(input: string): string {
  return String(input ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function expandParentheticals(name: string): string[] {
  const out = [name];
  const m = String(name).match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (m) {
    const outer = m[1].trim();
    const inner = m[2].trim();
    if (outer) out.push(outer);
    if (inner) out.push(inner);
  }
  return out;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  if (a.length < b.length) { const tmp = a; a = b; b = tmp; }
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr.push(Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost));
    }
    prev = curr;
  }
  return prev[b.length];
}

function differsOnlyByProtectedSuffix(guess: string, target: string): boolean {
  for (const s1 of PROTECTED_SUFFIXES) {
    if (!target.endsWith(s1)) continue;
    const stemT = target.slice(0, -s1.length);
    for (const s2 of PROTECTED_SUFFIXES) {
      if (s1 === s2 || !guess.endsWith(s2)) continue;
      if (guess.slice(0, -s2.length) === stemT) return true;
    }
  }
  return false;
}

export function matchSpecimenGuess(
  guess: string,
  target: SpecimenRecord,
  options: { allowTypo?: boolean } = {}
): MatchResult {
  const allowTypo = options.allowTypo ?? true;
  const normGuess = normalizeAnswer(guess);
  if (!normGuess) return { correct: false, matchedBy: "none" };

  if (normGuess === normalizeAnswer(target.name)) {
    return { correct: true, matchedBy: "exact", matchedForm: target.name };
  }
  for (const part of expandParentheticals(target.name).slice(1)) {
    if (normGuess === normalizeAnswer(part)) {
      return { correct: true, matchedBy: "parenthetical", matchedForm: part };
    }
  }
  for (const alias of target.aliases || []) {
    for (const variant of expandParentheticals(alias)) {
      if (normGuess === normalizeAnswer(variant)) {
        return { correct: true, matchedBy: "alias", matchedForm: alias };
      }
    }
  }
  if (allowTypo && normGuess.length >= 6 && Array.isArray(target.typoSafeForms)) {
    for (const safeNorm of target.typoSafeForms) {
      if (safeNorm.length < 6) continue;
      if (differsOnlyByProtectedSuffix(normGuess, safeNorm)) continue;
      if (levenshtein(normGuess, safeNorm) <= 1) {
        return { correct: true, matchedBy: "typo", matchedForm: target.name };
      }
    }
  }
  return { correct: false, matchedBy: "none" };
}
