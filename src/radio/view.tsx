import { toast } from "waozi/practice/embedded";
import { Button, Card, IconButton, Typography } from "ziran/mui/material";
import { Slider } from "ziran/mui/slider";
import { viewport } from "ziran";
import { word } from "../navigation/launcher-state";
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
    <section className="mui-stack" onFrame={pollRadio}>
      <Card variant="outlined" className="mui-stack breeze-player">
        <img src={cabinet} alt="" width={edge} height={edge} />
        <Typography component="h2" variant="h6">
          {stations[station.value]}
        </Typography>
        {toast("breeze-radio-status", () =>
          status.value === "" ||
          status.value === "stopped" ||
          status.value === "connecting" ||
          status.value === "playing"
            ? ""
            : text("radio_" + status.value)
        )}
        <div className="mui-row">
          <IconButton
            aria-label={text("previous")}
            onClick={() =>
              tune((station.value + stations.length - 1) % stations.length)
            }
          >
            ←
          </IconButton>
          <Button
            variant="contained"
            onClick={() => {
              if (busy) {
                stopRadio();
              } else {
                tune(station.value);
              }
            }}
          >
            {text(busy ? "radio_stop" : "play_button")}
          </Button>
          <IconButton
            aria-label={text("next")}
            onClick={() => tune((station.value + 1) % stations.length)}
          >
            →
          </IconButton>
        </div>
        <Typography variant="body2">
          {text("music_volume_label") + " · " + volume.value + "%"}
        </Typography>
        <div className="mui-row mui-full-width">
          <IconButton
            aria-label={text("music_volume_label") + " −"}
            onClick={() => setVolume(volume.value - 5)}
          >
            −
          </IconButton>
          <Slider
            id="radio-volume"
            label={() => text("music_volume_label")}
            value={() => volume.value}
            step={5}
            min={0}
            max={100}
            valueText={() => volume.value + "%"}
            onChange={(value) => setVolume(Number(value))}
          />
          <IconButton
            aria-label={text("music_volume_label") + " +"}
            onClick={() => setVolume(volume.value + 5)}
          >
            +
          </IconButton>
        </div>
      </Card>
      {stations.map((name, at) => (
        <Button
          key={name}
          variant={at === station.value ? "contained" : "outlined"}
          aria-pressed={at === station.value}
          onClick={() => tune(at)}
        >
          {name}
        </Button>
      ))}
    </section>
  );
}
