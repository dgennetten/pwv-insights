<?php
/**
 * Return three highlighted PWV members for the Members page.
 * POST body: { token, mode } where mode is random | most_active | recent
 *
 * "Active" = at least one non-draft, non-unofficial PWV patrol this season
 * (same season-to-date window as leaderboards timeRange=year: Oct 1 → today).
 * Response fields are intentionally limited to name, photo, and activity stats.
 * Never return BirthDate / dateOfBirth / age — those stay on admin member-lookup
 * (and admin-gated user member-lookup) only.
 */
require_once __DIR__ . '/../config.php';

define('MH_PWV_GROUP', 10);

/** Build a public photo URL from t_member.Photo (filename or absolute URL). */
function mhPhotoUrl(?string $photo): ?string {
  $photo = trim((string) $photo);
  if ($photo === '') return null;
  if (preg_match('#^https?://#i', $photo)) return $photo;
  return PWV_MEMBER_PHOTO_BASE . rawurlencode(basename($photo));
}

/** Season-to-date start (Oct 1 of current patrol season). */
function mhSeasonStart(): string {
  $mo = (int) date('n');
  $yr = (int) date('Y');
  return ($mo >= 10) ? "$yr-10-01" : ($yr - 1) . '-10-01';
}

header('Content-Type: application/json');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  jsonOut(['success' => false, 'error' => 'Method not allowed'], 405);
}

$body  = json_decode(file_get_contents('php://input'), true) ?? [];
$token = trim($body['token'] ?? '');
$mode  = trim((string) ($body['mode'] ?? 'random'));
if (!in_array($mode, ['random', 'most_active', 'recent'], true)) {
  $mode = 'random';
}

if ($token === '' || strlen($token) !== 64 || !ctype_xdigit($token)) {
  jsonOut(['success' => false, 'error' => 'Invalid token'], 401);
}

$db = getDb();

$stmt = $db->prepare(
  'SELECT s.expires_at FROM auth_sessions s WHERE s.token = ? LIMIT 1'
);
$stmt->execute([$token]);
$row = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$row) jsonOut(['success' => false, 'error' => 'Unknown session'], 401);
$exp = strtotime($row['expires_at']);
if ($exp === false || $exp < time()) jsonOut(['success' => false, 'error' => 'Session expired'], 401);

$seasonStart = mhSeasonStart();
$today       = date('Y-m-d');
$scope       = 'r.GroupID = ' . MH_PWV_GROUP
             . ' AND (r.IsDraft IS NULL OR r.IsDraft = 0)'
             . ' AND (r.IsUnofficial IS NULL OR r.IsUnofficial = 0)';

try {
  // Active this season: members with ≥1 patrol in season-to-date, with season stats
  // and all-time last patrol date. Hours match leaderboard volunteer-hours logic.
  $sql = "
    SELECT
      m.PersonID,
      m.FirstName,
      m.LastName,
      m.Photo,
      COUNT(DISTINCT r.ReportID) AS patrolDays,
      ROUND(SUM(
        CASE
          WHEN rm.TimeStarted IS NOT NULL AND rm.TimeEnded IS NOT NULL
            THEN TIMESTAMPDIFF(MINUTE, rm.TimeStarted, rm.TimeEnded) / 60.0
          WHEN r.TimeStarted IS NOT NULL AND r.TimeEnded IS NOT NULL
            THEN TIMESTAMPDIFF(MINUTE, r.TimeStarted, r.TimeEnded) / 60.0
          ELSE 0
        END
      ), 1) AS totalHours,
      (
        SELECT MAX(r2.ActivityDate)
        FROM t_report_member rm2
        JOIN t_report r2 ON r2.ReportID = rm2.ReportID
        WHERE rm2.PersonID = m.PersonID
          AND r2.GroupID = " . MH_PWV_GROUP . "
          AND (r2.IsDraft IS NULL OR r2.IsDraft = 0)
          AND (r2.IsUnofficial IS NULL OR r2.IsUnofficial = 0)
      ) AS lastPatrolDate
    FROM t_report_member rm
    JOIN t_report r ON r.ReportID = rm.ReportID
    JOIN t_member m ON m.PersonID = rm.PersonID
    WHERE $scope
      AND r.ActivityDate >= ?
      AND r.ActivityDate <= ?
    GROUP BY m.PersonID, m.FirstName, m.LastName, m.Photo
    HAVING patrolDays > 0
  ";

  if ($mode === 'most_active') {
    $sql .= ' ORDER BY patrolDays DESC, totalHours DESC, m.LastName ASC, m.FirstName ASC LIMIT 3';
  } elseif ($mode === 'recent') {
    $sql .= ' ORDER BY lastPatrolDate DESC, patrolDays DESC, m.LastName ASC, m.FirstName ASC LIMIT 3';
  } else {
    // Random active — MySQL RAND() is fine for a small highlight set; re-rolls each request.
    $sql .= ' ORDER BY RAND() LIMIT 3';
  }

  $stmt = $db->prepare($sql);
  $stmt->execute([$seasonStart, $today]);
  $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
} catch (Throwable $e) {
  error_log('user/member-highlights: ' . $e->getMessage());
  jsonOut(['success' => false, 'error' => 'Failed to load highlights'], 500);
}

