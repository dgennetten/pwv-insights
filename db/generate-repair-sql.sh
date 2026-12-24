#!/usr/bin/env bash
# Generates db/repair-data.sql from the AWS MariaDB dump.
#
# Modes
# ─────
#   --upsert        (default) INSERT … ON DUPLICATE KEY UPDATE per table.
#                   Preserves any rows in pwvinsights that are NOT in the dump
#                   (e.g. reports filed after the dump timestamp that arrived via
#                   sync-aws-csv.php) and never overwrites t_member.last_login_at.
#                   Exception: t_schedule and t_schedule_member use a selective
#                   mirror — future schedules absent from the dump are deleted
#                   (cancelled), member lists of schedules in the dump are
#                   mirrored exactly (removals propagate), and past schedules
#                   are preserved as local history since AWS purges a schedule
#                   once its report is filed.
#                   Use this for routine daily/weekly cron runs.
#
#   --full-replace  DELETE all rows first, then INSERT — complete mirror of the dump.
#                   Use only for one-time corruption repair when you need to
#                   hard-reset to the dump's exact state.
#
# Usage:
#   bash db/generate-repair-sql.sh [--upsert|--full-replace] [path/to/dump.sql]
#
# After generating repair-data.sql, apply it:
#   mysql -h mysql.gennetten.com -u USER -p pwvinsights < db/repair-data.sql
#
# The SQL dump covers data through its export timestamp.
# To also apply newer rows from the CSVs, run sync-aws-csv.php afterwards.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# ── Parse flags and positional arg ────────────────────────────────────────────

MODE="upsert"
DUMP=""
for arg in "$@"; do
  case "$arg" in
    --upsert)        MODE="upsert" ;;
    --full-replace)  MODE="full-replace" ;;
    --*)             echo "Unknown flag: $arg" >&2; exit 1 ;;
    *)               [[ -z "$DUMP" ]] && DUMP="$arg" ;;
  esac
done

DUMP="${DUMP:-$SCRIPT_DIR/fs_VOLDB_week.16.2026-04-13_10h00m.sql}"
OUTPUT="$SCRIPT_DIR/repair-data.sql"

if [[ ! -f "$DUMP" ]]; then
  echo "ERROR: Dump file not found: $DUMP" >&2
  echo "Pass the path as the first argument or place it in db/." >&2
  exit 1
fi

DUMP_BASENAME="$(basename "$DUMP")"
echo "Source: $DUMP  (mode: $MODE)"
echo "Output: $OUTPUT"

# ── helpers ──────────────────────────────────────────────────────────────────

# Extract INSERT rows between LOCK TABLES `table` WRITE; and UNLOCK TABLES;
extract_table() {
  local table="$1"
  awk -v tbl="$table" '
    $0 ~ ("^LOCK TABLES `" tbl "` WRITE;$") { inside=1; next }
    inside && /^UNLOCK TABLES;$/             { inside=0; next }
    inside && /^\/\*!40000/                  { next }
    inside                                   { print }
  ' "$DUMP"
}

# Extract ordered column list from CREATE TABLE `table` in the dump.
# Returns comma-separated names (no backticks).
get_columns() {
  local table="$1"
  grep -A10000 "^CREATE TABLE \`${table}\`" "$DUMP" 2>/dev/null | awk '
    NR==1 { next }
    /^  `[^`]+`/ {
      line = $0
      sub(/^  `/, "", line)
      sub(/`.*/, "", line)
      cols = (cols == "") ? line : cols "," line
    }
    /^\) ENGINE/ { exit }
    END { print cols }
  ' || true
}

# Extract PRIMARY KEY column(s) for a table.
# Returns comma-separated names (no backticks), e.g. "ReportID" or "ReportID,PersonID".
get_pk_columns() {
  local table="$1"
  grep -A10000 "^CREATE TABLE \`${table}\`" "$DUMP" 2>/dev/null | awk '
    NR==1 { next }
    /PRIMARY KEY/ {
      line = $0
      gsub(/.*PRIMARY KEY \(/, "", line)
      gsub(/\).*/, "", line)
      gsub(/`/, "", line)
      gsub(/ /, "", line)
      print line
      exit
    }
    /^\) ENGINE/ { exit }
  ' || true
}

