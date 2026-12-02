import { stored } from "./preferences.js";

export function attachStudioView(song, onChange) {
  const panel = song.querySelector("#studio-view");
  const controls = [...panel.querySelectorAll("[data-studio-view]")];
  const chips = [...song.querySelectorAll("[data-studio-toggle]")];
  const preference = name => `advent-studio:${name}`;
  const value = name => stored(preference(name));
  const on = name => {
    const setting = value(name);
    return setting === null ? name === "gloss" || name === "translation" : setting === "on";
  };
  const smallScreen = matchMedia("(max-width: 760px)");

  // The full translation now always shows below the lyrics: retire the old settings that toggled it.
  if (song.matches("[data-song]") && value("placement") === "below") stored(preference("placement"), "under");
  try { localStorage.removeItem(preference("fullTranslation")); } catch {}

  function paint() {
    for (const control of controls) {
      const { studioView: name } = control.dataset;
      if (control.type === "checkbox") {
        control.checked = on(name);
      } else {
        const fallback = name === "video" ? (smallScreen.matches ? "small" : "large")
          : name === "size" ? "standard" : control.options[0].value;
        const next = value(name);
        control.value = [...control.options].some(option => option.value === next) ? next : fallback;
        song.dataset[name] = control.value;
      }
    }
    for (const chip of chips) chip.setAttribute("aria-pressed", String(on(chip.dataset.studioToggle)));
  }

  function update(name, next) {
    stored(preference(name), next);
    paint();
    onChange();
  }
  function toggle(name) { update(name, on(name) ? "off" : "on"); }

  const day = song.closest(".studio-day");
  panel.querySelector(".studio-view-site").append(...day.querySelectorAll(".studio-head .theme"));
  const button = song.querySelector("[popovertarget=studio-view]");
  song.querySelector("[data-studio-tab-tools]").prepend(button);
  button.hidden = false;
  for (const control of controls) control.addEventListener("change", () => {
    update(control.dataset.studioView, control.type === "checkbox" ? (control.checked ? "on" : "off") : control.value);
  });
  for (const chip of chips) chip.addEventListener("click", () => toggle(chip.dataset.studioToggle));
  smallScreen.addEventListener("change", paint);
  if (!song.querySelector(".studio-video-strip")) panel.querySelector("[data-studio-view=video]").closest("label").hidden = true;
  paint();
  return {
    get gloss() { return on("gloss"); },
    get translation() { return on("translation"); },
    get grammar() { return on("grammar"); },
    toggle,
  };
}
