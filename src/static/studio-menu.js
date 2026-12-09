// The popover mechanics shared by the speed and captions menus. `choose(item)` runs on a click of an enabled item.
export function attachMenu(button, menu, items, choose) {
  const choices = () => items.filter(item => !item.hidden);
  const focusChoice = () => (choices().find(item => item.ariaChecked === "true") ?? choices()[0])?.focus({ preventScroll: true });
  const open = () => menu.matches(":popover-open");

  function position() {
    if (!open()) return;
    const anchor = button.getBoundingClientRect();
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const gap = 6;
    const below = height - anchor.bottom - 2 * gap;
    const above = anchor.top - 2 * gap;
    const down = below >= menu.scrollHeight || below >= above;
    menu.style.maxHeight = Math.max(0, down ? below : above) + "px";
    menu.style.top = (down ? anchor.bottom + gap : anchor.top - menu.offsetHeight - gap) + "px";
    menu.style.left = Math.max(gap, Math.min(anchor.right - menu.offsetWidth, width - menu.offsetWidth - gap)) + "px";
  }

  menu.addEventListener("beforetoggle", event => {
    button.ariaExpanded = String(event.newState === "open");
  });
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, { capture: true, passive: true });

  function close() {
    menu.hidePopover();
    button.focus({ preventScroll: true });
  }

  function show() {
    if (!open()) menu.showPopover({ source: button });
    position();
    focusChoice();
  }

  button.addEventListener("click", event => {
    event.preventDefault();
    if (open()) close();
    else show();
  });
  button.addEventListener("keydown", event => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    show();
  });
  menu.addEventListener("keydown", event => {
    const available = choices();
    const index = available.indexOf(event.target);
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    const next = {
      ArrowDown: (index + 1) % available.length,
      ArrowUp: (index + available.length - 1) % available.length,
      Home: 0,
      End: available.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    available[next]?.focus();
  });
  menu.addEventListener("focusout", event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget) && event.relatedTarget !== button) menu.hidePopover();
  });
  for (const item of items) item.addEventListener("click", () => {
    // A disabled choice stays focusable so its reason can be read; it does nothing.
    if (item.ariaDisabled === "true") return;
    choose(item);
    close();
  });
}