# Build the ON DUPLICATE KEY UPDATE clause.
# $1: comma-separated column names
# $2: pipe-separated names to exclude (typically PKs + DreamHost-only columns)
# $3: pipe-separated names to null-preserve:
#     col = COALESCE(NULLIF(VALUES(col),0), `table`.col) so empty dump values
#     don't wipe locally reconstructed schedule↔report links.
# $4: target table name. Required when $3 is set: INSERT ... SELECT upserts
#     (t_schedule FROM _dump_schedule) put the source table in scope, so a
#     bare preserved column is ambiguous (MySQL ERROR 1052). Qualifying with
#     the target table is valid on MySQL 8.0 and MariaDB 10.x. VALUES() is
#     deprecated in MySQL 8.0.20+ but still works and is kept for MariaDB.
build_dup_update() {
  local cols="$1"
  local exclude="${2:-}"
  local null_preserve="${3:-}"
  local table="${4:-}"
  local result=""
  local existing
  IFS=',' read -ra arr <<< "$cols"
  for col in "${arr[@]}"; do
    [[ "|${exclude}|" == *"|${col}|"* ]] && continue
    if [[ "|${null_preserve}|" == *"|${col}|"* ]]; then
      if [[ -z "$table" ]]; then
        echo "ERROR: build_dup_update needs a target table to qualify null-preserve column $col" >&2
        exit 1
      fi
      existing="\`${table}\`.\`${col}\`"
      result="${result:+$result,}\`${col}\`=COALESCE(NULLIF(VALUES(\`${col}\`),0), ${existing})"
    else
      result="${result:+$result,}\`${col}\`=VALUES(\`${col}\`)"
    fi
  done
  echo "$result"
}

# Emit upsert SQL for a single table.
# $1: table name
# $2: pipe-separated extra columns to exclude from ON DUPLICATE KEY UPDATE
# $3: pipe-separated null-preserve columns (see build_dup_update)
emit_upsert() {
  local table="$1"
  local extra_exclude="${2:-}"
  local null_preserve="${3:-}"

  local cols
  cols=$(get_columns "$table")
  if [[ -z "$cols" ]]; then
    echo "-- WARNING: Could not find CREATE TABLE for $table in dump — using INSERT IGNORE fallback"
    extract_table "$table" | sed 's/^INSERT INTO /INSERT IGNORE INTO /'
    return
  fi

  local pk_cols
  pk_cols=$(get_pk_columns "$table")
  # Build exclude list: PKs + any extra columns (e.g. last_login_at)
  local exclude
  exclude=$(echo "${pk_cols}|${extra_exclude}" | sed 's/^|//; s/|$//')

  # Build backtick-quoted column list for explicit INSERT column names
  local col_list
  col_list=$(echo "$cols" | sed "s/,/\`,\`/g; s/^/\`/; s/$/\`/")

  local upd
  upd=$(build_dup_update "$cols" "$exclude" "$null_preserve" "$table")

  if [[ -z "$upd" ]]; then
    echo "-- WARNING: No update columns for $table — using INSERT IGNORE"
    extract_table "$table" | sed 's/^INSERT INTO /INSERT IGNORE INTO /'
    return
  fi

  # Add explicit column list to INSERT (needed for tables with DreamHost-only columns
  # like t_member.last_login_at that are absent from the dump's INSERT VALUES).
  # Then append ON DUPLICATE KEY UPDATE on the closing semicolon.
  extract_table "$table" \
    | sed "s/^INSERT INTO \`${table}\` VALUES /INSERT INTO \`${table}\` (${col_list}) VALUES /g" \
    | sed "s/;$/ ON DUPLICATE KEY UPDATE ${upd};/g"
}

# ── begin output ─────────────────────────────────────────────────────────────

