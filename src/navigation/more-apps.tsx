import { service, type Element, type Resource } from "ziran";
import { word } from "./launcher-state";
import { localDistribution } from "../profile/distribution";
import { listed, route, shop, shovey, werkzeug } from "./releases";
import shopBanner from "./banners/shop.webp";
import shoveyBanner from "./banners/shovey.webp";
import werkzeugBanner from "./banners/werkzeug.webp";

const installer = service("breeze-installer");
const source = installer("source");
const from = route(source);
const apps = listed(source, localDistribution().edition);

interface Offer {
  id: string;
  name: string;
  about: string;
  action: string;
  banner: Resource;
  url: string;
}

function face(offer: Offer): Element {
  return (
    <div className="breeze-offer-face">
      <img className="breeze-offer-banner" src={offer.banner} alt="" />
      <div className="breeze-offer-text">
        <strong>{offer.name}</strong>
        <span className="breeze-offer-about">{offer.about}</span>
        <span className="breeze-offer-action">{offer.action}</span>
      </div>
    </div>
  );
}

// The whole card opens the app. Android opens addresses through the provider.
function OfferCard(props: { offer: Offer }) {
  const offer = props.offer;
  const label = offer.name + " · " + offer.action;
  return source === undefined ? (
    <a
      id={"breeze-" + offer.id}
      className="breeze-offer"
      href={offer.url}
      aria-label={label}
    >
      {face(offer)}
    </a>
  ) : (
    <button
      id={"breeze-" + offer.id}
      className="breeze-offer"
      aria-label={label}
      onClick={() => {
        installer(offer.url);
      }}
    >
      {face(offer)}
    </button>
  );
}

// "web" names what the browser version is for: a game is played, tools open.
function action(locale: number, url: string, web: string): string {
  return url.startsWith("https://f-droid.org/")
    ? "F-Droid"
    : word(locale, from === "direct" ? "android" : web);
}

export function MoreApps(props: { locale: number }) {
  const text = (key: string) => word(props.locale, key);
  return (
    <div className="breeze-offers">
      {apps && shovey[from] !== "" ? (
        <OfferCard
          offer={{
            id: "shovey",
            name: "Shovey",
            about: text("shovey_about"),
            action: action(props.locale, shovey[from], "play_now"),
            banner: shoveyBanner,
            url: shovey[from]
          }}
        />
      ) : undefined}
      {apps ? (
        <OfferCard
          offer={{
            id: "werkzeug",
            name: "Werkzeug",
            about: text("werkzeug_about"),
            action: action(props.locale, werkzeug[from], "open"),
            banner: werkzeugBanner,
            url: werkzeug[from]
          }}
        />
      ) : undefined}
      <OfferCard
        offer={{
          id: "shop",
          name: text("shop"),
          about: text("shop_about"),
          action: text("shop_visit"),
          banner: shopBanner,
          url: shop
        }}
      />
    </div>
  );
}
