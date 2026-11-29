/**
 * Accent-/punctuation-insensitive place names for deduping courses and hotels.
 */

/** Strip diacritics and collapse to a comparable key. */
export function normalizePlaceNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function diacriticCount(name: string): number {
  const decomposed = name.normalize('NFD')
  return (decomposed.match(/\p{M}/gu) ?? []).length
}

/**
 * Prefer the accented spelling when two labels share a key.
 * Tie-break on longer, then localeCompare.
 */
export function preferAccentedPlaceName(a: string, b: string): string {
  const da = diacriticCount(a)
  const db = diacriticCount(b)
  if (da !== db) return da > db ? a : b
  if (a.length !== b.length) return a.length > b.length ? a : b
  return a.localeCompare(b, 'en') <= 0 ? a : b
}

/**
 * Deduplicate labels by normalised key, keeping the preferred spelling for each key.
 * Optional `score` picks the richest source row; spelling is still preferred via accents.
 */
export function dedupePlaceNames(
  names: readonly string[],
  score?: (name: string) => number
): readonly string[] {
  const best = new Map<string, { name: string; score: number }>()

  for (const name of names) {
    const trimmed = name.trim()
    if (!trimmed) continue
    const key = normalizePlaceNameKey(trimmed)
    if (!key) continue
    const nextScore = score?.(trimmed) ?? 0
    const existing = best.get(key)
    if (!existing) {
      best.set(key, { name: trimmed, score: nextScore })
      continue
    }
    if (nextScore > existing.score) {
      best.set(key, {
        name: preferAccentedPlaceName(trimmed, existing.name),
        score: nextScore
      })
      continue
    }
    if (nextScore === existing.score) {
      best.set(key, {
        name: preferAccentedPlaceName(existing.name, trimmed),
        score: existing.score
      })
    }
  }

  return [...best.values()]
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'))
}

export function placeNamesMatch(a: string, b: string): boolean {
  return normalizePlaceNameKey(a) === normalizePlaceNameKey(b)
}
