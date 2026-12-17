<?php
/**
 * Resolve schedule → report links for My Schedule Completed.
 *
 * Upstream purges t_schedule once a report is filed, so local completed history
 * keeps ReportID NULL. Production dumps also leave t_report.ScheduleID empty.
 * Association is reconstructed locally from date / trail / roster / writer.
 *
 * Matching priority (first unique winner wins):
 *   1. t_schedule.ReportID (stored / previously backfilled)
 *   2. t_report.ScheduleID = schedule
 *   3. Same ActivityDate + WksiteID + (shared member OR report writer on schedule)
 *   4. Same ActivityDate + (shared member OR writer), ignoring trail — unique only
 *
 * Ambiguous matches (multiple equal winners) return null — never guess.
 */

/** Report-writer PersonID column on t_report, or null if absent. */
function scheduleReportWriterColumn(PDO $db): ?string {
    static $resolved = 'unset';
    if ($resolved !== 'unset') {
        return $resolved;
    }
    foreach (['ReportWriterID', 'ReporterID', 'WriterPersonID', 'SubmittedByPersonID'] as $c) {
        try {
            $db->query("SELECT `$c` FROM `t_report` LIMIT 0");
            return $resolved = $c;
        } catch (Throwable $e) { /* try next */ }
    }
    return $resolved = null;
}

/**
 * @param list<array{
 *   ScheduleID:int|string,
 *   ActivityDate:string,
 *   WksiteID:int|string|null,
 *   SchedulerID?:int|string|null,
 *   ReportID?:int|string|null,
 *   MemberIds?:list<int>
 * }> $schedules
 * @return array<int,int> scheduleId => reportId
 */
