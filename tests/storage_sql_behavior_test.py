#!/usr/bin/env python3
"""Exercise checked Ziran sync and export SQL against a real SQLite database."""

import json
import re
from pathlib import Path
import sqlite3


ROOT = Path(__file__).resolve().parents[1]


def load_sql(module):
    source = (ROOT / module).read_text()
    if module.endswith(".ts"):
        queries = dict(re.findall(
            r"^export const (\w+) = `([^`\\]*)`;", source, re.M))
        assert queries, f"no SQL template literals: {module}"
        assert all("${" not in sql for sql in queries.values()), module
        return queries
    lines = source.splitlines()
    queries = {}
    index = 0
    while index < len(lines):
        if lines[index].endswith(" :: #string SQL"):
            name = lines[index].split()[0]
            body = []
            index += 1
            while index < len(lines) and lines[index] != "SQL":
                body.append(lines[index])
                index += 1
            assert index < len(lines), f"unterminated SQL: {name}"
            queries[name] = "\n".join(body)
        index += 1
    return queries


sql = (load_sql("src/storage/sync_sql.zi") | load_sql("src/storage/export_sql.zi") |
       load_sql("build/packages/habits/src/host/habit_sync_sql.ts"))
db = sqlite3.connect(":memory:")
db.executescript(
    """
    CREATE TABLE sessions(
        id TEXT PRIMARY KEY, user_id TEXT, started_at INTEGER,
        local_date INTEGER, topic INTEGER, activity INTEGER, source TEXT,
        imported_at INTEGER, rounds_hash INTEGER, mood_before INTEGER,
        mood_after INTEGER, energy INTEGER, stress INTEGER, note TEXT,
        tags TEXT, details TEXT NOT NULL DEFAULT '{}',
        deleted_at INTEGER, updated_at INTEGER);
    CREATE TABLE session_rounds(
        session_id TEXT, round_index INTEGER, seconds INTEGER);
    CREATE TABLE meditation_logs(
        id TEXT PRIMARY KEY, user_id TEXT, session_id TEXT,
        duration_seconds INTEGER, completed_at INTEGER, updated_at INTEGER);
    CREATE TABLE social_snapshots(
        user_id TEXT, kind TEXT, json TEXT, updated_at INTEGER,
        PRIMARY KEY(user_id, kind));
    CREATE TABLE sync_outbox(
        entity_type TEXT, entity_id TEXT, local_date INTEGER,
        queued_at INTEGER NOT NULL DEFAULT 0,
        UNIQUE(entity_type, entity_id, local_date));
    CREATE TABLE habits(
        id TEXT PRIMARY KEY, user_id TEXT, name TEXT, color_r INTEGER,
        color_g INTEGER, color_b INTEGER, sync_mode INTEGER,
        sync_activity INTEGER, counter_enabled INTEGER,
        counter_target INTEGER, sort_order INTEGER, deleted_at INTEGER,
        updated_at INTEGER, weekdays INTEGER, reminder_hour INTEGER,
        deactivated INTEGER NOT NULL DEFAULT 0,
        icon INTEGER NOT NULL DEFAULT 0,
        schedule TEXT NOT NULL DEFAULT '',
        questions TEXT NOT NULL DEFAULT '',
        span INTEGER NOT NULL DEFAULT 0,
        span_goal INTEGER NOT NULL DEFAULT 0,
        span_low INTEGER NOT NULL DEFAULT 0,
        span_high INTEGER NOT NULL DEFAULT 0,
        difficulty INTEGER NOT NULL DEFAULT 0,
        custom_coins INTEGER NOT NULL DEFAULT 0,
        coin_halves INTEGER NOT NULL DEFAULT 0,
        coins_from INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE habit_entries(
        id TEXT PRIMARY KEY, user_id TEXT, habit_id TEXT, local_date INTEGER,
        started_at INTEGER, ended_at INTEGER, answers TEXT,
        start_minute INTEGER NOT NULL DEFAULT 0,
        deleted_at INTEGER, updated_at INTEGER);
    CREATE TABLE habit_days(
        habit_id TEXT, local_date INTEGER, completed INTEGER,
        count INTEGER, session_count INTEGER, updated_at INTEGER,
        completion_minute INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(habit_id, local_date));
    CREATE TABLE habit_changes(
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, habit_id TEXT NOT NULL,
        changed_at INTEGER NOT NULL, kind INTEGER NOT NULL,
        question INTEGER NOT NULL DEFAULT 0,
        question_text TEXT NOT NULL DEFAULT '',
        old_value TEXT NOT NULL DEFAULT '', new_value TEXT NOT NULL DEFAULT '',
        deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
    CREATE TABLE sync_remote_habit_map(
        old_id TEXT PRIMARY KEY, new_id TEXT);
    """
)
db.execute(
    "INSERT INTO sessions(id,user_id,activity,updated_at,deleted_at) "
    "VALUES('local','user',3,2000000000,0)"
)
db.execute("INSERT INTO session_rounds VALUES('local',0,999)")
db.execute("INSERT INTO sync_outbox(entity_type,entity_id,local_date) VALUES('session','local',0)")
db.execute(
    "INSERT INTO sessions(id,user_id,activity,updated_at,deleted_at) "
    "VALUES('deleted','user',2,1,1)"
)
response = json.dumps(
    {
        "changes": {
            "sessions": [
                {
                    "id": "remote", "started_at": "2026-09-26T12:00:00Z",
                    "updated_at": "2026-09-26T12:00:00Z",
                    "local_date": 20260926, "activity": 1,
                    "details": {"version": 1, "duration_seconds": 300},
                    "rounds": [{"round_index": 0, "hold_seconds": 80}],
                },
                {
                    "id": "local", "started_at": "2026-09-26T12:00:00Z",
                    "updated_at": "2026-09-26T12:00:00Z",
                    "local_date": 20260926, "activity": 1,
                    "rounds": [{"round_index": 0, "hold_seconds": 80}],
                },
            ],
            "meditation_logs": [
                {
                    "id": "log1", "session_id": "remote",
                    "duration_seconds": 300,
                    "completed_at": "2026-09-26T12:05:00Z",
                }
            ],
            "social_cache": [
                {"kind": "friends", "json": "{}",
                 "updated_at": "2026-09-26T12:00:00Z"}
            ],
        },
        "data": {"sessions": [], "meditation_logs": [], "social": []},
    }
)
for name in (
    "SyncSessionRoundDeleteSQL", "SyncSessionRoundsSQL", "SyncSessionsSQL",
    "SyncMeditationLogsSQL", "SyncSocialSQL", "SyncSocialCacheSQL",
):
    arguments = (response, "user") if "?2" in sql[name] else (response,)
    db.execute(sql[name], arguments)

