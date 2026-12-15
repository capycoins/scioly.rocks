import type { Subject } from "./types.ts";

/**
 * Specimen selection for Identification quizzes.
 *
 * "all" is every official specimen in the dataset (85 minerals / 44 rocks).
 * "regionals" is the smaller competition list from INFO.txt
 * (59 minerals / 36 rocks), matched by specimen name because several
 * specimen ids differ from their display names (e.g. "Tiger's Eye" -> "TigersEye").
 */
export type SpecimenPreset = "all" | "regionals" | "custom";
export type SpecimenPresetId = Exclude<SpecimenPreset, "custom">;

export const REGIONALS_MINERAL_NAMES: readonly string[] = [
  "Agate", "Alabaster", "Albite", "Almandine", "Amazonite", "Amethyst", "Aragonite",
  "Augite", "Aventurine", "Azurite", "Barite", "Beryl", "Biotite", "Calcite",
  "Celestite", "Chalcedony", "Chalcopyrite", "Citrine", "Copper", "Corundum",
  "Diamond", "Dolomite", "Epidote", "Fluorapatite", "Fluorite", "Galena",
  "Goethite", "Gold", "Graphite", "Grossular", "Halite", "Hematite", "Hornblende",
  "Kaolinite", "Kyanite", "Labradorite", "Limonite", "Magnetite", "Malachite",
  "Milky Quartz", "Muscovite", "Olivine", "Opal", "Orthoclase", "Pyrite",
  "Rock Crystal", "Rose Quartz", "Satin Spar", "Selenite", "Silver", "Sodalite",
  "Sphalerite", "Staurolite", "Sulfur", "Talc", "Tiger's Eye", "Topaz",
  "Tourmaline", "Ulexite",
];

export const REGIONALS_ROCK_NAMES: readonly string[] = [
  "Andesite", "Anthracite", "Arkose", "Banded Iron Formation", "Basalt",
  "Bauxite", "Bituminous", "Breccia", "Chalk", "Chert", "Conglomerate",
  "Coquina", "Diatomite", "Diorite", "Dolostone", "Fossil Limestone", "Gabbro",
  "Garnet Schist", "Gneiss", "Granite", "Lignite", "Marble", "Mica Schist",
  "Obsidian", "Oolitic Limestone", "Pegmatite", "Peridotite", "Phyllite",
  "Pumice", "Quartz Sandstone", "Quartzite", "Rhyolite", "Scoria", "Shale",
  "Slate", "Travertine",
];

export function regionalsNames(subject: Subject): readonly string[] {
  return subject === "minerals" ? REGIONALS_MINERAL_NAMES : REGIONALS_ROCK_NAMES;
}

export function presetSpecimenIds<T extends { id: string; name: string }>(
  subject: Subject,
  specimens: readonly T[],
  preset: SpecimenPresetId,
): string[] {
  if (preset === "all") return specimens.map((s) => s.id);
  const names = new Set(regionalsNames(subject));
  return specimens.filter((s) => names.has(s.name)).map((s) => s.id);
}

export function detectSpecimenPreset<T extends { id: string; name: string }>(
  subject: Subject,
  specimens: readonly T[],
  selectedIds: readonly string[] | null | undefined,
): SpecimenPreset {
  const selected = new Set(reconcileSelectedIds(specimens, selectedIds));
  if (setsEqual(selected, new Set(presetSpecimenIds(subject, specimens, "all")))) return "all";
  if (setsEqual(selected, new Set(presetSpecimenIds(subject, specimens, "regionals")))) return "regionals";
  return "custom";
}

/**
 * Resolve a stored selection against the current dataset: a null/undefined
 * selection means "all" (backwards compatible with settings saved before
 * this feature existed), unknown ids are pruned, and an empty result falls
 * back to "all" so the quiz pool is never empty.
 */
export function reconcileSelectedIds<T extends { id: string }>(
  specimens: readonly T[],
  selectedIds: readonly string[] | null | undefined,
): string[] {
  const allIds = specimens.map((s) => s.id);
  if (selectedIds === null || selectedIds === undefined) return allIds;
  const wanted = new Set(selectedIds);
  const kept = allIds.filter((id) => wanted.has(id));
  return kept.length > 0 ? kept : allIds;
}

export function filterSelectedSpecimens<T extends { id: string }>(
  specimens: readonly T[],
  selectedIds: readonly string[] | null | undefined,
): T[] {
  const keep = new Set(reconcileSelectedIds(specimens, selectedIds));
  return specimens.filter((s) => keep.has(s.id));
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const v of a) if (!b.has(v)) return false;
  return true;
}
