import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown, AlertTriangle, TreePine } from 'lucide-react'
import type { TrailCoverageRow, TrailCoverageSortKey } from '../../types/activity-dashboard'
import type { DashboardKpiPrefs } from '../../types/settings'
import { formatInteger } from '../../lib/formatNumber'
import {
  readPersistedViewState,
  usePersistedViewState,
  writePersistedViewState,
} from '../../lib/persistedViewState'

const DEFAULT_PAGE_SIZE = 50
const VIEW_STATE_KEY = 'pwv-dash-trail-coverage-view-v1'
const SORT_KEYS: TrailCoverageSortKey[] = [
  'trailName', 'patrols', 'hikersSeen', 'hikersContacted', 'patrolEfficiency',
]

interface TrailCoverageListProps {
  data: TrailCoverageRow[]
  pageSize?: number
  dashboardKpiPrefs?: DashboardKpiPrefs
  onTrailSelect?: (trailId: number) => void
  onSortChange?: (key: TrailCoverageSortKey, direction: 'asc' | 'desc') => void
}

type SortDir = 'asc' | 'desc'

interface SortState {
  key: TrailCoverageSortKey
  dir: SortDir
}

interface TrailCoverageViewState {
  sortKey: TrailCoverageSortKey
  sortDir: SortDir
  scrollTop: number
  loadedCount: number
}

const DEFAULT_VIEW_STATE: TrailCoverageViewState = {
  sortKey: 'patrols',
  sortDir: 'desc',
  scrollTop: 0,
  loadedCount: DEFAULT_PAGE_SIZE,
}

function sanitizeCoverageViewState(raw: TrailCoverageViewState): TrailCoverageViewState {
  return {
    sortKey: SORT_KEYS.includes(raw.sortKey) ? raw.sortKey : DEFAULT_VIEW_STATE.sortKey,
    sortDir: raw.sortDir === 'asc' || raw.sortDir === 'desc' ? raw.sortDir : DEFAULT_VIEW_STATE.sortDir,
    scrollTop: typeof raw.scrollTop === 'number' && Number.isFinite(raw.scrollTop) ? raw.scrollTop : 0,
    loadedCount:
      typeof raw.loadedCount === 'number' && Number.isFinite(raw.loadedCount) && raw.loadedCount > 0
        ? Math.floor(raw.loadedCount)
        : DEFAULT_VIEW_STATE.loadedCount,
  }
}

function SortIcon({ col, sort }: { col: TrailCoverageSortKey; sort: SortState }) {
  if (sort.key !== col) return <ChevronsUpDown className="w-3 h-3 text-stone-300 dark:text-stone-600" strokeWidth={2} />
  return sort.dir === 'asc'
    ? <ChevronUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
    : <ChevronDown className="w-3 h-3 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
}