{

if [[ "$MODE" == "upsert" ]]; then

cat <<HEADER
-- ============================================================
-- pwvinsights data sync (upsert mode)
-- Generated by: db/generate-repair-sql.sh --upsert
-- Source dump:  $DUMP_BASENAME
-- ============================================================
-- Upserts t_member, lu_member_type, t_mem_group, lu_activity_type,
-- lu_group_acttype, t_report, t_report_member, and t_rpt_* from the AWS
-- dump WITHOUT deleting existing rows first.
-- t_schedule and t_schedule_member use a selective mirror so
-- upstream removals propagate without losing older history.
-- lu_activity_type must stay current so new ActTypes (e.g. Winter
-- Maintenance Patrol) resolve by name/IsTrailWork without hardcoding IDs.
--
-- Rows in pwvinsights that are newer than the dump (e.g. from
-- sync-aws-csv.php) are preserved.  t_member.last_login_at is
-- never overwritten.
--
-- To hard-reset to the dump's exact state instead, regenerate
-- with --full-replace (one-time corruption repair only).
-- ============================================================

USE pwvinsights;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS        = 0;
SET UNIQUE_CHECKS              = 0;
SET AUTOCOMMIT                 = 0;
SET SESSION innodb_lock_wait_timeout = 120;

-- ── t_member (upsert, skip last_login_at) ────────────────────────────────────
HEADER

  emit_upsert "t_member" "last_login_at"
  echo "COMMIT;"

  echo ""
  echo "-- ── lu_activity_type + lu_group_acttype (lookup sync for new patrol types) ───"
  # Keep activity-type lookup current so Winter Patrol / Winter Maintenance Patrol
  # (and any future ActType) resolve by name and IsTrailWork without app hardcoding.
  # Additive upsert only — never deletes local-only rows.
  if grep -q "^CREATE TABLE \`lu_activity_type\`" "$DUMP"; then
    emit_upsert "lu_activity_type"
    echo "COMMIT;"
  else
    echo "-- WARNING: lu_activity_type not found in dump — lookup left untouched"
  fi
  if grep -q "^CREATE TABLE \`lu_group_acttype\`" "$DUMP"; then
    emit_upsert "lu_group_acttype"
    echo "COMMIT;"
  else
    echo "-- WARNING: lu_group_acttype not found in dump — group↔acttype map left untouched"
  fi

  echo ""
  echo "-- ── lu_member_type + t_mem_group (membership per group; additive upsert) ─────"
  # t_mem_group drives who is a PWV/CPNR/... member in the app (dashboard + member
  # search).  The dump stores a single MemTypeID (5 = Hike/Stock, 6 = Nordic); the
  # pwvinsights table stores MemTypeIDs as a comma list, so 5 -> '1,2' and every
  # other id maps to itself.  Never deletes: rows only in pwvinsights are kept.
  # Rows are only written for PersonIDs/GroupIDs that exist locally (FK checks are
  # off during the sync, so guard explicitly).
  mg_expected="PersonID,GroupID,MemTypeID,MemberSince,Recert,OrgStatusID,IsAdmin,IsMentor,TrngGroupID,AgreementDate"
  if [[ "$(get_columns t_mem_group)" == "$mg_expected" ]]; then
    if grep -q "^CREATE TABLE \`lu_member_type\`" "$DUMP"; then
      emit_upsert "lu_member_type"
      echo "COMMIT;"
    fi
    cat <<'MG_SQL'
DROP TEMPORARY TABLE IF EXISTS `_dump_mem_group`;
CREATE TEMPORARY TABLE `_dump_mem_group` (
  `PersonID` int unsigned NOT NULL, `GroupID` tinyint unsigned NOT NULL,
  `MemTypeID` tinyint unsigned DEFAULT NULL, `MemberSince` year DEFAULT NULL,
  `Recert` year DEFAULT NULL, `OrgStatusID` tinyint unsigned DEFAULT NULL,
  `IsAdmin` tinyint unsigned DEFAULT NULL, `IsMentor` tinyint unsigned DEFAULT NULL,
  `TrngGroupID` tinyint unsigned DEFAULT NULL, `AgreementDate` date DEFAULT NULL,
  PRIMARY KEY (`PersonID`,`GroupID`)
);
MG_SQL
    extract_table "t_mem_group" | sed 's/^INSERT INTO `t_mem_group` /INSERT INTO `_dump_mem_group` /'
    cat <<'MG_SQL'
INSERT INTO `t_mem_group`
  (`PersonID`,`GroupID`,`MemTypeIDs`,`MemberSince`,`Recert`,`OrgStatusID`,`IsAdmin`,`IsMentor`,`TrngGroupID`,`AgreementDate`)
SELECT d.`PersonID`, d.`GroupID`,
       CASE d.`MemTypeID` WHEN 5 THEN '1,2' ELSE CAST(d.`MemTypeID` AS CHAR) END,
       d.`MemberSince`, d.`Recert`, d.`OrgStatusID`, d.`IsAdmin`, d.`IsMentor`, d.`TrngGroupID`, d.`AgreementDate`
FROM `_dump_mem_group` d
WHERE EXISTS (SELECT 1 FROM `t_member` m WHERE m.`PersonID` = d.`PersonID`)
  AND EXISTS (SELECT 1 FROM `lu_group` g WHERE g.`GroupID` = d.`GroupID`)
  AND (d.`OrgStatusID` IS NULL OR EXISTS (SELECT 1 FROM `lu_org_status` o WHERE o.`OrgStatusID` = d.`OrgStatusID`))
ON DUPLICATE KEY UPDATE
  `MemTypeIDs`=VALUES(`MemTypeIDs`), `MemberSince`=VALUES(`MemberSince`), `Recert`=VALUES(`Recert`),
  `OrgStatusID`=VALUES(`OrgStatusID`), `IsAdmin`=VALUES(`IsAdmin`), `IsMentor`=VALUES(`IsMentor`),
  `TrngGroupID`=VALUES(`TrngGroupID`), `AgreementDate`=VALUES(`AgreementDate`);
DROP TEMPORARY TABLE `_dump_mem_group`;
COMMIT;
MG_SQL
  else
    echo "-- WARNING: t_mem_group columns in dump differ from the expected layout — t_mem_group NOT synced"
  fi

  echo ""
  echo "-- ── t_report ────────────────────────────────────────────────────────────────"
  # Preserve locally backfilled ScheduleID when the dump still has NULL/0
  # (AWS dumps currently leave ScheduleID empty for all reports).
  emit_upsert "t_report" "" "ScheduleID"
  echo "COMMIT;"

  echo ""
  echo "-- ── t_report_member ─────────────────────────────────────────────────────────"
  emit_upsert "t_report_member"
  echo "COMMIT;"

  echo ""
  echo "-- ── t_schedule + t_schedule_member (selective mirror) ───────────────────────"
  # The AWS system purges a schedule from its live tables once its report is
  # filed, so past schedules accumulate ONLY locally — the My Schedule
  # "Completed" view depends on that history.  The dump is authoritative for
  # future schedules (absent = cancelled) and for the member lists of any
  # schedule it still contains (member removals propagate while the schedule
  # is future-dated).  Past schedules absent from the dump are preserved.
  # (Plain upsert leaves removed members behind; a full delete+reinsert wipes
  # the accumulated history.  This does neither.)
  if grep -q "^CREATE TABLE \`t_schedule\`" "$DUMP"; then
    # Preserve locally backfilled ReportID when the dump still has NULL/0.
    sched_upd=$(build_dup_update "$(get_columns t_schedule)" "ScheduleID" "ReportID" "t_schedule")
    smem_upd=$(build_dup_update "$(get_columns t_schedule_member)" "ScheduleID|PersonID" "" "t_schedule_member")
    echo "DROP TEMPORARY TABLE IF EXISTS \`_dump_schedule\`;"
    echo "DROP TEMPORARY TABLE IF EXISTS \`_dump_schedule_member\`;"
    echo "CREATE TEMPORARY TABLE \`_dump_schedule\` LIKE \`t_schedule\`;"
    echo "CREATE TEMPORARY TABLE \`_dump_schedule_member\` LIKE \`t_schedule_member\`;"
    extract_table "t_schedule"        | sed 's/^INSERT INTO `t_schedule` /INSERT INTO `_dump_schedule` /'
    extract_table "t_schedule_member" | sed 's/^INSERT INTO `t_schedule_member` /INSERT INTO `_dump_schedule_member` /'
    cat <<'SCHED_SQL'
-- Future-dated schedules absent from the dump were cancelled upstream.
-- Past-dated schedules absent from the dump are completed history: AWS
-- purges a schedule as soon as its report is filed, so absence from the
-- dump is expected — never delete those.
DELETE s FROM `t_schedule` s
WHERE s.ActivityDate >= CURDATE()
  AND NOT EXISTS (SELECT 1 FROM `_dump_schedule` d WHERE d.ScheduleID = s.ScheduleID);
-- Orphaned member rows (FK cascade does not fire with FOREIGN_KEY_CHECKS=0)
DELETE sm FROM `t_schedule_member` sm
WHERE NOT EXISTS (SELECT 1 FROM `t_schedule` s WHERE s.ScheduleID = sm.ScheduleID);
-- For schedules the dump covers, mirror the member list exactly
DELETE sm FROM `t_schedule_member` sm
JOIN `_dump_schedule` d ON d.ScheduleID = sm.ScheduleID
LEFT JOIN `_dump_schedule_member` dm
  ON dm.ScheduleID = sm.ScheduleID AND dm.PersonID = sm.PersonID
WHERE dm.ScheduleID IS NULL;
SCHED_SQL
    echo "INSERT INTO \`t_schedule\` SELECT * FROM \`_dump_schedule\` ON DUPLICATE KEY UPDATE ${sched_upd};"
    # t_schedule_member is often PK-only (ScheduleID, PersonID). An empty
    # ON DUPLICATE KEY UPDATE list is a syntax error, so fall back to IGNORE.
    if [[ -z "$smem_upd" ]]; then
      echo "INSERT IGNORE INTO \`t_schedule_member\` SELECT * FROM \`_dump_schedule_member\`;"
    else
      echo "INSERT INTO \`t_schedule_member\` SELECT * FROM \`_dump_schedule_member\` ON DUPLICATE KEY UPDATE ${smem_upd};"
    fi
    echo "DROP TEMPORARY TABLE \`_dump_schedule\`;"
    echo "DROP TEMPORARY TABLE \`_dump_schedule_member\`;"
    echo "COMMIT;"
  else
    echo "-- WARNING: t_schedule not found in dump — existing schedule rows left untouched"
  fi

  echo ""
  echo "-- ── t_rpt_* detail tables ───────────────────────────────────────────────────"
  for tbl in \
    t_rpt_campsite \
    t_rpt_extra \
    t_rpt_maintained_to_std \
    t_rpt_maintenance_need \
    t_rpt_notrees \
    t_rpt_observation \
    t_rpt_other_campsite \
    t_rpt_parking_lot \
    t_rpt_sign_need \
    t_rpt_sign_work \
    t_rpt_trail_clearing \
    t_rpt_trail_work \
    t_rpt_tree_down \
    t_rpt_violation \
    t_rpt_weed
  do
    echo ""
    echo "-- ── $tbl"
    emit_upsert "$tbl"
    echo "COMMIT;"
  done

cat <<FOOTER

-- Ensure last_login_at column exists (no-op if already present)
SET @_add_ll = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE t_member ADD COLUMN last_login_at TIMESTAMP NULL DEFAULT NULL',
    'SELECT 1')
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 't_member'
    AND COLUMN_NAME  = 'last_login_at'
);
PREPARE _add_ll_stmt FROM @_add_ll;
EXECUTE _add_ll_stmt;
DEALLOCATE PREPARE _add_ll_stmt;