// For "recent", enrich with the activity type of the latest patrol (already visible via reports).
$lastActivityByPerson = [];
if ($mode === 'recent' && $rows !== []) {
  $ids = array_map(fn($r) => (int) $r['PersonID'], $rows);
  $placeholders = implode(',', array_fill(0, count($ids), '?'));
  try {
    $actStmt = $db->prepare("
      SELECT rm.PersonID, r.ActivityDate, COALESCE(at.ActTypeName, '') AS ActTypeName
      FROM t_report_member rm
      JOIN t_report r ON r.ReportID = rm.ReportID
      LEFT JOIN lu_activity_type at ON at.ActTypeID = r.ActTypeID
      WHERE rm.PersonID IN ($placeholders)
        AND $scope
      ORDER BY r.ActivityDate DESC, r.ReportID DESC
    ");
    $actStmt->execute($ids);
    foreach ($actStmt->fetchAll(PDO::FETCH_ASSOC) as $act) {
      $pid = (int) $act['PersonID'];
      if (isset($lastActivityByPerson[$pid])) continue;
      $lastActivityByPerson[$pid] = [
        'date' => $act['ActivityDate'],
        'type' => trim((string) $act['ActTypeName']),
      ];
    }
  } catch (Throwable $e) {
    error_log('user/member-highlights activity: ' . $e->getMessage());
  }
}

$members = [];
foreach ($rows as $r) {
  $pid = (int) $r['PersonID'];
  $lastRaw = $r['lastPatrolDate'] ?? null;
  $lastFormatted = null;
  if ($lastRaw && $lastRaw !== '0000-00-00') {
    try { $lastFormatted = (new DateTime($lastRaw))->format('M j, Y'); }
    catch (Throwable $_) { $lastFormatted = (string) $lastRaw; }
  }

  $lastActivityType = null;
  if ($mode === 'recent' && isset($lastActivityByPerson[$pid])) {
    $t = $lastActivityByPerson[$pid]['type'];
    $lastActivityType = $t !== '' ? $t : null;
  }

  $members[] = [
    'memberId'         => $pid,
    'fullName'         => trim(($r['FirstName'] ?? '') . ' ' . ($r['LastName'] ?? '')),
    'firstName'        => (string) ($r['FirstName'] ?? ''),
    'lastName'         => (string) ($r['LastName'] ?? ''),
    'photoUrl'         => mhPhotoUrl($r['Photo'] ?? null),
    'patrolDays'       => (int) ($r['patrolDays'] ?? 0),
    'totalHours'       => (float) ($r['totalHours'] ?? 0),
    'lastPatrolDate'   => $lastFormatted,
    'lastActivityType' => $lastActivityType,
  ];
}

jsonOut([
  'success'     => true,
  'mode'        => $mode,
  'seasonStart' => $seasonStart,
  'members'     => $members,
]);
