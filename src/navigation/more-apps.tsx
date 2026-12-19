import { service } from "ziran";
import { Button, Stack } from "ziran/mui/material";
import { word } from "./launcher-state";
import { werkzeugURL } from "./releases";

const installer = service("breeze-installer");
const source = installer("source");

export function MoreApps(props: { locale: number }) {
  const url = werkzeugURL(source);
  const destination = url.startsWith("https://f-droid.org/")
    ? "F-Droid" : word(props.locale, "website");
  const label = "Werkzeug · " + destination + " ↗";
  return (
    <Stack spacing={2}>
      <div className="breeze-coming">
        <strong>Inkfinity</strong>
        <span className="mui-body2">{word(props.locale, "soon")}</span>
      </div>
      {!url ? undefined : source === undefined ? (
        <a className="breeze-website" id="breeze-werkzeug" href={url}>
          {label}
        </a>
      ) : (
        <Button id="breeze-werkzeug" variant="outlined" onClick={() => installer(url)}>
          {label}
        </Button>
      )}
    </Stack>
  );
}
