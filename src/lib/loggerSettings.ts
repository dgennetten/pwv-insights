export interface LoggerSettings {
  // What the logger is configured for. 'patrol' shows the full trail
  // maintenance/patrol UI; 'other' hides Tree and Violation logging.
  profile: 'patrol' | 'other'
  // How switching the Trail dropdown mid-session is handled (patrol only).
  // 'separate' closes out the current trail as its own report and starts a
  // fresh one on the next trail. 'combined' keeps one report, tallying each
  // trail as its own delineated section within it.
  multiTrailReport: 'separate' | 'combined'
  waypointsEnabled: boolean
  waypointMode: 'distance' | 'time'
  waypointDistanceMi: number
  waypointTimeMin: number
  wakeLockEnabled: boolean
  waypointVibrate: boolean
  waypointPace: boolean
  waypointPaceFormat: 'min-per-mi' | 'mph'
  waypointPaceLogScale: boolean
  // How far (feet) the user can be from the trail centerline and still count
  // as "on trail" for the On Trail indicator.
  onTrailThresholdFt: number
}

const STORAGE_KEY = 'pwv_logger_settings'
const MIGRATION_KEY = 'pwv_logger_settings_migrated_wakelock'

const DEFAULTS: LoggerSettings = {
  profile: 'patrol',
  multiTrailReport: 'separate',
  waypointsEnabled: true,
  waypointMode: 'distance',
  waypointDistanceMi: 0.1,
  waypointTimeMin: 10,
  wakeLockEnabled: true,
  waypointVibrate: false,
  waypointPace: false,
  waypointPaceFormat: 'min-per-mi',
  waypointPaceLogScale: true,
  onTrailThresholdFt: 200,
}

export function getLoggerSettings(): LoggerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const saved = JSON.parse(raw) as Partial<LoggerSettings>
    
    // One-time migration: PR #2 changed the wakeLockEnabled default from false to true.
    // Users who saved settings before that change will have false stored, but we want
    // to migrate them to true (the new default). Users who deliberately turn it off
    // after this migration will keep it off because the migration flag is set.
    const migrated = localStorage.getItem(MIGRATION_KEY)
    if (!migrated && saved.wakeLockEnabled === false) {
      saved.wakeLockEnabled = true
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
      localStorage.setItem(MIGRATION_KEY, 'true')
    }
    
    return { ...DEFAULTS, ...saved }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveLoggerSettings(s: LoggerSettings): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)) } catch { /* ignore */ }
}
