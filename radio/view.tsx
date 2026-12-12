import { viewport } from "ziran";
import { word } from "../launcher-state";
import {
  stations,
  station,
  status,
  tune,
  volume,
  setVolume,
  stopRadio,
  pollRadio
} from "./player";
import cabinet from "./player.webp";

export function Radio(props: { locale: number }) {
  const busy = status.value === "playing" || status.value === "connecting";
  const text = (key: string) => word(props.locale, key);
  const edge = Math.min(255, Math.max(130, Math.floor(viewport().height * 0.29)));
  return (
    <section className="breeze-column" onFrame={pollRadio}>
      <div className="hub-panel" style="align-items:center">
        <img src={cabinet} alt="" width={edge} height={edge} />
        <h2>{stations[station.value]}</h2>
        <span className="hub-muted" role="status">
          {text("radio_" + status.value)}
        </span>
        <div className="breeze-row">
          <button
            className="hub-icon"
            aria-label={text("previous")}
            onClick={() =>
              tune((station.value + stations.length - 1) % stations.length)
            }
          >
            ←
          </button>
          <button
            className="hub-button hub-primary"
            onClick={() => {
              if (busy) {
                stopRadio();
              } else {
                tune(station.value);
              }
            }}
          >
            {text(busy ? "radio_stop" : "play_button")}
          </button>
          <button
            className="hub-icon"
            aria-label={text("next")}
            onClick={() => tune((station.value + 1) % stations.length)}
          >
            →
          </button>
        </div>
        <div className="breeze-row">
          <button
            className="hub-icon"
            aria-label={text("music_volume_label") + " −"}
            onClick={() => setVolume(volume.value - 5)}
          >
            −
          </button>
          <span>{text("music_volume_label") + "  " + volume.value + "%"}</span>
          <button
            className="hub-icon"
            aria-label={text("music_volume_label") + " +"}
            onClick={() => setVolume(volume.value + 5)}
          >
            +
          </button>
        </div>
      </div>
      {stations.map((name, at) => (
        <button
          key={name}
          className={at === station.value ? "hub-button hub-primary" : "hub-button"}
          onClick={() => tune(at)}
        >
          {name}
        </button>
      ))}
    </section>
  );
}
