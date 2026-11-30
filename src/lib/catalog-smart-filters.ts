/**
 * Smart catalog filters for courses / hotels lists.
 * Option counts, hide empty combos, and closest-match fallback — never invent items.
 */

export type CatalogFilterOption<Id extends string = string> = {
  readonly id: Id
  readonly label: string
}

export type CatalogFilterOptionWithCount<Id extends string = string> = CatalogFilterOption<Id> & {
  readonly count: number
  /** True when selecting this id would yield zero items given the other active filters. */
  readonly empty: boolean
}

export type CatalogDisplayMode = 'exact' | 'closest' | 'all'

export type CatalogDisplayResult<T> = {
  readonly items: readonly T[]
  readonly mode: CatalogDisplayMode
  /** Short heading when mode is not exact (e.g. "Closest matches"). */
  readonly heading: string | null
  /** Subtle one-line note for auto-adjust / fallback. */
  readonly note: string | null
}

/** Count items that pass a predicate. */
export function countWhere<T>(items: readonly T[], pred: (item: T) => boolean): number {
  let n = 0
  for (const item of items) {
    if (pred(item)) n += 1
  }
  return n
}

/**
 * Build filter options with counts for one axis, given the other axis selection.
 * Options with count 0 are marked empty (caller may hide or disable them).
 * The `all` id is always retained even when count is 0 (so the control stays usable).
 */
export function optionsWithCounts<Id extends string, T>(
  options: readonly CatalogFilterOption<Id>[],
  items: readonly T[],
  matchesOption: (item: T, id: Id) => boolean,
  matchesOtherAxes: (item: T) => boolean
): CatalogFilterOptionWithCount<Id>[] {
  return options.map((opt) => {
    const count = countWhere(items, (item) => matchesOtherAxes(item) && matchesOption(item, opt.id))
    return { ...opt, count, empty: count === 0 }
  })
}

/** Label with count, e.g. "Marbella (6)". */
export function labelWithCount(label: string, count: number): string {
  return `${label} (${count})`
}

/**
 * Walk an ordered corridor outward from `selected` and return neighbour ids
 * (nearest first). Excludes `selected` and `all`.
 */
export function adjacentIds<Id extends string>(
  ordered: readonly Id[],
  selected: Id,
  allId: Id = 'all' as Id
): Id[] {
  if (selected === allId) return ordered.filter((id) => id !== allId)
  const idx = ordered.indexOf(selected)
  if (idx < 0) return ordered.filter((id) => id !== allId && id !== selected)
  const out: Id[] = []
  for (let dist = 1; dist < ordered.length; dist += 1) {
    const left = idx - dist
    const right = idx + dist
    if (left >= 0 && ordered[left] !== allId) out.push(ordered[left])
    if (right < ordered.length && ordered[right] !== allId) out.push(ordered[right])
  }
  return out
}

type ClosestArgs<T, AreaId extends string, LevelId extends string> = {
  readonly items: readonly T[]
  readonly exact: readonly T[]
  readonly areaOrder: readonly AreaId[]
  readonly levelOrder: readonly LevelId[]
  readonly area: AreaId
  readonly level: LevelId
  readonly allAreaId?: AreaId
  readonly allLevelId?: LevelId
  readonly matchesArea: (item: T, areaId: AreaId) => boolean
  readonly matchesLevel: (item: T, levelId: LevelId) => boolean
  /** Extra constraints (e.g. near-hotel). Relaxed last when falling back. */
  readonly matchesExtra?: (item: T) => boolean
  readonly entityPlural: string
}

/**
 * Never return an empty list when the catalog has items.
 * Prefer same level in nearest areas, then same area at adjacent levels, then all.
 */
export function resolveCatalogDisplay<T, AreaId extends string, LevelId extends string>(
  args: ClosestArgs<T, AreaId, LevelId>
): CatalogDisplayResult<T> {
  const allArea = (args.allAreaId ?? ('all' as AreaId)) as AreaId
  const allLevel = (args.allLevelId ?? ('all' as LevelId)) as LevelId
  const extra = args.matchesExtra ?? (() => true)

  if (args.exact.length > 0) {
    return { items: args.exact, mode: 'exact', heading: null, note: null }
  }

  if (args.items.length === 0) {
    return { items: [], mode: 'all', heading: null, note: null }
  }

  const withExtra = (pred: (item: T) => boolean) => (item: T) => extra(item) && pred(item)

  // 1) Same level, nearest areas (keep extra)
  if (args.level !== allLevel) {
    for (const areaId of adjacentIds(args.areaOrder, args.area, allArea)) {
      const found = args.items.filter(withExtra((item) => args.matchesArea(item, areaId) && args.matchesLevel(item, args.level)))
      if (found.length > 0) {
        return {
          items: found,
          mode: 'closest',
          heading: 'Closest matches',
          note: `No exact match — same level in a nearby area.`
        }
      }
    }
  }

  // 2) Same area, adjacent levels (keep extra)
  if (args.area !== allArea) {
    for (const levelId of adjacentIds(args.levelOrder, args.level, allLevel)) {
      const found = args.items.filter(withExtra((item) => args.matchesArea(item, args.area) && args.matchesLevel(item, levelId)))
      if (found.length > 0) {
        return {
          items: found,
          mode: 'closest',
          heading: 'Closest matches',
          note: `No exact match — same area at a nearby level.`
        }
      }
    }
  }

  // 3) Same level, any area (keep extra)
  if (args.level !== allLevel) {
    const found = args.items.filter(withExtra((item) => args.matchesLevel(item, args.level)))
    if (found.length > 0) {
      return {
        items: found,
        mode: 'closest',
        heading: 'Closest matches',
        note: `No exact match — ${args.entityPlural} at this level nearby.`
      }
    }
  }

  // 4) Same area, any level (keep extra)
  if (args.area !== allArea) {
    const found = args.items.filter(withExtra((item) => args.matchesArea(item, args.area)))
    if (found.length > 0) {
      return {
        items: found,
        mode: 'closest',
        heading: 'Closest matches',
        note: `No exact match — ${args.entityPlural} in this area.`
      }
    }
  }

  // 5) Relax extra constraint, still prefer level then area
  if (args.matchesExtra) {
    if (args.level !== allLevel) {
      const found = args.items.filter((item) => args.matchesLevel(item, args.level))
      if (found.length > 0) {
        return {
          items: found,
          mode: 'closest',
          heading: 'Closest matches',
          note: `No exact match near that pin — ${args.entityPlural} at this level.`
        }
      }
    }
    if (args.area !== allArea) {
      const found = args.items.filter((item) => args.matchesArea(item, args.area))
      if (found.length > 0) {
        return {
          items: found,
          mode: 'closest',
          heading: 'Closest matches',
          note: `No exact match near that pin — ${args.entityPlural} in this area.`
        }
      }
    }
  }

  // 6) Full catalog
  return {
    items: args.items,
    mode: 'all',
    heading: 'Closest matches',
    note: `No exact match — showing all ${args.entityPlural}.`
  }
}
