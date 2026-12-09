import { stored } from "./preferences.js";
import { guidedWord } from "./word-timing.js";
import { attachMenu } from "./studio-menu.js";

const preference = "advent-video-captions";

export function attachVideoCaptions(studio, video, czech) {
  const track = video.textTracks[0];
  const button = studio.querySelector('[data-reader-action="captions"]');
  const state = button.querySelector("[data-caption-state]");
  const menu = studio.querySelector("#studio-captions-menu");
  const items = [...menu.querySelectorAll("[data-caption-mode]")];
  const band = studio.querySelector(".studio-captions");
  const labels = czech ? { on: "Zap.", word: "Slovo po slově", off: "Vyp." }
    : { on: "On", word: "Word by word", off: "Off" };
  let wordsUrl = band.dataset.captionWords;
  const preferred = stored(preference);
  let mode = preferred === "word" && wordsUrl ? "word" : preferred === "off" ? "off" : "on";
  let wordsByCue;
  let requestedWords = false;
  let activeWords = [];
  let frame;

  function followWords() {
    cancelAnimationFrame(frame);
    const time = video.currentTime;
    for (const line of activeWords) {
      const index = guidedWord(line.timings, line.cue, time, 0);
      const interval = line.timings[index];
      // The song reader guides the eye across gaps. Video captions mark the spoken word only.
      const next = interval && interval[0] <= time && time < interval[1] ? line.spans[index] : undefined;
      if (line.marked === next) continue;
      line.marked?.classList.remove("is-reading");
      next?.classList.add("is-reading");
      line.marked = next;
    }
    if (activeWords.length && !video.paused && !video.ended) frame = requestAnimationFrame(followWords);
  }

  function paintCaption() {
    activeWords = [];
    band.replaceChildren();
    if (!band.hidden && track.activeCues?.length) {
      const copy = document.createElement("div");
      copy.className = "studio-caption-copy";
      for (const [index, cue] of Array.from(track.activeCues).entries()) {
        if (index) copy.append("\n");
        const text = cue.getCueAsHTML().textContent;
        const words = mode === "word" && wordsByCue?.get(Array.prototype.indexOf.call(track.cues, cue));
        if (!words || words.map(word => word.w).join(" ") !== text.trim().replace(/\s+/g, " ")) {
          copy.append(text);
          continue;
        }
        const spans = words.map(({ w }) => {
          const span = document.createElement("span");
          span.textContent = w;
          return span;
        });
        let wordIndex = 0;
        copy.append(...text.split(/(\S+)/).map((part, i) => i % 2 ? spans[wordIndex++] : part));
        activeWords.push({
          spans, timings: words.map(({ t, e }) => [t, e]),
          cue: { start: cue.startTime, end: cue.endTime },
        });
      }
      band.append(copy);
      band.scrollTop = 0;
    }
    followWords();
  }

  function paintMode() {
    const label = `${menu.getAttribute("aria-label")}: ${labels[mode]}`;
    state.textContent = labels[mode];
    button.setAttribute("aria-label", label);
    button.title = label;
    for (const item of items) {
      item.ariaChecked = String(item.dataset.captionMode === mode);
      if (item.dataset.captionMode !== "word") continue;
      item.ariaDisabled = String(!wordsUrl);
      item.querySelector("small").hidden = Boolean(wordsUrl);
    }
    band.hidden = !track || mode === "off";
    paintCaption();
  }

  async function loadWords() {
    if (mode !== "word" || requestedWords) return;
    requestedWords = true;
    try {
      const response = await fetch(wordsUrl);
      if (!response.ok) throw new Error("Video word timings unavailable");
      const words = await response.json();
      if (!Array.isArray(words) || !words.length) throw new Error("Missing video word timings");
      const grouped = new Map();
      for (const word of words) {
        if (!grouped.has(word.cue)) grouped.set(word.cue, []);
        grouped.get(word.cue).push(word);
      }
      wordsByCue = grouped;
    } catch {
      wordsUrl = undefined;
      if (mode === "word") mode = "on";
    }
    paintMode();
  }

  button.disabled = !track;
  attachMenu(button, menu, items, item => {
    mode = item.dataset.captionMode;
    stored(preference, mode);
    paintMode();
    loadWords();
  });
  if (track) {
    track.mode = "hidden";
    track.addEventListener("cuechange", paintCaption);
    for (const event of ["play", "pause", "ended", "seeked", "timeupdate"]) video.addEventListener(event, followWords);
  }
  paintMode();
  if (track) loadWords();
}
