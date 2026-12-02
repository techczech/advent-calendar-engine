import { dayPanel } from "./day-panel.js";
import { applyCalendarPreferences, applyPreferences, applyThemePreferences, doorKey, refreshDoors, rememberDoor, stored, toggleFavourite, toggleHeart } from "./preferences.js";
import { animatePictureDoor, attachPicture, refreshPicture } from "./picture.js";
import { attachSong } from "./song.js";
import { attachStudioVideo } from "./studio-video.js";
import { mountPreviewRecording } from "./song-video.js";

const main = document.querySelector("main");
if (document.body.classList.contains("embed")) applyThemePreferences(document.documentElement.dataset.theme);
else if (applyPreferences(main.lang)) run();

function run() {
  const view = document.querySelector("[data-front-view]");
  if (view) {
    const url = new URL(location.href);
    const explicit = url.searchParams.get("view");
    if (["list", "picture"].includes(explicit)) stored("advent-view", explicit);
    else if (stored("advent-view") === "list" && view.dataset.frontView !== "list") {
      url.searchParams.set("view", "list");
      location.replace(url);
      return;
    }
  }
  const cs = main.lang === "cs";
  const toast = document.querySelector("[data-toast]");
  const { copied, select, loadError } = toast.dataset;
  let timeout;
  function announce(message, scope = document) {
    const status = scope?.querySelector("[data-copy-status]") ?? toast;
    clearTimeout(timeout);
    status.hidden = false;
    status.textContent = message;
    if (status === toast) timeout = setTimeout(() => { toast.hidden = true; }, 3600);
  }

  const openDialog = id => {
    const dialog = document.getElementById(id);
    dialog?.showModal();
    return dialog;
  };
  const refresh = () => refreshPicture(refreshDoors());
  const dayDialog = document.getElementById("day-panel");
  const panel = dayDialog && dayPanel(dayDialog, { mount, onFailure: () => announce(loadError) });

  function mountPreviewNavigation(preview) {
    const nav = preview.querySelector("[data-preview-nav]");
    const doors = [...main.querySelectorAll(".grid .door-link[data-door], .poster .picture-door[data-door]")];
    const index = doors.findIndex(door => doorKey(door) === preview.dataset.visitedDoor);
    if (index < 0) return;
    for (const [offset, label, rel] of [[-1, cs ? "Předchozí den" : "Previous door", "prev"],
      [1, cs ? "Další den" : "Next door", "next"]]) {
      const door = doors[index + offset];
      if (!door) continue;
      const link = document.createElement("a");
      link.className = "button";
      link.href = door.href;
      link.rel = rel;
      link.dataset.door = "";
      link.textContent = label;
      nav.append(link);
    }
    nav.hidden = nav.childElementCount === 0;
  }

  function mount(root) {
    for (const control of root.querySelectorAll("[data-dialog][hidden], [data-copy-link], [data-share], [data-copy-field], [data-favourites]")) {
      control.hidden = control.hasAttribute("data-native-share") && !navigator.share;
    }
    const videoPlay = root.querySelector("[data-video-play]");
    let pauseVideo;
    if (videoPlay) {
      const video = videoPlay.parentElement.querySelector("video");
      videoPlay.hidden = false;
      videoPlay.addEventListener("click", () => {
        video.play().catch(() => video.focus());
      });
      video.addEventListener("play", () => { videoPlay.hidden = true; }, { once: true });
      pauseVideo = () => video.pause();
    }
    rememberDoor(root);
    refresh();
    const song = root.querySelector("[data-song]");
    if (song) attachSong(song, cs);
    const videoStudio = root.querySelector("[data-studio-video]");
    if (videoStudio) attachStudioVideo(videoStudio, cs);
    if (root.matches?.("[data-day-preview]")) mountPreviewNavigation(root);
    const previewRecording = root.querySelector("[data-preview-recording]");
    if (previewRecording) return mountPreviewRecording(previewRecording, cs);
    return pauseVideo;
  }
  applyCalendarPreferences();
  mount(document);
  attachPicture();
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", refresh);

  const filter = document.querySelector("[data-favourites]");
  function showFavourites(show) {
    filter.ariaPressed = String(show);
    refresh();
  }

  const searchInput = document.querySelector("[data-search-input]");
  const normalize = value => value.toLocaleLowerCase(main.lang).normalize("NFD").replace(/\p{M}/gu, "");
  function search() {
    const results = document.querySelector("[data-results]");
    const index = document.querySelector("template[data-search-index]");
    const doors = index ? [...index.content.children] : [...document.querySelectorAll(".grid [data-door]")].map(link => {
      const li = document.createElement("li");
      const result = document.createElement("a");
      result.href = link.href;
      result.dataset.door = "";
      result.textContent = link.querySelector(".card-title").textContent;
      li.append(result);
      return li;
    });
    const query = normalize(searchInput.value.trim());
    const matches = doors.filter(li => normalize(li.textContent).includes(query));
    results.replaceChildren(...matches.map(li => li.cloneNode(true)));
    document.querySelector("[data-no-results]").hidden = matches.length > 0;
  }
  searchInput.addEventListener("input", search);
  function showSearch() {
    search();
    openDialog("search");
  }

  async function copy(text, field, scope, fallback) {
    try {
      await navigator.clipboard.writeText(text);
      announce(copied, scope);
    } catch {
      if (!field) {
        fallback?.();
        return;
      }
      field.focus();
      field.select();
      announce(select, scope);
    }
  }
  function shareFallback(url) {
    const dialog = openDialog("share");
    const field = dialog.querySelector("[data-share-address]");
    field.value = url;
    field.focus();
    field.select();
    announce(select, dialog);
  }
  async function share(url, scope) {
    if (navigator.share) {
      try {
        await navigator.share({ url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    await copy(url, undefined, scope, () => shareFallback(url));
  }

  let opening;
  document.addEventListener("click", async event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target.closest("a, button");
    if (!target) return;
    const scope = target.closest(".day-page, .day-preview");
    if (target.hasAttribute("data-door") && panel) {
      event.preventDefault();
      const searchDialog = target.closest("#search");
      searchDialog?.close();
      const picture = target.hasAttribute("data-picture-today")
        ? document.querySelector(".picture-today") : target.closest(".picture-door");
      const opener = searchDialog ? document.querySelector('[data-dialog="search"]') : target;
      if (picture && opening === picture) return;
      opening?.classList.remove("picture-opening");
      opening = picture;
      if (picture) {
        if (picture !== target) picture.scrollIntoView({ block: "center" });
        await animatePictureDoor(picture);
        if (opening !== picture) return;
        opening = undefined;
      }
      await panel.open(target.href, opener);
      picture?.classList.remove("picture-opening");
    } else if (target.hasAttribute("data-locked")) {
      event.preventDefault();
      document.querySelector("[data-date-notice]").textContent = target.dataset.opensLabel;
      document.getElementById("door-locked-heading").textContent = target.dataset.lockedName;
      openDialog("door-locked");
    } else if (target.hasAttribute("data-close-day")) {
      panel?.close();
    } else if (target.hasAttribute("data-close-dialog")) {
      target.closest("dialog").close();
    } else if (target.hasAttribute("data-dialog")) {
      event.preventDefault();
      if (target.dataset.dialog === "search") showSearch();
      else openDialog(target.dataset.dialog);
    } else if (target.hasAttribute("data-heart")) {
      toggleHeart(target);
      refresh();
    } else if (target === filter) {
      showFavourites(filter.ariaPressed !== "true");
    } else if (target.hasAttribute("data-show-all")) {
      showFavourites(false);
      filter.focus();
    } else if (target.hasAttribute("data-copy-field")) {
      const line = target.closest(".form-line");
      const field = line.querySelector("input, textarea");
      copy(field.value, field, target.closest(".rss, dialog"));
    } else if (target.hasAttribute("data-copy-link")) {
      const url = target.closest(".studio-head") ? location.href : new URL(target.dataset.copyLink, location.origin).href;
      copy(url, undefined, scope, () => shareFallback(url));
    } else if (target.hasAttribute("data-share")) {
      share(new URL(target.dataset.share, location.origin).href, scope);
    } else if (target.hasAttribute("data-photo")) {
      event.preventDefault();
      const photo = document.createElement("img");
      photo.src = target.href;
      photo.alt = target.querySelector("img").alt;
      document.querySelector("[data-enlarged-photo]").replaceChildren(photo);
      openDialog("picture");
    }
  });

  const single = document.querySelector("[data-single-keys]");
  single.checked = stored("advent-single-keys") !== "off";
  single.addEventListener("change", () => stored("advent-single-keys", single.checked ? "on" : "off"));
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        document.querySelector(".utility[open]") ||
        event.target.closest("input, textarea, select, audio, video, [contenteditable]")) return;

    const scope = dayDialog?.open ? dayDialog : main;
    const { key } = event;
    if (single.checked || event.key === "Escape") {
      scope.querySelector("[data-song], [data-studio-video]")?.dispatchEvent(new CustomEvent("song-key", { detail: event }));
      if (event.defaultPrevented) return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      if (dayDialog?.open) {
        const current = dayDialog.querySelector("[data-day-preview]").dataset.visitedDoor;
        const links = [...main.querySelectorAll(".grid .door-link[data-door], .poster .picture-door[data-door]")];
        const index = links.findIndex(link => doorKey(link) === current);
        const next = index < 0 ? undefined : links[index + (key === "ArrowLeft" ? -1 : 1)];
        if (next) {
          event.preventDefault();
          panel.open(next.href);
        }
        return;
      }
      const link = scope.querySelector(key === "ArrowLeft" ? "[rel=prev]" : "[rel=next]");
      if (link) {
        event.preventDefault();
        link.click();
      }
      return;
    }
    if (!single.checked) return;
    if (key === "?" || key === "/") {
      event.preventDefault();
      if (key === "/") showSearch();
      else openDialog("shortcuts");
    } else if (key.toLowerCase() === "f") {
      const picture = event.target.closest(".picture-door[data-door]");
      if (picture) {
        event.preventDefault();
        if (!event.repeat) {
          toggleFavourite(doorKey(picture));
          refresh();
        }
        return;
      }
      const heart = event.target.closest(".door")?.querySelector("[data-heart]") ?? scope.querySelector(":is(.day-page, .day-preview) [data-heart]");
      if (heart) {
        event.preventDefault();
        if (!event.repeat) {
          toggleHeart(heart);
          refresh();
        }
      }
    }
  });
}