COMMIT;
SET AUTOCOMMIT        = 1;
SET UNIQUE_CHECKS     = 1;
SET FOREIGN_KEY_CHECKS = 1;

SELECT CONCAT(
  'Sync complete (upsert). ',
  't_member: ',             (SELECT COUNT(*) FROM t_member),             ' rows. ',
  't_mem_group: ',          (SELECT COUNT(*) FROM t_mem_group),          ' rows. ',
  'lu_activity_type: ',     (SELECT COUNT(*) FROM lu_activity_type),     ' rows. ',
  't_report: ',             (SELECT COUNT(*) FROM t_report),             ' rows. ',
  't_report_member: ',      (SELECT COUNT(*) FROM t_report_member),      ' rows. ',
  't_schedule: ',           (SELECT COUNT(*) FROM t_schedule),           ' rows. ',
  't_schedule_member: ',    (SELECT COUNT(*) FROM t_schedule_member),    ' rows. ',
  't_rpt_observation: ',    (SELECT COUNT(*) FROM t_rpt_observation),    ' rows. ',
  't_rpt_trail_clearing: ', (SELECT COUNT(*) FROM t_rpt_trail_clearing), ' rows.'
) AS result;
FOOTER

else
  # ── FULL-REPLACE mode (original repair behavior) ──────────────────────────

