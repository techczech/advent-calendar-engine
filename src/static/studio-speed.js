import { stored } from "./preferences.js";

export const songRates = [0.5, 0.75, 1, 1.25];
export const videoRates = [0.75, 1, 1.25, 1.5, 1.75, 2];
export const speedLabel = (rate, language) => rate.toLocaleString(language) + "×";
export const rememberedSpeed = kind => Number(stored(`advent-speed:${kind}`)) || 1;
export const rememberSpeed = (kind, rate) => stored(`advent-speed:${kind}`, String(rate));

export function attachSpeedMenu(studio, language, choose) {
  const button = studio.querySelector("[data-reader-speed]");
  if (!button) return () => {};
  const menu = studio.querySelector("#studio-speed");
  const value = button.querySelector("[data-speed-value]");
  const items = [...menu.querySelectorAll("[data-speed-rate]")];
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
    choose(Number(item.dataset.speedRate));
    close();
  });

  return (rates, rate) => {
    const label = speedLabel(rate, language);
    if (value.textContent !== label) value.textContent = label;
    button.setAttribute("aria-label", `${menu.getAttribute("aria-label")} · ${label}`);
    for (const item of items) {
      const option = Number(item.dataset.speedRate);
      item.hidden = !rates.includes(option);
      item.ariaChecked = String(option === rate);
    }
    button.disabled = !rates.length;
  };
}
