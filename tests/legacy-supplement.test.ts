import { print } from "ziran";
import { openAt } from "ziran/sqlite/sqlite";
import { workspace } from "ziran/files/workspace";
import { readSupplement, decodeSupplement } from "../src/migration/supplement";

export function main() {
  const files = workspace("supplement-check");
  const db = openAt(files.root(), "fixture.db", { create: true });
  const scope = { user: "first", owner: "", node: "", syncEnabled: false };
  try {
    db.exec(`CREATE TABLE users(id,kind,created_at);
      INSERT INTO users VALUES('first','local',1),('second','local',2);
      CREATE TABLE meta(key,value);
      CREATE TABLE settings(user_id,key,value);
      INSERT INTO settings VALUES('first','reminder_count','1'),('first','reminder_0_hour','7'),
        ('first','audio_custom_sound_0_path','/private/storage/custom-01.wav'),
        ('first','sync_private_key','secret'),('second','reminder_0_hour','22');
      CREATE TABLE break_days(user_id,local_date,break_type,taken,natural,skipped,postponed,updated_at);
      INSERT INTO break_days VALUES('first',20261231,1,4,1,2,3,100),('first',20261225,0,8,1,1,1,1),
        ('second',20270101,2,9,1,1,1,1);`);
    const saved = readSupplement(db, scope, 20270101);
    if (!saved || saved.settings.reminder_0_hour !== "7" || saved.breaks.length !== 1 ||
        saved.breaks[0].localDate !== "2026-12-31" || saved.breaks[0].taken !== 4 ||
        saved.settings.audio_custom_sound_0_path !== "custom-01.wav") throw new Error("selected rows");
    const text = JSON.stringify(saved);
    if (text.includes("secret") || text.includes("private") || !decodeSupplement(text, scope) ||
        decodeSupplement(text, { ...scope, owner: "other" }) || decodeSupplement("{", scope) ||
        readSupplement(db, { ...scope, user: "second" }, 20270101)) throw new Error("receipt scope");
    db.exec("UPDATE break_days SET taken=-1");
    if (readSupplement(db, scope, 20270101)) throw new Error("invalid history");
    print("PASS supplemental receipt, storage scope and calendar boundary");
  } finally {
    db.close();
    files.close();
  }
}
