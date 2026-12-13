import { matchSpecimenGuess, normalizeAnswer } from "./answerMatcher.ts";
import type { FlashcardRecord, SpecimenRecord } from "./types.ts";

export interface FlashcardGradeResult { correct: boolean; reason: string; }

function parseTypedNumberOrRange(input: string): { lo: number; hi: number } | null {
  const cleaned = String(input ?? "").trim().replace(/[≈~]/g, "").replace(/[–—]/g, "-");
  const m = cleaned.match(/^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  let lo = Number(m[1]);
  let hi = m[2] !== undefined ? Number(m[2]) : lo;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  if (hi < lo) { const tmp = lo; lo = hi; hi = tmp; }
  return { lo, hi };
}

export function gradeFlashcardResponse(
  card: FlashcardRecord,
  userResponse: string | number,
  allSpecimensInSubject: SpecimenRecord[],
  options: { allowTypo?: boolean } = {}
): FlashcardGradeResult {
  if (!card.serverGradable || card.grading === "self_rate") {
    return { correct: false, reason: "Self-rated card cannot be auto-graded." };
  }
  if (card.grading === "multiple_choice") {
    const opts = card.options || [];
    if (typeof userResponse === "number") {
      const ok = userResponse === card.correctIndex;
      return { correct: ok, reason: ok ? "Correct option selected." : "Incorrect option." };
    }
    const idx = Number(userResponse);
    if (Number.isInteger(idx) && String(idx) === String(userResponse).trim()) {
      const ok = idx === card.correctIndex;
      return { correct: ok, reason: ok ? "Correct option selected." : "Incorrect option." };
    }
    const normResp = normalizeAnswer(String(userResponse));
    const expected = card.correctIndex !== undefined ? opts[card.correctIndex] : "";
    const ok = normResp !== "" && normResp === normalizeAnswer(expected);
    return { correct: ok, reason: ok ? "Correct option." : "Incorrect option." };
  }
  const rawText = String(userResponse ?? "").trim();
  if (!rawText) return { correct: false, reason: "Empty response." };

  if (card.grading === "numeric" && card.numericRange) {
    const parsed = parseTypedNumberOrRange(rawText);
    if (!parsed) return { correct: false, reason: "Enter a numeric value or range (e.g., 7 or 6-6.5)." };
    const { min, max } = card.numericRange;
    const tol = card.numericTolerance ?? 0;
    if (parsed.lo === parsed.hi) {
      const x = parsed.lo;
      const ok = min === max ? Math.abs(x - min) <= tol + 1e-9 : x >= min - 1e-9 && x <= max + 1e-9;
      return { correct: ok, reason: ok ? "Within accepted numeric range." : `Expected ${card.answerDisplay}.` };
    }
    const ok = Math.abs(parsed.lo - min) <= tol + 1e-9 && Math.abs(parsed.hi - max) <= tol + 1e-9;
    return { correct: ok, reason: ok ? "Range matches." : `Expected ${card.answerDisplay}.` };
  }

  if (card.grading === "controlled_list") {
    const normResp = normalizeAnswer(rawText);
    for (const val of card.acceptedValues || [card.answerDisplay]) {
      if (normResp === normalizeAnswer(val)) return { correct: true, reason: "Matched trait value." };
      if (card.trait === "protolith" && val.toLowerCase().includes(" or ")) {
        const parts = val.split(/\s+or\s+/i).map((p) => p.trim()).filter(Boolean);
        if (parts.some((p) => normalizeAnswer(p) === normResp)) {
          return { correct: true, reason: "Matched one of the valid parent rocks." };
        }
      }
    }
    return { correct: false, reason: `Expected: ${card.answerDisplay}` };
  }

  if (card.grading === "alias_match") {
    const normResp = normalizeAnswer(rawText);
    const ok = (card.acceptedValues || []).some((a) => normalizeAnswer(a) === normResp);
    return { correct: ok, reason: ok ? "Matched alias." : `Expected: ${card.answerDisplay}` };
  }

  if (card.grading === "specimen_set") {
    const validIds = new Set(card.acceptedSpecimenIds || []);
    for (const candidate of allSpecimensInSubject) {
      if (!validIds.has(candidate.id)) continue;
      if (matchSpecimenGuess(rawText, candidate, { allowTypo: options.allowTypo ?? true }).correct) {
        return { correct: true, reason: `Matched ${candidate.name}.` };
      }
    }
    return { correct: false, reason: `Accepted: ${card.answerDisplay}` };
  }

  return { correct: false, reason: "Unsupported grading mode." };
}
