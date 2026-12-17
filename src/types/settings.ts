// ─── User preference types ────────────────────────────────────────────────────

export interface DashboardKpiPrefs {
  patrols: boolean
  trailsCovered: boolean
  treesCleared: boolean
  /** Undivided total trees cleared in scope — not split among party members. */
  treesTotal: boolean
  /** Experimental: estimated m² of tree-cutting effort (sawn cross-section area). */
  sawyerSlice: boolean
  hikersSeen: boolean
  daysPatrolling: boolean
  daysWeeding: boolean
  hikersContacted: boolean
  /** Trail coverage table: contact efficiency column (hikersSeen / patrols). */
  patrolEfficiency: boolean
  /** Suggested: total volunteer hours in scope. */
  volunteerHours: boolean
}

export interface TrailDetailPrefs {
  treesCleared: boolean
  hikersSeen: boolean
  hikersContacted: boolean
  /** Per-patrol contact efficiency (contacted ÷ seen) shown as a column and summary box. */
  patrolEfficiency: boolean
}

export interface ScheduleColumnsPrefs {
  scheduleId: boolean
  trail: boolean
  activityType: boolean
  activityMethod: boolean
  members: boolean
  author: boolean
}

/** How to pick the three highlighted members on the Members page. */
export type MembersHighlightMode = 'random' | 'most_active' | 'recent'

export interface MembersHighlightPrefs {
  /** When true, show three highlighted members under the Members search bar. */
  enabled: boolean
  mode: MembersHighlightMode
}

export interface UserPreferences {
  dashboardKpi: DashboardKpiPrefs
  trailDetail: TrailDetailPrefs
  scheduleColumns: ScheduleColumnsPrefs
  membersHighlight: MembersHighlightPrefs
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  dashboardKpi: {
    patrols: true,
    trailsCovered: true,
    treesCleared: true,
    treesTotal: true,
    sawyerSlice: false,
    hikersSeen: true,
    daysPatrolling: false,
    daysWeeding: false,
    hikersContacted: false,
    patrolEfficiency: false,
    volunteerHours: false,
  },
  trailDetail: {
    treesCleared: true,
    hikersSeen: true,
    hikersContacted: true,
    patrolEfficiency: false,
  },
  scheduleColumns: {
    scheduleId: true,
    trail: true,
    activityType: true,
    activityMethod: false,
    members: false,
    author: false,
  },
  membersHighlight: {
    enabled: true,
    mode: 'random',
  },
}

/** Deep-merges a partial prefs payload with defaults so missing keys are always filled. */
export function mergeWithDefaults(partial: Partial<UserPreferences>): UserPreferences {
  return {
    dashboardKpi: { ...DEFAULT_PREFERENCES.dashboardKpi, ...partial.dashboardKpi },
    trailDetail:  { ...DEFAULT_PREFERENCES.trailDetail,  ...partial.trailDetail },
    scheduleColumns: { ...DEFAULT_PREFERENCES.scheduleColumns, ...partial.scheduleColumns },
    membersHighlight: { ...DEFAULT_PREFERENCES.membersHighlight, ...partial.membersHighlight },
  }
}
