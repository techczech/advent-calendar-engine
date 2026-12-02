import { attachWordPopover } from "./word-popover.js";
import { WORD_LEAD, wordHighlighter } from "./word-timing.js";
import { stored } from "./preferences.js";
import { attachStudioTabs } from "./studio-tabs.js";
import { attachStudioView } from "./studio-view.js";
import { attachStudioExercises } from "./studio-exercises.js";
import { studioGaps } from "./studio-gaps.js";
import { attachStudioVocabulary } from "./studio-vocabulary.js";
import { attachSpeedMenu } from "./studio-speed.js";
import { songSources } from "./song-source.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const formatTime = time => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;

function attachProgress(song) {
  const day = song.closest("[data-visited-door]");
  const button = song.querySelector("[data-reader-progress]");
  const end = song.querySelector("[data-reader-end]");
  const dialog = song.querySelector("#reader-progress");
  const boxes = [...song.querySelectorAll("[data-song-mark]")];
  const preferenceName = "advent-song-progress:" + day.dataset.visitedDoor;
  const marks = new Set((stored(preferenceName) ?? "").split(",").filter(Boolean));

  function paint() {
    boxes.forEach(box => { box.checked = marks.has(box.dataset.songMark); });
    button.classList.toggle("has-progress", marks.size > 0);
  }

  boxes.forEach(box => box.addEventListener("change", () => {
    const mark = box.dataset.songMark;
    if (box.checked) marks.add(mark);
    else marks.delete(mark);
    stored(preferenceName, [...marks].join(","));
    paint();
  }));
  button.addEventListener("click", () => dialog.showModal());
  day.querySelector(".day-tools").prepend(button);
  button.hidden = false;
  end.hidden = false;
  paint();
}

