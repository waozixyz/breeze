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
  // Storage and the guide can finish loading after the first practice card.
  // Keep the request pending until navigation actually leaves the carousel.
  let requested = false;
  let openedAt = 0;
  let cancelled = false;
  const cancel = () => {
    cancelled = true;
  };
  document.addEventListener("pointerdown", cancel, { once: true });
  document.addEventListener("keydown", cancel, { once: true });
  const deadline = performance.now() + 30000;
  function launch() {
    if (cancelled || performance.now() > deadline) {
      return;
    }
    if (get("breeze-guide-close")) {
      get("breeze-guide-close").click();
      requested = false;
    } else if (requested && !get("practice-kinds")) {
      // Initial storage hydration can remount the home page once.
      if (!openedAt) {
        openedAt = performance.now();
      }
      if (performance.now() - openedAt >= 2500) {
        return;
      }
    } else if (openedAt) {
      openedAt = 0;
      requested = false;
    } else if (action === "habits") {
      if (get("breeze-tab-habits")) {
        get("breeze-tab-habits").click();
        requested = true;
      }
    } else if (!get("practice-kinds")) {
      get("breeze-tab-practice")?.click();
    } else if (get(`practice-start-${id}`)) {
      const start = get(`practice-start-${id}`);
      if (!start.disabled && !requested) {
        start.click();
        requested = true;
      }
    } else {
      requested = false;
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
