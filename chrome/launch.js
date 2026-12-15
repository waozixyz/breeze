// Keep the extension's existing action menu and reminders on the packaged app.
let connection;

function updateVisibility() {
  if (document.hidden) {
    connection?.disconnect();
    connection = undefined;
  } else if (!connection) {
    connection = chrome.runtime.connect({ name: "inbe-visible-page" });
  }
}

updateVisibility();
document.addEventListener("visibilitychange", updateVisibility);

const params = new URLSearchParams(location.search);
const action = params.get("inbe_launch");
const key = params.get("practice");
const id = key === "sun_salutation" ? "sunsalutation" : key;
const get = (name) => document.getElementById(name);
if (
  action === "habits" ||
  (action === "start-practice" && ["whm", "meditation", "sunsalutation"].includes(id))
) {
  history.replaceState(null, "", location.pathname);
  const deadline = performance.now() + 60000;
  function launch() {
    if (performance.now() > deadline) {
      return;
    }
    if (get("breeze-guide-close")) {
      get("breeze-guide-close").click();
    } else if (action === "habits" && get("breeze-tab-habits")) {
      return get("breeze-tab-habits").click();
    } else if (get(`practice-start-${id}`)) {
      return get(`practice-start-${id}`).click();
    } else if (!get("practice-kinds")) {
      get("breeze-tab-practice")?.click();
    } else {
      const tab = get(
        id === "sunsalutation" ? "practice-kinds-tab-2" : "practice-kinds-tab-1"
      );
      if (tab?.getAttribute("aria-selected") !== "true") {
        tab?.click();
      } else {
        get("practice-home-carousel-next")?.click();
      }
    }
    setTimeout(launch, 350);
  }
  launch();
}