export function TrailCoverageList({
  data,
  pageSize: pageSizeProp = DEFAULT_PAGE_SIZE,
  dashboardKpiPrefs,
  onTrailSelect,
  onSortChange,
}: TrailCoverageListProps) {
  const showPatrols    = dashboardKpiPrefs?.patrols         ?? true
  const showSeen       = dashboardKpiPrefs?.hikersSeen      ?? true
  const showContacted  = dashboardKpiPrefs?.hikersContacted ?? false
  const showEfficiency = dashboardKpiPrefs?.patrolEfficiency ?? false
  const pageSize = Math.max(1, pageSizeProp)
  const [view, setView] = usePersistedViewState(VIEW_STATE_KEY, {
    ...DEFAULT_VIEW_STATE,
    loadedCount: pageSize,
  })
  const { sortKey, sortDir, scrollTop, loadedCount: storedLoadedCount } = sanitizeCoverageViewState(view)
  const sort: SortState = { key: sortKey, dir: sortDir }
  const [loadedCount, setLoadedCount] = useState(() =>
    Math.min(Math.max(pageSize, storedLoadedCount), Math.max(data.length, pageSize)),
  )
  const [scrollEndReached, setScrollEndReached] = useState(false)
  const skipNextDataReset = useRef(true)

  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el && scrollTop > 0) el.scrollTop = scrollTop
    // intentionally mount-only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    return () => {
      if (!el) return
      const prev = readPersistedViewState<TrailCoverageViewState>(VIEW_STATE_KEY) ?? DEFAULT_VIEW_STATE
      writePersistedViewState(VIEW_STATE_KEY, {
        ...prev,
        scrollTop: el.scrollTop,
        loadedCount,
      })
    }
  }, [loadedCount])

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      let aVal: string | number
      let bVal: string | number
      switch (sortKey) {
        case 'trailName':        aVal = a.trailName; bVal = b.trailName; break
        case 'patrols':          aVal = a.patrols; bVal = b.patrols; break
        case 'hikersSeen':       aVal = a.hikersSeen; bVal = b.hikersSeen; break
        case 'hikersContacted':  aVal = a.hikersContacted; bVal = b.hikersContacted; break
        case 'patrolEfficiency': aVal = a.patrols > 0 ? a.hikersSeen / a.patrols : -1; bVal = b.patrols > 0 ? b.hikersSeen / b.patrols : -1; break
      }
      const cmp = typeof aVal === 'string'
        ? aVal.localeCompare(bVal as string)
        : (aVal as number) - (bVal as number)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [data, sortKey, sortDir])

  const total = sorted.length
  const visible = sorted.slice(0, loadedCount)
  const hasMore = loadedCount < total

  // Reset pagination when the underlying dataset or page size changes — not when
  // remounting with a restored sort after opening a trail detail.
  useEffect(() => {
    if (skipNextDataReset.current) {
      skipNextDataReset.current = false
      setLoadedCount(c => Math.min(Math.max(c, pageSize), sorted.length || pageSize))
      return
    }
    setLoadedCount(Math.min(pageSize, sorted.length))
    setScrollEndReached(false)
  }, [data, pageSize, sorted.length])

  const handleSort = (key: TrailCoverageSortKey) => {
    const newDir: SortDir = sort.key === key && sort.dir === 'desc' ? 'asc' : 'desc'
    setView(v => ({
      ...sanitizeCoverageViewState(v),
      sortKey: key,
      sortDir: newDir,
      loadedCount: pageSize,
      scrollTop: 0,
    }))
    setLoadedCount(Math.min(pageSize, data.length))
    setScrollEndReached(false)
    onSortChange?.(key, newDir)
  }

  const handleLoadMore = useCallback(() => {
    setLoadedCount(c => Math.min(c + pageSize, total))
    setScrollEndReached(false)
  }, [pageSize, total])

  useEffect(() => {
    if (!hasMore) {
      setScrollEndReached(prev => (prev ? false : prev))
      return
    }
    const root = scrollRef.current
    const sentinel = sentinelRef.current
    if (!root || !sentinel) return

    const observer = new IntersectionObserver(
      ([entry]) => { setScrollEndReached(entry.isIntersecting) },
      { root, rootMargin: '0px', threshold: 0 }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, loadedCount, visible.length])

  const showLoadMore = scrollEndReached && hasMore

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
        {total === 0
          ? 'No trails in this scope'
          : `Showing ${formatInteger(Math.min(loadedCount, total))} of ${formatInteger(total)} trail${total === 1 ? '' : 's'}`}
      </p>

      <div
        ref={scrollRef}
        className="overflow-x-auto overflow-y-auto -mx-1 max-h-[min(50vh,22rem)] rounded-lg border border-stone-100 dark:border-stone-800"
      >
        <table className="w-full text-xs min-w-[400px]">
          <thead className="sticky top-0 z-10 bg-white dark:bg-stone-900">
            <tr className="border-b border-stone-200 dark:border-stone-700">
              <th className="text-left pb-2 pt-2 px-1">
                <button type="button" onClick={() => handleSort('trailName')} className="flex items-center gap-1 text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 uppercase tracking-wider font-semibold">
                  Trail <SortIcon col="trailName" sort={sort} />
                </button>
              </th>
              {showPatrols && (
                <th className="text-right pb-2 pt-2 px-1">
                  <button type="button" onClick={() => handleSort('patrols')} className="flex items-center gap-1 ml-auto text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 uppercase tracking-wider font-semibold">
                    Patrols <SortIcon col="patrols" sort={sort} />
                  </button>
                </th>
              )}
              {showSeen && (
                <th className="text-right pb-2 pt-2 px-1 hidden md:table-cell">
                  <button type="button" onClick={() => handleSort('hikersSeen')} className="flex items-center gap-1 ml-auto text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 uppercase tracking-wider font-semibold">
                    Seen <SortIcon col="hikersSeen" sort={sort} />
                  </button>
                </th>
              )}
              {showContacted && (
                <th className="text-right pb-2 pt-2 px-1 hidden md:table-cell">
                  <button type="button" onClick={() => handleSort('hikersContacted')} className="flex items-center gap-1 ml-auto text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 uppercase tracking-wider font-semibold">
                    Contacted <SortIcon col="hikersContacted" sort={sort} />
                  </button>
                </th>
              )}
              {showEfficiency && (
                <th className="text-right pb-2 pt-2 px-1 hidden md:table-cell">
                  <button type="button" onClick={() => handleSort('patrolEfficiency')} className="flex items-center gap-1 ml-auto text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 uppercase tracking-wider font-semibold">
                    Contact Efficiency <SortIcon col="patrolEfficiency" sort={sort} />
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {visible.map(trail => {
              const efficiency = trail.patrols > 0 ? trail.hikersSeen / trail.patrols : null
              return (
                <tr
                  key={trail.trailId}
                  onClick={() => onTrailSelect?.(trail.trailId)}
                  className={`cursor-pointer transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50 ${trail.patrols === 0 ? 'opacity-60' : ''}`}
                >
                  <td className="py-2 px-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {trail.patrols === 0 && <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" strokeWidth={2} />}
                      <span className="font-medium text-stone-800 dark:text-stone-200 truncate">{trail.trailName}</span>
                      {trail.inWilderness && (
                        <span className="shrink-0 inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-medium bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <TreePine className="w-2.5 h-2.5" strokeWidth={2} />
                          WLD
                        </span>
                      )}
                    </div>
                    <div className="text-stone-400 dark:text-stone-500 mt-0.5">#{trail.trailNumber} · {trail.lengthMiles} mi</div>
                  </td>
                  {showPatrols && (
                    <td className="py-2 px-1 text-right">
                      <span className={`font-semibold tabular-nums ${trail.patrols > 0 ? 'text-stone-800 dark:text-stone-200' : 'text-stone-400 dark:text-stone-600'}`}>
                        {formatInteger(trail.patrols)}
                      </span>
                    </td>
                  )}
                  {showSeen && (
                    <td className="py-2 px-1 text-right hidden md:table-cell">
                      <span className="tabular-nums text-stone-600 dark:text-stone-400">{formatInteger(trail.hikersSeen)}</span>
                    </td>
                  )}
                  {showContacted && (
                    <td className="py-2 px-1 text-right hidden md:table-cell">
                      <span className="tabular-nums text-stone-600 dark:text-stone-400">{formatInteger(trail.hikersContacted)}</span>
                    </td>
                  )}
                  {showEfficiency && (
                    <td className="py-2 px-1 text-right hidden md:table-cell">
                      <span className="tabular-nums text-stone-600 dark:text-stone-400">
                        {efficiency != null ? efficiency.toFixed(1) : '—'}
                      </span>
                    </td>
                  )}
                </tr>
              )
            })}
            {hasMore && (
              <tr aria-hidden>
                <td colSpan={1 + Number(showPatrols) + Number(showSeen) + Number(showContacted) + Number(showEfficiency)} className="p-0 border-0">
                  <div ref={sentinelRef} className="h-1 w-full" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showLoadMore && (
        <div className="flex flex-col items-center gap-1 pt-1">
          <button type="button" onClick={handleLoadMore} className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 underline-offset-2 hover:underline">
            Load more ({formatInteger(Math.min(pageSize, total - loadedCount))} more)
          </button>
          <span className="text-[10px] text-stone-400 dark:text-stone-500 tabular-nums">
            {formatInteger(total - loadedCount)} trail{(total - loadedCount) === 1 ? '' : 's'} not shown yet
          </span>
        </div>
      )}
    </div>
  )
}
