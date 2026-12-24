import { print } from "ziran";
import { service } from "ziran";
import { fileLibrary } from "ziran/files/workspace";

const legacy = service("breeze-legacy");
let observed = false;

function observe(time: number): boolean {
  if (observed || time < 10) return true;
  observed = true;
  const musicRoot = fileLibrary("practice-music").root();
  const results: Record<string, string | undefined> = {
    music: legacy("audio:music"),
    sounds: legacy("audio:sounds"),
    musicRoot,
    musicHash1: legacy("audio-hash:music:custom-01.wav"),
    musicHash2: legacy("audio-hash:music:custom-02.ogg"),
    copy1: legacy("copy-audio:music:custom-01.wav:" + musicRoot + "/fixture-1"),
    copyRepeat: legacy("copy-audio:music:custom-01.wav:" + musicRoot + "/fixture-1"),
    copySymlink: legacy("copy-audio:music:custom-09.wav:" + musicRoot + "/fixture-9"),
    invalidKind: legacy("audio:other"),
    missingHash: legacy("audio-hash:music:custom-99.wav"),
    badHashName: legacy("audio-hash:music:../custom-01.wav"),
    badCopyKind: legacy("copy-audio:other:custom-01.wav:/x/y"),
    outsideCopy: legacy(
      "copy-audio:music:custom-01.wav:" +
        String.fromCharCode(47) +
        "tmp" +
        String.fromCharCode(47) +
        "outside"
    )
  };
  print("AUDIO " + JSON.stringify(results));
  return false;
}

export default (
  <window title="Breeze legacy audio service" w={360} h={240}>
    <main onFrame={observe} />
  </window>
);
