export type HikerSubtype = 'seen' | 'contacted'
/** Activity category a person was engaged in; legacy entries (no value) are 'hike'. */
export type HikerActivity = 'hike' | 'bpack' | 'bike' | 'hunt' | 'fish' | 'stock'
export type TreeSubtype  = 'cleared' | 'noted'
export type TreeSize     = 'small' | 'medium' | 'large' | 'xl'
export type DogSubtype   = 'onLeash' | 'offLeash'
export type EntryType    = 'hiker' | 'dog' | 'tree' | 'note' | 'violation' | 'trail' | 'photo'

export interface LogEntry {
  id?: number
  sessionId: string
  timestamp: number
  lat: number | null
  lng: number | null
  type: EntryType
  hikerSubtype?: HikerSubtype
  hikerActivity?: HikerActivity
  dogSubtype?: DogSubtype
  treeSubtype?: TreeSubtype
  treeSize?: TreeSize
  noteText?: string
  violationType?: string
  violationNote?: string
  /** type 'trail': trail selection changed mid-session (null = off PWV trail) */
  wksiteId?: number | null
  trailName?: string
  /** along-trail distance from the trailhead, computed at send time */
  distFromTrailheadM?: number
  /** type 'photo': stable id used to name the uploaded file */
  photoId?: string
  /** type 'photo': compressed JPEG data URL held offline until the report is sent */
  photoData?: string
  /** type 'photo': public URL once the photo is uploaded at send time */
  photoUrl?: string
}

export interface LogSession {
  id: string        // "YYYY-MM-DD" — one session per calendar day
  startedAt: number
  emailedAt?: number
  wksiteId?: number // selected worksite/trail for this session
}

// ── Offline email send queue ───────────────────────────────────────

export interface QueuedReportPayload {
  profile: 'patrol' | 'other'
  wksiteId: number | null
  trailName: string | null
  entries: LogEntry[]     // frozen snapshot; photo entries still carry photoData
  trackers: unknown[]     // already-serialized tracker payloads
}

export interface QueuedSendSummary {
  hikers: number
  dogs: number
  trees: number
  photos: number
  notes: number
  violations: number
}

export interface QueuedSend {
  id?: number
  queuedAt: number
  sessionId: string
  reportDate: string
  appVersion: string
  includeLocations: boolean
  timeZone?: string       // IANA timezone (e.g. 'America/Denver')
  memberName?: string     // member send
  token?: string          // member send
  guestEmail?: string     // guest send
  payload: QueuedReportPayload
  summary: QueuedSendSummary
  status: 'queued' | 'sending' | 'sent' | 'failed'
  error?: string
  logId?: string
}

// ── Distance Tracker ───────────────────────────────────────────────

export interface GpsPoint {
  lat: number
  lng: number
  ts: number
  accuracy?: number
}

export interface Waypoint {
  lat: number | null
  lng: number | null
  ts: number
  segmentDistanceM: number  // cumulative distance within this segment at the waypoint
  name?: string             // only present for manually added waypoints
  paceMinPerMi?: number     // avg pace since prior waypoint (or segment start); auto-waypoints only
  distFromTrailheadM?: number // along-trail distance from trailhead; manual waypoints, set at send time
}

export interface TrackerSegment {
  startAt: number
  endAt?: number
  distanceM: number
  startPoint?: GpsPoint
  endPoint?: GpsPoint
  /** Thinned GPS breadcrumb of the actual path walked, for the red map trail. */
  crumbs?: GpsPoint[]
  /** @deprecated Auto/manual waypoints were removed in the v1.50 redesign; kept
   *  only so legacy saved logs still type-check when rendered. */
  waypoints?: Waypoint[]
}

// 'paused'/'saved' are legacy; the redesigned single tracker only uses
// 'tracking' (live) and 'ended' (stopped, about to send).
export type TrackerState = 'tracking' | 'paused' | 'ended' | 'saved'

export interface Tracker {
  id: string
  sessionId: string
  name: string
  state: TrackerState
  startedAt: number
  segments: TrackerSegment[]
  /** Miles of trail covered: the extent of trail visited, so an out-and-back
   *  counts once. (Falls back to raw GPS movement off a mapped trail.) */
  totalDistanceM: number
  /** Distance traveled along the trail, every direction — an out-and-back counts
   *  twice. Absent on trackers recorded before v1.51; treat as totalDistanceM. */
  traveledDistanceM?: number
  activeDurationMs: number  // sum of completed segment durations
}

// ── Offline map packs ──────────────────────────────────────────────
// A per-trail set of basemap tiles downloaded for offline use, stored in the
// "map-tiles" Cache Storage (shared with the runtime tile cache). This record
// tracks what was downloaded so the manager can show size and delete precisely.

export type TileLayerKey = 'street' | 'topo' | 'aerial'

export interface MapPack {
  wksiteId:  number
  trailName: string
  layers:    TileLayerKey[]
  minZoom:   number
  maxZoom:   number
  tileCount: number
  bytes:     number
  updatedAt: number
  tileUrls:  string[]   // exact URLs cached, for precise deletion
}