cat <<HEADER
-- ============================================================
-- ONE-TIME DATA REPAIR for pwvinsights (full-replace mode)
-- Generated by: db/generate-repair-sql.sh --full-replace
-- Source dump:  $DUMP_BASENAME
-- ============================================================
-- Replaces t_member, t_report, and t_report_member with the
-- authoritative data from the AWS dump.
-- Preserves: auth_sessions, auth_login_log, user_preferences.
--
-- WARNING: Any rows newer than the dump (e.g. from recent CSV
-- syncs) will be deleted.  Use --upsert for routine cron runs.
--
-- last_login_at: the column is dropped before insert and re-added
-- after.  To preserve it, back it up first:
--   CREATE TABLE _ll_bk AS SELECT PersonID, last_login_at FROM t_member;
-- Then after applying:
--   UPDATE t_member m JOIN _ll_bk b ON m.PersonID=b.PersonID
--     SET m.last_login_at=b.last_login_at;
--   DROP TABLE _ll_bk;
-- ============================================================

USE pwvinsights;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET UNIQUE_CHECKS     = 0;
SET AUTOCOMMIT        = 0;

-- Step 1: Clear tables in child→parent order (FK checks off)
DELETE FROM t_rpt_campsite;
DELETE FROM t_rpt_extra;
DELETE FROM t_rpt_maintained_to_std;
DELETE FROM t_rpt_maintenance_need;
DELETE FROM t_rpt_notrees;
DELETE FROM t_rpt_observation;
DELETE FROM t_rpt_other_campsite;
DELETE FROM t_rpt_parking_lot;
DELETE FROM t_rpt_sign_need;
DELETE FROM t_rpt_sign_work;
DELETE FROM t_rpt_trail_clearing;
DELETE FROM t_rpt_trail_work;
DELETE FROM t_rpt_tree_down;
DELETE FROM t_rpt_violation;
DELETE FROM t_rpt_weed;
DELETE FROM t_report_member;
DELETE FROM t_report;
DELETE FROM t_schedule_member;
DELETE FROM t_schedule;
DELETE FROM t_member;

