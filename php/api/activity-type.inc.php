<?php
/**
 * Shared helpers for lu_activity_type classification.
 *
 * Do NOT hardcode ActTypeID values here — new types (e.g. Winter Maintenance Patrol)
 * must work as soon as they appear in lu_activity_type via nightly dump sync.
 *
 * Classification rules (matches how CLRD / leaderboards already behave):
 *   - IsTrailWork = 1  → trail-work / maintenance (hours go to non-patrol)
 *   - IsTrailWork = 0  → patrol
 *   - IsTrailWork NULL → fall back to ActTypeName containing "Maintenance"
 *                        (covers "Trail Maintenance", "Winter Maintenance Patrol", …)
 *   - Missing join row → treat as patrol (0) so orphan ActTypeIDs still count
 */

/**
 * SQL boolean expression: 1 when the activity type is trail-work / maintenance.
 *
 * @param string $alias Table alias for lu_activity_type (default "at")
 */
function activityTypeIsTrailWorkSql(string $alias = 'at'): string {
    // Prefer the explicit flag when set; only name-match when IsTrailWork is NULL.
    return "(CASE
        WHEN `{$alias}`.`IsTrailWork` = 1 THEN 1
        WHEN `{$alias}`.`IsTrailWork` = 0 THEN 0
        WHEN `{$alias}`.`ActTypeName` LIKE '%Maintenance%' THEN 1
        ELSE 0
    END)";
}

/**
 * SQL boolean expression: 1 when the activity type counts toward patrol hours
 * (inverse of trail-work — includes NULL / unknown types).
 *
 * @param string $alias Table alias for lu_activity_type (default "at")
 */
function activityTypeIsPatrolHoursSql(string $alias = 'at'): string {
    return '(1 - ' . activityTypeIsTrailWorkSql($alias) . ')';
}
