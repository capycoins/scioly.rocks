export type Subject = "minerals" | "rocks";
export type DifficultyTier = "easy" | "medium" | "hard";
export type FlashcardFormat = "specimen_to_trait" | "trait_to_specimen" | "reverse_recall" | "multiple_choice";
export type FlashcardGrading = "numeric" | "controlled_list" | "alias_match" | "specimen_set" | "multiple_choice" | "self_rate";
export type FsrsRating = 1 | 2 | 3 | 4;

export interface NumericRange { min: number; max: number; mid: number; }

export interface MineralRecord {
  id: string; name: string; folder: string; aliases: string[]; count: number;
  official: boolean; status: "official" | "additional_source_record"; excludedByDefault: boolean;
  formula: string; hardness: string; hardnessParsed: NumericRange | null;
  streak: string; cleavage: string; specificGravity: string; specificGravityParsed: NumericRange | null;
  crystalSystem: string; family: string; silicateType: string; polymorphs: string;
  uses: string; notes: string; typoSafeForms: string[];
}

export interface RockRecord {
  id: string; name: string; slug: string; folder: string; aliases: string[]; count: number;
  official: boolean; status: "official" | "additional_source_record"; excludedByDefault: boolean;
  type: string; topClass: string; texture: string; grainSize: string; sorting: string; rounding: string;
  composition: string; protolith: string; environment: string;
  keyCues: string[]; diagnosticTests: string[]; notes: string; typoSafeForms: string[];
}

export type SpecimenRecord = MineralRecord | RockRecord;

export interface FlashcardRecord {
  id: string; subject: Subject; specimenId: string; specimenIds?: string[]; specimenName: string;
  trait: string; traitLabel: string; format: FlashcardFormat; grading: FlashcardGrading; serverGradable: boolean;
  prompt: string; answerDisplay: string; acceptedValues?: string[]; acceptedSpecimenIds?: string[];
  options?: string[]; correctIndex?: number; matchingSetIds?: string[];
  numericRange?: NumericRange | null; numericTolerance?: number | null;
}

export interface FolderManifestEntry {
  declaredCount: number; verifiedCount: number | null;
  missingIndexes: number[]; oversizedIndexes: number[]; official: boolean;
}

export interface ImagesManifest {
  status: string; note: string; oversizedThresholdBytes: number; verifiedAt: string | null;
  totals: { officialMineralsDeclared: number; additionalMineralsDeclared: number; officialRocksDeclared: number; verified: number | null; };
  minerals: Record<string, FolderManifestEntry>;
  rocks: Record<string, FolderManifestEntry>;
}

export interface DifficultyPhotoStat { t: DifficultyTier; }

export interface DifficultySnapshot {
  status: string; fetchedAt: string | null; statsAvailable: { minerals: boolean; rocks: boolean };
  method: { smoothing: string; priorStrength: number; minAttemptsForPhoto: number; tierStrategy: string; coldStartFallback: string; };
  coverage: {
    minerals: { documents: number; officialImagesCovered: number; nonOfficialDocuments: number };
    rocks: { documents: number; officialImagesCovered: number; nonOfficialDocuments: number };
  };
  minerals: Record<string, { specimenErrorRate: number; photos: Record<string, DifficultyPhotoStat> }>;
  rocks: Record<string, { specimenErrorRate: number; photos: Record<string, DifficultyPhotoStat> }>;
}

export interface MatchResult {
  correct: boolean; matchedBy: "exact" | "alias" | "parenthetical" | "typo" | "none"; matchedForm?: string;
}

export interface FsrsCardState {
  cardId: string; stability: number; difficulty: number; elapsedDays: number; scheduledDays: number;
  reps: number; lapses: number; state: "new" | "learning" | "review" | "relearning";
  dueAt: string; lastReviewedAt: string | null;
}

export interface UserSettings {
  theme: "system" | "light" | "dark"; soundEnabled: boolean; reducedMotion: "system" | "on" | "off";
  allowTypoTolerance: boolean; autoFocusInput: boolean; dataSaverSkipLarge: boolean;
  flashcardFormats: FlashcardFormat[]; flashcardDailyGoal: number; showProvisionalBadges: boolean;
  /** Per-subject Identification specimen ids; null/undefined means "all specimens". */
  identificationSelection?: Partial<Record<Subject, string[] | null>>;
}

export interface IdentificationAttempt {
  clientAttemptId: string; subject: Subject; specimenId: string; photoIndex: number;
  difficulty: DifficultyTier; correct: boolean; outcome: "correct" | "wrong" | "skipped" | "revealed";
  responseMs: number; hintsUsed: number; timestamp: string;
}

export interface RewardOutcome {
  status: "disabled" | "paid" | "already_paid" | "needs_username" | "limit_reached" | "cooldown" | "too_fast" | "not_rewarded" | "error";
  addedCents: number; newTotalCents?: number; milestoneAddedCents?: number; message: string;
}
