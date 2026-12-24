import { readData, signal, writeData } from "ziran";
import { filled } from "ziran/text/format";
import { toast } from "waozi/practice/embedded";
import { practiceSettingsScope } from "waozi/practice/legacy";
import { accountKey } from "../navigation/launcher-state";
import { t } from "../i18n/locale";
import { legacyMigration, legacySupplement } from "./legacy";
import { legacyAudioMigration } from "./audio";

let job: ReturnType<typeof legacyAudioMigration> | undefined;
let selected = "";
let checked = false;
const missed = signal(0);

function receiptValue(name: string): string {
  return readData("breeze", name, "");
}

export function audioMigrationBusy() {
  return job !== undefined;
}

export function audioMigrationFrame(paused: boolean): boolean {
  const ready = legacyMigration.value === "done";
  const scope = ready ? practiceSettingsScope() ?? "" : "";
  const key = scope ? accountKey() : "";
  const current = key ? scope : "";
  if (current !== selected) {
    job?.stop();
    job = undefined;
    checked = false;
    missed.value = 0;
    selected = current;
  }
  if (!current || paused || checked) return false;
  // The supplement belongs to the original account AND server. Recheck the
  // durable selection before each step, including the final publication.
  const old = legacySupplement();
  if (!old) {
    job?.stop();
    job = undefined;
    checked = true;
    return false;
  }
  const receipt = "legacy-audio-v1-" + key;
  if (!job) {
    if (!(Number(old.settings.audio_custom_music_count) > 0 ||
          Number(old.settings.audio_custom_sound_count) > 0) ||
        receiptValue(receipt) === "done") {
      checked = true;
      return false;
    }
    job = legacyAudioMigration();
  }
  const result = job.step();
  if (result === "working") return true;
  // Leave failures retryable on the next launch. The original files stay intact.
  checked = true;
  missed.value = result === "failed" ? -1 : job.taken().skipped;
  job = undefined;
  if (!missed.value) {
    writeData("breeze", receipt, "done");
    if (receiptValue(receipt) !== "done") missed.value = -1;
  }
  return true;
}

export function AudioMigrationNotice(props: { locale: () => number }) {
  return toast("legacy-audio", () => {
    if (!missed.value) return "";
    const locale = props.locale();
    const detail = missed.value < 0 ? t(locale, "apps_write_error")
      : filled(t(locale, "backup_missing"), missed.value);
    return t(locale, "backup_music") + " · " + detail;
  });
}
