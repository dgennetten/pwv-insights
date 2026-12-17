import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Footprints, Leaf, Map, TreePine } from 'lucide-react'
import { memberLinkUrl } from '../../lib/memberLink'
import { TrailMapModal } from './TrailMapModal'
import type { TrailCoveragePatrolDetailProps } from '../../types/activity-dashboard'
import { DEFAULT_PREFERENCES } from '../../types/settings'
import { formatInteger } from '../../lib/formatNumber'
import { formatTreesClearedWhole } from './formatTreesCleared'

function formatDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function reportUrl(reportId: number): string {
  return `https://clrdvol.org/groups/index.php?option=com_fs&view=report&Itemid=136&id=${reportId}`
}

export function TrailCoveragePatrolDetail({
  trail,
  patrols,
  periodLabel,
  memberScopeLabel,
  onBack,
  trailDetailPrefs,
}: TrailCoveragePatrolDetailProps) {
  const [mapOpen, setMapOpen] = useState(false)
  const td = { ...DEFAULT_PREFERENCES.trailDetail, ...trailDetailPrefs }
  const sorted = [...patrols].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="min-h-full bg-stone-50 dark:bg-stone-950 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} />
          Back to Activity Dashboard
        </button>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex flex-wrap items-center gap-2">
              <span>{trail.trailName}</span>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-500 shadow-sm transition-colors"
                title="View on map"
              >
                <Map className="w-3 h-3" strokeWidth={2} />
                Map
              </button>
              {trail.inWilderness && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <Leaf className="w-3 h-3" strokeWidth={2} />
                  Wilderness
                </span>
              )}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              #{trail.trailNumber} · {trail.lengthMiles} mi · {trail.area}
            </p>
            <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-2">
              Patrols in scope — time range:{' '}
              <span className="font-medium text-stone-600 dark:text-stone-400">{periodLabel}</span>
              {' · members: '}
              <span className="font-medium text-stone-600 dark:text-stone-400">{memberScopeLabel}</span>
            </p>
          </div>
          <div className="flex gap-3 shrink-0 flex-wrap">
            <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-center min-w-[5rem]">
              <div className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500">In period</div>
              <div className="text-lg font-bold tabular-nums text-stone-900 dark:text-stone-100">
                {formatInteger(patrols.length)}
              </div>
            </div>
            {td.hikersSeen && (
              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-center min-w-[5rem]">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500">Seen</div>
                <div className="text-lg font-bold tabular-nums text-stone-900 dark:text-stone-100">
                  {formatInteger(trail.hikersSeen)}
                </div>
              </div>
            )}
            {td.hikersContacted && (
              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-center min-w-[5rem]">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500">Contacted</div>
                <div className="text-lg font-bold tabular-nums text-stone-900 dark:text-stone-100">
                  {formatInteger(trail.hikersContacted)}
                </div>
              </div>
            )}
            {td.patrolEfficiency && (
              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-center min-w-[5rem]">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500">Contact Rate</div>
                <div className="text-lg font-bold tabular-nums text-stone-900 dark:text-stone-100">
                  {trail.hikersSeen > 0
                    ? `${Math.round(trail.hikersContacted / trail.hikersSeen * 100)}%`
                    : '—'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Patrol list */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100 dark:border-stone-800 flex items-center gap-2">
          <Footprints className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.5} />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Patrols
          </h3>
        </div>

        {sorted.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <TreePine className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto mb-2" strokeWidth={1.25} />
            <p className="text-sm text-stone-500 dark:text-stone-400">No patrols match this time range and member scope for this trail.</p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-px">
            <table className="w-full min-w-[20rem] text-sm">
              <thead>
                <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-950/50">
                  <th className="text-left px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                    Date / ID
                  </th>
                  <th className="text-left px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 min-w-[6rem]">
                    Members
                  </th>
                  <th className="text-left px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                    Type
                  </th>
                  {td.treesCleared && (
                    <th className="text-right px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                      Trees cleared
                    </th>
                  )}
                  {td.hikersSeen && (
                    <th className="text-right px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                      Seen
                    </th>
                  )}
                  {td.hikersContacted && (
                    <th className="text-right px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                      Contacted
                    </th>
                  )}
                  {td.patrolEfficiency && (
                    <th className="text-right px-3 sm:px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 whitespace-nowrap">
                      Contact Rate
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {sorted.map((row) => (
                  <tr key={row.reportId} className="hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors">
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap align-top">
                      <div>{formatDate(row.date)}</div>
                      <div className="text-[10px] tabular-nums mt-0.5">
                        <a
                          href={reportUrl(row.reportId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2"
                        >
                          #{row.reportId}
                        </a>
                      </div>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium break-words max-w-[11rem] sm:max-w-none align-top">
                      {row.memberName.split('|').map((name, i) => (
                        <span key={name}>
                          {i > 0 && ', '}
                          <Link to={memberLinkUrl({ name })} className="text-emerald-700 dark:text-emerald-400 hover:underline">
                            {name}
                          </Link>
                        </span>
                      ))}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-stone-600 dark:text-stone-400 whitespace-nowrap align-top">
                      {row.activityType
                        ? row.activityType
                        : <span className="text-stone-300 dark:text-stone-600">—</span>}
                    </td>
                    {td.treesCleared && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right text-xs sm:text-sm tabular-nums text-stone-600 dark:text-stone-400 whitespace-nowrap align-top">
                        {formatTreesClearedWhole(Number(row.treesCleared ?? 0))}
                      </td>
                    )}
                    {td.hikersSeen && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right text-xs sm:text-sm tabular-nums text-stone-600 dark:text-stone-400 whitespace-nowrap align-top">
                        {formatInteger(row.hikersSeen)}
                      </td>
                    )}
                    {td.hikersContacted && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right text-xs sm:text-sm tabular-nums text-stone-600 dark:text-stone-400 whitespace-nowrap align-top">
                        {formatInteger(row.hikersContacted)}
                      </td>
                    )}
                    {td.patrolEfficiency && (
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right text-xs sm:text-sm tabular-nums text-stone-600 dark:text-stone-400 whitespace-nowrap align-top">
                        {row.hikersSeen > 0
                          ? `${Math.round(row.hikersContacted / row.hikersSeen * 100)}%`
                          : '—'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {mapOpen && (
        <TrailMapModal
          trailName={trail.trailName}
          trailNumber={trail.trailNumber}
          onClose={() => setMapOpen(false)}
        />
      )}
    </div>
  )
}
