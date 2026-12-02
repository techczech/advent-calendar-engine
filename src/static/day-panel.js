export function dayPanel(dialog, { mount, onFailure }) {
  let opener;
  let pending;
  let closing = false;
  let unmount;

  function reset() {
    pending?.abort();
    pending = undefined;
    closing = false;
    if (dialog.open) dialog.close();
    unmount?.();
    unmount = undefined;
    dialog.replaceChildren();
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
    else if (opener) document.querySelector("main").focus({ preventScroll: true });
    opener = undefined;
  }

  // Back closes the popup: an open popup owns one history entry (the address stays the calendar's).
  function close() {
    if (closing) return;
    pending?.abort();
    if (history.state?.adventPreview) {
      closing = true;
      history.back();
    } else reset();
  }

  async function open(href, trigger, fromHistory = false) {
    if (closing) return;
    if (trigger && !dialog.contains(trigger)) opener = trigger;
    pending?.abort();
    const request = new AbortController();
    pending = request;
    try {
      const summary = new URL(href);
      summary.searchParams.set("view", "summary");
      const response = await fetch(summary, { signal: request.signal });
      if (!response.ok) throw new Error("Door unavailable");
      const html = await response.text();
      if (request.signal.aborted) return;
      const page = new DOMParser().parseFromString(html, "text/html");
      const preview = page.querySelector("main > [data-day-preview]");
      if (!preview) {
        location.assign(href);
        return;
      }
      if (!fromHistory) {
        // Moving to another door inside the popup replaces its entry, so one Back still closes it.
        if (history.state?.adventPreview) history.replaceState({ adventPreview: href }, "");
        else history.pushState({ adventPreview: href }, "");
      }
      unmount?.();
      dialog.replaceChildren(preview);
      dialog.removeAttribute("aria-label");
      dialog.setAttribute("aria-labelledby", "preview-title");
      const closeButton = preview.querySelector("[data-close-day]");
      closeButton.hidden = false;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      unmount = mount(preview);
      closeButton.focus({ preventScroll: true });
    } catch {
      if (request.signal.aborted) return;
      if (fromHistory) reset();
      else onFailure();
    } finally {
      if (pending === request) pending = undefined;
    }
  }

  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });
  window.addEventListener("popstate", () => {
    if (history.state?.adventPreview) open(history.state.adventPreview, undefined, true);
    else reset();
  });
  if (history.state?.adventPreview) open(history.state.adventPreview, undefined, true);
  return { open, close };
}
