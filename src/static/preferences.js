const session = new Map();
const modes = ["system", "light", "dark"];
const languages = ["en", "cs"];

export function stored(key, value) {
  if (value !== undefined) session.set(key, value);
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return session.get(key) ?? null;
  }
}

export function applyPreferences(language) {
  const url = new URL(location.href);
  const explicit = url.searchParams.get("lang");
  const remembered = stored("advent-language");
  // A calendar may offer one language only: never redirect to, or remember, a language it does not offer.
  const offered = document.documentElement.dataset.uiLanguages?.split(" ") ?? languages;
  if (languages.includes(explicit) && offered.includes(explicit)) stored("advent-language", explicit);
  else if (!explicit && offered.includes(remembered) && remembered !== language) {
    url.searchParams.set("lang", remembered);
    location.replace(url);
    return false;
  }
  applyThemePreferences();
  return true;
}

export function applyThemePreferences(explicit) {
  const pickers = document.querySelectorAll("[data-theme-picker]");
  function apply(value) {
    const mode = modes.includes(value) ? value : "system";
    for (const picker of pickers) picker.value = mode;
    if (mode === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = mode;
  }
  apply(explicit ?? stored("advent-theme"));
  for (const picker of pickers) {
    picker.closest("label").hidden = false;
    picker.addEventListener("change", () => {
      apply(picker.value);
      stored("advent-theme", picker.value);
    });
  }
}

export function applyCalendarPreferences() {
  const dialog = document.getElementById("add-calendar");
  if (!dialog) return;
  const time = dialog.querySelector("[data-calendar-time]");
  const alarm = dialog.querySelector("[data-calendar-alarm]");
  const download = dialog.querySelector("a[download]");
  const subscribe = dialog.querySelector("[data-calendar-subscribe]");

  time.value = stored("advent-calendar-time") ?? time.defaultValue;
  if (!time.validity.valid) time.value = time.defaultValue;
  alarm.checked = stored("advent-calendar-alarm") === "1";

  function updateLinks() {
    const url = new URL(download.href);
    url.searchParams.set("time", time.validity.valid ? time.value : time.defaultValue);
    url.searchParams.set("alarm", alarm.checked ? "1" : "0");
    download.href = url.href;
    subscribe.href = url.href.replace(/^https?:/, "webcal:");
  }
  time.addEventListener("input", () => {
    if (time.validity.valid) stored("advent-calendar-time", time.value);
    updateLinks();
  });
  time.addEventListener("blur", () => {
    if (!time.validity.valid) {
      time.value = time.defaultValue;
      stored("advent-calendar-time", time.value);
      updateLinks();
    }
  });
  alarm.addEventListener("change", () => {
    stored("advent-calendar-alarm", alarm.checked ? "1" : "0");
    updateLinks();
  });
  updateLinks();
}

export function rememberDoor(root) {
  const page = root.matches?.("[data-visited-door]") ? root : root.querySelector("[data-visited-door]");
  if (page) stored("advent-visited:" + page.dataset.visitedDoor, "1");
}

// The saved path keys predate public slugs and stay stable when a calendar moves.
export const doorKey = door => door.dataset.doorKey ?? door.pathname;

export function refreshDoors() {
  const filtering = document.querySelector("[data-favourites]")?.ariaPressed === "true";
  for (const heart of document.querySelectorAll("[data-heart]")) {
    heart.ariaPressed = String(stored("advent-favourite:" + heart.dataset.heart) === "1");
    heart.hidden = false;
  }

  let saved = 0;
  for (const card of document.querySelectorAll(".grid > .door")) {
    const href = card.querySelector("[data-door]");
    const heart = card.querySelector("[data-heart]");
    const favourite = heart?.ariaPressed === "true";
    const visited = href && stored("advent-visited:" + doorKey(href)) === "1";
    if (href) {
      card.classList.toggle("visited", visited);
      card.querySelector("[data-unvisited]").hidden = visited;
      card.querySelector("[data-visited]").hidden = !visited;
    }
    if (favourite) saved++;
    card.hidden = Boolean(filtering && !favourite);
  }
  const empty = document.querySelector("[data-no-favourites]");
  if (empty) empty.hidden = !(filtering && saved === 0);
  const progress = document.querySelector(".month-progress");
  if (progress) progress.hidden = Boolean(filtering);
  return filtering;
}

export function toggleFavourite(path) {
  const key = "advent-favourite:" + path;
  stored(key, stored(key) === "1" ? "0" : "1");
}

export function toggleHeart(button) {
  const card = button.closest(".door");
  toggleFavourite(button.dataset.heart);
  refreshDoors();
  if (card?.hidden && document.activeElement === button) document.querySelector("[data-favourites]").focus();
}
