import type {
  DifficultySnapshot, FlashcardRecord, ImagesManifest, MineralRecord, RockRecord, Subject,
} from "../../shared/types.ts";

let mineralsCache: MineralRecord[] | null = null;
let rocksCache: RockRecord[] | null = null;
let imagesCache: ImagesManifest | null = null;
let difficultyCache: DifficultySnapshot | null = null;
let mineralCardsCache: FlashcardRecord[] | null = null;
let rockCardsCache: FlashcardRecord[] | null = null;

export async function loadMinerals(includeAdditional = false): Promise<MineralRecord[]> {
  if (!mineralsCache) mineralsCache = (await import("../../data/minerals.json")).default as MineralRecord[];
  return includeAdditional ? mineralsCache : mineralsCache.filter((m) => m.official && !m.excludedByDefault);
}

export async function loadRocks(): Promise<RockRecord[]> {
  if (!rocksCache) rocksCache = (await import("../../data/rocks.json")).default as RockRecord[];
  return rocksCache.filter((r) => r.official && !r.excludedByDefault);
}

export async function loadImagesManifest(): Promise<ImagesManifest> {
  if (!imagesCache) imagesCache = (await import("../../data/images.json")).default as ImagesManifest;
  return imagesCache;
}

export async function loadDifficultySnapshot(): Promise<DifficultySnapshot> {
  if (!difficultyCache) difficultyCache = (await import("../../data/difficulty.json")).default as DifficultySnapshot;
  return difficultyCache;
}

export async function loadFlashcards(subject: Subject | "all"): Promise<FlashcardRecord[]> {
  const out: FlashcardRecord[] = [];
  if (subject === "minerals" || subject === "all") {
    if (!mineralCardsCache) mineralCardsCache = (await import("../../data/flashcards-minerals.json")).default as FlashcardRecord[];
    out.push(...mineralCardsCache);
  }
  if (subject === "rocks" || subject === "all") {
    if (!rockCardsCache) rockCardsCache = (await import("../../data/flashcards-rocks.json")).default as FlashcardRecord[];
    out.push(...rockCardsCache);
  }
  return out;
}
