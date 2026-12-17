import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, Clock, Users } from 'lucide-react'
import { memberLinkUrl } from '../../lib/memberLink'
import { usePersistedViewState } from '../../lib/persistedViewState'
import type { ScheduleEntry, ScheduleMemberOption } from '../../types/schedule'
import type { ScheduleColumnsPrefs } from '../../types/settings'
import { DEFAULT_PREFERENCES } from '../../types/settings'
import { formatInteger } from '../../lib/formatNumber'

export interface ScheduleProps {
  schedules: ScheduleEntry[]
  totalCount: number
  members: ScheduleMemberOption[]
  memberContext: number
  currentUserId?: number
  view: 'upcoming' | 'completed'
  columnPrefs?: ScheduleColumnsPrefs
  refreshing?: boolean
  onMemberContextChange: (personId: number) => void
  onViewChange: (v: 'upcoming' | 'completed') => void
}

type SortCol = 'scheduleId' | 'activityDate' | 'wksiteName' | 'activityType' | 'activityMethod' | 'schedulerName'
type SortDir = 'asc' | 'desc'

const SORT_COLS: SortCol[] = [
  'scheduleId', 'activityDate', 'wksiteName', 'activityType', 'activityMethod', 'schedulerName',
]
const VIEW_STATE_KEY = 'pwv-schedule-list-view-v1'

interface ScheduleViewState {
  sortCol: SortCol
  sortDir: SortDir
  /** Which upcoming/completed view the sort applies to — reset when the toggle changes. */
  view: 'upcoming' | 'completed'
}

function defaultSortDirForView(view: 'upcoming' | 'completed'): SortDir {
  return view === 'upcoming' ? 'asc' : 'desc'
}

function defaultScheduleViewState(view: 'upcoming' | 'completed'): ScheduleViewState {
  return {
    sortCol: 'activityDate',
    sortDir: defaultSortDirForView(view),
    view,
  }
}

function sanitizeScheduleViewState(
  raw: ScheduleViewState,
  activeView: 'upcoming' | 'completed',
): ScheduleViewState {
  if (raw.view !== activeView) return defaultScheduleViewState(activeView)
  return {
    sortCol: SORT_COLS.includes(raw.sortCol) ? raw.sortCol : 'activityDate',
    sortDir: raw.sortDir === 'asc' || raw.sortDir === 'desc' ? raw.sortDir : defaultSortDirForView(activeView),
    view: activeView,
  }
}

const segmentBase = 'px-3 py-1.5 text-xs font-medium transition-colors rounded-md'
const segmentActive = 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-sm'
const segmentInactive = 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800'

function reportUrl(reportId: number): string {
  return `https://clrdvol.org/groups/index.php?option=com_fs&view=report&Itemid=136&id=${reportId}`
}

/** Same display format as Trail Detail / Trail Coverage patrol tables. */
function formatDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

// ─── KPI helpers ─────────────────────────────────────────────────────────────

function daysUntil(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr + 'T00:00:00')
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function ScheduleKpi({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl px-4 py-3 flex items-center gap-3 min-w-0">
      <div className="text-emerald-600 dark:text-emerald-400 shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-xl font-bold tabular-nums text-stone-900 dark:text-stone-100 leading-tight">{value}</div>
        <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{label}</div>
      </div>
    </div>
  )
}

// ─── Member selector ─────────────────────────────────────────────────────────

interface MemberSelectorProps {
  members: ScheduleMemberOption[]
  memberContext: number
  currentUserId?: number
  onMemberContextChange: (personId: number) => void
}