assert db.execute(
    "SELECT activity,local_date FROM sessions WHERE id='remote'"
).fetchone() == (1, 20260926)
assert db.execute(
    "SELECT seconds FROM session_rounds WHERE session_id='remote'"
).fetchone() == (80,)
assert json.loads(db.execute(
    "SELECT details FROM sessions WHERE id='remote'"
).fetchone()[0]) == {"version": 1, "duration_seconds": 300}
assert db.execute(
    "SELECT activity FROM sessions WHERE id='local'"
).fetchone() == (3,), "newer local edit was overwritten"
assert db.execute(
    "SELECT seconds FROM session_rounds WHERE session_id='local'"
).fetchone() == (999,), "newer local rounds were overwritten"
assert db.execute(
    "SELECT duration_seconds FROM meditation_logs WHERE id='log1'"
).fetchone() == (300,)
assert db.execute(
    "SELECT kind FROM social_snapshots"
).fetchone() == ("friends",)
assert [row[1] for row in db.execute(sql["ExportSessionsSQL"])] == [3, 1]
assert [(row[1], row[2]) for row in db.execute(sql["ExportHealthConnectSQL"])] == [
    (3, 999), (1, 300)
]

db.execute(
    "INSERT INTO habits(id,user_id,name,deleted_at,updated_at) "
    "VALUES('old-habit','user','Walking',0,2000000000)"
)
db.execute("INSERT INTO habit_days(habit_id,local_date,completed,count,session_count,updated_at) VALUES('old-habit',20260925,1,3,0,2000000000)")
db.execute("INSERT INTO sync_outbox(entity_type,entity_id,local_date) VALUES('habit','old-habit',0)")
habit_response = json.dumps(
    {
        "changes": {
            "habits": [
                {"id": "new-habit", "name": "Walking", "updated_at": "2026-09-26T12:00:00Z"}
            ],
            "habit_days": [
                {"habit_id": "new-habit", "local_date": 20260926,
                 "completed": 1, "count": 2,
                 "updated_at": "2026-09-26T12:00:00Z"}
            ],
        },
        "data": {"habits": [], "habit_days": []},
    }
)
db.execute(sql["SyncHabitsSQL"], (habit_response, "user"))
db.execute(sql["SyncHabitDaysSQL"], (habit_response,))
db.execute(sql["SyncRemoteHabitMapSQL"], (habit_response,))
assert db.execute("SELECT old_id,new_id FROM sync_remote_habit_map").fetchone() == (
    "old-habit", "new-habit"
)
db.execute(sql["MergeRemoteHabitDaysSQL"])
db.execute(sql["InsertRemoteHabitDaysSQL"])
db.executescript(sql["FinishRemoteHabitIDsSQL"])
assert db.execute("SELECT id FROM habits WHERE id='old-habit'").fetchone() is None
assert db.execute(
    "SELECT count FROM habit_days WHERE habit_id='new-habit' AND local_date=20260925"
).fetchone() == (3,)
assert db.execute(
    "SELECT count FROM habit_days WHERE habit_id='new-habit' AND local_date=20260926"
).fetchone() == (2,)
assert db.execute(
    "SELECT entity_id FROM sync_outbox WHERE entity_type='habit'"
).fetchone() == ("new-habit",)