-- Drop app-only column so the 22-column dump INSERT rows match.
SET @_drop_sql = (
  SELECT IF(COUNT(*) > 0,
    'ALTER TABLE t_member DROP COLUMN last_login_at',
    'SELECT 1')
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME  = 't_member'
    AND COLUMN_NAME = 'last_login_at'
);
PREPARE _drop_col FROM @_drop_sql;
EXECUTE _drop_col;
DEALLOCATE PREPARE _drop_col;

-- ── lu_activity_type + lu_group_acttype (additive upsert; not wiped above) ───
HEADER

  if grep -q "^CREATE TABLE \`lu_activity_type\`" "$DUMP"; then
    echo ""
    echo "-- ── lu_activity_type"
    emit_upsert "lu_activity_type"
  else
    echo "-- WARNING: lu_activity_type not found in dump — lookup left untouched"
  fi
  if grep -q "^CREATE TABLE \`lu_group_acttype\`" "$DUMP"; then
    echo ""
    echo "-- ── lu_group_acttype"
    emit_upsert "lu_group_acttype"
  else
    echo "-- WARNING: lu_group_acttype not found in dump — group↔acttype map left untouched"
  fi

  echo ""
  echo "-- ── t_member (22 AWS columns) ────────────────────────────────────────────────"

  extract_table "t_member"

  echo ""
  echo "-- ── t_report ────────────────────────────────────────────────────────────────"
  extract_table "t_report"

  echo ""
  echo "-- ── t_report_member ─────────────────────────────────────────────────────────"
  extract_table "t_report_member"

  echo ""
  echo "-- ── t_schedule ──────────────────────────────────────────────────────────────"
  extract_table "t_schedule"

  echo ""
  echo "-- ── t_schedule_member ───────────────────────────────────────────────────────"
  extract_table "t_schedule_member"

  echo ""
  echo "-- ── t_rpt_* detail tables ───────────────────────────────────────────────────"
  for tbl in \
    t_rpt_campsite \
    t_rpt_extra \
    t_rpt_maintained_to_std \
    t_rpt_maintenance_need \
    t_rpt_notrees \
    t_rpt_observation \
    t_rpt_other_campsite \
    t_rpt_parking_lot \
    t_rpt_sign_need \
    t_rpt_sign_work \
    t_rpt_trail_clearing \
    t_rpt_trail_work \
    t_rpt_tree_down \
    t_rpt_violation \
    t_rpt_weed
  do
    echo ""
    echo "-- ── $tbl"
    extract_table "$tbl"
  done

