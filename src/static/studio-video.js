import { stored } from "./preferences.js";
import { attachStudioTabs } from "./studio-tabs.js";
import { attachStudioView } from "./studio-view.js";
import { attachSpeedMenu, rememberedSpeed, rememberSpeed, videoRates } from "./studio-speed.js";

const time = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;

export function attachStudioVideo(studio, czech) {
  const find = selector => studio.querySelector(selector);
  const video = find("video");
  const track = video.textTracks[0];
  const screen = find(".studio-screen");
  const mobile = matchMedia("(max-width: 760px)");
  const contents = [...studio.querySelectorAll(".studio-chapter")];
  const chapters = contents.filter(link => link.hasAttribute("data-chapter-start"));
  const read = find(".studio-chapter-read");
  const seek = find("[data-video-seek]");
  const transcript = [...studio.querySelectorAll("[data-cue-start]")];
  const control = name => find(`[data-reader-action="${name}"]`);
  const play = control("video-play");
  const captions = control("captions");
  const status = find("[data-video-status]");
  const captionState = find("[data-caption-state]");
  const clock = find("[data-video-time]");
  const paintSpeed = attachSpeedMenu(studio, czech ? "cs" : "en", rate => {
    video.playbackRate = rate;
    rememberSpeed("video", rate);
    syncSpeed();
  });
  const duration = () => Number.isFinite(video.duration) ? video.duration : 0;
  const unavailable = () => {
    status.textContent = czech ? "Video se nepodařilo přehrát." : "The video could not be played.";
  };
  function startPlayback() {
    video.play().catch(error => {
      if (error.name !== "AbortError") unavailable();
    });
  }
  let activeCue;
  let activeChapter;

  function paint() {
    const playing = !video.paused && !video.ended;
    studio.classList.toggle("reader-playing", playing);
    const label = playing ? (czech ? "Pozastavit video" : "Pause the video") : (czech ? "Přehrát video" : "Play the video");
    find("[data-video-label]").textContent = label;
    play.setAttribute("aria-label", label);
    play.title = label;
    play.setAttribute("aria-pressed", String(playing));
    const showing = track?.mode === "showing";
    captions.setAttribute("aria-pressed", String(showing));
    captionState.textContent = showing ? (czech ? "Zap." : "On") : (czech ? "Vyp." : "Off");
    const end = duration();
    clock.textContent = end ? time(video.currentTime) + " / " + time(end) : time(video.currentTime);
    seek.disabled = control("back").disabled = control("forward").disabled = !end;
    seek.max = end || 1;
    seek.value = video.currentTime;
    const cue = transcript.findLast(row => video.currentTime >= Number(row.dataset.cueStart) && video.currentTime < Number(row.dataset.cueEnd));
    if (cue !== activeCue) {
      activeCue?.removeAttribute("aria-current");
      cue?.setAttribute("aria-current", "true");
      activeCue = cue;
    }
    const chapter = chapters.findLast(link => Number(link.dataset.chapterStart) <= video.currentTime);
    if (chapter !== activeChapter) {
      activeChapter?.removeAttribute("aria-current");
      if (chapter) {
        chapter.setAttribute("aria-current", "true");
        read.hash = chapter.hash;
      }
      activeChapter = chapter;
    }
  }

  play.addEventListener("click", () => {
    if (video.paused || video.ended) startPlayback();
    else video.pause();
  });
  control("back").addEventListener("click", () => { video.currentTime = Math.max(0, video.currentTime - 10); });
  control("forward").addEventListener("click", () => { video.currentTime = Math.min(duration(), video.currentTime + 10); });
  seek.addEventListener("input", () => { video.currentTime = Number(seek.value); });
  captions.disabled = !track;
  captions.addEventListener("click", () => {
    track.mode = track.mode === "showing" ? "hidden" : "showing";
    paint();
  });
  const preferred = rememberedSpeed("video");
  if (videoRates.includes(preferred)) video.playbackRate = preferred;
  function syncSpeed() { paintSpeed(videoRates, video.playbackRate); }
  video.addEventListener("ratechange", syncSpeed);
  syncSpeed();
  for (const row of transcript) row.addEventListener("click", () => {
    video.currentTime = Number(row.dataset.cueStart);
    startPlayback();
  });
  for (const event of ["loadedmetadata", "durationchange", "timeupdate", "seeking", "seeked", "play", "pause", "ended"]) video.addEventListener(event, paint);
  video.addEventListener("play", () => { status.textContent = ""; });
  video.addEventListener("error", unavailable);
  video.textTracks.addEventListener("change", paint);
  const door = studio.closest("[data-visited-door]").dataset.visitedDoor;
  for (const box of studio.querySelectorAll("[data-video-mark]")) {
    const preference = `advent-video:${door}:${box.dataset.videoMark}`;
    box.checked = stored(preference) === "1";
    box.addEventListener("change", () => stored(preference, box.checked ? "1" : "0"));
  }
  if (track) track.mode = "showing";
  video.controls = false;
  video.preload = "metadata";
  clock.hidden = find(".studio-video-transport").hidden = find(".studio-video-ticks").hidden = false;
  studio.classList.add("studio-enhanced");
  attachStudioView(studio, () => {});
  const selectTab = attachStudioTabs(studio);
  const explainerTab = find("#tab-explainer");

  function readSection(link, focus) {
    const target = find(link.hash);
    const reading = target.closest(".studio-scroll");
    selectTab(explainerTab);
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    reading.scrollTop += target.getBoundingClientRect().top - reading.getBoundingClientRect().top - 8;
    if (focus) {
      target.focus({ preventScroll: true });
      if (mobile.matches) target.closest(".studio-pane").scrollIntoView({ block: "nearest" });
    }
  }

  if (read) {
    read.hidden = false;
    read.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      readSection(read, true);
    });
  }

  for (const link of contents) {
    const timed = link.hasAttribute("data-chapter-start");
    if (timed) {
      link.setAttribute("role", "button");
      link.addEventListener("keydown", event => {
        if (event.key !== " ") return;
        event.preventDefault();
        link.click();
      });
    }
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (timed) {
        video.currentTime = Number(link.dataset.chapterStart);
        if (video.paused || video.ended) startPlayback();
        screen.scrollIntoView({ block: "nearest" });
        paint();
      }
      if (!timed || !mobile.matches) readSection(link, !timed);
    });
  }
  paint();
}
