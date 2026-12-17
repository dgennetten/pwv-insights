<?php
/**
 * Backfill t_schedule.ReportID (and t_report.ScheduleID) for completed schedules.
 *
 * Upstream purges schedules when reports are filed, so completed local history
 * usually has ReportID NULL and dumps leave t_report.ScheduleID empty. This
 * reconstructs the link with the same matcher used by /api/schedule/list.php.
 *
 * Run on DreamHost (or any host with php/api/config.secret.php + DB access):
 *
 *   # Dry-run (default) — print counts only
 *   php db/backfill-schedule-report-links.php
 *
 *   # Apply updates
 *   php db/backfill-schedule-report-links.php --apply
 *
 * Safe to re-run. Only fills NULL/0 link columns. Nightly pull-and-repair can
 * invoke --apply after the dump upsert so new completed rows get linked.
 */

$secretsFile = __DIR__ . '/../php/api/config.secret.php';
if (!file_exists($secretsFile)) {
    fwrite(STDERR, "ERROR: php/api/config.secret.php not found — run on the app host.\n");
    exit(1);
}

require_once __DIR__ . '/../php/api/config.php';
require_once __DIR__ . '/../php/api/schedule/report-link.inc.php';

$apply = in_array('--apply', $argv, true);

echo "=== backfill-schedule-report-links  " . date('Y-m-d H:i:s') . " ===\n";
echo $apply ? "Mode: APPLY\n" : "Mode: dry-run (pass --apply to write)\n";

try {
    $db = getDb();
    $stats = backfillScheduleReportLinks($db, 10, $apply, true);
    echo "Examined completed schedules with null ReportID: {$stats['examined']}\n";
    echo "Resolvable with matcher:                     {$stats['linked']}\n";
    echo "Still unresolved:                            {$stats['unresolved']}\n";
    if ($apply) {
        echo "t_schedule.ReportID updated:                 {$stats['scheduleUpdated']}\n";
        echo "t_report.ScheduleID updated:                 {$stats['reportUpdated']}\n";
    } else {
        echo "(No rows written — dry-run)\n";
    }
    echo "✓ Done\n";
} catch (Throwable $e) {
    fwrite(STDERR, 'ERROR: ' . $e->getMessage() . "\n");
    exit(1);
}
