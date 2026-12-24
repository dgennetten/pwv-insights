#!/usr/bin/env bash
# End-to-end check for db/generate-repair-sql.sh --upsert.
#
# Builds a minimal mysqldump-style fixture, generates repair-data.sql, applies
# it to a local MySQL/MariaDB, and asserts:
#   1. the t_schedule INSERT ... SELECT upsert is no longer ambiguous
#   2. a locally backfilled nonzero ReportID / ScheduleID is kept when the
#      dump still has 0 or NULL
#   3. a nonzero dump value still overwrites the local link
#   4. the rest of the generated upsert SQL runs through COMMIT
#
# Usage (needs a local server; sudo mysql is fine):
#   bash db/test-repair-upsert.sh
#
# Does not touch DreamHost or production credentials.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

DUMP="$WORKDIR/dump.sql"
REPAIR_COPY="$WORKDIR/repair-data.sql"
DB_NAME="pwvinsights"

mysql_cmd() {
  if mysql --protocol=socket -e "SELECT 1" >/dev/null 2>&1; then
    mysql --protocol=socket "$@"
  elif sudo mysql -e "SELECT 1" >/dev/null 2>&1; then
    sudo mysql "$@"
  else
    echo "ERROR: cannot connect to a local MySQL/MariaDB server." >&2
    exit 1
  fi
}

echo "=== test-repair-upsert  $(mysql_cmd -N -e 'SELECT VERSION()') ==="

# ── fixture dump (mysqldump LOCK TABLES / CREATE TABLE shape) ────────────────

emit_table() {
  local table="$1"
  local create="$2"
  local insert="${3:-}"
  {
    echo "$create"
    echo "LOCK TABLES \`$table\` WRITE;"
    if [[ -n "$insert" ]]; then
      echo "$insert"
    fi
    echo "UNLOCK TABLES;"
    echo
  } >> "$DUMP"
}

: > "$DUMP"

