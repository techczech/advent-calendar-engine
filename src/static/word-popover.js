export function attachWordPopover(song, onOpen, playback) {
  const note = song.querySelector("[data-reader-note]");
  const dismiss = note.querySelector("button");
  const extra = note.querySelector("[data-note-extra]");
  const play = note.querySelector("[data-note-play]");
  const dictionary = note.querySelector("a");
  const pane = song.querySelector("[data-lyrics-scroll]");
  const dock = song.querySelector("[data-reader-dock]");
  const narrow = matchMedia("(max-width: 760px)");
  const normal = text => text.normalize("NFC").toLowerCase();
  const lessons = [...song.querySelectorAll("[data-word-notes] li")].flatMap(item => {
    const terms = item.firstElementChild;
    if (!terms?.matches("strong")) return [];
    return terms.textContent.split(/[,;]/).map(term => [normal(term.trim()), item.textContent.trim()]);
  });
  let anchor;

  function close(restoreFocus = true) {
    if (!anchor) return;
    const previous = anchor;
    anchor = undefined;
    note.hidePopover();
    previous.setAttribute("aria-expanded", "false");
    if (restoreFocus) previous.focus({ preventScroll: true });
  }

  function position() {
    if (!anchor) return;
    const margin = 8;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const right = left + (viewport?.width ?? document.documentElement.clientWidth);
    const viewportBottom = top + (viewport?.height ?? window.innerHeight);
    const bottom = narrow.matches && dock.getClientRects().length
      ? Math.min(viewportBottom, dock.getBoundingClientRect().top) : viewportBottom;
    const word = anchor.getBoundingClientRect();
    const visible = pane.getBoundingClientRect();
    if (!anchor.getClientRects().length || word.bottom <= Math.max(top, visible.top) || word.top >= Math.min(bottom, visible.bottom)) {
      close(false);
      return;
    }

    const above = word.top - top - 2 * margin;
    const below = bottom - word.bottom - 2 * margin;
    note.style.maxWidth = `${right - left - 2 * margin}px`;
    note.style.removeProperty("--note-limit");
    const useAbove = below < note.offsetHeight && above > below;
    note.style.setProperty("--note-limit", `${Math.max(0, (useAbove ? above : below) - 2)}px`);
    const centered = (word.left + word.right - note.offsetWidth) / 2;
    const offset = Math.max(left + margin, Math.min(centered, right - note.offsetWidth - margin));
    note.style.left = `${offset}px`;
    note.dataset.placement = useAbove ? "above" : "below";
    const pointer = (word.left + word.right) / 2 - offset;
    note.style.setProperty("--note-pointer", `${Math.max(12, Math.min(note.offsetWidth - 12, pointer))}px`);
    note.style.top = `${useAbove ? word.top - margin - note.offsetHeight : word.bottom + margin}px`;
  }

  function open(trigger, word) {
    const previous = anchor;
    close(false);
    if (trigger === previous) {
      trigger.focus({ preventScroll: true });
      return;
    }
    anchor = trigger;
    for (const [name, selector] of [["word", ".original"], ["gloss", ".gloss"], ["grammar", ".grammar"]]) {
      const field = note.querySelector(`[data-note-${name}]`);
      const source = word.querySelector(selector);
      field.textContent = source?.textContent ?? "";
      field.lang = source?.lang ?? "";
      field.hidden = !field.textContent;
    }
    const spelling = word.querySelector(".original").textContent.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "").trim();
    const lesson = lessons.find(([term]) => term === normal(spelling));
    extra.textContent = lesson?.[1] ?? "";
    extra.hidden = !lesson;
    dictionary.href = "https://en.wiktionary.org/wiki/" + encodeURIComponent(spelling);
    dictionary.hidden = !spelling;
    const line = trigger.closest("[data-reader-line]");
    const label = playback.label(line);
    play.hidden = !label;
    play.querySelector("span").textContent = label ?? "";
    trigger.setAttribute("aria-expanded", "true");
    note.showPopover();
    position();
    if (!anchor) return;
    dismiss.focus({ preventScroll: true });
    onOpen();
  }

  for (const line of song.querySelectorAll("[data-reader-line]")) {
    const annotated = [...line.querySelectorAll(".words > .word")];
    const plain = [...line.querySelectorAll("[data-lyric-text] > *")];
    for (const [index, word] of annotated.entries()) {
      for (const trigger of [word.querySelector("summary"), plain[index].matches("button") ? plain[index] : null]) {
        if (!trigger) continue;
        trigger.setAttribute("aria-controls", note.id);
        trigger.setAttribute("aria-expanded", "false");
        trigger.addEventListener("click", event => {
          event.preventDefault();
          open(trigger, word);
        });
      }
    }
  }
  dismiss.addEventListener("click", () => close());
  play.addEventListener("click", () => {
    const line = anchor?.closest("[data-reader-line]");
    close();
    if (line) playback.play(line);
  });
  document.addEventListener("click", event => {
    // A click elsewhere closes the note but leaves focus with what was clicked.
    if (anchor && !note.contains(event.target) && !event.target.closest('[aria-controls="reader-word-note"]')) close(false);
  }, true);
  document.addEventListener("keydown", event => {
    if (anchor && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }, true);
  window.addEventListener("scroll", position, { passive: true });
  window.addEventListener("resize", position);
  window.visualViewport?.addEventListener("resize", position);
  window.visualViewport?.addEventListener("scroll", position);
  return { close, reposition: position };
}
