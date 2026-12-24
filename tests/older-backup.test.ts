import { print } from "ziran";
import { encodeHex } from "ziran/bytes/hex";
import { sha256 } from "ziran/crypto/sha256";
import { workspace } from "ziran/files/workspace";
import { openAt, openReadOnly } from "ziran/sqlite/sqlite";
import { encodeUtf8 } from "ziran/text/utf8";
import { create, open } from "ziran/zip/zip";
import { readLegacyLists } from "../src/lists/legacy";
import { olderBackup } from "../src/backup/older";

function check(value: boolean, label: string): void {
  if (!value) throw label;
}

// Synthetic rows using the columns from v2.1.62 src/storage/schema_sql.zi.
const files = workspace("older-test");
const root = files.root();
const current = "inbe-data/inbe.db";
const previous = "breathing-data/breathing.db";
const text = "Walk ![](diary:missing.png)";
function fixture(): void {
  const db = openAt(root, "sample.db", { create: true });
  try {
    db.exec(`
      CREATE TABLE meta(key,value);
      CREATE TABLE users(id,created_at,kind);
      INSERT INTO users VALUES('local-a',1,'local'),('remote-b',2,'remote');
      CREATE TABLE settings(user_id,key,value,updated_at);
      INSERT INTO settings VALUES
        ('local-a','max_rounds','4',1600000000),('remote-b','max_rounds','8',1600000000),
        ('local-a','sync_private_key','secret',1600000000),('local-a','minute_bell_enabled','1',1600000000),
        ('local-a','sun_salutation_character','2',1600000000),('local-a','meditation_duration_mode','1',1600000000);
      CREATE TABLE sessions(id,user_id,started_at,local_date,source,rounds_hash,updated_at);
      INSERT INTO sessions VALUES('session-a','local-a',1600000000,20200913,'manual',0,1600000000);
      CREATE TABLE session_rounds(session_id,round_index,seconds);
      INSERT INTO session_rounds VALUES('session-a',0,42);
      CREATE TABLE habits(id,user_id,name,description,color_r,color_g,color_b,sync_mode,sync_activity,
        counter_enabled,counter_target,sort_order,deleted_at,updated_at,weekdays,reminder_hour,deactivated,
        icon,schedule,questions,span,span_goal,span_low,span_high,custom_coins,coin_halves,difficulty,coins_from);
      INSERT INTO habits VALUES('habit-a','local-a','Walk','',10,20,30,0,0,0,1,0,0,1600000000,
        0,-1,0,0,'','',0,0,0,0,0,0,0,20200913);
      CREATE TABLE habit_days(habit_id,local_date,completed,count,session_count,updated_at);
      INSERT INTO habit_days VALUES('habit-a',20200913,1,1,0,1600000000);
      CREATE TABLE habit_entries(id,user_id,habit_id,local_date,started_at,ended_at,answers,deleted_at,updated_at);
      CREATE TABLE habit_changes(id,user_id);
      CREATE TABLE habit_rewards(id,user_id);
      CREATE TABLE habit_coins(id,user_id);
      CREATE TABLE elist_lists(id,user_id,title,sort_order,deleted_at,updated_at);
      INSERT INTO elist_lists VALUES('l','local-a','Trip',0,0,1),('b','remote-b','Private',0,0,1);
      CREATE TABLE elist_items(id,user_id,list_id,title,comment,done,sort_order,deleted_at,updated_at);
      INSERT INTO elist_items VALUES('t','local-a','l','Pack','boots',1,0,0,1),('x','local-a','l','Gone','',0,1,2,2);
    `);
    const day = JSON.stringify({
      version: 1,
      date: "2020-09-13",
      text,
      photos: []
    });
    const hash = sha256(day);
    const bytes = encodeUtf8(day);
    db.run("INSERT INTO settings VALUES('local-a',?,?,1600000000)", [
      "cell.diary.chunk." + hash + ".0",
      encodeHex(bytes)
    ]);
    db.run("INSERT INTO settings VALUES('local-a',?,?,1600000000)", [
      "cell.diary.file.2020-09-13.json",
      JSON.stringify({ hash, count: 1, size: bytes.length })
    ]);
  } finally {
    db.close();
  }
}

function read(entries: string[], broken = false) {
  const zip = create(root, "fixture.zip");
  for (const entry of entries) {
    if (broken) zip.writestr(entry, "damaged");
    else zip.write(root, "sample.db", entry);
  }
  zip.close();
  const archive = open(root, "fixture.zip");
  try {
    const result = olderBackup(archive);
    check(archive.ready(), "caller owns archive");
    return result;
  } finally {
    archive.close();
  }
}
try {
  fixture();
  const direct = openReadOnly(root, "sample.db");
  try {
    const old = readLegacyLists(direct, "local-a");
    check(
      old?.lists.length === 1 &&
        old.lists[0].id === "l" &&
        old.lists[0].title === "Trip" &&
        old.lists[0].sort_order === 0 &&
        old.lists[0].updated_at === 1 &&
        old.lists[0].deleted_at === 0,
      "legacy lists"
    );
    check(
      old?.tasks.length === 2 &&
        old.tasks[0].id === "t" &&
        old.tasks[0].done &&
        old.tasks[0].comment === "boots" &&
        old.tasks[0].sort_order === 0 &&
        old.tasks[0].updated_at === 1 &&
        old.tasks[0].deleted_at === 0 &&
        old.tasks[1].id === "x" &&
        old.tasks[1].done === false &&
        old.tasks[1].comment === "" &&
        old.tasks[1].sort_order === 1 &&
        old.tasks[1].updated_at === 2 &&
        old.tasks[1].deleted_at === 2,
      "legacy tasks"
    );
  } finally {
    direct.close();
  }
  for (const path of [current, previous]) {
    const result = read([path]);
    check(
      result?.diary?.days[0]?.text === text && result.missing === 1,
      "diary"
    );
    check(
      result?.habits?.habits[0]?.name === "Walk" &&
        result.habits.days.length === 1,
      "habits"
    );
    const practice = result?.practice;
    check(
      practice?.rows[0]?.id === "session-a" &&
        practice.rows[0].document.includes('"hold_seconds":42'),
      "session"
    );
    const settings = practice?.settings;
    check(
      settings?.whm_rounds === "4" &&
        settings.whm_reminder === "60" &&
        settings.voice_sunsalutation === "male" &&
        settings.meditation_minutes === "15" &&
        !JSON.stringify(settings).includes("secret"),
      "preferences"
    );
    const lists = result?.lists;
    check(
      Array.isArray(lists) &&
        lists.length === 1 &&
        lists[0].tasks.length === 1 &&
        lists[0].tasks[0].done &&
        lists[0].tasks[0].note === "boots",
      "lists"
    );
  }
  check(read([current, previous]) === undefined, "ambiguous");
  check(read(["other.db"]) === undefined, "foreign");
  check(read([current], true) === undefined, "corrupt");
  const damaged = openAt(root, "sample.db");
  try {
    damaged.exec(
      "UPDATE elist_items SET done=2; UPDATE sessions SET started_at=0"
    );
  } finally {
    damaged.close();
  }
  const partial = read([current]);
  const broken = openReadOnly(root, "sample.db");
  try {
    check(readLegacyLists(broken, "local-a") === undefined, "legacy damaged");
  } finally {
    broken.close();
  }
  check(
    partial?.diary?.days.length === 1 &&
      partial?.habits?.days.length === 1 &&
      partial?.lists === undefined &&
      partial?.practice === undefined,
    "only complete apps are offered"
  );
  print("Breeze 2.1.62 ZIP passed");
} finally {
  files.close();
}
