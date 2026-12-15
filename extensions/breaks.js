const form = document.querySelector("form");
const { inbeBreakConfig: config } = await chrome.storage.local.get("inbeBreakConfig");
form.enabled.checked = config.enabled;
const rows = config.timers.map((timer, index) => {
  const label = document.createElement("label");
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = timer.enabled;
  const minutes = document.createElement("input");
  minutes.type = "number";
  minutes.min = 0;
  minutes.max = 1440;
  minutes.step = "any";
  minutes.required = true;
  minutes.value = timer.limitS / 60;
  const name = ["Short break", "Rest", "Daily limit"][index];
  minutes.setAttribute("aria-label", `${name} interval in minutes`);
  label.append(toggle, name, minutes, "min");
  form.querySelector("#timers").append(label);
  return () => ({
    ...timer,
    enabled: toggle.checked,
    limitS: Math.round(minutes.valueAsNumber * 60)
  });
});
form.onsubmit = async (event) => {
  event.preventDefault();
  const result = await chrome.runtime.sendMessage({
    type: "inbe.breakConfig",
    config: { enabled: form.enabled.checked, timers: rows.map((read) => read()) }
  });
  form.querySelector("output").textContent = result.ok ? "Saved" : "Could not save";
};