export function attachSong(song, czech) {
  const find = selector => song.querySelector(selector);
  const all = selector => [...song.querySelectorAll(selector)];
  const dock = find("[data-reader-dock]");
  const status = find("[data-audio-status]");
  const untimed = find("[data-reader-untimed]");
  const untimedMessage = find("[data-untimed-message]");
  const lines = all("[data-reader-line]");
  const gaps = studioGaps(lines, czech);
  const markers = all(".reader-number");
  const annotatedWords = all(".word:has(> .grammar)");
  const markWord = wordHighlighter(lines);
  const stanzas = all("[data-stanza]").map(section => ({
    label: section.dataset.stanzaLabel,
    start: lines.indexOf(section.querySelector("[data-reader-line]")),
    length: section.querySelectorAll("[data-reader-line]").length,
  }));
  const stanzaButtons = all("[data-jump-stanza]");
  const where = find("[data-reader-where]");
  const stanzaLocation = find("[data-stanza-location]");
  const lineLocations = all("[data-line-location]");
  const nowLine = find("[data-studio-current-line]");
  const position = find("[data-reader-position]");
  const action = name => find(`[data-reader-action="${name}"]`);
  const play = action("play");
  const follow = action("follow");
  const clock = find("[data-reader-time]");
  const track = find("[data-reader-track]");
  const segments = find("[data-studio-segments]");
  const scrollPane = find("[data-lyrics-scroll]");
  const translationBlock = find("[data-full-translation]");
  const translationJump = find("[data-translation-jump]");
  const translationRows = new Map(all("[data-translation-line]").map(row => [Number(row.dataset.translationLine) - 1, row]));
  const hint = find("[data-reader-hint]");
  const listenOverlay = find(".studio-listening");
  const recordingFrame = find("[data-youtube-frame]");
  const playText = find("[data-play-text]");
  const playShort = find("[data-play-short]");
  const stop = action("stop");
  const stopAfter = () => stored(`advent-song-stop:${sources.selected}`) ?? (sources.selected === "audio" ? "on" : "off");
  const shortcutsButton = action("shortcuts");
  const shortcuts = find("#reader-shortcuts");
  const wholeButton = action("whole");
  const focusTools = find("[data-focus-tools]");
  const focusSteps = all("[data-focus-step]");
  const focusGapStep = find('[data-focus-step="3"]');
  const focusGap = find("[data-focus-gap]");
  const [focusPrevious, focusNext] = all("[data-focus-move]");
  const focusNavigation = find("[data-focus-nav]");
  const focusPlay = find("[data-focus-play]");
  const focusRepeat = find("[data-focus-repeat]");
  const focusMore = find("[data-focus-more]");
  const endProgress = action("progress-end");
  const whole = find("#reader-whole");
  const sheet = find("[data-reader-sheet]");
  let mode = "follow";
  let focusHelp = 0;
  let current = 0;
  let following = true;
  let followingTranslation = false;
  let currentTranslation;
  let playing = false;
  const loopByMode = { follow: false, line: false };
  const looping = () => loopByMode[mode] && oneLine?.repeat !== false;
  let oneLine = null;
  let frame;
  let gap;
  const wordNote = attachWordPopover(song, stopFollowing, {
    label(line) {
      if (!sources.cue(lines.indexOf(line), sources.selected)) return "";
      return `${czech ? "Přehrát řádek" : "Play this line"} · ${sources.selectedLabel}`;
    },
    play(line) { go(lines.indexOf(line), true); },
  });
  const closeNote = () => wordNote.close(false);
  const view = attachStudioView(song, () => {
    paintGrammar();
    lines.forEach(paintHelp);
    paintTranslation();
    wordNote.reposition();
  });
  paintGrammar();
  const sources = songSources(song, czech, sourceEvent);
  const linePlaying = index => playing && index === current && !song.classList.contains("reader-before-cue");
  const paintSpeed = attachSpeedMenu(song, czech ? "cs" : "en", rate => {
    sources.setRate(rate);
    syncDock();
  });
  const sourceActions = ["previous", "next", "replay", "loop"]
    .map(name => action(name)).filter(Boolean).map(control => [control, control.getAttribute("aria-label")]);

  function syncDock() {
    song.dataset.source = sources.selected ?? "text";
    for (const [index, marker] of markers.entries()) {
      const active = linePlaying(index);
      const playback = active || sources.cue(index, sources.selected) || sources.selected === "youtube";
      const label = active ? `${czech ? "Pozastavit řádek" : "Pause line"} ${index + 1} · ${sources.label}`
        : playback ? `${czech ? "Přehrát řádek" : "Play line"} ${index + 1} · ${sources.selectedLabel}`
        : `${czech ? "Nápověda k řádku" : "Help for line"} ${index + 1}`;
      if (marker.getAttribute("aria-label") !== label) marker.setAttribute("aria-label", label);
      if (playback) marker.setAttribute("aria-pressed", String(active));
      else marker.removeAttribute("aria-pressed");
    }
    hint.textContent = sources.available ? `${czech ? "Klepněte na řádek" : "Click a line"} · ${sources.selectedLabel}` : "";
    refreshExercisePlayback();
    if (!sources.available) return;
    if (listenOverlay) {
      listenOverlay.hidden = sources.selected !== "audio";
      recordingFrame.inert = !listenOverlay.hidden;
    }
    song.classList.toggle("reader-playing", playing);
    const command = playing ? play.dataset.pauseLabel : play.dataset.playLabel;
    const name = sources.current === "audio"
      ? (czech ? "čtený text" : "the spoken reading")
      : (czech ? sources.label : sources.label.toLowerCase());
    const label = `${command} ${name}`;
    playText.textContent = label;
    playShort.textContent = command;
    play.setAttribute("aria-label", label);
    play.setAttribute("aria-pressed", String(playing));
    play.title = label;
    const activeLine = linePlaying(current);
    focusPlay.setAttribute("aria-pressed", String(activeLine));
    focusPlay.querySelector("[data-focus-play-label]").textContent = activeLine
      ? `${czech ? "Pozastavit řádek" : "Pause this line"} · ${sources.label}`
      : `${czech ? "Přehrát řádek" : "Play this line"} · ${sources.selectedLabel}`;
    focusRepeat.setAttribute("aria-label", `${focusRepeat.textContent.trim()} · ${sources.selectedLabel}`);

    action("replay").disabled = !sources.cue(current, sources.selected);
    focusRepeat.disabled = action("replay").disabled && sources.selected !== "youtube";
    focusPlay.disabled = !activeLine && focusRepeat.disabled;
    action("loop").disabled = !sources.cue(current) || oneLine?.repeat === false;
    stop.disabled = !sources.hasCues(sources.selected);
    stop.setAttribute("aria-pressed", String(stopAfter() === "on"));
    paintSpeed(sources.rates, sources.rate);
    for (const [control, label] of sourceActions) {
      control.setAttribute("aria-label", `${label} · ${sources.label}`);
      control.title = control.getAttribute("aria-label");
    }
    action("loop").setAttribute("aria-pressed", String(looping()));
    follow.hidden = following;
    follow.textContent = czech ? `Zpět na řádek ${current + 1}` : `Back to line ${current + 1}`;
    syncTime();
  }

  let trackSource;
  let trackDuration;
  function syncTime() {
    if (!sources.available) return;
    const duration = sources.duration;
    clock.textContent = [formatTime(sources.time), duration && formatTime(duration)].filter(Boolean).join(" / ");
    track.disabled = !duration;
    track.max = duration || 1;
    track.value = sources.time;
    if (trackSource !== sources.current || trackDuration !== duration) {
      trackSource = sources.current;
      trackDuration = duration;
      const length = segments.parentElement;
      length.style.setProperty("--studio-playhead", "0%");
      const marks = duration ? lines.flatMap((_, index) => {
        const cue = sources.cue(index);
        if (!cue) return [];
        const mark = document.createElement("span");
        mark.style.left = (100 * cue.start / duration) + "%";
        mark.style.width = (100 * (cue.end - cue.start) / duration) + "%";
        return [mark];
      }) : [];
      segments.replaceChildren(...marks);
    }
    segments.parentElement.style.setProperty("--studio-playhead", (duration ? 100 * sources.time / duration : 0) + "%");
  }

  function keepInView(line, force = false) {
    if (!line?.getClientRects().length) return;
    const rect = line.getBoundingClientRect();
    const bounds = scrollPane.getBoundingClientRect();
    if (!force && rect.top >= bounds.top + 4 && rect.bottom <= bounds.bottom - 6) return;
    scrollPane.scrollTo({
      top: scrollPane.scrollTop + rect.top - bounds.top - 8,
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }

  function keepPlaybackInView(force = false) {
    const row = followingTranslation && !translationBlock?.hidden ? translationRows.get(current) : lines[current];
    keepInView(row, force);
  }

  function paintTranslation() {
    if (!translationBlock) return;
    translationBlock.hidden = mode === "line";
    if (translationJump) translationJump.hidden = translationBlock.hidden;
    if (translationBlock.hidden) followingTranslation = false;
  }

  // "Translation only" jumps to the full translation below the lyrics; it saves no setting.
  function jumpTo(target, focusTarget) {
    if (!target?.getClientRects().length) return;
    target.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
    focusTarget?.focus({ preventScroll: true });
  }
  translationJump?.addEventListener("click", () => {
    jumpTo(translationBlock, find("#studio-translation-title"));
    translationBlock.classList.remove("is-arrived");
    void translationBlock.offsetWidth;
    translationBlock.classList.add("is-arrived");
    setTimeout(() => translationBlock.classList.remove("is-arrived"), 1600);
  });
  find("[data-translation-back]")?.addEventListener("click", () => {
    const behavior = reducedMotion.matches ? "instant" : "smooth";
    scrollPane?.scrollTo({ top: 0, behavior });
    find("[data-reader-instructions]")?.scrollIntoView({ block: "nearest", behavior });
    translationJump?.focus({ preventScroll: true });
  });

  function syncPosition() {
    const stanzaIndex = stanzas.findLastIndex(stanza => stanza.start <= current);
    const stanza = stanzas[stanzaIndex];
    const relative = current - stanza.start + 1;
    const lineOf = (line, length) => czech ? `Řádek ${line} z ${length}` : `Line ${line} of ${length}`;
    stanzaLocation.textContent = stanzas.length > 1 ? `${stanza.label} · ${lineOf(relative, stanza.length)}` : "";
    lineLocations.forEach(element => { element.textContent = lineOf(current + 1, lines.length); });
    if (nowLine) nowLine.textContent = lines[current].querySelector("[data-lyric-text]").textContent;
    const translated = song.classList.contains("reader-before-cue") ? undefined : translationRows.get(current);
    if (translated !== currentTranslation) {
      currentTranslation?.removeAttribute("aria-current");
      translated?.setAttribute("aria-current", "true");
      currentTranslation = translated;
    }
    position.value = (current + 1) / lines.length;
    if (whole.open) {
      sheet.querySelector("[aria-current]")?.removeAttribute("aria-current");
      sheet.querySelector(`[data-sheet-line="${current}"]`).setAttribute("aria-current", "true");
    }
    for (const button of stanzaButtons) {
      const index = Number(button.dataset.jumpStanza);
      const active = index === stanzaIndex && !song.classList.contains("reader-before-cue");
      button.classList.toggle("is-done", index < stanzaIndex);
      if (active) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
      const count = button.querySelector("[data-stanza-count]");
      if (count) count.textContent = active ? `${relative}/${stanza.length}` : stanzas[index].length;
    }
  }

  function selectLine(index, scroll = false) {
    if (index < 0 || index >= lines.length) return;
    const previous = current;
    lines[previous].classList.remove("is-selected");
    markers[previous].removeAttribute("aria-current");
    current = index;
    markWord(current, null);
    if (mode === "line" && previous !== current) {
      focusHelp = 0;
      closeNote();
    }
    paintModeLines(previous);
    lines[current].classList.add("is-selected");
    markers[current].setAttribute("aria-current", "true");
    syncDock();
    syncPosition();
    if (following && scroll) keepPlaybackInView();
  }

  function pause() {
    playing = false;
    oneLine = null;
    clearTimeout(gap);
    gap = undefined;
    cancelAnimationFrame(frame);
    sources.pause();
    markWord(current, null);
    setBeforeCue(false);
    syncDock();
  }

  function setBeforeCue(before) {
    if (song.classList.contains("reader-before-cue") === before) return;
    song.classList.toggle("reader-before-cue", before);
    if (before) markers[current].removeAttribute("aria-current");
    else markers[current].setAttribute("aria-current", "true");
    syncPosition();
    syncDock();
  }

  function animate() {
    if (!playing || !sources.playing || gap !== undefined) return;
    const time = sources.time;
    const limit = oneLine ?? (looping() ? sources.cue(current) : null);
    if (limit && time >= limit.end - 0.015) {
      if (looping()) {
        const source = sources.current;
        gap = setTimeout(() => {
          gap = undefined;
          if (playing) start(limit.start, oneLine, source);
        }, (mode === "line" ? 1100 : 600) / sources.rate);
        markWord(current, null);
        sources.pause(false);
      } else {
        pause();
      }
      return;
    }
    const reached = sources.cueAt(time);
    const before = sources.current === "youtube" && !reached;
    setBeforeCue(before);
    if (!limit && reached && reached.index !== current) selectLine(reached.index, true);
    // Word highlighting can lead into the next line while line selection follows the playback clock.
    const upcoming = !limit && sources.nextCue(time);
    const cue = upcoming && time >= upcoming.start - WORD_LEAD ? upcoming : sources.cue(current);
    markWord(cue?.index ?? current, cue, time, cue?.explicitWords);
    syncTime();
    frame = requestAnimationFrame(animate);
  }

  function sourceEvent(event) {
    if (event === "play") {
      if (!playing) oneLine = null;
      playing = true;
      status.textContent = "";
      syncDock();
      cancelAnimationFrame(frame);
      animate();
    } else if (event === "error" || event === "blocked") {
      const original = sources.current === "youtube";
      pause();
      status.textContent = event === "blocked"
        ? (czech ? "Spusťte nahrávku tlačítkem ve videu." : "Use the play button in the video to start the recording.")
        : original
          ? (czech ? "Video z YouTube se nepodařilo přehrát." : "The YouTube recording could not be played.")
          : (czech ? "Čtený text se nepodařilo přehrát." : "The spoken reading could not be played.");
    } else if (event === "ended") {
      const cue = oneLine ?? sources.cue(current);
      if (playing && looping() && cue && gap === undefined) start(cue.start, oneLine, sources.current);
      else if (gap === undefined) pause();
    } else if (event === "pause") {
      if (playing && gap === undefined) pause();
    } else if (document.hidden && playing) {
      cancelAnimationFrame(frame);
      animate();
    } else syncDock();
  }

  function start(time, limit = null, source = sources.selected) {
    clearTimeout(gap);
    gap = undefined;
    cancelAnimationFrame(frame);
    status.textContent = "";
    oneLine = limit;
    playing = true;
    markWord(current, null);
    setBeforeCue(source === "youtube" && time === undefined && sources.time === 0);
    void sources.play(time, source);
    syncDock();
    frame = requestAnimationFrame(animate);
  }

  let offeredLine;
  function clearUntimed() {
    if (!untimed) return;
    offeredLine = undefined;
    untimed.hidden = true;
    untimedMessage.textContent = "";
  }

  function showUntimed() {
    offeredLine = current;
    untimed.hidden = false;
    untimedMessage.textContent = sources.hasCues("youtube")
      ? (czech ? "Tento řádek zatím není v nahrávce načasovaný." : "This line is not timed in the recording yet.")
      : (czech ? "Nahrávka zatím nemá časování po řádcích." : "This recording is not timed to the lines yet.");
    action("read-line").hidden = !sources.cue(current, "audio");
  }

  action("read-line")?.addEventListener("click", () => {
    const cue = sources.cue(offeredLine, "audio");
    if (!cue) return;
    following = true;
    selectLine(offeredLine, true);
    start(cue.start, cue, "audio");
  });

  function go(index, playFromLine = false) {
    if (index < 0 || index >= lines.length) return;
    if (sources.current !== sources.selected) pause();
    const wasPlaying = playing;
    clearUntimed();
    if (index !== current) closeNote();
    following = true;
    selectLine(index, true);
    const cue = sources.cue(current, sources.selected);
    pendingLine = cue?.start;
    if (cue && (playFromLine || wasPlaying)) {
      pendingLine = undefined;
      start(cue.start, mode === "line" || stopAfter() === "on" ? cue : null);
    }
    else if (!cue && sources.selected === "youtube" && (playFromLine || wasPlaying)) showUntimed();
    else if (wasPlaying && sources.selected === "audio") pause();
  }

  let pendingLine;
  function toggle() {
    if (playing) {
      pause();
      return;
    }
    const cue = sources.cue(current, sources.selected);
    following = true;
    keepPlaybackInView();
    const outside = cue && (sources.time < cue.start || sources.time >= cue.end - 0.03);
    const seekToCue = sources.selected === "youtube" ? looping() && outside
      : cue && (sources.ended || sources.time < cue.start || (looping() && outside));
    const time = pendingLine ?? (seekToCue ? cue.start : undefined);
    start(time, cue && (mode === "line" || stopAfter() === "on") ? cue : null);
    pendingLine = undefined;
  }

  function replay() {
    const cue = sources.cue(current, sources.selected);
    if (!cue) {
      if (sources.selected === "youtube") showUntimed();
      return;
    }
    following = true;
    keepPlaybackInView();
    start(cue.start, cue);
    pendingLine = undefined;
  }

  function selectSource(source) {
    pause();
    pendingLine = undefined;
    status.textContent = "";
    clearUntimed();
    sources.select(source);
    syncDock();
  }

  for (const control of sources.controls) control.addEventListener("change", () => {
    selectSource(control.value);
    sources.prepare();
  });
  const recording = sources.recording;
  recording?.button.addEventListener("click", () => {
    if (recording.visible) {
      if (sources.current === "youtube") pause();
      recording.hide();
      return;
    }
    if (sources.selected !== "youtube") selectSource("youtube");
    start();
  });

  dock.hidden = false;
  scrollPane.addEventListener("scroll", wordNote.reposition, { passive: true });

  if (sources.available) {
    for (const event of ["wheel", "touchmove"]) window.addEventListener(event, ({ target }) => {
      if (!dock.contains(target) && !target.closest?.("dialog, .reader-aside, .reader-stanza-strip")) stopFollowing();
    }, { passive: true });
    window.addEventListener("pointerdown", event => {
      if (event.clientX >= document.documentElement.clientWidth) stopFollowing();
    });
    window.addEventListener("keydown", event => {
      if (!event.defaultPrevented && ["PageUp", "PageDown", "Home", "End"].includes(event.key) &&
          !event.target.closest("dialog, input, textarea, select")) stopFollowing();
    });
    play.addEventListener("click", toggle);
    track.addEventListener("change", () => {
      const time = Number(track.value);
      const cue = sources.cueAt(time);
      if (cue) selectLine(cue.index, true);
      start(time, cue && (mode === "line" || stopAfter() === "on") ? cue : null, sources.current);
    });
    action("replay").addEventListener("click", replay);

    action("loop").addEventListener("click", () => {
      loopByMode[mode] = !loopByMode[mode];
      if (!looping() && gap !== undefined) {
        if (oneLine) pause();
        else start();
      }
      const cue = sources.cue(current);
      if (looping() && playing && cue && (sources.time < cue.start || sources.time >= cue.end)) start(cue.start);
      syncDock();
    });
    stop.addEventListener("click", () => {
      const enabled = stopAfter() !== "on";
      stored(`advent-song-stop:${sources.selected}`, enabled ? "on" : "off");
      if (playing && sources.current === sources.selected && mode !== "line") {
        oneLine = enabled ? sources.cue(current) : null;
      }
      syncDock();
    });
    follow.addEventListener("click", () => {
      following = true;
      closeNote();
      keepPlaybackInView(true);
      syncDock();
      play.focus({ preventScroll: true });
    });
  }
  function stopFollowing() {
    if (!playing || !following) return;
    following = false;
    syncDock();
  }

  function activateLine(index, keyboard, translated = false) {
    followingTranslation = translated;
    if (sources.cue(index, sources.selected) || sources.selected === "youtube") go(index, true);
    else showLineHelp(lines[index], !lines[index].classList.contains("is-help-open"), keyboard);
  }

  markers.forEach((marker, index) => {
    marker.hidden = false;
    marker.addEventListener("click", event => {
      if (linePlaying(index)) pause();
      else activateLine(index, !event.detail);
    });
  });
  for (const [index, row] of translationRows) {
    row.addEventListener("click", event => activateLine(index, !event.detail, true));
  }

  function paintGrammar() {
    song.classList.toggle("reader-grammar", view.grammar);
    for (const word of annotatedWords) word.open = view.grammar;
  }

  function paintHelp(line) {
    const local = line.classList.contains("is-help-open");
    const focused = mode === "line" && line === lines[current];
    const fillingGaps = focused && focusHelp === 3;
    const gloss = mode === "line" ? focused && !fillingGaps && focusHelp >= 1 : local || view.gloss;
    const meaning = mode === "line" ? focused && focusHelp === 2 : local || view.translation;
    const open = line.querySelector("[data-line-help]");
    line.dataset.lineHelpLevel = meaning ? 2 : gloss ? 1 : 0;
    line.classList.toggle("has-gloss", gloss);
    line.classList.toggle("has-translation", meaning && Boolean(line.querySelector(".translation")));
    open.hidden = mode !== "line" || fillingGaps || gloss || meaning || (focused && view.grammar);
    line.querySelector(".reader-line-detail").hidden = fillingGaps || !open.hidden;
    line.querySelector("[data-hide-help]").hidden = mode === "line" || !local;
    const meaningButton = line.querySelector("[data-line-meaning]");
    if (meaningButton) meaningButton.hidden = mode === "line" || !gloss || meaning;
  }

  function setFocusHelp(level, keyboard = false) {
    focusHelp = level;
    if (level === 3) closeNote();
    const line = lines[current];
    paintHelp(line);
    paintFocusSteps();
    wordNote.reposition();
    if (keyboard && level === 1) line.querySelector("summary")?.focus({ preventScroll: true });
    keepInView(line);
  }

  function paintFocusSteps() {
    focusSteps.forEach((button, index) => button.setAttribute("aria-pressed", String(focusHelp === index)));
    if (focusGapStep) {
      focusGapStep.hidden = !gaps.has(current);
      focusMore.hidden = focusHelp === 3;
      focusGap.hidden = focusHelp !== 3;
      if (!focusGap.hidden) {
        const card = gaps.card(current);
        if (card.parentElement !== focusGap) focusGap.replaceChildren(card);
      }
    }
    focusMore.disabled = focusHelp === 2;
  }

  function paintModeLines(previous) {
    const near = new Set();
    for (const index of [previous, current]) {
      for (let offset = -1; offset <= 2; offset++) {
        if (lines[index + offset]) near.add(index + offset);
      }
    }
    for (const index of near) {
      const line = lines[index];
      const context = mode === "line" && index !== current && index >= current - 1 && index <= current + 2;
      line.classList.toggle("reader-context", context);
      const label = line.querySelector("[data-focus-position]");
      label.hidden = mode !== "line" || index !== current;
      if (!label.hidden) label.textContent = czech ? `Řádek ${current + 1} z ${lines.length}` : `Line ${current + 1} of ${lines.length}`;
      paintHelp(line);
    }
    if (mode === "line") {
      lines[current].querySelector("[data-focus-slot]").append(focusTools);
      endProgress.hidden = current !== lines.length - 1;
      paintFocusSteps();
    }
    focusPrevious.disabled = action("previous").disabled = current === 0;
    focusNext.disabled = action("next").disabled = current === lines.length - 1;
  }

  function switchMode(next, scroll = true) {
    if (mode === next && scroll) return;
    closeNote();
    mode = next;
    paintTranslation();
    const focused = mode === "line";
    song.classList.toggle("reader-mode-line", focused);
    focusNavigation.hidden = focusTools.hidden = wholeButton.hidden = !focused;
    lines.forEach(paintHelp);
    paintModeLines(current);
    if (!looping() && gap !== undefined) start();
    syncDock();
    if (scroll) {
      following = true;
      keepInView(lines[current]);
    }
  }

  function openSheet() {
    const rows = [];
    for (const [index, line] of lines.entries()) {
      const stanza = stanzas.find(item => item.start === index);
      if (stanza && stanzas.length > 1) {
        const heading = document.createElement("h3");
        heading.className = "reader-sheet-stanza";
        heading.textContent = line.closest("[data-stanza]").getAttribute("aria-label");
        rows.push(heading);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "reader-sheet-line";
      button.dataset.sheetLine = index;
      const number = document.createElement("b");
      number.textContent = index + 1;
      const content = document.createElement("span");
      const lyric = line.querySelector("[data-line-help]");
      const text = document.createElement("span");
      text.lang = lyric.lang;
      text.textContent = lyric.querySelector("[data-lyric-text]").textContent;
      content.append(text);
      const meaning = line.querySelector(".translation");
      if (meaning) content.append(meaning.cloneNode(true));
      button.append(number, content);
      if (index === current) {
        button.setAttribute("aria-current", "true");
        button.autofocus = true;
      }
      button.addEventListener("click", () => {
        whole.close();
        go(index, playing);
      });
      rows.push(button);
    }
    sheet.replaceChildren(...rows);
    whole.showModal();
  }

  function stepLine(offset) {
    go(current + offset);
  }

  const refreshExercisePlayback = attachStudioExercises(song, czech, {
    label: () => sources.selectedLabel,
    isPlaying: linePlaying,
    pause,
    canPlay(from, to) {
      const first = sources.cue(from, sources.selected);
      const last = sources.cue(to, sources.selected);
      return first && last && last.end > first.start;
    },
    play(from, to) {
      const first = sources.cue(from, sources.selected);
      const last = sources.cue(to, sources.selected);
      if (!first || !last || last.end <= first.start) return;
      clearUntimed();
      selectLine(from);
      start(first.start, { start: first.start, end: last.end, repeat: false });
    },
  }, gaps);

  function swipe(card) {
    let start;
    card.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" && card.classList.contains("is-selected") && mode === "line") {
        start = { x: event.clientX, y: event.clientY };
      }
    });
    card.addEventListener("pointercancel", () => { start = undefined; });
    card.addEventListener("pointerup", event => {
      if (!start || event.pointerType !== "touch") return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = undefined;
      if (Math.abs(dx) > 70 && Math.abs(dx) > 1.5 * Math.abs(dy)) stepLine(dx < 0 ? 1 : -1);
    });
  }

  function showLineHelp(line, show, fromKeyboard = false) {
    line.classList.toggle("is-help-open", show);
    paintHelp(line);
    wordNote.reposition();
    if (fromKeyboard) {
      const next = show ? line.querySelector("summary") ?? line.querySelector("[data-hide-help]")
        : line.querySelector(".reader-number");
      next?.focus({ preventScroll: true });
    }
    if (show) keepInView(line);
  }

  for (const [index, line] of lines.entries()) {
    swipe(line);
    line.querySelector("[data-hide-help]").addEventListener("click", event => showLineHelp(line, false, !event.detail));
    line.querySelector("[data-line-meaning]")?.addEventListener("click", event => showLineHelp(line, true, !event.detail));
    line.addEventListener("click", event => {
      if (event.target.closest("button, summary, a, input, label, .reader-focus-tools")) return;
      if (document.getSelection()?.type === "Range") return;
      followingTranslation = false;
      if (sources.cue(index, sources.selected) || sources.selected === "youtube") {
        go(index, true);
      } else if (mode === "line") {
        if (index !== current) go(index);
        else if (focusHelp < 2) setFocusHelp(focusHelp + 1);
      } else if (!view.gloss || !view.translation) {
        showLineHelp(line, !line.classList.contains("is-help-open"));
      }
    });
  }
  where.hidden = false;
  find("[data-reader-aside]").hidden = false;
  find("[data-reader-instructions]").hidden = false;
  stanzaButtons.forEach(button => button.addEventListener("click", () => go(stanzas[Number(button.dataset.jumpStanza)].start)));

  song.addEventListener("song-key", ({ detail: event }) => {
    const pressed = event.key.toLowerCase();
    if (event.defaultPrevented) return;
    if (pressed === "?") {
      shortcuts.showModal();
    } else if (pressed === " " && !event.target.closest("button, a, summary")) {
      if (!sources.available) return;
      if (!event.repeat) toggle();
    } else if (["j", "arrowdown", "k", "arrowup"].includes(pressed) ||
        (mode === "line" && ["arrowleft", "arrowright"].includes(pressed))) {
      stepLine(["j", "arrowdown", "arrowright"].includes(pressed) ? 1 : -1);
    } else if (["r", "l", "s"].includes(pressed)) {
      const control = pressed === "r" ? action("replay") : action(pressed === "l" ? "loop" : "stop");
      if (!control || control.disabled) return;
      if (!event.repeat) control.click();
    } else if (pressed === "p" && sources.controls.length > 1) {
      if (!event.repeat) {
        selectSource(sources.selected === "youtube" ? "audio" : "youtube");
        sources.prepare(true);
      }
    } else if (pressed === "m") {
      if (!event.repeat) view.toggle("grammar");
    } else if (pressed === "g" || pressed === "t") {
      if (!event.repeat) {
        if (mode === "line") setFocusHelp(pressed === "g" ? (focusHelp >= 1 ? 0 : 1) : (focusHelp >= 2 ? 1 : 2));
        else view.toggle(pressed === "g" ? "gloss" : "translation");
      }
    } else {
      return;
    }
    event.preventDefault();
  });
  attachProgress(song);
  endProgress.addEventListener("click", () => find("#reader-progress").showModal());
  find("[data-studio-tab-tools]").append(shortcutsButton);
  shortcutsButton.hidden = false;
  shortcutsButton.addEventListener("click", () => shortcuts.showModal());
  wholeButton.addEventListener("click", openSheet);
  action("previous").addEventListener("click", () => stepLine(-1));
  action("next").addEventListener("click", () => stepLine(1));
  focusPrevious.addEventListener("click", () => stepLine(-1));
  focusNext.addEventListener("click", () => stepLine(1));
  focusPlay?.addEventListener("click", () => linePlaying(current) ? pause() : replay());
  focusRepeat?.addEventListener("click", replay);
  focusMore.addEventListener("click", () => setFocusHelp(Math.min(2, focusHelp + 1)));
  focusSteps.forEach((button, index) => button.addEventListener("click", () => setFocusHelp(index)));
  song.classList.add("song-enhanced");
  switchMode("follow", false);
  selectLine(0);
  attachStudioVocabulary(song, czech);
  attachStudioTabs(song, name => {
    closeNote();
    switchMode(name === "one-line" ? "line" : "follow");
    if (name === "song") {
      sources.prepare(true);
      const target = lines.findIndex(line => "#" + line.id === location.hash);
      if (target !== -1) {
        pause();
        go(target);
      }
    }
  });
}