emit_table t_member \
"CREATE TABLE \`t_member\` (
  \`PersonID\` int unsigned NOT NULL,
  \`FirstName\` varchar(50) NOT NULL,
  PRIMARY KEY (\`PersonID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_member\` VALUES (1,'Ada'),(2,'Ben');"

emit_table lu_activity_type \
"CREATE TABLE \`lu_activity_type\` (
  \`ActTypeID\` tinyint unsigned NOT NULL,
  \`ActTypeName\` varchar(50) DEFAULT NULL,
  \`IsTrailWork\` tinyint unsigned DEFAULT NULL,
  PRIMARY KEY (\`ActTypeID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`lu_activity_type\` VALUES (1,'Trail Patrol',0),(18,'Winter Patrol',NULL);"

emit_table lu_group_acttype \
"CREATE TABLE \`lu_group_acttype\` (
  \`GroupID\` tinyint unsigned NOT NULL,
  \`ActTypeID\` tinyint unsigned NOT NULL,
  PRIMARY KEY (\`GroupID\`,\`ActTypeID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`lu_group_acttype\` VALUES (10,1);"

emit_table lu_member_type \
"CREATE TABLE \`lu_member_type\` (
  \`MemTypeID\` tinyint unsigned NOT NULL,
  \`MemTypeName\` varchar(50) DEFAULT NULL,
  PRIMARY KEY (\`MemTypeID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`lu_member_type\` VALUES (1,'Hike');"

emit_table t_mem_group \
"CREATE TABLE \`t_mem_group\` (
  \`PersonID\` int unsigned NOT NULL,
  \`GroupID\` tinyint unsigned NOT NULL,
  \`MemTypeID\` tinyint unsigned DEFAULT NULL,
  \`MemberSince\` year DEFAULT NULL,
  \`Recert\` year DEFAULT NULL,
  \`OrgStatusID\` tinyint unsigned DEFAULT NULL,
  \`IsAdmin\` tinyint unsigned DEFAULT NULL,
  \`IsMentor\` tinyint unsigned DEFAULT NULL,
  \`TrngGroupID\` tinyint unsigned DEFAULT NULL,
  \`AgreementDate\` date DEFAULT NULL,
  PRIMARY KEY (\`PersonID\`,\`GroupID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_mem_group\` VALUES (1,10,1,2020,NULL,1,0,0,NULL,NULL);"

emit_table t_report \
"CREATE TABLE \`t_report\` (
  \`ReportID\` int unsigned NOT NULL,
  \`GroupID\` tinyint unsigned DEFAULT NULL,
  \`ActivityDate\` date DEFAULT NULL,
  \`ScheduleID\` int unsigned DEFAULT NULL,
  PRIMARY KEY (\`ReportID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_report\` VALUES (100,10,'2026-12-01',0),(101,10,'2026-12-02',NULL),(102,10,'2026-12-03',77);"

emit_table t_report_member \
"CREATE TABLE \`t_report_member\` (
  \`ReportID\` int unsigned NOT NULL,
  \`PersonID\` int unsigned NOT NULL,
  PRIMARY KEY (\`ReportID\`,\`PersonID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_report_member\` VALUES (100,1);"

# Dump ReportID is 0/NULL for completed history; 88 is a live upcoming link.
emit_table t_schedule \
"CREATE TABLE \`t_schedule\` (
  \`ScheduleID\` int unsigned NOT NULL,
  \`GroupID\` tinyint unsigned DEFAULT NULL,
  \`ActivityDate\` date DEFAULT NULL,
  \`WksiteID\` int unsigned DEFAULT NULL,
  \`ActTypeID\` tinyint unsigned DEFAULT NULL,
  \`SchedulerID\` int unsigned DEFAULT NULL,
  \`ReportID\` int unsigned DEFAULT NULL,
  PRIMARY KEY (\`ScheduleID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_schedule\` VALUES
  (50,10,'2026-12-01',1,1,1,0),
  (51,10,'2026-12-02',1,1,1,NULL),
  (52,10,'2026-12-20',1,1,1,0),
  (53,10,'2026-12-21',1,1,1,88);"

emit_table t_schedule_member \
"CREATE TABLE \`t_schedule_member\` (
  \`ScheduleID\` int unsigned NOT NULL,
  \`PersonID\` int unsigned NOT NULL,
  PRIMARY KEY (\`ScheduleID\`,\`PersonID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_schedule_member\` VALUES (50,1),(52,1),(53,2);"

emit_table t_rpt_observation \
"CREATE TABLE \`t_rpt_observation\` (
  \`ReportID\` int unsigned NOT NULL,
  \`ObsID\` int unsigned NOT NULL,
  PRIMARY KEY (\`ReportID\`,\`ObsID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_rpt_observation\` VALUES (100,1);"

emit_table t_rpt_trail_clearing \
"CREATE TABLE \`t_rpt_trail_clearing\` (
  \`ReportID\` int unsigned NOT NULL,
  \`TrailClearingID\` int unsigned NOT NULL,
  PRIMARY KEY (\`ReportID\`,\`TrailClearingID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`t_rpt_trail_clearing\` VALUES (100,1);"

for tbl in \
  t_rpt_campsite t_rpt_extra t_rpt_maintained_to_std t_rpt_maintenance_need \
  t_rpt_notrees t_rpt_other_campsite t_rpt_parking_lot t_rpt_sign_need \
  t_rpt_sign_work t_rpt_trail_work t_rpt_tree_down t_rpt_violation t_rpt_weed
do
  emit_table "$tbl" \
"CREATE TABLE \`$tbl\` (
  \`ReportID\` int unsigned NOT NULL,
  \`ItemID\` int unsigned NOT NULL,
  PRIMARY KEY (\`ReportID\`,\`ItemID\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;" \
"INSERT INTO \`$tbl\` VALUES (100,1);"
done

# ── generate ────────────────────────────────────────────────────────────────

bash "$SCRIPT_DIR/generate-repair-sql.sh" --upsert "$DUMP"
cp "$SCRIPT_DIR/repair-data.sql" "$REPAIR_COPY"

fail() { echo "FAIL: $*" >&2; exit 1; }

grep -q 'INSERT INTO `t_schedule` SELECT \* FROM `_dump_schedule` ON DUPLICATE KEY UPDATE' "$REPAIR_COPY" \
  || fail "generated SQL is missing the t_schedule INSERT ... SELECT upsert"

if grep -q 'ON DUPLICATE KEY UPDATE ;' "$REPAIR_COPY"; then
  fail "generated SQL has an empty ON DUPLICATE KEY UPDATE clause"
fi

grep -q '`ReportID`=COALESCE(NULLIF(VALUES(`ReportID`),0), `t_schedule`.`ReportID`)' "$REPAIR_COPY" \
  || fail "t_schedule ReportID preserve is not table-qualified"

grep -q '`ScheduleID`=COALESCE(NULLIF(VALUES(`ScheduleID`),0), `t_report`.`ScheduleID`)' "$REPAIR_COPY" \
  || fail "t_report ScheduleID preserve is not table-qualified"

if grep -E 'COALESCE\(NULLIF\(VALUES\(`(ReportID|ScheduleID)`\),0\), `(ReportID|ScheduleID)`\)' "$REPAIR_COPY"; then
  fail "generated SQL still has an unqualified preserved column"
fi

# Other INSERT ... SELECT upserts must not introduce bare preserved columns.
if grep -E 'INSERT INTO .* SELECT .* ON DUPLICATE KEY UPDATE .*COALESCE\(NULLIF\(VALUES\(`[^`]+`\),0\), `[^`]+`\)' "$REPAIR_COPY"; then
  fail "an INSERT ... SELECT upsert still coalesces to an unqualified column"
fi

# ── local schema + seed (pwvinsights is what the generated SQL USEs) ─────────

mysql_cmd <<'SQL'
DROP DATABASE IF EXISTS pwvinsights;
CREATE DATABASE pwvinsights CHARACTER SET utf8mb4;
USE pwvinsights;

CREATE TABLE t_member (
  PersonID int unsigned NOT NULL,
  FirstName varchar(50) NOT NULL,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (PersonID)
) ENGINE=InnoDB;

CREATE TABLE lu_activity_type (
  ActTypeID tinyint unsigned NOT NULL,
  ActTypeName varchar(50) DEFAULT NULL,
  IsTrailWork tinyint unsigned DEFAULT NULL,
  PRIMARY KEY (ActTypeID)
) ENGINE=InnoDB;

CREATE TABLE lu_group_acttype (
  GroupID tinyint unsigned NOT NULL,
  ActTypeID tinyint unsigned NOT NULL,
  PRIMARY KEY (GroupID, ActTypeID)
) ENGINE=InnoDB;

CREATE TABLE lu_member_type (
  MemTypeID tinyint unsigned NOT NULL,
  MemTypeName varchar(50) DEFAULT NULL,
  PRIMARY KEY (MemTypeID)
) ENGINE=InnoDB;

CREATE TABLE lu_group (
  GroupID tinyint unsigned NOT NULL,
  PRIMARY KEY (GroupID)
) ENGINE=InnoDB;

CREATE TABLE lu_org_status (
  OrgStatusID tinyint unsigned NOT NULL,
  PRIMARY KEY (OrgStatusID)
) ENGINE=InnoDB;

CREATE TABLE t_mem_group (
  PersonID int unsigned NOT NULL,
  GroupID tinyint unsigned NOT NULL,
  MemTypeIDs varchar(32) DEFAULT NULL,
  MemberSince year DEFAULT NULL,
  Recert year DEFAULT NULL,
  OrgStatusID tinyint unsigned DEFAULT NULL,
  IsAdmin tinyint unsigned DEFAULT NULL,
  IsMentor tinyint unsigned DEFAULT NULL,
  TrngGroupID tinyint unsigned DEFAULT NULL,
  AgreementDate date DEFAULT NULL,
  PRIMARY KEY (PersonID, GroupID)
) ENGINE=InnoDB;

CREATE TABLE t_report (
  ReportID int unsigned NOT NULL,
  GroupID tinyint unsigned DEFAULT NULL,
  ActivityDate date DEFAULT NULL,
  ScheduleID int unsigned DEFAULT NULL,
  PRIMARY KEY (ReportID)
) ENGINE=InnoDB;

CREATE TABLE t_report_member (
  ReportID int unsigned NOT NULL,
  PersonID int unsigned NOT NULL,
  PRIMARY KEY (ReportID, PersonID)
) ENGINE=InnoDB;

CREATE TABLE t_schedule (
  ScheduleID int unsigned NOT NULL,
  GroupID tinyint unsigned DEFAULT NULL,
  ActivityDate date DEFAULT NULL,
  WksiteID int unsigned DEFAULT NULL,
  ActTypeID tinyint unsigned DEFAULT NULL,
  SchedulerID int unsigned DEFAULT NULL,
  ReportID int unsigned DEFAULT NULL,
  PRIMARY KEY (ScheduleID)
) ENGINE=InnoDB;

CREATE TABLE t_schedule_member (
  ScheduleID int unsigned NOT NULL,
  PersonID int unsigned NOT NULL,
  PRIMARY KEY (ScheduleID, PersonID)
) ENGINE=InnoDB;

CREATE TABLE t_rpt_observation (
  ReportID int unsigned NOT NULL,
  ObsID int unsigned NOT NULL,
  PRIMARY KEY (ReportID, ObsID)
) ENGINE=InnoDB;

CREATE TABLE t_rpt_trail_clearing (
  ReportID int unsigned NOT NULL,
  TrailClearingID int unsigned NOT NULL,
  PRIMARY KEY (ReportID, TrailClearingID)
) ENGINE=InnoDB;
SQL

for tbl in \
  t_rpt_campsite t_rpt_extra t_rpt_maintained_to_std t_rpt_maintenance_need \
  t_rpt_notrees t_rpt_other_campsite t_rpt_parking_lot t_rpt_sign_need \
  t_rpt_sign_work t_rpt_trail_work t_rpt_tree_down t_rpt_violation t_rpt_weed
do
  mysql_cmd "$DB_NAME" -e "CREATE TABLE \`$tbl\` (ReportID int unsigned NOT NULL, ItemID int unsigned NOT NULL, PRIMARY KEY (ReportID, ItemID)) ENGINE=InnoDB;"
done

mysql_cmd "$DB_NAME" <<'SQL'
INSERT INTO lu_group VALUES (10);
INSERT INTO lu_org_status VALUES (1);
INSERT INTO t_member (PersonID, FirstName, last_login_at) VALUES
  (1, 'Ada-old', '2026-12-01 12:00:00');
-- Local backfill: dump will send 0/NULL for these completed links.
INSERT INTO t_report VALUES
  (100, 10, '2026-11-30', 50),
  (101, 10, '2026-11-30', 51),
  (102, 10, '2026-12-03', 1);
INSERT INTO t_schedule VALUES
  (50, 10, '2026-12-01', 1, 1, 1, 100),
  (51, 10, '2026-12-02', 1, 1, 1, 101),
  (52, 10, '2026-12-20', 9, 1, 1, 999),
  (53, 10, '2026-12-21', 1, 1, 1, 1);
INSERT INTO t_schedule_member VALUES (50, 1), (52, 1);
-- Future schedule cancelled upstream: present locally, absent from dump.
INSERT INTO t_schedule VALUES (99, 10, '2026-12-30', 1, 1, 1, NULL);
SQL

echo "▶  Applying generated repair-data.sql…"
mysql_cmd "$DB_NAME" < "$REPAIR_COPY"

assert_eq() {
  local got="$1" expected="$2" label="$3"
  if [[ "$got" != "$expected" ]]; then
    fail "$label: expected [$expected], got [$got]"
  fi
  echo "   ✓ $label = $got"
}

q() { mysql_cmd "$DB_NAME" -N -e "$1"; }

assert_eq "$(q "SELECT ReportID FROM t_schedule WHERE ScheduleID=50")" "100" \
  "schedule 50 keeps backfilled ReportID when dump has 0"
assert_eq "$(q "SELECT ReportID FROM t_schedule WHERE ScheduleID=51")" "101" \
  "schedule 51 keeps backfilled ReportID when dump has NULL"
assert_eq "$(q "SELECT IFNULL(ReportID,'NULL') FROM t_schedule WHERE ScheduleID=52")" "999" \
  "schedule 52 keeps backfilled ReportID when dump has 0"
assert_eq "$(q "SELECT ReportID FROM t_schedule WHERE ScheduleID=53")" "88" \
  "schedule 53 takes nonzero dump ReportID"
assert_eq "$(q "SELECT WksiteID FROM t_schedule WHERE ScheduleID=52")" "1" \
  "schedule 52 still updates non-preserved columns from the dump"
assert_eq "$(q "SELECT COUNT(*) FROM t_schedule WHERE ScheduleID=99")" "0" \
  "future schedule absent from dump is deleted"
assert_eq "$(q "SELECT ScheduleID FROM t_report WHERE ReportID=100")" "50" \
  "report 100 keeps backfilled ScheduleID when dump has 0"
assert_eq "$(q "SELECT ScheduleID FROM t_report WHERE ReportID=101")" "51" \
  "report 101 keeps backfilled ScheduleID when dump has NULL"
assert_eq "$(q "SELECT ScheduleID FROM t_report WHERE ReportID=102")" "77" \
  "report 102 takes nonzero dump ScheduleID"
assert_eq "$(q "SELECT FirstName FROM t_member WHERE PersonID=1")" "Ada" \
  "t_member FirstName upserts from the dump"
assert_eq "$(q "SELECT last_login_at FROM t_member WHERE PersonID=1")" "2026-12-01 12:00:00" \
  "t_member.last_login_at is preserved"
assert_eq "$(q "SELECT COUNT(*) FROM t_member WHERE PersonID=2")" "1" \
  "new dump member is inserted"
assert_eq "$(q "SELECT COUNT(*) FROM t_schedule_member WHERE ScheduleID=53 AND PersonID=2")" "1" \
  "t_schedule_member INSERT ... SELECT adds dump members"
assert_eq "$(q "SELECT COUNT(*) FROM t_schedule_member WHERE ScheduleID=52 AND PersonID=1")" "1" \
  "t_schedule_member keeps dump members for covered schedules"
assert_eq "$(q "SELECT ActTypeName FROM lu_activity_type WHERE ActTypeID=18")" "Winter Patrol" \
  "lu_activity_type upserts new types"

# Ambiguous form must still fail, proving the original diagnosis.
echo "▶  Confirming the unqualified COALESCE still raises ERROR 1052…"
set +e
AMBIG_OUT="$(mysql_cmd "$DB_NAME" -e "
DROP TEMPORARY TABLE IF EXISTS _dump_schedule;
CREATE TEMPORARY TABLE _dump_schedule LIKE t_schedule;
INSERT INTO _dump_schedule SELECT * FROM t_schedule WHERE ScheduleID=50;
INSERT INTO t_schedule SELECT * FROM _dump_schedule
  ON DUPLICATE KEY UPDATE ReportID=COALESCE(NULLIF(VALUES(ReportID),0), ReportID);
" 2>&1)"
AMBIG_RC=$?
set -e
[[ $AMBIG_RC -ne 0 ]] || fail "unqualified ReportID COALESCE unexpectedly succeeded"
echo "$AMBIG_OUT" | grep -q "ERROR 1052" || fail "expected ERROR 1052, got: $AMBIG_OUT"
echo "   ✓ unqualified INSERT ... SELECT COALESCE still errors 1052"

echo ""
echo "✓  test-repair-upsert passed"