function resolveScheduleReportLinks(PDO $db, array $schedules, int $groupId = 10): array {
    $out = [];
    if ($schedules === []) {
        return $out;
    }

    $need = [];
    foreach ($schedules as $s) {
        $sid = (int) $s['ScheduleID'];
        $stored = isset($s['ReportID']) ? (int) $s['ReportID'] : 0;
        if ($stored > 0) {
            $out[$sid] = $stored;
            continue;
        }
        $need[$sid] = [
            'scheduleId'   => $sid,
            'activityDate' => (string) $s['ActivityDate'],
            'wksiteId'     => $s['WksiteID'] !== null && $s['WksiteID'] !== '' ? (int) $s['WksiteID'] : null,
            'schedulerId'  => isset($s['SchedulerID']) && $s['SchedulerID'] !== null && $s['SchedulerID'] !== ''
                ? (int) $s['SchedulerID'] : null,
            'memberIds'    => array_values(array_unique(array_map('intval', $s['MemberIds'] ?? []))),
        ];
    }
    if ($need === []) {
        return $out;
    }

    $scheduleIds = array_keys($need);
    $placeholders = implode(',', array_fill(0, count($scheduleIds), '?'));

    // Pass 2: reports that still carry ScheduleID (rare in current production).
    $stmt = $db->prepare("
        SELECT r.ScheduleID, r.ReportID
        FROM t_report r
        WHERE r.GroupID = ?
          AND r.ScheduleID IN ($placeholders)
          AND (r.IsDraft IS NULL OR r.IsDraft = 0)
          AND (r.IsUnofficial IS NULL OR r.IsUnofficial = 0)
        ORDER BY r.ReportID ASC
    ");
    $stmt->execute(array_merge([$groupId], $scheduleIds));
    $bySchedule = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $sid = (int) $row['ScheduleID'];
        $bySchedule[$sid][] = (int) $row['ReportID'];
    }
    foreach ($bySchedule as $sid => $rids) {
        $unique = array_values(array_unique($rids));
        if (count($unique) === 1 && isset($need[$sid])) {
            $out[$sid] = $unique[0];
            unset($need[$sid]);
        }
    }
    if ($need === []) {
        return $out;
    }

    $dates = array_values(array_unique(array_map(static fn($s) => $s['activityDate'], $need)));
    $datePlaceholders = implode(',', array_fill(0, count($dates), '?'));
    $writerCol = scheduleReportWriterColumn($db);
    $writerSelect = $writerCol !== null ? ", r.`$writerCol` AS WriterID" : ', NULL AS WriterID';

    $stmt = $db->prepare("
        SELECT
            r.ReportID,
            r.ActivityDate,
            r.WksiteID
            $writerSelect
        FROM t_report r
        WHERE r.GroupID = ?
          AND r.ActivityDate IN ($datePlaceholders)
          AND (r.IsDraft IS NULL OR r.IsDraft = 0)
          AND (r.IsUnofficial IS NULL OR r.IsUnofficial = 0)
    ");
    $stmt->execute(array_merge([$groupId], $dates));
    $reports = $stmt->fetchAll(PDO::FETCH_ASSOC);
    if ($reports === []) {
        return $out;
    }

    $reportIds = array_map(static fn($r) => (int) $r['ReportID'], $reports);
    $rmPlaceholders = implode(',', array_fill(0, count($reportIds), '?'));
    $stmt = $db->prepare("
        SELECT ReportID, PersonID
        FROM t_report_member
        WHERE ReportID IN ($rmPlaceholders)
    ");
    $stmt->execute($reportIds);
    $membersByReport = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $membersByReport[(int) $row['ReportID']][] = (int) $row['PersonID'];
    }

    foreach ($need as $sid => $sched) {
        $schedPeople = $sched['memberIds'];
        if ($sched['schedulerId'] !== null) {
            $schedPeople[] = $sched['schedulerId'];
            $schedPeople = array_values(array_unique($schedPeople));
        }
        $schedSet = array_fill_keys($schedPeople, true);

        $exactTrail = [];
        $anyTrail = [];

        foreach ($reports as $r) {
            if ((string) $r['ActivityDate'] !== $sched['activityDate']) {
                continue;
            }
            $rid = (int) $r['ReportID'];
            $writerId = $r['WriterID'] !== null && $r['WriterID'] !== '' ? (int) $r['WriterID'] : null;
            $rMembers = $membersByReport[$rid] ?? [];

            $shared = 0;
            foreach ($rMembers as $pid) {
                if (isset($schedSet[$pid])) {
                    $shared++;
                }
            }
            $writerHit = $writerId !== null && isset($schedSet[$writerId]);
            if ($shared === 0 && !$writerHit) {
                continue;
            }

            // Score: trail match + roster overlap + writer on the schedule party.
            $score = ($shared * 5) + ($writerHit ? 8 : 0);
            $trailMatch = $sched['wksiteId'] !== null && (int) $r['WksiteID'] === $sched['wksiteId'];
            if ($trailMatch) {
                $score += 10;
            }

            $candidate = ['reportId' => $rid, 'score' => $score];
            $anyTrail[] = $candidate;
            if ($trailMatch) {
                $exactTrail[] = $candidate;
            }
        }

        $picked = schedulePickUniqueBest($exactTrail);
        if ($picked === null) {
            $picked = schedulePickUniqueBest($anyTrail);
        }
        if ($picked !== null) {
            $out[$sid] = $picked;
        }
    }

    return $out;
}

/**
 * @param list<array{reportId:int,score:int}> $candidates
 */
function schedulePickUniqueBest(array $candidates): ?int {
    if ($candidates === []) {
        return null;
    }
    $best = null;
    $bestScore = PHP_INT_MIN;
    $tie = false;
    foreach ($candidates as $c) {
        if ($c['score'] > $bestScore) {
            $bestScore = $c['score'];
            $best = $c['reportId'];
            $tie = false;
        } elseif ($c['score'] === $bestScore && $c['reportId'] !== $best) {
            $tie = true;
        }
    }
    return ($best !== null && !$tie && $bestScore > 0) ? $best : null;
}

/**
 * Backfill t_schedule.ReportID (and optionally t_report.ScheduleID) for completed rows.
 *
 * @return array{examined:int,linked:int,scheduleUpdated:int,reportUpdated:int,unresolved:int}
 */
function backfillScheduleReportLinks(PDO $db, int $groupId = 10, bool $apply = false, bool $writeReportScheduleId = true): array {
    $stmt = $db->prepare("
        SELECT
            s.ScheduleID,
            s.ActivityDate,
            s.WksiteID,
            s.SchedulerID,
            s.ReportID,
            GROUP_CONCAT(DISTINCT sm.PersonID) AS MemberIdsStr
        FROM t_schedule s
        LEFT JOIN t_schedule_member sm ON sm.ScheduleID = s.ScheduleID
        WHERE s.GroupID = ?
          AND s.ActivityDate < CURDATE()
          AND (s.ReportID IS NULL OR s.ReportID = 0)
        GROUP BY s.ScheduleID, s.ActivityDate, s.WksiteID, s.SchedulerID, s.ReportID
    ");
    $stmt->execute([$groupId]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $schedules = [];
    foreach ($rows as $row) {
        $ids = [];
        if (!empty($row['MemberIdsStr'])) {
            foreach (explode(',', $row['MemberIdsStr']) as $id) {
                $id = (int) trim($id);
                if ($id > 0) {
                    $ids[] = $id;
                }
            }
        }
        $schedules[] = [
            'ScheduleID'   => (int) $row['ScheduleID'],
            'ActivityDate' => $row['ActivityDate'],
            'WksiteID'     => $row['WksiteID'],
            'SchedulerID'  => $row['SchedulerID'],
            'ReportID'     => $row['ReportID'],
            'MemberIds'    => $ids,
        ];
    }

    $resolved = resolveScheduleReportLinks($db, $schedules, $groupId);
    $scheduleUpdated = 0;
    $reportUpdated = 0;

    if ($apply && $resolved !== []) {
        $updSched = $db->prepare("
            UPDATE t_schedule
            SET ReportID = ?
            WHERE ScheduleID = ?
              AND (ReportID IS NULL OR ReportID = 0)
        ");
        $updReport = $writeReportScheduleId
            ? $db->prepare("
                UPDATE t_report
                SET ScheduleID = ?
                WHERE ReportID = ?
                  AND (ScheduleID IS NULL OR ScheduleID = 0)
              ")
            : null;

        foreach ($resolved as $sid => $rid) {
            $updSched->execute([$rid, $sid]);
            $scheduleUpdated += $updSched->rowCount() > 0 ? 1 : 0;
            if ($updReport !== null) {
                $updReport->execute([$sid, $rid]);
                $reportUpdated += $updReport->rowCount() > 0 ? 1 : 0;
            }
        }
    }

    $examined = count($schedules);
    $linked = count($resolved);
    return [
        'examined'        => $examined,
        'linked'          => $linked,
        'scheduleUpdated' => $scheduleUpdated,
        'reportUpdated'   => $reportUpdated,
        'unresolved'      => $examined - $linked,
    ];
}