function MemberSelector({ members, memberContext, currentUserId, onMemberContextChange }: MemberSelectorProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!dropdownOpen) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setDropdownOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [dropdownOpen])

  const uid = currentUserId != null ? Math.trunc(Number(currentUserId)) : undefined
  const isMe = uid !== undefined && uid >= 1 && memberContext === uid
  const isOther = !isMe

  const currentMember = members.find(m => m.personId === memberContext)
  const filtered = members
    .filter(m => uid === undefined || m.personId !== uid)
    .filter(m => search === '' || m.fullName.toLowerCase().includes(search.toLowerCase()))

  const handleSelect = (personId: number) => {
    onMemberContextChange(personId)
    setDropdownOpen(false)
    setSearch('')
  }

  return (
    <div ref={ref} className="relative flex items-center">
      <div className="flex bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg p-0.5 gap-0.5">
        {uid !== undefined && uid >= 1 && (
          <button
            type="button"
            onClick={() => handleSelect(uid)}
            className={`${segmentBase} ${isMe ? segmentActive : segmentInactive}`}
          >
            Me
          </button>
        )}
        <button
          type="button"
          onClick={() => setDropdownOpen(prev => !prev)}
          className={`${segmentBase} flex items-center gap-1.5 ${isOther ? segmentActive : segmentInactive}`}
        >
          {isOther && currentMember ? (
            <><Users className="w-3 h-3" strokeWidth={1.5} />{currentMember.firstName}</>
          ) : (
            <>Other member…</>
          )}
          <ChevronDown className={`w-3 h-3 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} strokeWidth={2} />
        </button>
      </div>

      {dropdownOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="p-2 border-b border-stone-100 dark:border-stone-800">
            <input
              autoFocus
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search members…"
              className="w-full text-sm bg-stone-50 dark:bg-stone-800 rounded-lg px-2.5 py-1.5 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 outline-none border border-stone-200 dark:border-stone-700 focus:border-emerald-400 dark:focus:border-emerald-600 transition-colors"
            />
          </div>
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.map(m => (
              <button
                key={m.personId}
                type="button"
                onClick={() => handleSelect(m.personId)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm transition-colors ${
                  memberContext === m.personId
                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : 'text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}
              >
                <span className="truncate">{m.fullName}</span>
                <span className="text-[10px] tabular-nums text-stone-400 dark:text-stone-500 shrink-0">
                  {formatInteger(m.scheduleCount)}
                </span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-xs text-stone-400 dark:text-stone-500">No members found</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function Schedule({
  schedules,
  totalCount,
  members,
  memberContext,
  currentUserId,
  view,
  columnPrefs,
  refreshing = false,
  onMemberContextChange,
  onViewChange,
}: ScheduleProps) {
  const cols = { ...DEFAULT_PREFERENCES.scheduleColumns, ...columnPrefs }

  const [persisted, setPersisted] = usePersistedViewState(
    VIEW_STATE_KEY,
    defaultScheduleViewState(view),
  )
  const { sortCol, sortDir } = sanitizeScheduleViewState(persisted, view)

  // When the user toggles Upcoming/Completed, reset sort to the natural order for that view.
  useEffect(() => {
    setPersisted(prev => {
      if (prev.view === view) return prev
      return defaultScheduleViewState(view)
    })
  }, [view, setPersisted])

  function handleSortClick(col: SortCol) {
    setPersisted(v => {
      const cur = sanitizeScheduleViewState(v, view)
      if (cur.sortCol === col) {
        return { ...cur, sortDir: cur.sortDir === 'desc' ? 'asc' : 'desc', view }
      }
      return {
        ...cur,
        sortCol: col,
        sortDir: col === 'scheduleId' ? 'desc' : defaultSortDirForView(view),
        view,
      }
    })
  }

  const sorted = [...schedules].sort((a, b) => {
    let cmp = 0
    if (sortCol === 'scheduleId') {
      cmp = a.scheduleId - b.scheduleId
    } else if (sortCol === 'activityDate') {
      cmp = a.activityDate.localeCompare(b.activityDate)
    } else if (sortCol === 'wksiteName') {
      cmp = (a.wksiteName ?? '').localeCompare(b.wksiteName ?? '')
    } else if (sortCol === 'activityType') {
      cmp = (a.activityType ?? '').localeCompare(b.activityType ?? '')
    } else if (sortCol === 'activityMethod') {
      cmp = (a.activityMethod ?? '').localeCompare(b.activityMethod ?? '')
    } else {
      cmp = (a.schedulerName ?? '').localeCompare(b.schedulerName ?? '')
    }
    return sortDir === 'asc' ? cmp : -cmp
  })

  function SortIndicator({ col }: { col: SortCol }) {
    if (sortCol !== col) return <ArrowDown className="w-3 h-3 opacity-0" strokeWidth={2} />
    const Icon = sortDir === 'asc' ? ArrowUp : ArrowDown
    return <Icon className="w-3 h-3" strokeWidth={2} />
  }

  function SortableTh({ col, label, align = 'left' }: { col: SortCol; label: string; align?: 'left' | 'right' }) {
    return (
      <th
        className={`text-${align} px-4 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap hover:text-stone-800 dark:hover:text-stone-200 transition-colors text-stone-500 dark:text-stone-400`}
        onClick={() => handleSortClick(col)}
      >
        <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
          {label}
          <SortIndicator col={col} />
        </span>
      </th>
    )
  }

  // Count visible columns for the empty-state colspan
  const colCount = 1 /* date always */ + (cols.scheduleId ? 1 : 0) + (cols.trail ? 1 : 0) +
    (cols.activityType ? 1 : 0) + (cols.activityMethod ? 1 : 0) +
    (cols.members ? 1 : 0) + (cols.author ? 1 : 0)

  const openReport = (reportId: number) => {
    window.open(reportUrl(reportId), '_blank', 'noopener,noreferrer')
  }

  const stopRowNav = (e: React.SyntheticEvent) => {
    e.stopPropagation()
  }

  return (
    <div className="min-h-full bg-stone-50 dark:bg-stone-950 p-4 md:p-6 lg:p-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 shrink-0">
          My Schedule
          <span className="ml-2 text-sm font-normal text-stone-500 dark:text-stone-400 tabular-nums">
            ({formatInteger(totalCount)})
          </span>
        </h2>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Upcoming / Completed toggle */}
          <div className="flex bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg p-0.5 gap-0.5">
            {(['upcoming', 'completed'] as const).map(v => (
              <button
                key={v}
                type="button"
                onClick={() => !refreshing && onViewChange(v)}
                disabled={refreshing}
                className={`${segmentBase} disabled:opacity-60 ${view === v ? segmentActive : segmentInactive}`}
              >
                {v === 'upcoming' ? 'Upcoming' : 'Completed'}
              </button>
            ))}
          </div>

          {/* Me / Other member selector */}
          <MemberSelector
            members={members}
            memberContext={memberContext}
            currentUserId={currentUserId}
            onMemberContextChange={onMemberContextChange}
          />
        </div>
      </div>

      {/* KPI row */}
      {(() => {
        const nextDate = view === 'upcoming' ? schedules[0]?.activityDate ?? null : null
        const days = nextDate !== null ? daysUntil(nextDate) : null
        const nextLabel = days === null ? '—' : days === 0 ? 'Today' : days === 1 ? '1 day' : `${formatInteger(days)} days`
        return (
          <div className="flex gap-3 mb-5">
            <ScheduleKpi
              label="Scheduled"
              value={formatInteger(totalCount)}
              icon={<CalendarDays className="w-5 h-5" strokeWidth={1.5} />}
            />
            <ScheduleKpi
              label="Next Activity"
              value={nextLabel}
              icon={<Clock className="w-5 h-5" strokeWidth={1.5} />}
            />
          </div>
        )
      })()}

      {/* Table */}
      <div className="bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800">
                {/* Date / ID — always shown; matches Trail Detail patrols */}
                <SortableTh col="activityDate" label="Date / ID" />
                {cols.scheduleId    && <SortableTh col="scheduleId"     label="Schedule #" />}
                {cols.trail         && <SortableTh col="wksiteName"     label="Trail" />}
                {cols.activityType  && <SortableTh col="activityType"   label="Type" />}
                {cols.activityMethod && <SortableTh col="activityMethod" label="Method" />}
                {cols.members && (
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Members
                  </th>
                )}
                {cols.author && <SortableTh col="schedulerName" label="Author" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="px-4 py-8 text-center text-stone-400 dark:text-stone-500 text-sm">
                    No {view} activities found.
                  </td>
                </tr>
              ) : (
                sorted.map(s => {
                  const rowOpensReport = view === 'completed' && s.reportId != null
                  return (
                  <tr
                    key={s.scheduleId}
                    className={
                      rowOpensReport
                        ? 'cursor-pointer transition-colors hover:bg-emerald-50/80 dark:hover:bg-emerald-950/30 active:bg-emerald-100/80 dark:active:bg-emerald-900/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-600'
                        : 'hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors'
                    }
                    role={rowOpensReport ? 'link' : undefined}
                    tabIndex={rowOpensReport ? 0 : undefined}
                    aria-label={rowOpensReport ? `Open report for ${formatDate(s.activityDate)}` : undefined}
                    onClick={rowOpensReport ? () => openReport(s.reportId!) : undefined}
                    onKeyDown={rowOpensReport ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openReport(s.reportId!)
                      }
                    } : undefined}
                  >
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap align-top">
                      <div>{formatDate(s.activityDate)}</div>
                      {/* Completed: linked report ID. Upcoming: schedule ID (no clrdvol schedule URL in app). */}
                      {view === 'completed' && s.reportId != null ? (
                        <div className="text-[10px] tabular-nums mt-0.5">
                          <a
                            href={reportUrl(s.reportId)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={stopRowNav}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2"
                          >
                            #{s.reportId}
                          </a>
                        </div>
                      ) : view === 'upcoming' ? (
                        <div className="text-[10px] tabular-nums mt-0.5 text-emerald-700 dark:text-emerald-400">
                          #{s.scheduleId}
                        </div>
                      ) : null}
                    </td>
                    {cols.scheduleId && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 tabular-nums text-stone-700 dark:text-stone-300 font-medium align-top">
                        {s.scheduleId}
                      </td>
                    )}
                    {cols.trail && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-stone-800 dark:text-stone-200 align-top">
                        {s.wksiteName
                          ? s.wksiteId
                            ? <Link to={`/trails?trail=w${s.wksiteId}`} onClick={stopRowNav} className="text-emerald-600 dark:text-emerald-400 hover:underline">{s.wksiteName}</Link>
                            : s.wksiteName
                          : <span className="text-stone-400 dark:text-stone-600 italic">Unknown</span>}
                      </td>
                    )}
                    {cols.activityType && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-stone-600 dark:text-stone-400 align-top">
                        {s.activityType ?? <span className="text-stone-300 dark:text-stone-600">—</span>}
                      </td>
                    )}
                    {cols.activityMethod && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-stone-600 dark:text-stone-400 align-top">
                        {s.activityMethod ?? <span className="text-stone-300 dark:text-stone-600">—</span>}
                      </td>
                    )}
                    {cols.members && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-stone-600 dark:text-stone-400 break-words max-w-[11rem] sm:max-w-none align-top">
                        {s.members.length > 0
                          ? s.members.map((name, i) => (
                              <span key={name}>
                                {i > 0 && ', '}
                                <Link to={memberLinkUrl({ name })} onClick={stopRowNav} className="text-emerald-700 dark:text-emerald-400 hover:underline">
                                  {name}
                                </Link>
                              </span>
                            ))
                          : <span className="text-stone-300 dark:text-stone-600">—</span>
                        }
                      </td>
                    )}
                    {cols.author && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-stone-600 dark:text-stone-400 align-top">
                        {s.schedulerName
                          ? <Link to={memberLinkUrl({ name: s.schedulerName })} onClick={stopRowNav} className="text-emerald-700 dark:text-emerald-400 hover:underline">{s.schedulerName}</Link>
                          : <span className="text-stone-300 dark:text-stone-600">—</span>}
                      </td>
                    )}
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