# Sync preserves a measured local minute when an older peer edits the same
# recorded activity. Date-only rows and moved entries have no measured hour.
day = {"habit_id": "new-habit", "local_date": 20260925, "completed": 1, "count": 3}
entry = {"id": "recorded-time", "habit_id": "new-habit", "local_date": 20260925,
         "started_at": 1790346600, "ended_at": 1790346900}
for date, day_patch, entry_patch, expected_day, expected_start in (
    ("2034-10-01", {"completion_minute": 1}, {"start_minute": 1440}, 1, 1440),
    ("2034-10-02", {"count": 4}, {"answers": "done"}, 1, 1440),
    ("2034-10-03", {"completion_minute": 0}, {"started_at": 1790346700}, 0, 0),
    ("2034-10-04", {"completion_minute": 81}, {"start_minute": 1450}, 81, 0),
    ("2034-10-05", {"completed": 0}, {"start_minute": 551}, 0, 551),
    ("2034-10-06", {}, {"start_minute": 0}, 0, 0),
):
    timestamp = date + "T12:00:00Z"
    incoming = json.dumps({"changes": {
        "habit_days": [dict(day, updated_at=timestamp) | day_patch],
        "habit_entries": [dict(entry, updated_at=timestamp) | entry_patch],
    }})
    db.execute(sql["SyncHabitDaysSQL"], (incoming,))
    db.execute(sql["SyncHabitEntriesSQL"], (incoming, "user"))
    assert db.execute(
        "SELECT completion_minute FROM habit_days WHERE habit_id='new-habit' AND local_date=20260925"
    ).fetchone() == (expected_day,), incoming
    assert db.execute(
        "SELECT start_minute FROM habit_entries WHERE id='recorded-time'"
    ).fetchone() == (expected_start,), incoming

# The server does not store whether a habit is deactivated yet, so a remote
# change without the field keeps the device's own choice.
db.execute(
    "INSERT INTO habits(id,user_id,name,deleted_at,updated_at,deactivated) "
    "VALUES('paused','user','Reading',0,1,1)"
)
for remote, expected in (
    ({"id": "paused", "name": "Reading", "updated_at": "2026-09-27T12:00:00Z"}, 1),
    ({"id": "paused", "name": "Reading", "deactivated": 0,
      "updated_at": "2026-09-28T12:00:00Z"}, 0),
):
    db.execute(sql["SyncHabitsSQL"], (json.dumps({"changes": {"habits": [remote]}}), "user"))
    assert db.execute(
        "SELECT deactivated FROM habits WHERE id='paused'"
    ).fetchone() == (expected,), remote

# A remote change without an icon keeps the device's icon; one with an icon
# takes it.
db.execute("UPDATE habits SET icon=5 WHERE id='paused'")
for remote, expected in (
    ({"id": "paused", "name": "Reading", "updated_at": "2026-09-29T12:00:00Z"}, 5),
    ({"id": "paused", "name": "Reading", "icon": 25,
      "updated_at": "2026-09-30T12:00:00Z"}, 25),
):
    db.execute(sql["SyncHabitsSQL"], (json.dumps({"changes": {"habits": [remote]}}), "user"))
    assert db.execute(
        "SELECT icon FROM habits WHERE id='paused'"
    ).fetchone() == (expected,), remote

# A change from a version without schedules keeps the device's schedules;
# one with schedules takes them.
weekly = "from=0;repeat=weekly;every=1;start=0;weekdays=9;month_days=0;last_day=0;week_of_month=0;formula="
db.execute("UPDATE habits SET schedule=? WHERE id='paused'", (weekly,))
for remote, expected in (
    ({"id": "paused", "name": "Reading", "updated_at": "2026-10-01T12:00:00Z"}, weekly),
    ({"id": "paused", "name": "Reading", "schedule": weekly + "\nfrom=20261013;repeat=none",
      "updated_at": "2026-10-02T12:00:00Z"}, weekly + "\nfrom=20261013;repeat=none"),
):
    db.execute(sql["SyncHabitsSQL"], (json.dumps({"changes": {"habits": [remote]}}), "user"))
    assert db.execute(
        "SELECT schedule FROM habits WHERE id='paused'"
    ).fetchone() == (expected,), remote

print("Ziran sync SQL preserved local edits, reconciled habits, and omitted deleted exports")