cat <<FOOTER

-- Step 2: Add last_login_at if not present
ALTER TABLE t_member ADD COLUMN last_login_at TIMESTAMP NULL DEFAULT NULL;

-- Step 3: Clean up app-side rows whose FKs point to members no longer in t_member
DELETE FROM user_preferences WHERE person_id NOT IN (SELECT PersonID FROM t_member);
DELETE FROM auth_sessions     WHERE person_id NOT IN (SELECT PersonID FROM t_member);

COMMIT;
SET AUTOCOMMIT        = 1;
SET UNIQUE_CHECKS     = 1;
SET FOREIGN_KEY_CHECKS = 1;

SELECT CONCAT(
  'Repair complete (full-replace). ',
  't_member: ',           (SELECT COUNT(*) FROM t_member),           ' rows. ',
  't_report: ',           (SELECT COUNT(*) FROM t_report),           ' rows. ',
  't_report_member: ',    (SELECT COUNT(*) FROM t_report_member),    ' rows. ',
  't_schedule: ',         (SELECT COUNT(*) FROM t_schedule),         ' rows. ',
  't_schedule_member: ',  (SELECT COUNT(*) FROM t_schedule_member),  ' rows. ',
  't_rpt_observation: ',  (SELECT COUNT(*) FROM t_rpt_observation),  ' rows. ',
  't_rpt_trail_clearing: ',(SELECT COUNT(*) FROM t_rpt_trail_clearing),' rows.'
) AS result;
FOOTER

fi

} > "$OUTPUT"

LINES=$(wc -l < "$OUTPUT")
echo "Done. $OUTPUT written ($LINES lines)."
echo ""
echo "Apply with:"
echo "  mysql -h mysql.gennetten.com -u USER -p pwvinsights < \"$OUTPUT\""
if [[ "$MODE" == "upsert" ]]; then
  echo ""
  echo "Reports newer than the dump are preserved in pwvinsights."
  echo "To also apply any rows newer than the dump, run:"
  echo "  php db/sync-aws-csv.php"
fi
